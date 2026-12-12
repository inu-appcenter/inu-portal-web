import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  resolveClientContext,
  executeAgentActionBridge,
  deletePortalAccount,
  withPortalConsent,
  registerLocalWatchJobInApp,
  cancelLocalWatchJobInApp,
  sendAgentBrowserViewerCommand,
} from "@/apis/mobileAgentBridge";
import {
  hasPortalSyncConsent,
  clearPortalSyncConsent,
} from "@/utils/portalSyncConsent";
import useUserStore from "@/stores/useUserStore";
import { getValidAccessToken } from "@/apis/tokenInstance";

const PORTAL_UNLINK_CACHE_KEYS = [
  "portal_student_info",
  "portal_info_last_updated",
  "portal_dormitory_student_info",
  "portal_dormitory_student_info_last_updated",
  "portal_dormitory_last_updated",
  "portal_lab_academic_report",
  "portal_lab_timetable_list",
  "portal_lab_timetable_last_updated",
];

export type AIState = 'closed' | 'listening' | 'recognized' | 'thinking' | 'answering' | 'expanded';

export interface AgentExpandPayload {
  roomId: string;
  room?: unknown;
  draft?: string;
}

interface UseAgentBridgeOptions {
  onClose?: () => void;
  onStateChange?: (state: AIState, payload?: any) => void;
  closeOnInternalNavigate?: boolean;
  onExpandToFullscreen?: (payload: AgentExpandPayload) => void;
}

/** 에이전트 화면에 로그인 안내를 보여 준 뒤 포털 연동 창을 띄우기까지 기다리는 시간 */
const PORTAL_AUTH_NOTICE_MS = 1200;

