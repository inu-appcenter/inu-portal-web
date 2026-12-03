import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import BottomSheet from "@/components/common/BottomSheet";
import InputField from "@/components/common/InputField";
import OnboardingBottomCTA from "@/components/mobile/onboarding/OnboardingBottomCTA";
import PortalLookupIllustration from "@/components/mobile/onboarding/PortalLookupIllustration";
import {
  Subtitle,
  Title,
  TitleBlock,
} from "@/components/mobile/onboarding/onboardingText";
import {
  deletePortalAccount,
  fetchAcademicInfoFromApp,
  isMobileAppEnvironment,
  savePortalAccount,
} from "@/apis/mobileAgentBridge";
import { adaptAcademicInfoToStudentInfo } from "@/apis/portal";
import { secureStorage } from "@/utils/secureStorage";
import { typography } from "@/styles/typography";
import { isCredentialError } from "@/utils/portalCredential";
import {
  openPortalAccountSheet,
  settlePortalAccountSheet,
  setPortalAccountSheetHostMounted,
  usePortalAccountSheetStore,
  type PortalAccountSheetRequest,
} from "@/utils/portalAccountSheet";
import { usePortalSyncConsentStore } from "@/utils/portalSyncConsent";
import { openIntipAppOrStore } from "@/utils/appLauncher";

/** 포털 계정 등록 모달(Modal z-index 20000) 위, 포털 동의 시트(20010) 아래 */
const SHEET_Z_INDEX = 20005;

const DEFAULT_SUBTITLE =
  "인천대학교 포털 계정을 등록하면\n학적·LMS·도서관 기능을 바로 이용할 수 있어요.";

/**
 * 포털 계정 등록 바텀시트를 그리는 전역 호스트. RootLayout에 하나만 둔다.
 * 화면마다 모달을 따로 두지 않고 openPortalAccountSheet()로 연다.
 * 비밀번호는 입력 상태에만 들고 있고 로그·저장소에 남기지 않는다.
 */
