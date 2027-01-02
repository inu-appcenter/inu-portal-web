import { useState, useEffect, useCallback, useRef } from "react";
import styled, { keyframes } from "styled-components";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import {
  checkPortalAccountLinked,
  deletePortalAccount,
  fetchAcademicInfoFromApp,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import type { StudentInfo } from "@/types/portal";
import { secureStorage } from "@/utils/secureStorage";
import { adaptAcademicInfoToStudentInfo } from "@/apis/portal";
import { ROUTES } from "@/constants/routes";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { typography } from "@/styles/typography";
import CapsuleButton from "@/components/common/CapsuleButton";
import Icon from "@/components/common/Icon";
import Modal from "@/components/common/Modal";
import Skeleton from "@/components/common/Skeleton";
import PortalAccountForm from "@/components/common/PortalAccountForm";
import BottomSheet from "@/components/common/BottomSheet";
import PortalSyncTermDetail from "@/components/common/PortalSyncTermDetail";
import WizardBottomCTA from "@/components/mobile/timetable/wizard/ui/WizardBottomCTA";
import {
  getPortalSyncTerm,
  type PortalSyncTermKey,
} from "@/constants/portalSyncTerms";
import {
  clearPortalSyncConsent,
  requestPortalSyncConsent,
  setAiChatScrapingConsent,
  usePortalSyncConsentStore,
} from "@/utils/portalSyncConsent";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { secureStorageLabel } from "@/utils/secureStorageLabel";
import {
  classifyBridgeFailureStage,
  mixpanelTrack,
} from "@/utils/mixpanel";

/** 연결 해제 시 함께 지우는, 포털에서 불러와 이 휴대폰에 둔 정보 */
const PORTAL_CACHE_KEYS = [
  "portal_student_info",
  "portal_info_last_updated",
  "portal_dormitory_student_info",
  "portal_dormitory_student_info_last_updated",
  "portal_dormitory_last_updated",
  "portal_lab_academic_report",
  "portal_lab_timetable_list",
  "portal_lab_timetable_last_updated",
];

const formatAgreedDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : `${date.getFullYear()}.${date.getMonth() + 1}.${date.getDate()}`;
};

