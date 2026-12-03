import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { useHeader } from "@/context/HeaderContext";
import {
  fetchCourseCompletionMap,
  fetchCourseContents,
  fetchCourseGradesOverview,
  fetchMyLmsCourses,
  fetchUpcomingLmsAssignments,
  type LmsAssignmentEvent,
  type LmsCourse,
  type LmsCourseGrade,
  type LmsErrorReason,
  type LmsSection,
} from "@/apis/lms";
import {
  checkLmsAccountLinked,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  registerLocalWatchJobInApp,
  startLmsDeadlineOngoingBridge,
  withPortalConsent,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { buildLmsReminderTitle } from "@/utils/lmsFormat";
import {
  hasPortalSyncConsent,
  requestPortalSyncConsent,
} from "@/utils/portalSyncConsent";
import Box from "@/components/common/Box";
import Modal from "@/components/common/Modal";
import Skeleton from "@/components/common/Skeleton";
import LmsAccessGate from "@/components/mobile/lms/LmsAccessGate";
import LmsAssignmentTab from "@/components/mobile/lms/LmsAssignmentTab";
import LmsCourseDetailSheet from "@/components/mobile/lms/LmsCourseDetailSheet";
import LmsCourseTab from "@/components/mobile/lms/LmsCourseTab";
import LmsGradeTab from "@/components/mobile/lms/LmsGradeTab";

type HubGateState = "ready" | "web" | "unlinked" | "consent" | "fatal_error";

export default function MobileLmsHubPage() {
  const navigate = useNavigate();
  const inApp = isMobileAppEnvironment();

  const [activeTab, setActiveTab] = useState<
    "assignments" | "courses" | "grades"
  >("assignments");
  const [gateState, setGateState] = useState<HubGateState>(
    inApp ? "ready" : "web",
  );
  const [fatalError, setFatalError] = useState<{
    reason: LmsErrorReason;
    message: string;
  } | null>(null);

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(inApp);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [assignments, setAssignments] = useState<LmsAssignmentEvent[]>([]);
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [grades, setGrades] = useState<LmsCourseGrade[]>([]);

  const [assignError, setAssignError] = useState<string | null>(null);
  const [courseError, setCourseError] = useState<string | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const [registeredReminderKeys, setRegisteredReminderKeys] = useState<
    Set<string>
  >(new Set());
  const [registeringId, setRegisteringId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  // 강좌 주차별 상세 바텀시트 상태
  const [selectedCourse, setSelectedCourse] = useState<LmsCourse | null>(null);
  const [courseSections, setCourseSections] = useState<LmsSection[]>([]);
  const [completionMap, setCompletionMap] = useState<Record<number, boolean>>(
    {},
  );
  const [isLoadingCourseDetail, setIsLoadingCourseDetail] =
    useState<boolean>(false);
  const [courseDetailError, setCourseDetailError] = useState<string | null>(
    null,
  );

  useHeader({
    title: "이러닝",
    subHeader: null,
    hasback: true,
  });

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  const showToast = (msg: string) => {
    setActionMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setActionMessage(null);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadData = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (!isMobileAppEnvironment()) {
      setGateState("web");
      setIsInitialLoading(false);
      return;
    }

    if (mode === "initial") {
      setIsInitialLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const linkRes = await checkLmsAccountLinked().catch(() => ({
        linked: false,
      }));
      if (!linkRes.linked) {
        setGateState("unlinked");
        setFatalError(null);
        return;
      }

      if (!hasPortalSyncConsent()) {
        setGateState("consent");
        setFatalError(null);
        return;
      }

      const [assignRes, courseRes, gradeRes, localWatchRes] = await Promise.all(
        [
          fetchUpcomingLmsAssignments(),
          fetchMyLmsCourses(),
          fetchCourseGradesOverview(),
          getLocalWatchJobsFromApp().catch(() => ({
            success: false,
            data: [],
          })),
        ],
      );

      if (localWatchRes.success && Array.isArray(localWatchRes.data)) {
        const activeKeys = new Set(
          localWatchRes.data
            .filter(
              (job) =>
                job.type === "ASSIGNMENT_REMINDER" && job.status === "ACTIVE",
            )
            .map((job) => job.title),
        );
        setRegisteredReminderKeys(activeKeys);
      }

      const failures = [assignRes, courseRes, gradeRes].filter(
        (r): r is { ok: false; reason: LmsErrorReason; message: string } =>
          !r.ok,
      );

      if (failures.some((f) => f.reason === "CONSENT_REQUIRED")) {
        setGateState("consent");
        setFatalError(null);
        return;
      }

      if (failures.length === 3) {
        const authFailure = failures.find((f) => f.reason === "AUTH_EXPIRED");
        const primaryFailure = authFailure || failures[0];
        setGateState("fatal_error");
        setFatalError({
          reason: primaryFailure.reason,
          message: primaryFailure.message,
        });
        return;
      }

      setGateState("ready");
      setFatalError(null);

      if (assignRes.ok) {
        setAssignments(assignRes.data);
        setAssignError(null);
      } else {
        setAssignError(assignRes.message);
      }

      if (courseRes.ok) {
        setCourses(courseRes.data);
        setCourseError(null);
      } else {
        setCourseError(courseRes.message);
      }

      if (gradeRes.ok) {
        setGrades(gradeRes.data);
        setGradeError(null);
      } else {
        setGradeError(gradeRes.message);
      }
    } finally {
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData("initial");

    const handleOpenPortal = () => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void loadData("refresh");
      }
    };

    window.addEventListener("openLmsAccountModal", handleOpenPortal);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      window.removeEventListener("openLmsAccountModal", handleOpenPortal);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [loadData, navigate]);

  const handleConsentAndLoad = async () => {
    const agreed = await requestPortalSyncConsent();
    if (agreed) {
      void loadData("initial");
    }
  };

  const handleOpenCourseDetail = async (course: LmsCourse) => {
    setSelectedCourse(course);
    setIsLoadingCourseDetail(true);
    setCourseDetailError(null);
    try {
      const [sectionsRes, completionsRes] = await Promise.all([
        fetchCourseContents(course.id),
        fetchCourseCompletionMap(course.id),
      ]);

      if (!sectionsRes.ok) {
        setCourseSections([]);
        setCompletionMap({});
        setCourseDetailError(sectionsRes.message);
        return;
      }

      setCourseSections(sectionsRes.data);
      setCompletionMap(completionsRes.ok ? completionsRes.data : {});
    } finally {
      setIsLoadingCourseDetail(false);
    }
  };

  const handleOpenUrl = (url?: string) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleRegisterAssignmentReminder = async (item: LmsAssignmentEvent) => {
    if (!isMobileAppEnvironment()) {
      showAlert(
        "모바일 앱 전용 기능",
        "과제 마감 알림 등록은 INTIP 모바일 앱에서 이용할 수 있어요.",
      );
      return;
    }

    const reminderTitle = buildLmsReminderTitle(item.course?.fullname, item.name);
    setRegisteringId(item.id);
    try {
      const dueTimestamp = item.timesort * 1000;
      const dueIso = new Date(dueTimestamp).toISOString();

      const res = await withPortalConsent(() =>
        registerLocalWatchJobInApp({
          watchType: "ASSIGNMENT_REMINDER",
          seatName: reminderTitle,
          endTime: dueIso,
        }),
      );

      if (!res.success) {
        showAlert(
          "알림을 등록하지 못했어요",
          res.errorMessage || "잠시 후 다시 시도해 주세요.",
        );
        return;
      }

      setRegisteredReminderKeys((prev) => {
        const next = new Set(prev);
        next.add(reminderTitle);
        return next;
      });

      const now = Date.now();
      if (dueTimestamp > now && dueTimestamp - now <= 3 * 60 * 60 * 1000) {
        void startLmsDeadlineOngoingBridge({
          id: item.id,
          courseName: item.course?.fullname || "LMS",
          itemName: item.name,
          type:
            item.modulename === "quiz"
              ? "QUIZ"
              : item.modulename === "vod"
                ? "VOD"
                : "ASSIGNMENT",
          dueTime: dueIso,
          courseId: item.course?.id,
          cmid: item.id,
        }).catch(() => {});
      }

      showToast(`'${item.name}' 마감 알림을 등록했어요.`);
    } finally {
      setRegisteringId(null);
    }
  };

  return (
    <Container as="main">
      {actionMessage && (
        <ToastBanner role="status">
          <Check size={16} aria-hidden="true" />
          <span>{actionMessage}</span>
        </ToastBanner>
      )}

      {isInitialLoading ? (
        <SkeletonSection>
          <Skeleton width="100%" height="44px" style={{ borderRadius: "12px" }} />
          <Skeleton width="140px" height="20px" />
          {[1, 2, 3].map((i) => (
            <Box key={i} style={{ padding: "16px" }}>
              <Skeleton width="42%" height="18px" style={{ marginBottom: "10px" }} />
              <Skeleton width="78%" height="18px" style={{ marginBottom: "8px" }} />
              <Skeleton width="52%" height="14px" />
            </Box>
          ))}
        </SkeletonSection>
      ) : gateState === "web" ? (
        <LmsAccessGate
          mode="web"
          onPrimaryAction={() => openIntipAppOrStore("lms")}
        />
      ) : gateState === "unlinked" ? (
        <LmsAccessGate
          mode="unlinked"
          onPrimaryAction={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
        />
      ) : gateState === "consent" ? (
        <LmsAccessGate
          mode="consent"
          isLoading={isRefreshing}
          onPrimaryAction={() => void handleConsentAndLoad()}
        />
      ) : gateState === "fatal_error" && fatalError ? (
        <LmsAccessGate
          mode="error"
          errorMessage={fatalError.message}
          isAuthExpired={fatalError.reason === "AUTH_EXPIRED"}
          isLoading={isRefreshing}
          onPrimaryAction={() => {
            if (fatalError.reason === "AUTH_EXPIRED") {
              navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
            } else {
              void loadData("initial");
            }
          }}
          onSecondaryAction={() => void loadData("initial")}
        />
      ) : (
        <>
          <TabBar role="tablist" aria-label="이러닝 메뉴">
            <TabButton
              type="button"
              role="tab"
              aria-selected={activeTab === "assignments"}
              $active={activeTab === "assignments"}
              onClick={() => setActiveTab("assignments")}
            >
              <span>마감 일정</span>
              {assignments.length > 0 && (
                <CountBadge>{assignments.length}</CountBadge>
              )}
            </TabButton>
            <TabButton
              type="button"
              role="tab"
              aria-selected={activeTab === "courses"}
              $active={activeTab === "courses"}
              onClick={() => setActiveTab("courses")}
            >
              <span>수강 강좌</span>
              {courses.length > 0 && <CountBadge>{courses.length}</CountBadge>}
            </TabButton>
            <TabButton
              type="button"
              role="tab"
              aria-selected={activeTab === "grades"}
              $active={activeTab === "grades"}
              onClick={() => setActiveTab("grades")}
            >
              <span>성적 요약</span>
            </TabButton>
          </TabBar>

          {activeTab === "assignments" && (
            <LmsAssignmentTab
              assignments={assignments}
              registeredReminderKeys={registeredReminderKeys}
              registeringId={registeringId}
              errorMessage={assignError}
              isRefreshing={isRefreshing}
              onRefresh={() => void loadData("refresh")}
              onOpenUrl={handleOpenUrl}
              onRegisterReminder={(item) =>
                void handleRegisterAssignmentReminder(item)
              }
              onOpenWatchManager={() => navigate(ROUTES.MYPAGE.SMART_WATCH)}
            />
          )}

          {activeTab === "courses" && (
            <LmsCourseTab
              courses={courses}
              errorMessage={courseError}
              isRefreshing={isRefreshing}
              onRefresh={() => void loadData("refresh")}
              onSelectCourse={(course) => void handleOpenCourseDetail(course)}
            />
          )}

          {activeTab === "grades" && (
            <LmsGradeTab
              grades={grades}
              courses={courses}
              errorMessage={gradeError}
              isRefreshing={isRefreshing}
              onRefresh={() => void loadData("refresh")}
            />
          )}
        </>
      )}

      <LmsCourseDetailSheet
        course={selectedCourse}
        sections={courseSections}
        completionMap={completionMap}
        isLoading={isLoadingCourseDetail}
        errorMessage={courseDetailError}
        onClose={() => setSelectedCourse(null)}
        onRetry={() => {
          if (selectedCourse) {
            void handleOpenCourseDetail(selectedCourse);
          }
        }}
        onOpenUrl={handleOpenUrl}
      />

      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        description={alertModal.description}
        primaryButton={{
          text: "확인",
          variant: "brand",
          onClick: () => setAlertModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 16px ${MOBILE_PAGE_GUTTER}
    calc(28px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
    padding: 24px 0
      calc(32px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  }
`;

const SkeletonSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const ToastBanner = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-success);
  border: 1px solid var(--border-success);
  color: var(--text-success);
  padding: 12px 14px;
  border-radius: var(--radius-md);
  ${typography.label2}
  width: 100%;
  box-sizing: border-box;
`;

const TabBar = styled.div`
  display: flex;
  background: var(--bg-muted);
  padding: 4px;
  border-radius: var(--radius-lg);
  gap: 4px;
`;

const TabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 8px;
  ${typography.label2}
  font-weight: ${({ $active }) => ($active ? "700" : "500")};
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  background: ${({ $active }) => ($active ? "var(--bg-base)" : "transparent")};
  border-radius: var(--radius-md);
  border: none;
  cursor: pointer;
  box-shadow: ${({ $active }) =>
    $active ? "0 2px 6px rgba(0, 0, 0, 0.06)" : "none"};
  transition: background-color 0.15s ease, color 0.15s ease;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CountBadge = styled.span`
  ${typography.caption1}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: var(--bg-brand);
  color: var(--text-brand);
  padding: 1px 6px;
  border-radius: var(--radius-full);
`;
