import React, { useEffect, useState } from "react";
import styled from "styled-components";
import InputField from "@/components/common/InputField";
import CapsuleButton from "@/components/common/CapsuleButton";
import {
  savePortalAccount,
  deletePortalAccount,
  fetchAcademicInfoFromApp,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import { secureStorage } from "@/utils/secureStorage";
import { secureStorageLabel } from "@/utils/secureStorageLabel";
import { adaptAcademicInfoToStudentInfo } from "@/apis/portal";
import { mixpanelTrack } from "@/utils/mixpanel";
import { typography } from "@/styles/typography";
import type { StudentInfo } from "@/types/portal";

export interface PortalAccountFormProps {
  mode?: "page" | "modal";
  onSuccess?: (studentInfo?: StudentInfo) => void;
  onCancel?: () => void;
  onSubmittingChange?: (submitting: boolean) => void;
  isRelink?: boolean;
}

type SubmittingStep = "idle" | "saving" | "verifying";

export default function PortalAccountForm({
  mode = "page",
  onSuccess,
  onCancel,
  onSubmittingChange,
  isRelink = false,
}: PortalAccountFormProps) {
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submittingStep, setSubmittingStep] = useState<SubmittingStep>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const isSubmitting = submittingStep !== "idle";
  const isFormValid =
    studentId.trim().length > 0 && password.trim().length > 0;

  useEffect(() => {
    onSubmittingChange?.(isSubmitting);
  }, [isSubmitting, onSubmittingChange]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId.trim() || !password.trim()) {
      setErrorMessage("학번과 비밀번호를 모두 입력해 주세요.");
      return;
    }

    const startedAt = Date.now();
    const isAppEnv = isMobileAppEnvironment();
    mixpanelTrack.portalAccountLinkStarted({
      mode,
      isRelink,
      isAppEnv,
    });

    if (!isAppEnv) {
      mixpanelTrack.portalAccountLinkFailed({
        mode,
        isRelink,
        stage: "env_check",
        errorCode: "WEB_NOT_SUPPORTED",
        durationMs: Date.now() - startedAt,
      });
      setErrorMessage("포털 계정 연결은 INTIP 모바일 앱에서만 이용할 수 있어요.");
      return;
    }

    setSubmittingStep("saving");
    setErrorMessage("");

    try {
      const saveRes = await savePortalAccount(studentId.trim(), password.trim());
      if (!saveRes.success) {
        mixpanelTrack.portalAccountLinkFailed({
          mode,
          isRelink,
          stage: "save_account",
          errorCode: saveRes.errorCode || "SAVE_FAILED",
          errorMessage: saveRes.errorMessage,
          durationMs: Date.now() - startedAt,
        });
        if (saveRes.errorCode === "CONSENT_REQUIRED") {
          setErrorMessage("");
        } else {
          setErrorMessage(saveRes.errorMessage || "계정 연결에 실패했어요.");
        }
        return;
      }

      setSubmittingStep("verifying");

      // 학적 정보를 조회하여 유효성 확인 및 캐싱
      const academicRes = await fetchAcademicInfoFromApp().catch(() => null);
      let parsedStudent: StudentInfo | undefined;

      if (academicRes?.success && academicRes.data) {
        parsedStudent = adaptAcademicInfoToStudentInfo(academicRes.data);
        await secureStorage.setItem("portal_student_info", parsedStudent);
        localStorage.setItem("portal_info_last_updated", new Date().toISOString());
      } else if (academicRes && !academicRes.success) {
        const errText = academicRes.errorMessage || "";
        const isCredError =
          errText.includes("비밀번호") ||
          errText.includes("아이디") ||
          errText.includes("틀렸습니다") ||
          errText.includes("휴면");
        if (isCredError) {
          await deletePortalAccount().catch(() => {});
          mixpanelTrack.portalAccountLinkFailed({
            mode,
            isRelink,
            stage: "verify_academic",
            errorCode: "INVALID_CREDENTIALS",
            errorMessage: errText,
            durationMs: Date.now() - startedAt,
          });
          setErrorMessage("학번 또는 비밀번호가 맞지 않아요. 다시 확인해 주세요.");
          return;
        }
      }

      mixpanelTrack.portalAccountLinkSucceeded({
        mode,
        isRelink,
        verifiedAcademic: Boolean(parsedStudent),
        academicErrorCode:
          academicRes && !academicRes.success
            ? academicRes.errorCode || "BRIDGE_FAILED"
            : undefined,
        durationMs: Date.now() - startedAt,
      });

      onSuccess?.(parsedStudent);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "연결 중 오류가 발생했어요.";
      mixpanelTrack.portalAccountLinkFailed({
        mode,
        isRelink,
        stage: "unknown",
        errorCode: "UNEXPECTED_ERROR",
        errorMessage: message,
        durationMs: Date.now() - startedAt,
      });
      setErrorMessage(message);
    } finally {
      setSubmittingStep("idle");
    }
  };

  const submitLabel =
    submittingStep === "saving"
      ? "보안 저장소에 저장하고 있어요"
      : submittingStep === "verifying"
        ? "학교 포털에서 학적을 확인하고 있어요"
        : isRelink
          ? "포털 계정 다시 연결하기"
          : "포털 계정 연결하기";

  return (
    <FormContainer onSubmit={handleSubmit} $mode={mode}>
      <InputsSection>
        <InputField
          label="포털 학번"
          type="text"
          autoComplete="username"
          placeholder="학번을 입력해 주세요"
          value={studentId}
          onChange={(val) => setStudentId(val)}
          disabled={isSubmitting}
        />

        <PasswordFieldWrap>
          <InputField
            label="포털 비밀번호"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="비밀번호를 입력해 주세요"
            value={password}
            onChange={(val) => setPassword(val)}
            disabled={isSubmitting}
          />
          <PasswordToggleButton
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={isSubmitting}
            aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
          >
            {showPassword ? "숨기기" : "보기"}
          </PasswordToggleButton>
        </PasswordFieldWrap>
      </InputsSection>

      <SecurityInfoNotice>
        학번과 비밀번호는 {secureStorageLabel()}에만 보관하고 외부 서버로 보내지 않아요.
      </SecurityInfoNotice>

      {errorMessage && (
        <ErrorNotice role="alert">{errorMessage}</ErrorNotice>
      )}

      <ActionsSection>
        <CapsuleButton
          type="submit"
          variant="primary"
          fullWidth
          loading={isSubmitting}
          disabled={!isFormValid || isSubmitting}
        >
          {submitLabel}
        </CapsuleButton>

        {onCancel && (
          <CancelButton type="button" onClick={onCancel} disabled={isSubmitting}>
            취소
          </CancelButton>
        )}
      </ActionsSection>
    </FormContainer>
  );
}