export default function MobilePortalAccountPage() {
  const navigate = useNavigate();
  const { userInfo } = useUserStore();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLinked, setIsLinked] = useState<boolean>(false);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(null);
  const [isRelinkMode, setIsRelinkMode] = useState<boolean>(false);
  const [isRefreshingInfo, setIsRefreshingInfo] = useState<boolean>(false);
  const [isUnlinking, setIsUnlinking] = useState<boolean>(false);

  // 모달 및 토스트 상태
  const [isUnlinkModalOpen, setIsUnlinkModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 동의 상세 시트
  const [termSheetKey, setTermSheetKey] = useState<PortalSyncTermKey | null>(null);
  const consent = usePortalSyncConsentStore((s) => s.consent);

  useHeader({
    title: "포털 계정 관리",
    subHeader: null,
    hasback: true,
    pageBgColor: "var(--bg-subtle)",
  });

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const savedInfo = await secureStorage.getItem<StudentInfo>("portal_student_info");
      if (savedInfo) {
        setStudentInfo(savedInfo);
      }

      if (isMobileAppEnvironment()) {
        const linked = await checkPortalAccountLinked().catch(() => false);
        setIsLinked(linked);
        if (linked && !savedInfo) {
          const academicRes = await fetchAcademicInfoFromApp().catch(() => null);
          if (academicRes?.success && academicRes.data) {
            const student = adaptAcademicInfoToStudentInfo(academicRes.data);
            setStudentInfo(student);
            void secureStorage.setItem("portal_student_info", student);
            localStorage.setItem("portal_info_last_updated", new Date().toISOString());
          }
        }
      } else {
        setIsLinked(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleRefreshStudentInfo = async () => {
    if (isRefreshingInfo || !isMobileAppEnvironment()) return;
    setIsRefreshingInfo(true);
    const startedAt = Date.now();
    try {
      const academicRes = await fetchAcademicInfoFromApp().catch((err: unknown) => ({
        success: false as const,
        data: undefined,
        errorCode: "BRIDGE_EXCEPTION",
        errorMessage: err instanceof Error ? err.message : String(err),
      }));
      const durationMs = Date.now() - startedAt;
      if (academicRes?.success && academicRes.data) {
        const student = adaptAcademicInfoToStudentInfo(academicRes.data);
        setStudentInfo(student);
        await secureStorage.setItem("portal_student_info", student);
        localStorage.setItem("portal_info_last_updated", new Date().toISOString());
        mixpanelTrack.portalScrapingEvent("학적 정보 재조회 성공", {
          소요_시간_ms: durationMs,
          학과_존재_여부: Boolean(student.departmentName),
          학적상태_존재_여부: Boolean(student.enrollmentStatusName),
        });
        showToast("학적 정보를 불러왔어요");
      } else {
        mixpanelTrack.portalScrapingFailed("학적 정보 재조회 실패", {
          bridgeAction: "fetchAcademicInfo",
          stage: classifyBridgeFailureStage(
            academicRes?.errorCode,
            academicRes?.errorMessage,
          ),
          errorCode: academicRes?.errorCode,
          errorMessage: academicRes?.errorMessage,
          durationMs,
          isBridgeAvailable: true,
        });
        showToast(
          academicRes?.errorMessage ||
            "학적 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
        );
      }
    } finally {
      setIsRefreshingInfo(false);
    }
  };

  const handleRegisterSuccess = (student?: StudentInfo) => {
    const wasRelink = isRelinkMode;
    if (student) {
      setStudentInfo(student);
    }
    setIsLinked(true);
    setIsRelinkMode(false);
    showToast(
      wasRelink ? "포털 계정을 다시 연결했어요" : "포털 계정을 연결했어요",
    );
  };

  const handleUnlink = async () => {
    if (isUnlinking) return;
    setIsUnlinkModalOpen(false);
    setIsUnlinking(true);

    const startedAt = Date.now();
    try {
      if (isMobileAppEnvironment()) {
        const res = await deletePortalAccount().catch((err: unknown) => ({
          success: false,
          errorCode: "BRIDGE_EXCEPTION",
          errorMessage:
            err instanceof Error
              ? err.message
              : "연결 해제에 실패했어요. 다시 시도해 주세요.",
        }));
        if (!res.success) {
          mixpanelTrack.portalAccountDeleted(false, {
            stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
            errorCode: res.errorCode,
            errorMessage: res.errorMessage,
            durationMs: Date.now() - startedAt,
            isBridgeAvailable: true,
          });
          showToast(
            res.errorMessage ||
              "연결 해제에 실패했어요. 다시 시도해 주세요.",
          );
          return;
        }
      }

      PORTAL_CACHE_KEYS.forEach((key) => {
        secureStorage.removeItem(key);
        localStorage.removeItem(key);
      });
      // 연결을 해제하면 동의도 철회한 것으로 보고, 다시 연결할 때 새로 받는다.
      clearPortalSyncConsent();
      setStudentInfo(null);
      setIsLinked(false);
      setIsRelinkMode(false);
      mixpanelTrack.portalAccountDeleted(true, {
        durationMs: Date.now() - startedAt,
        isBridgeAvailable: isMobileAppEnvironment(),
      });
      showToast("포털 계정 연결을 해제했어요");
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "연결 해제 중 오류가 발생했어요.";
      mixpanelTrack.portalAccountDeleted(false, {
        stage: "알_수_없음",
        errorMessage: message,
        durationMs: Date.now() - startedAt,
      });
      showToast(message);
    } finally {
      setIsUnlinking(false);
    }
  };

  const handleToggleAiChatConsent = async () => {
    if (!consent) {
      const agreed = await requestPortalSyncConsent();
      if (agreed) {
        showToast("포털 정보 불러오기 동의를 완료했어요");
      }
      return;
    }

    const next = !consent.aiChatAgreedAt;
    setAiChatScrapingConsent(next);
    mixpanelTrack.portalScrapingEvent("AI 채팅 활용 동의 변경", {
      동의_여부: next,
    });
    showToast(
      next
        ? "AI 채팅 정보 활용에 동의했어요"
        : "AI 채팅 정보 활용 동의를 철회했어요",
    );
  };

  const aiChatAgreed = Boolean(consent?.aiChatAgreedAt);

  return (
    <PageWrapper>
      {toastMessage && (
        <ToastBanner role="status" aria-live="polite">
          <span>{toastMessage}</span>
        </ToastBanner>
      )}

      {isLoading ? (
        <ContentContainer>
          <Skeleton width="100%" height="180px" style={{ borderRadius: "var(--radius-xl)" }} />
          <Skeleton width="100%" height="240px" style={{ borderRadius: "var(--radius-xl)" }} />
        </ContentContainer>
      ) : !isMobileAppEnvironment() ? (
        /* 0. 모바일 앱 환경 아닐 때 안내 화면 */
        <ContentContainer>
          <SurfaceCard>
            <GuideHeader>
              <HeadlineTitle>INTIP 앱에서 연결할 수 있어요</HeadlineTitle>
              <HeadlineSubtitle>
                포털 계정 연결은 기기 보안 저장소를 사용하므로 INTIP 모바일 앱에서만 이용할 수 있어요.
              </HeadlineSubtitle>
            </GuideHeader>

            <DividerLine />

            <FeatureListSection>
              <FeatureListTitle>연결하면 이용할 수 있는 기능</FeatureListTitle>
              <FeatureList>
                <FeatureItem>기본 학적 정보 조회</FeatureItem>
                <FeatureItem>이러닝(LMS) 과제 마감 알림과 강좌 확인</FeatureItem>
                <FeatureItem>학산도서관 열람실 좌석 배정 및 스터디룸 예약</FeatureItem>
              </FeatureList>
            </FeatureListSection>

            <CapsuleButton
              variant="primary"
              fullWidth
              onClick={() => openIntipAppOrStore("mypage/portal")}
            >
              INTIP 앱 열기
            </CapsuleButton>
          </SurfaceCard>
        </ContentContainer>
      ) : isLinked && !isRelinkMode ? (
        /* 1. 연결 완료 상태 화면 */
        <ContentContainer>
          <SurfaceCard>
            <StatusRow>
              <StatusIndicator>
                <StatusDot aria-hidden="true" />
                <span>연결됨</span>
              </StatusIndicator>
              <SecurityTag>{secureStorageLabel()} 보관</SecurityTag>
            </StatusRow>

            <UserInfoSection>
              <UserName>
                {studentInfo?.koreanName || userInfo.nickname || "학우"}님의 포털 계정
              </UserName>

              {studentInfo ? (
                <InfoList>
                  <InfoRow>
                    <InfoLabel>학번</InfoLabel>
                    <InfoValue $tabular>
                      {studentInfo.studentId || "확인되지 않음"}
                    </InfoValue>
                  </InfoRow>
                  {studentInfo.departmentName && (
                    <InfoRow>
                      <InfoLabel>학과</InfoLabel>
                      <InfoValue>{studentInfo.departmentName}</InfoValue>
                    </InfoRow>
                  )}
                  {studentInfo.enrollmentStatusName && (
                    <InfoRow>
                      <InfoLabel>학적 상태</InfoLabel>
                      <InfoValue>{studentInfo.enrollmentStatusName}</InfoValue>
                    </InfoRow>
                  )}
                </InfoList>
              ) : (
                <MissingInfoBox>
                  <MissingInfoText>학적 정보를 불러오지 못했어요</MissingInfoText>
                  <RetryButton
                    type="button"
                    onClick={() => void handleRefreshStudentInfo()}
                    disabled={isRefreshingInfo}
                  >
                    {isRefreshingInfo ? "불러오는 중" : "다시 불러오기"}
                  </RetryButton>
                </MissingInfoBox>
              )}
            </UserInfoSection>

            <ActionButtonsRow>
              <SecondaryButton
                type="button"
                onClick={() => setIsRelinkMode(true)}
                disabled={isUnlinking}
              >
                계정 다시 연결
              </SecondaryButton>
              <DangerButton
                type="button"
                onClick={() => setIsUnlinkModalOpen(true)}
                disabled={isUnlinking}
              >
                {isUnlinking ? "해제하는 중" : "연결 해제"}
              </DangerButton>
            </ActionButtonsRow>
          </SurfaceCard>

          <SectionHeader>
            <SectionTitle>연결된 서비스</SectionTitle>
          </SectionHeader>

          <ListCard>
            <ListRowButton
              type="button"
              onClick={() => navigate(ROUTES.LABS.PORTAL.BASIC_INFO)}
            >
              <ListTextGroup>
                <ListTitle>기본 학적 정보 조회</ListTitle>
                <ListSubtitle>취득 학점, 이수 학기, 성적 및 학적 상태</ListSubtitle>
              </ListTextGroup>
              <Icon name="chevron-right" size={20} color="var(--text-tertiary)" />
            </ListRowButton>

            <DividerLine />

            <ListRowButton
              type="button"
              onClick={() => navigate(ROUTES.SERVICES.LMS)}
            >
              <ListTextGroup>
                <ListTitle>이러닝(LMS)</ListTitle>
                <ListSubtitle>수강 강좌, 출석 체크, 과제 마감 알림</ListSubtitle>
              </ListTextGroup>
              <Icon name="chevron-right" size={20} color="var(--text-tertiary)" />
            </ListRowButton>

            <DividerLine />

            <ListRowButton
              type="button"
              onClick={() => navigate(ROUTES.SERVICES.LIBRARY)}
            >
              <ListTextGroup>
                <ListTitle>학산도서관</ListTitle>
                <ListSubtitle>열람실 잔여 좌석 배정 및 스터디룸 예약</ListSubtitle>
              </ListTextGroup>
              <Icon name="chevron-right" size={20} color="var(--text-tertiary)" />
            </ListRowButton>
          </ListCard>

          <SectionHeader>
            <SectionTitle>동의 관리</SectionTitle>
          </SectionHeader>

          <ListCard>
            <ListRowButton
              type="button"
              onClick={() =>
                consent
                  ? setTermSheetKey("portal")
                  : void requestPortalSyncConsent()
              }
            >
              <ListTextGroup>
                <ListTitle>포털 정보 불러오기 (필수)</ListTitle>
                <ListSubtitle $tabular>
                  {consent
                    ? `${formatAgreedDate(consent.agreedAt)} 동의함`
                    : "동의가 필요해요"}
                </ListSubtitle>
              </ListTextGroup>
              <Icon name="chevron-right" size={20} color="var(--text-tertiary)" />
            </ListRowButton>

            <DividerLine />

            <ConsentSwitchRow>
              <ConsentDetailButton
                type="button"
                onClick={() => setTermSheetKey("aiChat")}
              >
                <ListTextGroup>
                  <ListTitle>AI 채팅 정보 활용 (선택)</ListTitle>
                  <ListSubtitle $tabular>
                    {consent?.aiChatAgreedAt
                      ? `${formatAgreedDate(consent.aiChatAgreedAt)} 동의함`
                      : "동의 안 함"}
                  </ListSubtitle>
                </ListTextGroup>
              </ConsentDetailButton>

              <SwitchHitArea
                type="button"
                role="switch"
                aria-checked={aiChatAgreed}
                aria-label="AI 채팅 정보 활용 선택 동의"
                onClick={() => void handleToggleAiChatConsent()}
              >
                <SwitchTrack $checked={aiChatAgreed}>
                  <SwitchThumb $checked={aiChatAgreed} />
                </SwitchTrack>
              </SwitchHitArea>
            </ConsentSwitchRow>
          </ListCard>

          <NoticeFooter>
            불러온 정보는 이 휴대폰에만 보관하고, 계정 비밀번호는 외부로 전송되지 않아요.
          </NoticeFooter>
        </ContentContainer>
      ) : (
        /* 2. 미연결 또는 다시 연결 화면 */
        <ContentContainer>
          <TitleSection>
            <HeadlineTitle>
              {isRelinkMode ? "포털 계정 다시 연결" : "포털 계정을 연결해 주세요"}
            </HeadlineTitle>
            <HeadlineSubtitle>
              인천대학교 포털 계정을 연결하면 학적, 시간표, 이러닝, 도서관을 바로 확인할 수 있어요.
            </HeadlineSubtitle>
          </TitleSection>

          <SurfaceCard>
            <PortalAccountForm
              mode="page"
              isRelink={isRelinkMode}
              onSuccess={handleRegisterSuccess}
              onCancel={isRelinkMode ? () => setIsRelinkMode(false) : undefined}
            />
          </SurfaceCard>
        </ContentContainer>
      )}

      {/* 연결 해제 확인 모달 */}
      <Modal
        isOpen={isUnlinkModalOpen}
        onClose={() => setIsUnlinkModalOpen(false)}
        title="포털 계정 연결을 해제할까요?"
        description="이 기기에 저장된 포털 계정과 불러온 정보가 지워지고, 이러닝·도서관 연결과 동의도 함께 중단돼요."
        primaryButton={{
          text: "연결 해제",
          variant: "danger",
          onClick: handleUnlink,
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setIsUnlinkModalOpen(false),
        }}
      />

      {/* 동의 상세 */}
      <BottomSheet
        open={termSheetKey !== null}
        onOpenChange={(open) => {
          if (!open) setTermSheetKey(null);
        }}
        handle="compact"
      >
        {termSheetKey !== null && (
          <TermSheetContent>
            <PortalSyncTermDetail term={getPortalSyncTerm(termSheetKey)} />
            <WizardBottomCTA
              placement="sheet"
              onClick={() => setTermSheetKey(null)}
            >
              확인
            </WizardBottomCTA>
          </TermSheetContent>
        )}
      </BottomSheet>
    </PageWrapper>
  );
}

const toastFadeIn = keyframes`
  from {
    opacity: 0;
    transform: translate(-50%, -8px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
`;

const PageWrapper = styled.div`
  width: 100%;
  min-height: 100svh;
  box-sizing: border-box;
  background: var(--bg-subtle);
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${DESKTOP_MEDIA} {
    max-width: 640px;
    margin: 0 auto;
    padding: 24px 0 48px;
  }
`;

const ContentContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
`;

const ToastBanner = styled.div`
  position: fixed;
  top: 72px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--text-primary);
  color: var(--text-inverse);
  padding: 12px 20px;
  border-radius: var(--radius-full);
  ${typography.label2}
  white-space: nowrap;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  z-index: 10000;
  animation: ${toastFadeIn} 0.2s ease-out;
`;

const SurfaceCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-xl);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: var(--elevation-1-shadow);
`;

const GuideHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TitleSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 4px 0;
`;

const HeadlineTitle = styled.h2`
  margin: 0;
  ${typography.title2}
  color: var(--text-primary);
  word-break: keep-all;
`;

const HeadlineSubtitle = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const FeatureListSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FeatureListTitle = styled.div`
  ${typography.label2}
  color: var(--text-primary);
`;

const FeatureList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FeatureItem = styled.li`
  ${typography.body2}
  color: var(--text-secondary);
  position: relative;
  padding-left: 12px;
  word-break: keep-all;

  &::before {
    content: "•";
    position: absolute;
    left: 0;
    color: var(--text-tertiary);
  }
`;

const StatusRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
`;

const StatusIndicator = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  ${typography.label2}
  color: var(--text-primary);
`;

const StatusDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background: var(--green-500);
  flex-shrink: 0;
`;

const SecurityTag = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const UserInfoSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const UserName = styled.h3`
  margin: 0;
  ${typography.heading2}
  color: var(--text-primary);
`;

const InfoList = styled.dl`
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  padding: 16px 0;
  border-top: 1px solid var(--border-default);
  border-bottom: 1px solid var(--border-default);
`;

const InfoRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const InfoLabel = styled.dt`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const InfoValue = styled.dd<{ $tabular?: boolean }>`
  margin: 0;
  ${typography.title4}
  color: var(--text-primary);
  word-break: keep-all;
  ${({ $tabular }) => ($tabular ? "font-variant-numeric: tabular-nums;" : "")}
`;

const MissingInfoBox = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--border-default);
  border-bottom: 1px solid var(--border-default);
`;

const MissingInfoText = styled.span`
  ${typography.body2}
  color: var(--text-secondary);
`;

const RetryButton = styled.button`
  flex-shrink: 0;
  min-height: 44px;
  padding: 0 12px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background: var(--bg-muted);
  ${typography.label2}
  color: var(--text-primary);
  cursor: pointer;
  transition: background-color 0.15s ease, opacity 0.15s ease;

  &:active:not(:disabled) {
    background: var(--border-default);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ActionButtonsRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const SecondaryButton = styled.button`
  flex: 1;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-muted);
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 12px 0;
  ${typography.label2}
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.15s ease;

  &:active:not(:disabled) {
    background: var(--border-default);
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const DangerButton = styled.button`
  flex: 1;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-error);
  color: var(--text-error);
  border: 1px solid var(--border-error-subtle);
  border-radius: var(--radius-md);
  padding: 12px 0;
  ${typography.label2}
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;

  &:active:not(:disabled) {
    opacity: 0.8;
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  padding: 8px 4px 0;
`;

const SectionTitle = styled.h4`
  margin: 0;
  ${typography.label2}
  color: var(--text-secondary);
`;

const ListCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-xl);
  padding: 4px 16px;
  display: flex;
  flex-direction: column;
  box-shadow: var(--elevation-1-shadow);
