import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  resolveClientContext,
  executeAgentActionBridge,
  withPortalConsent,
  registerLocalWatchJobInApp,
  cancelLocalWatchJobInApp,
} from "@/apis/mobileAgentBridge";
import useUserStore from "@/stores/useUserStore";
import { getValidAccessToken } from "@/apis/tokenInstance";

export type AIState = 'closed' | 'listening' | 'recognized' | 'thinking' | 'answering' | 'expanded';

interface UseAgentBridgeOptions {
  onClose?: () => void;
  onStateChange?: (state: AIState, payload?: any) => void;
}

export function useAgentBridge(options?: UseAgentBridgeOptions) {
  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(false);
  const [aiState, setAiState] = useState<AIState>("closed");
  const [recognizedText, setRecognizedText] = useState<string>("");
  const pendingContextPromiseRef = useRef<Promise<Record<string, any>> | null>(null);
  const cachedClientContextRef = useRef<Record<string, any> | null>(null);
  const pendingAuthActionRef = useRef<{ requestId?: string; instruction: any } | null>(null);

  const postActionResultToIframe = useCallback((requestId: string | undefined, result: any) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: "AGENT_ACTION_RESULT",
          requestId,
          result,
        },
        "*"
      );
    }
  }, []);

  const sendHostCommand = useCallback((action: 'TRIGGER_OPEN' | 'FORCE_CLOSE' | 'SET_EXPANDED' | 'SET_HALF' | 'RESUME', state?: AIState) => {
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
  }, []);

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
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== "object") return;

        if (data.type === "INTIP_NAVIGATE" && data.url) {
          if (data.url.startsWith("tel:") || data.url.startsWith("mailto:")) {
            window.location.href = data.url;
            return;
          }
          if (data.url.startsWith("http://") || data.url.startsWith("https://")) {
            options?.onClose?.();
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(
                JSON.stringify({ type: "openUrl", payload: { url: data.url } })
              );
            } else {
              window.open(data.url, "_blank", "noopener,noreferrer");
            }
          } else {
            // 내부 상세 화면으로 이동: 뒤로가기 복귀 시 에이전트 복원을 위한 세션 플래그 설정
            sessionStorage.setItem("INTIP_AGENT_RESUME_ON_BACK", "true");
            sessionStorage.setItem("INTIP_AGENT_PREV_STATE", aiState);
            options?.onClose?.();
            navigate(data.url);
          }
        } else if (data.type === "AI_STATE_CHANGE" && data.state) {
          setAiState(data.state);
          if (data.payload?.recognizedText !== undefined) {
            setRecognizedText(data.payload.recognizedText);
          }
          options?.onStateChange?.(data.state, data.payload);
          if (data.state === "closed") {
            options?.onClose?.();
          }
        } else if (data.type === "AGENT_CLOSE" || data.type === "FORCE_CLOSE") {
          setAiState("closed");
          options?.onClose?.();
        } else if (data.type === "OPEN_PORTAL_ACCOUNT_MODAL" || data.type === "openPortalAccountModal") {
          setIsPortalModalOpen(true);
        } else if (data.type === "GET_CLIENT_CONTEXT") {
          sendClientContextToIframe();
        } else if (data.type === "EXECUTE_AGENT_ACTION" && data.instruction) {
          console.log("[useAgentBridge] Relaying action to native bridge:", data.instruction);
          try {
            const result = await withPortalConsent(() => executeAgentActionBridge(data.instruction));
            if (
              !result.success &&
              (result.errorCode === "AUTH_REQUIRED" || result.errorCode === "NO_CREDENTIALS")
            ) {
              pendingAuthActionRef.current = {
                requestId: data.requestId,
                instruction: data.instruction,
              };
              setIsPortalModalOpen(true);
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
        } else if (data.type === "REGISTER_LOCAL_WATCH_JOB" && data.payload) {
          console.log("[useAgentBridge] Registering local watch job:", data.payload);
          await registerLocalWatchJobInApp(data.payload);
        } else if (data.type === "CANCEL_LOCAL_WATCH_JOB" && data.id) {
          console.log("[useAgentBridge] Cancelling local watch job:", data.id);
          await cancelLocalWatchJobInApp(data.id);
        }
      } catch {}
    };

    const handleCustomPortalEvent = () => {
      setIsPortalModalOpen(true);
    };

    window.addEventListener("message", handleMessage);
    window.addEventListener("openPortalAccountModal", handleCustomPortalEvent);
    return () => {
      window.removeEventListener("message", handleMessage);
      window.removeEventListener("openPortalAccountModal", handleCustomPortalEvent);
    };
  }, [navigate, options, sendClientContextToIframe]);

  const handlePortalModalSuccess = useCallback(async () => {
    setIsPortalModalOpen(false);
    await sendClientContextToIframe(true);
    const pending = pendingAuthActionRef.current;
    if (pending) {
      pendingAuthActionRef.current = null;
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
  }, [postActionResultToIframe, sendClientContextToIframe]);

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