const FormContainer = styled.form<{ $mode: "page" | "modal" }>`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${({ $mode }) => ($mode === "modal" ? "12px" : "16px")};
`;

const InputsSection = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const PasswordFieldWrap = styled.div`
  position: relative;
  width: 100%;

  input {
    padding-right: 52px;
  }
`;

const PasswordToggleButton = styled.button`
  position: absolute;
  right: 8px;
  bottom: 6px;
  min-width: 44px;
  min-height: 44px;
  padding: 0 8px;
  border: none;
  background: transparent;
  ${typography.label3}
  color: var(--text-tertiary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s ease;

  &:hover:not(:disabled) {
    color: var(--text-secondary);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const SecurityInfoNotice = styled.p`
  margin: 0;
  padding: 12px 16px;
  background: var(--bg-muted);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  ${typography.caption1}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const ErrorNotice = styled.div`
  ${typography.body2}
  color: var(--text-error);
  background: var(--bg-error);
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-error-subtle);
  word-break: keep-all;
`;

const ActionsSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 4px;
`;

const CancelButton = styled.button`
  background: none;
  border: none;
  ${typography.label2}
  color: var(--text-tertiary);
  cursor: pointer;
  min-height: 44px;
  padding: 8px 0;
  transition: color 0.15s ease;

  &:hover:not(:disabled) {
    color: var(--text-secondary);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