`;

const ListRowButton = styled.button`
  width: 100%;
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.65;
  }
`;

const ConsentSwitchRow = styled.div`
  width: 100%;
  min-height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const ConsentDetailButton = styled.button`
  flex: 1;
  min-width: 0;
  min-height: 56px;
  display: flex;
  align-items: center;
  padding: 12px 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.65;
  }
`;

const ListTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const ListTitle = styled.strong`
  ${typography.heading3}
  color: var(--text-primary);
`;

const ListSubtitle = styled.span<{ $tabular?: boolean }>`
  ${typography.caption1}
  color: var(--text-tertiary);
  ${({ $tabular }) => ($tabular ? "font-variant-numeric: tabular-nums;" : "")}
`;

const SwitchHitArea = styled.button`
  flex-shrink: 0;
  min-width: 48px;
  min-height: 44px;
  padding: 0;
  margin-right: -4px;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  cursor: pointer;
`;

const SwitchTrack = styled.span<{ $checked: boolean }>`
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: var(--radius-full);
  background: ${({ $checked }) =>
    $checked ? "var(--interactive-primary)" : "var(--border-default)"};
  transition: background-color 0.2s ease;
`;

const SwitchThumb = styled.span<{ $checked: boolean }>`
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-full);
  background: var(--bg-base);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transform: translateX(${({ $checked }) => ($checked ? "20px" : "0")});
  transition: transform 0.2s ease;
`;

const DividerLine = styled.div`
  height: 1px;
  background: var(--border-default);
  width: 100%;
`;

const NoticeFooter = styled.p`
  margin: 8px 4px 0;
  ${typography.caption1}
  color: var(--text-tertiary);
  text-align: center;
  word-break: keep-all;
`;

const TermSheetContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 16px;
`;
