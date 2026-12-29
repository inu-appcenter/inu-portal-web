import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { isMobileAppEnvironment, requestFreshmanAuth } from "@/apis/mobileAgentBridge";
import { freshmanLogin } from "@/apis/members";
import useUserStore from "@/stores/useUserStore";
import { ROUTES } from "@/constants/routes";
import InputField from "@/components/common/InputField";
import { getAcademicYear } from "@/utils/academicYear";
import { mixpanelTrack } from "@/utils/mixpanel";

interface FreshmanAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function FreshmanAuthModal({
  isOpen,
  onClose,
}: FreshmanAuthModalProps) {
  const navigate = useNavigate();
  const { setTokenInfo } = useUserStore();

  const [examNo, setExamNo] = useState("");
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const openedAtRef = useRef<number>(Date.now());
  const attemptCountRef = useRef<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    openedAtRef.current = Date.now();
    attemptCountRef.current = 0;
    mixpanelTrack.freshmanLoginOpened({
      isAppEnv: isMobileAppEnvironment(),
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    mixpanelTrack.freshmanLoginClosed({
      hadError: Boolean(errorMessage),
      attemptCount: attemptCountRef.current,
      isLoading: loading,
      timeOnModalMs: Date.now() - openedAtRef.current,
    });
    onClose();
  };

  const isFormValid =
    examNo.trim().length >= 4 &&
    name.trim().length >= 2 &&
    birthDate.trim().length === 8;

  const handleAuth = async () => {
    if (!isFormValid || loading) return;

    setErrorMessage("");
    const totalStartedAt = Date.now();
    attemptCountRef.current += 1;
    const attemptCount = attemptCountRef.current;
    const isAppEnv = isMobileAppEnvironment();

    mixpanelTrack.freshmanLoginStarted({
      isAppEnv,
      attemptCount,
      examNoLength: examNo.trim().length,
      nameLength: name.trim().length,
    });

    // PC 웹 / 모바일 브라우저 환경 차단
    if (!isAppEnv) {
      mixpanelTrack.freshmanLoginFailed({
        stage: "env_check",
        attemptCount,
        errorCode: "WEB_NOT_SUPPORTED",
        totalDurationMs: Date.now() - totalStartedAt,
      });
      setErrorMessage(
        "신입생 로그인은 인팁 모바일 앱에서만 지원해요. 인팁 앱을 설치한 뒤 다시 시도해주세요.",
      );
      return;
    }

    let currentStage: "app_bridge" | "server_api" = "app_bridge";
    let bridgeDurationMs: number | undefined;
    let serverStartedAt: number | undefined;
    let hasAppCheckToken: boolean | undefined;
    let hasDept: boolean | undefined;

    try {
      setLoading(true);

      // 1. 네이티브 웹뷰 스크레이퍼로 신입생 전산망 인증
      const scraperRes = await requestFreshmanAuth(
        examNo.trim(),
        name.trim(),
        birthDate.trim(),
      );
      bridgeDurationMs = Date.now() - totalStartedAt;

      if (!scraperRes.success || !scraperRes.data) {
        mixpanelTrack.freshmanLoginFailed({
          stage: "app_bridge",
          attemptCount,
          errorCode: scraperRes.errorCode || "BRIDGE_FAILED",
          errorMessage: scraperRes.errorMessage,
          bridgeDurationMs,
          totalDurationMs: bridgeDurationMs,
        });
        setErrorMessage(
          scraperRes.errorMessage ||
            "신입생 전산망 확인에 실패했어요. 입력 정보를 다시 확인해주세요.",
        );
        setLoading(false);
        return;
      }

      hasDept = Boolean(scraperRes.data.deptNm);
      hasAppCheckToken = Boolean(scraperRes.data.appCheckToken);
      mixpanelTrack.freshmanLoginBridgeSucceeded({
        attemptCount,
        bridgeDurationMs,
        hasDept,
        hasAppCheckToken,
        userGbn: scraperRes.data.userGbn || undefined,
      });

      // 2. 백엔드 신입생 로그인 및 JWT 발급 (App Check 토큰 포함)
      currentStage = "server_api";
      serverStartedAt = Date.now();
      const loginRes = await freshmanLogin(
        {
          examNo: examNo.trim(),
          name: name.trim(),
          birthDate: birthDate.trim(),
          deptNm: scraperRes.data.deptNm,
        },
        scraperRes.data.appCheckToken,
      );
      const serverDurationMs = Date.now() - serverStartedAt;
      const totalDurationMs = Date.now() - totalStartedAt;
      const isNewMember = loginRes.data.isNewMember ?? null;

      mixpanelTrack.freshmanLoginSucceeded({
        attemptCount,
        bridgeDurationMs,
        serverDurationMs,
        totalDurationMs,
        hasDept,
        hasAppCheckToken,
        isNewMember,
      });
      if (isNewMember === true) {
        mixpanelTrack.signUp({ method: "freshman" });
      }

      // 3. 토큰 보관 후 홈으로 이동 (온보딩이 필요한 신입생은 RootLayout이 /onboarding으로 보낸다)
      setTokenInfo(loginRes.data);
      onClose();
      navigate(ROUTES.HOME, { replace: true });
    } catch (err: unknown) {
      const errObj =
        typeof err === "object" && err !== null
          ? (err as {
              response?: {
                status?: number;
                data?: { code?: string; msg?: string; message?: string };
              };
              code?: string;
              message?: string;
            })
          : {};
      const status = errObj.response?.status;
      const axiosCode = errObj.code;
      const serverCode = errObj.response?.data?.code;
      const serverMsg =
        errObj.response?.data?.msg || errObj.response?.data?.message || "";
      const errorCode =
        serverCode ||
        (status === 429
          ? "RATE_LIMITED"
          : status === 403
            ? "ACCOUNT_EXPIRED"
            : status === 401
              ? "APP_CHECK_OR_AUTH_FAILED"
              : status
                ? `HTTP_${status}`
                : axiosCode || "NETWORK_OR_UNKNOWN");

      mixpanelTrack.freshmanLoginFailed({
        stage: currentStage,
        attemptCount,
        errorCode,
        httpStatus: status,
        axiosCode,
        errorMessage: serverMsg || errObj.message,
        hasAppCheckToken,
        hasDept,
        bridgeDurationMs,
        serverDurationMs: serverStartedAt
          ? Date.now() - serverStartedAt
          : undefined,
        totalDurationMs: Date.now() - totalStartedAt,
      });

      if (status === 429) {
        setErrorMessage(
          serverMsg || "요청이 너무 많아요. 잠시 후 다시 시도해주세요.",
        );
      } else if (status === 403) {
        setErrorMessage(
          serverMsg ||
            "신입생 임시 계정 유효기간이 만료되었어요. 정규 학번으로 포털 로그인해 주세요.",
        );
      } else if (status === 401) {
        setErrorMessage(
          serverMsg ||
            "앱 무결성 검증에 실패했거나 신입생 본인인증 정보가 일치하지 않아요.",
        );
      } else {
        setErrorMessage(
          serverMsg ||
            "신입생 인증 중 문제가 발생했어요. 잠시 후 다시 시도해주세요.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Overlay onClick={handleClose}>
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <Header>
          <Title>신입생 외부 로그인</Title>
          <CloseButton onClick={handleClose} aria-label="닫기">
            ✕
          </CloseButton>
        </Header>

        <Description>
          {`아직 포털 계정이 발급되지 않은 ${getAcademicYear()}학년도 신입생은 수험번호와 생년월일로 미리 서비스를 이용할 수 있어요.`}
        </Description>

        <FormSection>
          <InputField
            label="수험번호"
            type="text"
            inputMode="numeric"
            placeholder="수험번호 입력"
            value={examNo}
            onChange={setExamNo}
            disabled={loading}
          />
          <InputField
            label="성명"
            type="text"
            placeholder="성명 입력"
            value={name}
            onChange={setName}
            disabled={loading}
          />
          <InputField
            label="생년월일 (8자리)"
            type="text"
            inputMode="numeric"
            placeholder="예: 20070101"
            value={birthDate}
            onChange={(val) => setBirthDate(val.replace(/\D/g, "").slice(0, 8))}
            disabled={loading}
          />
        </FormSection>

        {errorMessage && <ErrorMessage>{errorMessage}</ErrorMessage>}

        <ActionSection>
          <SubmitButton
            type="button"
            onClick={handleAuth}
            disabled={!isFormValid || loading}
          >
            {loading ? "인증 확인 중..." : "인증하고 시작하기"}
          </SubmitButton>
        </ActionSection>
      </ModalContainer>
    </Overlay>
  );
}

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.2s ease-out;

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
`;

const ModalContainer = styled.div`
  width: 100%;
  max-width: 480px;
  background-color: var(--bg-surface, #ffffff);
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  padding: 24px 20px calc(24px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  box-sizing: border-box;
  animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes slideUp {
    from {
      transform: translateY(100%);
    }
    to {
      transform: translateY(0);
    }
  }
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary, #191f28);
  letter-spacing: -0.3px;
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  font-size: 20px;
  color: var(--text-caption, #8b95a1);
  cursor: pointer;
  padding: 4px;
`;

const Description = styled.p`
  margin: 0 0 20px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-secondary, #4e5968);
`;

const FormSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const ErrorMessage = styled.p`
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.4;
  color: var(--status-error, #f04452);
`;

const ActionSection = styled.div`
  margin-top: 24px;
`;

const SubmitButton = styled.button`
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 14px;
  background-color: var(--brand-primary, #3182f6);
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s ease, transform 0.1s ease;

  &:active {
    transform: scale(0.98);
  }

  &:disabled {
    background-color: var(--bg-disabled, #e5e8eb);
    color: var(--text-disabled, #8b95a1);
    cursor: not-allowed;
    transform: none;
  }
`;
