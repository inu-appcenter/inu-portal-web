import { useMemo, useState, useEffect, useCallback } from "react";
import styled from "styled-components";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAgentBridge } from "@/hooks/useAgentBridge";
import { PortalAccountModal } from "@/components/mobile/agent/PortalAccountModal";
import useUserStore from "@/stores/useUserStore";
import { getValidAccessToken } from "@/apis/tokenInstance";
import { isMobileAppEnvironment } from "@/apis/mobileAgentBridge";
import { supportsMultiWebView } from "@/utils/appBridgeAdapter";
import { ROUTES } from "@/constants/routes";

const HANDOFF_STORAGE_KEY = "INTIP_AGENT_HANDOFF_V1";

export default function AgentPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roomId = searchParams.get("roomId") || "";

  const handleClose = useCallback(() => {
    if (supportsMultiWebView()) {
      navigate(-1);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    window.close();
    navigate(ROUTES.HOME, { replace: true });
  }, [navigate]);

  const {
    iframeRef,
    isPortalModalOpen,
    handlePortalModalSuccess,
    handlePortalModalClose,
    sendClientContextToIframe,
  } = useAgentBridge({ onClose: handleClose, closeOnInternalNavigate: false });

  const [authToken, setAuthToken] = useState<string>(() => {
    try {
      const fromStore = useUserStore.getState().tokenInfo?.accessToken;
      if (fromStore) return fromStore;
      const raw = localStorage.getItem("tokenInfo");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.accessToken) return parsed.accessToken;
      }
    } catch {}
    return (
      localStorage.getItem("accessToken") ||
      localStorage.getItem("token") ||
      sessionStorage.getItem("accessToken") ||
      ""
    );
  });

  useEffect(() => {
    getValidAccessToken().then((freshToken) => {
      if (freshToken && freshToken !== authToken) {
        setAuthToken(freshToken);
      }
    });
  }, [authToken]);

  const resolvedAgentUrl = useMemo(() => {
    let url = import.meta.env.VITE_AGENT_WEB_URL || "https://inu-agent.inuappcenter.kr";
    if (url.includes("localhost") && window.location.hostname && window.location.hostname !== "localhost") {
      url = url.replace("localhost", window.location.hostname);
    }
    return url;
  }, []);

  const appParam = isMobileAppEnvironment() ? "&isApp=true" : "";
  const roomParam = roomId ? `&roomId=${encodeURIComponent(roomId)}` : "";
  const iframeSrc = `${resolvedAgentUrl}?token=${encodeURIComponent(authToken)}&client=INTIP&mode=fullscreen${roomParam}${appParam}`;

  const handleIframeLoad = useCallback(() => {
    void sendClientContextToIframe();
    try {
      const raw = localStorage.getItem(HANDOFF_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const fresh = typeof parsed?.ts === "number" && Date.now() - parsed.ts < 30_000;
      const matchesRoom = !roomId || parsed?.roomId === roomId;
      if (fresh && matchesRoom) {
        localStorage.removeItem(HANDOFF_STORAGE_KEY);
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: "INTIP_HANDOFF_ROOM",
            roomId: parsed.roomId,
            room: parsed.room,
            draft: parsed.draft,
          },
          "*",
        );
      }
    } catch {
      // 무시
    }
  }, [iframeRef, roomId, sendClientContextToIframe]);

  return (
    <FullPageContainer>
      <IframeElement
        ref={iframeRef}
        src={iframeSrc}
        title="INU AI Campus Assistant"
        allow="clipboard-write; clipboard-read"
        onLoad={handleIframeLoad}
      />
      <PortalAccountModal
        isOpen={isPortalModalOpen}
        onClose={handlePortalModalClose}
        onSuccess={handlePortalModalSuccess}
      />
    </FullPageContainer>
  );
}

const FullPageContainer = styled.div`
  position: relative;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-base);
  overflow: hidden;
  padding-top: var(--native-safe-area-inset-top, env(safe-area-inset-top, 0px));
  padding-bottom: var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
  padding-left: var(--native-safe-area-inset-left, env(safe-area-inset-left, 0px));
  padding-right: var(--native-safe-area-inset-right, env(safe-area-inset-right, 0px));
  box-sizing: border-box;
`;

const IframeElement = styled.iframe`
  flex: 1;
  width: 100%;
  height: 100%;
  border: none;
`;

