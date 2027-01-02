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
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";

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
  onStateChange?: (state: AIState, payload?: unknown) => void;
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
  const pendingContextPromiseRef = useRef<Promise<Record<string, unknown>> | null>(null);
  const cachedClientContextRef = useRef<Record<string, unknown> | null>(null);
  const pendingAuthActionRef = useRef<{ requestId?: string; instruction: unknown } | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const aiStateRef = useRef(aiState);
  aiStateRef.current = aiState;

  /**
   * 에이전트 iframe에 보낸다. 받는 곳을 iframe이 띄운 에이전트 웹 origin으로 고정해,
   * iframe이 다른 사이트로 넘어갔을 때 토큰·클라이언트 정보가 그쪽으로 새지 않게 한다.
   */
  const postToIframe = useCallback((message: Record<string, unknown>) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    let targetOrigin: string;
    try {
      targetOrigin = new URL(frame.src, window.location.href).origin;
    } catch {
      return;
    }
    if (!targetOrigin || targetOrigin === "null") return;
    frame.contentWindow.postMessage(message, targetOrigin);
  }, []);

  const postActionResultToIframe = useCallback(
    (requestId: string | undefined, result: unknown) => {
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
      postToIframe({ type: "HOST_COMMAND", action, state });
    },
    [postToIframe],
  );

  const sendClientContextToIframe = useCallback(async (forceRefresh = false) => {
    try {
      if (cachedClientContextRef.current && !forceRefresh) {
        postToIframe({
            type: "INTIP_CLIENT_CONTEXT",
            clientContext: cachedClientContextRef.current,
          });
        return cachedClientContextRef.current;
      }

      // 토큰은 iframe 주소에 싣지 않는다. 전체 컨텍스트 조회가 오래 걸려도 첫 질문에 토큰이 빠지지 않게 먼저 보낸다
      const quickToken = useUserStore.getState().tokenInfo?.accessToken;
      if (quickToken && !cachedClientContextRef.current) {
        postToIframe({ type: "INTIP_TOKEN_UPDATED", token: quickToken, accessToken: quickToken });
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
        postToIframe({
            type: "INTIP_CLIENT_CONTEXT",
            clientContext,
          });
      }
      return clientContext;
    } catch (err) {
      console.warn("[useAgentBridge] Failed to resolve client context:", err);
      return {};
    }
  }, [postToIframe]);

  // 토큰이 갱신(리프레시 또는 로그인 동기화)될 때 열려 있는 iframe으로 실시간 전파
  useEffect(() => {
    const unsubscribe = useUserStore.subscribe((state, prevState) => {
      const currentToken = state.tokenInfo?.accessToken;
      const prevToken = prevState.tokenInfo?.accessToken;
      if (currentToken && currentToken !== prevToken && iframeRef.current?.contentWindow) {
        postToIframe({
            type: "INTIP_TOKEN_UPDATED",
            token: currentToken,
            accessToken: currentToken,
          });
        if (cachedClientContextRef.current) {
          cachedClientContextRef.current.accessToken = currentToken;
          cachedClientContextRef.current.auth = currentToken;
        }
      }
    });
    return () => unsubscribe();
  }, [postToIframe]);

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
        } else if (data.type === "INTIP_TOKEN_REFRESH_REQUEST") {
          // 에이전트 설정 > 연동의 '다시 로그인': 토큰을 새로 받아 넘긴다. 로그인이 아예 끊겼으면 아무것도 보내지 않는다
          const freshToken = await getValidAccessToken();
          if (freshToken) {
            if (cachedClientContextRef.current) {
              cachedClientContextRef.current.accessToken = freshToken;
              cachedClientContextRef.current.auth = freshToken;
            }
            postToIframe({ type: "INTIP_TOKEN_UPDATED", token: freshToken, accessToken: freshToken });
          }
        } else if (data.type === "UNLINK_PORTAL_ACCOUNT") {
          try {
            const res = await deletePortalAccount();
            if (res.success) {
              clearPortalSyncConsent();
              for (const key of PORTAL_UNLINK_CACHE_KEYS) {
                try {
                  localStorage.removeItem(key);
                } catch {
                  // 무시: JSON 파싱 실패 시 원문 처리
                }
              }
              await sendClientContextToIframe(true);
            }
            postToIframe({
              type: "UNLINK_PORTAL_ACCOUNT_RESULT",
              requestId: data.requestId,
              success: Boolean(res.success),
              errorMessage: res.errorMessage,
            });
          } catch (unlinkErr: unknown) {
            postToIframe({
              type: "UNLINK_PORTAL_ACCOUNT_RESULT",
              requestId: data.requestId,
              success: false,
              errorMessage:
                unlinkErr instanceof Error ? unlinkErr.message : "포털 연동 해제에 실패했어요.",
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
              mixpanelTrack.agentBridgeFailed("에이전트 액션 포털 인증 필요", {
                bridgeAction: String(data.instruction?.actionId || "executeAgentAction"),
                stage: "인증_만료",
                errorCode: result.errorCode,
                errorMessage: result.errorMessage,
                isBridgeAvailable: true,
              });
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
            if (!result.success) {
              mixpanelTrack.agentBridgeFailed("에이전트 액션 실행 실패", {
                bridgeAction: String(data.instruction?.actionId || "executeAgentAction"),
                stage: classifyBridgeFailureStage(result.errorCode, result.errorMessage),
                errorCode: result.errorCode,
                errorMessage: result.errorMessage,
                isBridgeAvailable: true,
              });
            }
            postActionResultToIframe(data.requestId, result);
          } catch (relayErr: unknown) {
            mixpanelTrack.agentBridgeFailed("에이전트 액션 릴레이 예외", {
              bridgeAction: String(data.instruction?.actionId || "executeAgentAction"),
              stage: "알_수_없음",
              errorCode: "BRIDGE_RELAY_ERROR",
              errorMessage: relayErr,
              isBridgeAvailable: true,
            });
            postActionResultToIframe(data.requestId, {
              success: false,
              errorCode: "BRIDGE_RELAY_ERROR",
              errorMessage:
                relayErr instanceof Error
                  ? relayErr.message
                  : "기기 브릿지 중계 중 오류가 발생했습니다.",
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
      } catch {
        // 무시: cleanup 중 오류
      }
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
      studentId: (ctx?.portal as { studentId?: string } | undefined)?.studentId || "",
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
      } catch (relayErr: unknown) {
        postActionResultToIframe(pending.requestId, {
          success: false,
          errorCode: "BRIDGE_RELAY_ERROR",
          errorMessage:
            relayErr instanceof Error
              ? relayErr.message
              : "포털 연동 후 재실행 중 오류가 발생했습니다.",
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

