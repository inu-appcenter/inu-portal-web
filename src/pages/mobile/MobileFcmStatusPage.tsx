import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { useEffect, useState } from "react";
import { useHeader } from "@/context/HeaderContext";
import { mixpanelTrack } from "@/utils/mixpanel";

interface FcmLog {
  status: "success" | "fail";
  timestamp: string;
  token?: string;
  error?: string;
}

export default function MobileFcmStatusPage() {
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [fcmLog, setFcmLog] = useState<FcmLog | null>(null);

  useHeader({
    title: "알림 수신 진단",
    subHeader: null,
    hasback: true,
  });

  useEffect(() => {
    const token = localStorage.getItem("fcmToken");
    const logStr = localStorage.getItem("fcmSendLog");

    setFcmToken(token);
    if (logStr) {
      try {
        const parsed = JSON.parse(logStr) as FcmLog;
        setFcmLog(parsed);
        mixpanelTrack.nativeUtilEvent("FCM 진단 화면 조회", {
          토큰_존재_여부: Boolean(token),
          최근_전송_상태: parsed.status === "success" ? "성공" : "실패",
        });
      } catch (e) {
        mixpanelTrack.nativeUtilFailed("FCM 로그 파싱 실패", {
          bridgeAction: "parseFcmSendLog",
          stage: "응답_파싱",
          errorMessage: e,
        });
        console.error("FCM 로그 파싱 실패", e);
      }
    } else {
      mixpanelTrack.nativeUtilEvent("FCM 진단 화면 조회", {
        토큰_존재_여부: Boolean(token),
        최근_전송_상태: "기록_없음",
      });
    }
  }, []);

  const handleCopyToken = () => {
    if (fcmToken) {
      navigator.clipboard.writeText(fcmToken);
      mixpanelTrack.nativeUtilEvent("FCM 토큰 복사 클릭", {});
      void showAlert("FCM 토큰이 복사되었어요.");
    }
  };

  return (
    <Container>
      <Section>
        <Label>현재 발급된 FCM 토큰</Label>
        <TokenWrapper>
          <TokenValue>{fcmToken || "발급된 토큰이 없습니다."}</TokenValue>
          {fcmToken && <CopyButton onClick={handleCopyToken}>복사</CopyButton>}
        </TokenWrapper>
      </Section>

      <Section>
        <Label>최근 전송 결과</Label>
        <StatusBox $status={fcmLog?.status}>
          {fcmLog ? (
            <>
              <StatusRow>
                <span>상태:</span>
                <StatusText $status={fcmLog.status}>
                  {fcmLog.status === "success" ? "성공" : "실패"}
                </StatusText>
              </StatusRow>
              <StatusRow>
                <span>시간:</span>
                <span>{fcmLog.timestamp}</span>
              </StatusRow>
              {fcmLog.error && (
                <StatusRow
                  style={{
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: "4px",
                  }}
                >
                  <span>에러 내용:</span>
                  <ErrorText>{fcmLog.error}</ErrorText>
                </StatusRow>
              )}
            </>
          ) : (
            "전송 기록이 없습니다."
          )}
        </StatusBox>
      </Section>

      <InfoBox>
        <p>※ INTIP 모바일 앱에서만 작동하는 페이지입니다.</p>
        <p>
          ※ 앱을 완전히 종료 후 다시 실행하면 토큰 전송이 다시 시도됩니다.(단,
          24시간 이내에 전송을 성공한 적이 없어야 합니다.)
        </p>
        <p>
          ※ 네이티브 앱에서 토큰을 전달받지 못하면 '발급된 토큰이 없습니다'로
          표시됩니다.
        </p>
        <p>
          ※ '발급된 토큰이 없습니다' 또는 최근 전송 결과가 실패인 경우 앱을
          완전히 껐다가 켜보시고, 계속된다면 앱을 삭제 후 다시 설치해주세요.
        </p>
      </InfoBox>
    </Container>
  );
}

const Container = styled.div`
  padding: 20px 20px ${PAGE_BOTTOM_SAFE_PADDING};
  //background-color: var(--bg-subtle);
  min-height: calc(100vh - 100px);
`;

const Section = styled.div`
  margin-bottom: 24px;
  background: var(--bg-base);
  padding: 16px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
`;

const Label = styled.div`
  font-size: 14px;
  color: var(--gray-600);
  margin-bottom: 12px;
  font-weight: 600;
`;

const TokenWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TokenValue = styled.div`
  background: var(--bg-muted);
  padding: 12px;
  border-radius: 8px;
  font-size: 12px;
  word-break: break-all;
  line-height: 1.5;
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
`;

const CopyButton = styled.button`
  align-self: flex-end;
  background: rgb(59, 91, 219);
  color: var(--text-inverse);
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  &:active {
    opacity: 0.8;
  }
`;

const StatusBox = styled.div<{ $status?: "success" | "fail" }>`
  font-size: 14px;
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const StatusRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const StatusText = styled.span<{ $status?: "success" | "fail" }>`
  font-weight: 700;
  color: ${(props) => (props.$status === "success" ? "var(--text-success)" : "var(--text-error)")};
`;

const ErrorText = styled.div`
  background: var(--bg-error);
  color: var(--text-error);
  padding: 8px;
  border-radius: 6px;
  font-size: 12px;
  width: 100%;
  box-sizing: border-box;
`;

const InfoBox = styled.div`
  margin-top: 32px;
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.6;
  p {
    margin: 4px 0;
  }
`;
