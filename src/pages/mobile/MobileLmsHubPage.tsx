import { useCallback, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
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
  cancelLocalWatchJobInApp,
  checkLmsAccountLinked,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  registerLocalWatchJobInApp,
  startLmsDeadlineOngoingBridge,
  withPortalConsent,
  type LocalWatchJob,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { buildLmsReminderTitle } from "@/utils/lmsFormat";
import {
  hasPortalSyncConsent,
  requestPortalSyncConsent,
} from "@/utils/portalSyncConsent";
import { showToast } from "@/utils/toast";
import {
  buildSmartWatchUrl,
  buildUnifiedWatchJobs,
  countActiveWatchJobsByCategory,
  findActiveAssignmentWatch,
  type UnifiedWatchJob,
} from "@/utils/watchJobs";
import Box from "@/components/common/Box";
import Modal from "@/components/common/Modal";
import SegmentedTabs, {
  type SegmentedTabOption,
} from "@/components/common/SegmentedTabs";
import Skeleton from "@/components/common/Skeleton";
import WatchManageHeaderButton from "@/components/common/WatchManageHeaderButton";
import LmsAccessGate from "@/components/mobile/lms/LmsAccessGate";
import LmsAssignmentTab from "@/components/mobile/lms/LmsAssignmentTab";
import LmsCourseDetailSheet from "@/components/mobile/lms/LmsCourseDetailSheet";
import LmsCourseTab from "@/components/mobile/lms/LmsCourseTab";
import LmsGradeTab from "@/components/mobile/lms/LmsGradeTab";

type HubGateState = "ready" | "web" | "unlinked" | "consent" | "fatal_error";
type LmsTabKey = "assignments" | "courses" | "grades";

export default function MobileLmsHubPage() {
  const navigate = useNavigate();
  const inApp = isMobileAppEnvironment();

  const [activeTab, setActiveTab] = useState<LmsTabKey>("assignments");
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

  const [localWatchJobs, setLocalWatchJobs] = useState<LocalWatchJob[]>([]);
  const [registeringId, setRegisteringId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{
    item: LmsAssignmentEvent;
    job: UnifiedWatchJob;
  } | null>(null);
  const [isCancellingReminder, setIsCancellingReminder] = useState(false);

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

  const unifiedWatchJobs = useMemo(
    () => buildUnifiedWatchJobs([], localWatchJobs),
    [localWatchJobs],
  );

  const activeAssignmentWatchCount = useMemo(
    () => countActiveWatchJobsByCategory(unifiedWatchJobs, "assignment"),
    [unifiedWatchJobs],
  );

  const handleOpenWatchManager = useCallback(() => {
    navigate(buildSmartWatchUrl({ filter: "assignment", from: "lms" }));
  }, [navigate]);

  const headerRightArea = useMemo(
    () => (
      <WatchManageHeaderButton
        activeCount={activeAssignmentWatchCount}
        onClick={handleOpenWatchManager}
      />
    ),
    [activeAssignmentWatchCount, handleOpenWatchManager],
  );

  useHeader({
    title: "이러닝",
    subHeader: null,
    hasback: true,
    rightArea: headerRightArea,
    rightAreaNotCircle: true,
  });

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  const refreshLocalWatchJobs = useCallback(async () => {
    if (!isMobileAppEnvironment()) return;
    const localWatchRes = await getLocalWatchJobsFromApp().catch(() => ({
      success: false,
      data: [],
    }));
    if (localWatchRes.success && Array.isArray(localWatchRes.data)) {
      setLocalWatchJobs(localWatchRes.data);
    }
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
        setLocalWatchJobs(localWatchRes.data);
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

  const handleToggleAssignmentReminder = async (item: LmsAssignmentEvent) => {
    if (!isMobileAppEnvironment()) {
      showAlert(
        "모바일 앱 전용 기능",
        "과제 마감 알림 등록은 INTIP 모바일 앱에서 이용할 수 있어요.",
      );
      return;
    }

    const reminderTitle = buildLmsReminderTitle(item.course?.fullname, item.name);
    const existingJob = findActiveAssignmentWatch(unifiedWatchJobs, reminderTitle);

    if (existingJob) {
      setCancelTarget({ item, job: existingJob });
      return;
    }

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

      await refreshLocalWatchJobs();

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

      showToast(`'${item.name}' 마감 알림을 켰어요.`, {
        action: {
          text: "관리",
          onClick: handleOpenWatchManager,
        },
      });
    } finally {
      setRegisteringId(null);
    }
  };

  const handleConfirmCancelReminder = async () => {
    if (!cancelTarget) return;
    setIsCancellingReminder(true);
    try {
      const res = await cancelLocalWatchJobInApp(String(cancelTarget.job.id));
      if (!res.success) {
        showAlert(
          "알림을 끄지 못했어요",
          res.errorMessage || "잠시 후 다시 시도해 주세요.",
        );
        return;
      }
      setLocalWatchJobs((prev) =>
        prev.map((j) =>
          j.id === String(cancelTarget.job.id)
            ? { ...j, status: "CANCELLED" }
            : j,
        ),
      );
      setCancelTarget(null);
      showToast("마감 알림을 껐어요.");
    } finally {
      setIsCancellingReminder(false);
    }
  };

  const tabOptions: ReadonlyArray<SegmentedTabOption<LmsTabKey>> = useMemo(
    () => [
      { key: "assignments", label: "마감 일정", count: assignments.length },
      { key: "courses", label: "수강 강좌", count: courses.length },
      { key: "grades", label: "성적 요약" },
    ],
    [assignments.length, courses.length],
  );

  return (
    <Container as="main">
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
          <SegmentedTabs
            options={tabOptions}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="이러닝 메뉴"
          />

          {activeTab === "assignments" && (
            <LmsAssignmentTab
              assignments={assignments}
              watchJobs={unifiedWatchJobs}
              registeringId={registeringId}
              errorMessage={assignError}
              isRefreshing={isRefreshing}
              onRefresh={() => void loadData("refresh")}
              onOpenUrl={handleOpenUrl}
              onToggleReminder={(item) =>
                void handleToggleAssignmentReminder(item)
              }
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
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="마감 알림 끄기"
        description={`'${cancelTarget?.item.name}' 마감 알림을 끌까요?`}
        primaryButton={{
          text: "알림 끄기",
          variant: "danger",
          loading: isCancellingReminder,
          onClick: () => void handleConfirmCancelReminder(),
        }}
        secondaryButton={{
          text: "유지하기",
          variant: "secondary",
          onClick: () => setCancelTarget(null),
        }}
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
  min-height: 100dvh;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
    padding: 24px 0 ${PAGE_BOTTOM_SAFE_PADDING};
  }
`;

const SkeletonSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;