export default function PortalAccountSheetHost() {
  const request = usePortalAccountSheetStore((s) => s.request);
  const consentRequestOpen = usePortalSyncConsentStore((s) => s.requestOpen);

  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const isAppEnv = isMobileAppEnvironment();

  useEffect(() => {
    setPortalAccountSheetHostMounted(true);
    return () => setPortalAccountSheetHostMounted(false);
  }, []);

  // 에이전트 iframe·네이티브가 window 이벤트로 등록을 요청해도 같은 시트가 열린다.
  useEffect(() => {
    const openHandler = () => {
      void openPortalAccountSheet();
    };
    window.addEventListener("openPortalAccountModal", openHandler);
    window.addEventListener("openLmsAccountModal", openHandler);
    window.addEventListener("openLibraryAccountModal", openHandler);
    return () => {
      window.removeEventListener("openPortalAccountModal", openHandler);
      window.removeEventListener("openLmsAccountModal", openHandler);
      window.removeEventListener("openLibraryAccountModal", openHandler);
    };
  }, []);

  // 요청이 끝나면(닫히면) 입력값을 비운다. 비밀번호는 어디에도 남지 않는다.
  useEffect(() => {
    if (!request) {
      setStudentId("");
      setPassword("");
      setError("");
      setSubmitting(false);
      submittingRef.current = false;
    }
  }, [request]);

  const submit = async () => {
    const req: PortalAccountSheetRequest | null =
      usePortalAccountSheetStore.getState().request;
    if (!req || submittingRef.current) return;

    const id = studentId.trim();
    // 비밀번호는 입력한 그대로 넘긴다(트림하지 않음).
    if (!id || !password) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const saveRes = await savePortalAccount(id, password);
      if (!saveRes.success) {
        // 동의 시트가 열렸다가 닫힌 경우(CONSENT_REQUIRED): 폼으로 돌아가되 빨간 에러는 띄우지 않는다.
        if (saveRes.errorCode !== "CONSENT_REQUIRED") {
          setError(
            saveRes.errorMessage ||
              "계정을 등록하지 못했어요. 잠시 후 다시 시도해주세요.",
          );
        }
        return;
      }

      const academicRes = await fetchAcademicInfoFromApp().catch(() => null);
      if (academicRes?.success && academicRes.data) {
        const student = adaptAcademicInfoToStudentInfo(academicRes.data);
        await secureStorage.setItem("portal_student_info", student);
        localStorage.setItem(
          "portal_info_last_updated",
          new Date().toISOString(),
        );
      } else {
        const message = academicRes?.errorMessage || "";
        if (isCredentialError(message)) {
          // 저장이 이전 계정을 이미 덮어썼으므로 이전 학적도 함께 지운다.
          await deletePortalAccount().catch(() => {});
          secureStorage.removeItem("portal_student_info");
          localStorage.removeItem("portal_info_last_updated");
          setError("학번 또는 비밀번호가 맞지 않아요. 다시 확인해주세요.");
          return;
        }
        // 일시적인 포털 문제로 학적 조회만 실패한 경우에도 계정은 연동된 것으로 처리한다.
        // 이전 계정의 학적 정보가 새 계정에 그대로 보이지 않게 캐시를 지운다.
        secureStorage.removeItem("portal_student_info");
        localStorage.removeItem("portal_info_last_updated");
      }

      // await 사이에 요청이 바뀌었거나 이미 끝났으면 결과를 버린다.
      if (usePortalAccountSheetStore.getState().request !== req) return;
      settlePortalAccountSheet(true);
    } catch {
      setError("계정을 등록하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // 동의 시트가 열리면 이 시트는 숨기되, 입력값과 마운트 상태는 유지한다.
  const open = Boolean(request) && !consentRequestOpen;

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        // 제출 중이거나 동의 시트 때문에 open이 꺼진 경우에는 요청을 끝내지 않는다.
        if (submittingRef.current) return;
        if (usePortalSyncConsentStore.getState().requestOpen) return;
        if (!usePortalAccountSheetStore.getState().request) return;
        settlePortalAccountSheet(false);
      }}
      handle="compact"
      zIndex={SHEET_Z_INDEX}
      repositionInputs={isAppEnv}
      dismissible={!submitting}
      closeOnBack={!submitting}
    >
      <SheetContent>
        {!isAppEnv ? (
          <>
            <TitleBlock>
              <Title>INTIP 앱에서 등록할 수 있어요</Title>
              <Subtitle>
                {
                  "포털 계정은 휴대폰의 보안 저장소에만 보관해서\n앱에서만 등록할 수 있어요."
                }
              </Subtitle>
            </TitleBlock>
            <PortalLookupIllustration />
            <OnboardingBottomCTA
              placement="inline"
              secondary={{
                label: "닫기",
                onClick: () => settlePortalAccountSheet(false),
              }}
              primary={{
                label: "앱에서 열기",
                onClick: () => openIntipAppOrStore("mypage/portal"),
              }}
            />
          </>
        ) : (
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <TitleBlock>
              <Title>
                {request?.relink ? "포털 계정 다시 등록" : "포털 계정 등록"}
              </Title>
              <Subtitle>{request?.description ?? DEFAULT_SUBTITLE}</Subtitle>
            </TitleBlock>
            <Fields>
              <InputField
                label="학번"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                placeholder="입력하세요"
                value={studentId}
                onChange={(v) => {
                  setStudentId(v.replace(/\D/g, ""));
                  setError("");
                }}
                disabled={submitting}
                error={Boolean(error)}
              />
              <InputField
                label="비밀번호"
                type="password"
                autoComplete="current-password"
                placeholder="입력하세요"
                value={password}
                onChange={(v) => {
                  setPassword(v);
                  setError("");
                }}
                disabled={submitting}
                error={Boolean(error)}
              />
              {error && <ErrorText>{error}</ErrorText>}
            </Fields>
            {/* 키보드 return 키로 제출되도록 하는 숨은 submit 버튼 (실제 버튼은 OnboardingBottomCTA의 type=button) */}
            <VisuallyHiddenSubmit type="submit" tabIndex={-1} aria-hidden="true" />
            <OnboardingBottomCTA
              placement="inline"
              caption={
                submitting
                  ? "포털에서 계정을 확인하고 있어요"
                  : "계정 정보는 기기에만 저장되며, 포털에 직접 요청합니다."
              }
              primary={{
                label: submitting ? "불러오는 중…" : "등록하기",
                onClick: () => void submit(),
                disabled: submitting || !studentId.trim() || !password,
              }}
            />
          </Form>
        )}
      </SheetContent>
    </BottomSheet>
  );
}

const SheetContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0 10px;
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
`;

const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const ErrorText = styled.p`
  ${typography.caption1}
  margin: 0;
  padding: 0 4px;
  color: var(--text-error);
  word-break: keep-all;
`;

const VisuallyHiddenSubmit = styled.button`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;
