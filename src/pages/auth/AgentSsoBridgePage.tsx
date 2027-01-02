import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getValidAccessToken } from "@/apis/tokenInstance";
import { mixpanelTrack } from "@/utils/mixpanel";

const RETURN_ORIGIN_KEY = "INTIP_AGENT_SSO_RETURN_ORIGIN";

function isAllowedAgentOrigin(rawOrigin: string | null): string | null {
  if (!rawOrigin) return null;
  try {
    const parsed = new URL(rawOrigin);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "inuappcenter.kr" ||
        parsed.hostname.endsWith(".inuappcenter.kr"))
    ) {
      return parsed.origin;
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return parsed.origin;
    }
    return null;
  } catch {
    return null;
  }
}

export default function AgentSsoBridgePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [statusMessage, setStatusMessage] = useState("INTIP 로그인 상태를 확인하고 있어요.");

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const paramOrigin = isAllowedAgentOrigin(searchParams.get("origin"));
      const storedOrigin = isAllowedAgentOrigin(
        sessionStorage.getItem(RETURN_ORIGIN_KEY)
      );
      const targetOrigin = paramOrigin || storedOrigin;

      if (!targetOrigin) {
        mixpanelTrack.agentBridgeFailed("SSO 브릿지 출처 검증 실패", {
          bridgeAction: "agentSsoBridge",
          stage: "환경_확인",
          errorCode: "DISALLOWED_ORIGIN",
        });
        setStatusMessage("허용되지 않은 요청 출처입니다. 창을 닫고 다시 시도해 주세요.");
        return;
      }

      sessionStorage.setItem(RETURN_ORIGIN_KEY, targetOrigin);

      const token = await getValidAccessToken();
      if (cancelled) return;

      if (token) {
        sessionStorage.removeItem(RETURN_ORIGIN_KEY);
        if (window.opener) {
          window.opener.postMessage(
            {
              type: "INTIP_SSO_TOKEN",
              token,
              accessToken: token,
            },
            targetOrigin
          );
          mixpanelTrack.agentEvent("SSO 브릿지 토큰 전달 완료", {
            출처_도메인: new URL(targetOrigin).hostname,
            오프너_존재_여부: true,
          });
          setStatusMessage("로그인 연결이 완료되었습니다. 창을 닫습니다.");
          window.close();
          return;
        }
        mixpanelTrack.agentEvent("SSO 브릿지 토큰 확인(오프너 없음)", {
          출처_도메인: new URL(targetOrigin).hostname,
          오프너_존재_여부: false,
        });
        setStatusMessage("토큰을 확인했습니다. 에이전트 창으로 돌아가 주세요.");
        return;
      }

      mixpanelTrack.agentEvent("SSO 브릿지 로그인 필요", {
        출처_도메인: new URL(targetOrigin).hostname,
      });
      setStatusMessage("INTIP 로그인이 필요합니다. 로그인 후 자동으로 연결됩니다.");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center px-6 text-center bg-[#F9FAFB] text-[#191F28]">
      <h1 className="text-lg font-bold mb-2">INTIP 계정 연결</h1>
      <p className="text-sm text-[#4E5968] mb-6 max-w-xs">{statusMessage}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => navigate("/login?redirect=/auth/agent-bridge")}
          className="px-4 py-2.5 rounded-xl bg-[#191F28] text-white text-sm font-semibold"
        >
          INTIP 로그인하기
        </button>
        <button
          type="button"
          onClick={() => window.close()}
          className="px-4 py-2.5 rounded-xl bg-[#F2F4F6] text-[#333D4B] text-sm font-semibold"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