export function useAgentBridge(options?: UseAgentBridgeOptions) {
  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(false);
  const [aiState, setAiState] = useState<AIState>("closed");
  const [recognizedText, setRecognizedText] = useState<string>("");
  const pendingContextPromiseRef = useRef<Promise<Record<string, any>> | null>(null);
  const cachedClientContextRef = useRef<Record<string, any> | null>(null);
  const pendingAuthActionRef = useRef<{ requestId?: string; instruction: any } | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const aiStateRef = useRef(aiState);
  aiStateRef.current = aiState;

  const postToIframe = useCallback((message: Record<string, any>) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(message, "*");
    }
  }, []);

  const postActionResultToIframe = useCallback(
    (requestId: string | undefined, result: any) => {
      postToIframe({
        type: "AGENT_ACTION_RESULT",
        requestId,
        result,
      });
    },
    [postToIframe],
  );

  const sendHostCommand = useCallback(
    (
      action:
        | 'TRIGGER_OPEN'
        | 'FORCE_CLOSE'
        | 'HANDOFF_CLOSE'
        | 'REQUEST_EXPAND'
        | 'SET_EXPANDED'
        | 'SET_HALF'
        | 'RESUME',
      state?: AIState,
    ) => {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          {
            type: "HOST_COMMAND",
            action,
            state,
          },
          "*"
        );
      }
    },
    [],
  );

  const sendClientContextToIframe = useCallback(async (forceRefresh = false) => {
    try {
      if (cachedClientContextRef.current && !forceRefresh) {
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: "INTIP_CLIENT_CONTEXT",
            clientContext: cachedClientContextRef.current,
          },
          "*"
        );
        return cachedClientContextRef.current;
      }

      // 이미 스크래핑/컨텍스트 조회가 진행 중이면 해당 프로미스를 공유 (스크래퍼 충돌 방지)
      if (!pendingContextPromiseRef.current || forceRefresh) {
        pendingContextPromiseRef.current = resolveClientContext().finally(() => {
          pendingContextPromiseRef.current = null;
        });
      }

      const clientContext = await pendingContextPromiseRef.current;

      // 선제적 최신 토큰 확보 및 주입
      const freshToken = await getValidAccessToken();
      if (freshToken) {
        clientContext.accessToken = freshToken;
        clientContext.auth = freshToken;
      }

      cachedClientContextRef.current = clientContext;

      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          {
            type: "INTIP_CLIENT_CONTEXT",
            clientContext,
          },
          "*"
        );
      }
      return clientContext;
    } catch (err) {
      console.warn("[useAgentBridge] Failed to resolve client context:", err);
      return {};
    }
  }, []);

  // 토큰이 갱신(리프레시 또는 로그인 동기화)될 때 열려 있는 iframe으로 실시간 전파
  useEffect(() => {
    const unsubscribe = useUserStore.subscribe((state, prevState) => {
      const currentToken = state.tokenInfo?.accessToken;
      const prevToken = prevState.tokenInfo?.accessToken;
      if (currentToken && currentToken !== prevToken && iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          {
            type: "INTIP_TOKEN_UPDATED",
            token: currentToken,
            accessToken: currentToken,
          },
          "*"
        );
        if (cachedClientContextRef.current) {
          cachedClientContextRef.current.accessToken = currentToken;
          cachedClientContextRef.current.auth = currentToken;
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      try {
        const targetWin = iframeRef.current?.contentWindow;
        if (!targetWin || event.source !== targetWin) return;

        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== "object") return;

        if (data.type === "INTIP_NAVIGATE" && data.url) {
          if (data.url.startsWith("tel:") || data.url.startsWith("mailto:")) {
            window.location.href = data.url;
            return;
          }
          if (data.url.startsWith("http://") || data.url.startsWith("https://")) {
            optionsRef.current?.onClose?.();
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(
                JSON.stringify({ type: "openUrl", payload: { url: data.url } })
              );
            } else {
              window.open(data.url, "_blank", "noopener,noreferrer");
            }
          } else {
            // 내부 상세 화면으로 이동: 플로팅 시트는 뒤로가기 복귀 시 복원, 전체화면 웹뷰는 스택을 유지한 채 위에 쌓는다
            if (optionsRef.current?.closeOnInternalNavigate !== false) {
              sessionStorage.setItem("INTIP_AGENT_RESUME_ON_BACK", "true");
              sessionStorage.setItem("INTIP_AGENT_PREV_STATE", aiStateRef.current);
              optionsRef.current?.onClose?.();
            }
            navigate(data.url);
          }
        } else if (data.type === "AI_EXPAND_TO_FULLSCREEN") {
          optionsRef.current?.onExpandToFullscreen?.(data.payload || { roomId: "" });
        } else if (data.type === "AI_STATE_CHANGE" && data.state) {
          setAiState(data.state);
          if (data.payload?.recognizedText !== undefined) {
            setRecognizedText(data.payload.recognizedText);
          }
          optionsRef.current?.onStateChange?.(data.state, data.payload);
          if (data.state === "closed") {
            optionsRef.current?.onClose?.();
          }
        } else if (data.type === "AGENT_CLOSE" || data.type === "FORCE_CLOSE") {
          setAiState("closed");
          optionsRef.current?.onClose?.();
        } else if (data.type === "OPEN_PORTAL_ACCOUNT_MODAL" || data.type === "openPortalAccountModal") {
          setIsPortalModalOpen(true);
        } else if (data.type === "GET_CLIENT_CONTEXT") {
          void sendClientContextToIframe(Boolean(data.forceRefresh));
        } else if (data.type === "UNLINK_PORTAL_ACCOUNT") {
          try {
            const res = await deletePortalAccount();
            if (res.success) {
              clearPortalSyncConsent();
              for (const key of PORTAL_UNLINK_CACHE_KEYS) {
                try {
                  localStorage.removeItem(key);
                } catch {}
              }
              await sendClientContextToIframe(true);
            }
            postToIframe({
              type: "UNLINK_PORTAL_ACCOUNT_RESULT",
              requestId: data.requestId,
              success: Boolean(res.success),
              errorMessage: res.errorMessage,
            });
          } catch (unlinkErr: any) {
            postToIframe({
              type: "UNLINK_PORTAL_ACCOUNT_RESULT",
              requestId: data.requestId,
              success: false,
              errorMessage: unlinkErr?.message || "포털 연동 해제에 실패했어요.",
            });
          }
        } else if (data.type === "EXECUTE_AGENT_ACTION" && data.instruction) {
          console.log("[useAgentBridge] Relaying action to native bridge:", data.instruction);
          try {
            const needsConsent = !hasPortalSyncConsent();
            if (needsConsent) {
              postToIframe({
                type: "AGENT_ACTION_WAITING_USER",
                requestId: data.requestId,
              });
            }
            const result = await withPortalConsent(() => {
              if (needsConsent) {
                postToIframe({
                  type: "AGENT_ACTION_RESUMED",
                  requestId: data.requestId,
                });
              }
              return executeAgentActionBridge(data.instruction);
            });
            if (
              !result.success &&
              (result.errorCode === "AUTH_REQUIRED" || result.errorCode === "NO_CREDENTIALS")
            ) {
              pendingAuthActionRef.current = {
                requestId: data.requestId,
                instruction: data.instruction,
              };
              // 에이전트 화면이 "포털 로그인이 필요해요" 카드를 먼저 보여 준 뒤 연동 창을 연다
              postToIframe({
                type: "AGENT_ACTION_WAITING_USER",
                requestId: data.requestId,
                reason: "PORTAL_AUTH",
              });
              setTimeout(() => setIsPortalModalOpen(true), PORTAL_AUTH_NOTICE_MS);
              return;
            }
            postActionResultToIframe(data.requestId, result);
          } catch (relayErr: any) {
            postActionResultToIframe(data.requestId, {
              success: false,
              errorCode: "BRIDGE_RELAY_ERROR",
              errorMessage: relayErr?.message || "기기 브릿지 중계 중 오류가 발생했습니다.",
            });
          }
        } else if (data.type === "AGENT_BROWSER_VIEWER" && data.command) {
          // 에이전트 작업 화면(앱 숨은 웹뷰) 보기·넘겨받기 명령을 앱으로 중계
          const res = await sendAgentBrowserViewerCommand(data.command);
          if (res?.data?.state) {
            postToIframe({ type: "AGENT_BROWSER_STATE", state: res.data.state });
          }
        } else if (data.type === "REGISTER_LOCAL_WATCH_JOB" && data.payload) {
          console.log("[useAgentBridge] Registering local watch job:", data.payload);
          await registerLocalWatchJobInApp(data.payload);
        } else if (data.type === "CANCEL_LOCAL_WATCH_JOB" && data.id) {
          console.log("[useAgentBridge] Cancelling local watch job:", data.id);
          await cancelLocalWatchJobInApp(data.id);
        }
      } catch {}
    };

    window.addEventListener("message", handleMessage);
    // 앱이 알려 주는 작업 화면 상태(누가 조작 중인지, 어느 페이지인지)를 에이전트 iframe에 그대로 전달
    const handleViewerState = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail?.type === "agentBrowserState" && detail.data) {
        postToIframe({ type: "AGENT_BROWSER_STATE", state: detail.data });
      }
    };
    window.addEventListener("intipAgentResult", handleViewerState);
    return () => {
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("intipAgentResult", handleViewerState);
    };
  }, [navigate, postActionResultToIframe, postToIframe, sendClientContextToIframe]);

  const handlePortalModalSuccess = useCallback(async () => {
    setIsPortalModalOpen(false);
    const ctx = await sendClientContextToIframe(true);
    postToIframe({
      type: "PORTAL_AUTH_COMPLETED",
      linked: true,
      studentId: ctx?.portal?.studentId || "",
    });
    const pending = pendingAuthActionRef.current;
    if (pending) {
      pendingAuthActionRef.current = null;
      postToIframe({
        type: "AGENT_ACTION_RESUMED",
        requestId: pending.requestId,
      });
      try {
        const retryResult = await withPortalConsent(() =>
          executeAgentActionBridge(pending.instruction)
        );
        postActionResultToIframe(pending.requestId, retryResult);
      } catch (relayErr: any) {
        postActionResultToIframe(pending.requestId, {
          success: false,
          errorCode: "BRIDGE_RELAY_ERROR",
          errorMessage: relayErr?.message || "포털 연동 후 재실행 중 오류가 발생했습니다.",
        });
      }
    }
  }, [postActionResultToIframe, postToIframe, sendClientContextToIframe]);

  const handlePortalModalClose = useCallback(() => {
    setIsPortalModalOpen(false);
    const pending = pendingAuthActionRef.current;
    if (pending) {
      pendingAuthActionRef.current = null;
      postActionResultToIframe(pending.requestId, {
        success: false,
        errorCode: "AUTH_CANCELLED",
        errorMessage: "포털 연동이 취소되었습니다.",
      });
    }
  }, [postActionResultToIframe]);

  return {
    iframeRef,
    isPortalModalOpen,
    setIsPortalModalOpen,
    sendClientContextToIframe,
    handlePortalModalSuccess,
    handlePortalModalClose,
    aiState,
    setAiState,
    recognizedText,
    sendHostCommand,
  };
}

