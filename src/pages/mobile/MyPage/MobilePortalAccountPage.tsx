import { useState, useEffect, useCallback, useRef } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { showToast } from "@/stores/useToastStore";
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
import Modal from "@/components/common/Modal";
import Skeleton from "@/components/common/Skeleton";
import BottomSheet from "@/components/common/BottomSheet";
import PortalSyncTermDetail from "@/components/common/PortalSyncTermDetail";
import WizardBottomCTA from "@/components/mobile/timetable/wizard/ui/WizardBottomCTA";
import { getPortalSyncTerm } from "@/constants/portalSyncTerms";
import {
  clearPortalSyncConsent,
  requestPortalSyncConsent,
  usePortalSyncConsentStore,
} from "@/utils/portalSyncConsent";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { openPortalAccountSheet } from "@/utils/portalAccountSheet";
import { typography } from "@/styles/typography";
import {
  Page,
  Section,
  SectionHead,
  Card,
  Tag,
  PillButton,
  PillRow,
  EmptyView,
} from "@/components/mobile/campus/CampusUI";
import { MenuGroup, MenuItem } from "@/components/mobile/mypage/MenuGroup";
import PortalLookupIllustration from "@/components/mobile/onboarding/PortalLookupIllustration";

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

  // 등록 해제 확인 모달
  const [isUnlinkModalOpen, setIsUnlinkModalOpen] = useState<boolean>(false);

  // 동의 상세 시트
  const [isTermSheetOpen, setIsTermSheetOpen] = useState(false);
  const consent = usePortalSyncConsentStore((s) => s.consent);

  // 페이지 방문당 한 번만 등록 시트를 자동으로 연다(StrictMode 이중 실행·해제 직후 재오픈 방지)
  const autoOpenedSheetRef = useRef(false);

  useHeader({
    title: "포털 계정 관리",
    subHeader: null,
    hasback: true,
  });

  const inApp = isMobileAppEnvironment();

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const savedInfo = await secureStorage.getItem<StudentInfo>("portal_student_info");
      setStudentInfo(savedInfo ?? null);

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

  // 앱 공용 등록 바텀시트. true로 끝나면 등록 성공 — 상태를 다시 불러온다.
  const openRegisterSheet = useCallback(
    async (relink: boolean) => {
      // 한 번 연 뒤에는 이 방문에서 자동으로 다시 열지 않는다.
      autoOpenedSheetRef.current = true;
      const registered = await openPortalAccountSheet(relink ? { relink: true } : {});
      if (!registered) {
        // 바꾸다 비밀번호가 틀리면 기존 계정이 지워져 있을 수 있다.
        if (relink) await loadStatus();
        return;
      }
      // 다른 계정으로 바꿨을 수 있으니 이전 계정 정보를 남기지 않는다.
      setStudentInfo(null);
      await loadStatus();
      setIsLinked(true);
      showToast("포털 계정을 등록했어요.");
    },
    [loadStatus],
  );

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // 첫 상태 로드가 끝났는데 미등록이면 앱에서 한 번만 등록 시트를 연다
  useEffect(() => {
    if (autoOpenedSheetRef.current) return;
    if (isLoading || !inApp || isLinked) return;
    autoOpenedSheetRef.current = true;
    void openRegisterSheet(false);
  }, [isLoading, isLinked, inApp, openRegisterSheet]);

  const handleUnlink = async () => {
    setIsUnlinkModalOpen(false);
    // 해제 후에는 이 방문에서 등록 시트를 자동으로 다시 열지 않는다
    autoOpenedSheetRef.current = true;
    try {
      if (isMobileAppEnvironment()) {
        await deletePortalAccount().catch(() => {});
      }
      PORTAL_CACHE_KEYS.forEach((key) => secureStorage.removeItem(key));
      // 등록을 해제하면 동의도 철회한 것으로 보고, 다시 등록할 때 새로 받는다.
      clearPortalSyncConsent();
      setStudentInfo(null);
      setIsLinked(false);
      showToast("포털 계정 등록을 해제했어요.");
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "등록 해제 중 오류가 발생했어요.";
      showToast(message);
    }
  };

  if (isLoading) {
    return (
      <Page>
        <Card aria-busy aria-label="불러오는 중">
          <NameRow>
            <Skeleton width="96px" height="26px" />
            <Skeleton width="52px" height="24px" style={{ borderRadius: "var(--radius-full)" }} />
          </NameRow>
          <Skeleton width="70%" height="18px" style={{ marginTop: "8px" }} />
          <ActionsRow>
            <Skeleton width="100%" height="44px" style={{ borderRadius: "var(--radius-full)" }} />
            <Skeleton width="100%" height="44px" style={{ borderRadius: "var(--radius-full)" }} />
          </ActionsRow>
        </Card>
      </Page>
    );
  }

  if (!inApp) {
    return (
      <Page>
        <EmptyView
          fill
          visual={<PortalLookupIllustration />}
          title="포털 계정을 등록할 수 있어요"
          description={"포털 계정은 휴대폰의 보안 저장소에만 보관해서\nINTIP 앱에서만 등록할 수 있어요."}
          action={{ label: "앱에서 열기", onClick: () => openIntipAppOrStore("mypage/portal") }}
        />
      </Page>
    );
  }

  if (!isLinked) {
    return (
      <Page>
        <EmptyView
          fill
          visual={<PortalLookupIllustration />}
          title="포털 계정을 등록할 수 있어요"
          description={"인천대학교 포털 계정을 등록하면 학적·LMS·\n도서관 기능을 바로 이용할 수 있어요."}
          action={{ label: "포털 계정 등록하기", onClick: () => void openRegisterSheet(false) }}
        />
      </Page>
    );
  }

  const infoLine = [
    studentInfo?.departmentName,
    studentInfo?.studentId,
    studentInfo?.enrollmentStatusName,
  ]
    .filter((v): v is string => Boolean(v))
    .join(" · ");

  return (
    <Page>
      <Card>
        <NameRow>
          <NameText>{studentInfo?.koreanName || userInfo.nickname || "학우"}</NameText>
          <Tag $tone="brand">등록됨</Tag>
        </NameRow>
        <InfoLine>{infoLine || "학적 정보를 불러오지 못했어요."}</InfoLine>
        <ActionsRow>
          <PillButton tone="secondary" full onClick={() => void openRegisterSheet(true)}>
            계정 바꾸기
          </PillButton>
          <PillButton tone="danger" full onClick={() => setIsUnlinkModalOpen(true)}>
            등록 해제
          </PillButton>
        </ActionsRow>
      </Card>

      <Section aria-label="연결된 서비스">
        <SectionHead title="연결된 서비스" />
        <MenuGroup>
          <MenuItem
            icon="user-circle"
            title="학적 정보"
            info="학점 · 성적"
            onClick={() => navigate(ROUTES.LABS.PORTAL.BASIC_INFO)}
          />
          <MenuItem
            icon="scholarship"
            title="이러닝"
            info="과제 · 강의"
            onClick={() => navigate(ROUTES.SERVICES.LMS)}
          />
          <MenuItem
            icon="book"
            title="학산도서관"
            info="좌석 · 스터디룸"
            onClick={() => navigate(ROUTES.SERVICES.LIBRARY)}
          />
        </MenuGroup>
      </Section>

      <Section aria-label="동의 내용">
        <SectionHead title="동의 내용" />
        <MenuGroup>
          <MenuItem
            icon="file-document"
            title="포털 정보 불러오기"
            info={consent ? `${formatAgreedDate(consent.agreedAt)} 동의` : "동의 필요"}
            onClick={() =>
              consent ? setIsTermSheetOpen(true) : void requestPortalSyncConsent()
            }
          />
        </MenuGroup>
      </Section>

      <Footnote>계정과 불러온 정보는 이 휴대폰에만 보관해요.</Footnote>

      {/* 등록 해제 확인 모달 */}
      <Modal
        isOpen={isUnlinkModalOpen}
        onClose={() => setIsUnlinkModalOpen(false)}
        title="포털 계정 등록을 해제할까요?"
        description="등록을 해제하면 이 휴대폰에 저장된 계정과 불러온 정보가 지워지고, 이러닝·도서관 연결과 동의도 함께 해제돼요."
        primaryButton={{
          text: "등록 해제",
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
        open={isTermSheetOpen}
        onOpenChange={(open) => {
          if (!open) setIsTermSheetOpen(false);
        }}
        handle="compact"
      >
        {isTermSheetOpen && (
          <TermSheetContent>
            <PortalSyncTermDetail term={getPortalSyncTerm("portal")} />
            <WizardBottomCTA
              placement="sheet"
              onClick={() => setIsTermSheetOpen(false)}
            >
              확인
            </WizardBottomCTA>
          </TermSheetContent>
        )}
      </BottomSheet>
    </Page>
  );
}

const NameRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
`;

const NameText = styled.h2`
  ${typography.title2}
  margin: 0;
  min-width: 0;
  color: var(--text-primary);
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const InfoLine = styled.p`
  ${typography.body2}
  margin: var(--space-1) 0 0;
  width: 100%;
  color: var(--text-tertiary);
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const ActionsRow = styled(PillRow)`
  margin-top: var(--space-4);
`;

const Footnote = styled.p`
  ${typography.caption1}
  margin: 0;
  width: 100%;
  color: var(--text-tertiary);
  text-align: center;
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const TermSheetContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-top: var(--space-4);
`;
