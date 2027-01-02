import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  getDeadlineReminderSettingsFromApp,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  registerLocalWatchJobInApp,
  startLmsDeadlineOngoingBridge,
  withPortalConsent,
  type LocalWatchJob,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import {
  MOBILE_PAGE_GUTTER,
  SUB_WIDE_MAX_WIDTH,
  TABLET_MEDIA,
} from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { buildLmsReminderTitle, getLmsDeadlineMeta } from "@/utils/lmsFormat";
import {
  hasPortalSyncConsent,
  requestPortalSyncConsent,
} from "@/utils/portalSyncConsent";
import { showToast } from "@/utils/toast";
import { buildSmartWatchUrl,
  buildUnifiedWatchJobs,
  countActiveWatchJobsByCategory,
  findActiveAssignmentWatch,
  type UnifiedWatchJob,
} from "@/utils/watchJobs";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";
import Box from "@/components/common/Box";
import FloatingRefreshPill, {
  type RefreshSyncStatus,
} from "@/components/common/FloatingRefreshPill";
import Modal from "@/components/common/Modal";
import SegmentedTabs, {
  type SegmentedTabOption,
} from "@/components/common/SegmentedTabs";
import Skeleton from "@/components/common/Skeleton";
import WatchManageHeaderButton from "@/components/common/WatchManageHeaderButton";
import DeadlineReminderOptInSheet from "@/components/mobile/reminders/DeadlineReminderOptInSheet";
import LmsAccessGate from "@/components/mobile/lms/LmsAccessGate";
import LmsAssignmentTab from "@/components/mobile/lms/LmsAssignmentTab";
import LmsCourseDetailSheet from "@/components/mobile/lms/LmsCourseDetailSheet";
import LmsCourseTab, {
  type CourseSummaryMeta,
} from "@/components/mobile/lms/LmsCourseTab";
import LmsGradeTab from "@/components/mobile/lms/LmsGradeTab";

type HubGateState = "ready" | "web" | "unlinked" | "consent" | "fatal_error";
type LmsTabKey = "assignments" | "courses" | "grades";
type TabErrorState = { reason: LmsErrorReason; message: string } | null;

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
  const [retryingTab, setRetryingTab] = useState<LmsTabKey | null>(null);
  const [refreshError, setRefreshError] = useState<boolean>(false);

  const [assignments, setAssignments] = useState<LmsAssignmentEvent[]>([]);
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [grades, setGrades] = useState<LmsCourseGrade[]>([]);

  const [assignError, setAssignError] = useState<TabErrorState>(null);
  const [courseError, setCourseError] = useState<TabErrorState>(null);
  const [gradeError, setGradeError] = useState<TabErrorState>(null);

  const [tabUpdatedAt, setTabUpdatedAt] = useState<
    Record<LmsTabKey, number | null>
  >({
    assignments: null,
    courses: null,
    grades: null,
  });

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

  const optInCheckedRef = useRef(false);
  const [optInSheet, setOptInSheet] = useState<{
    isOpen: boolean;
    exactAlarmAllowed?: boolean;
  }>({ isOpen: false });

  useEffect(() => {
    if (!inApp || gateState !== "ready" || isInitialLoading) return;
    if (optInCheckedRef.current) return;
    optInCheckedRef.current = true;
    void (async () => {
      const res = await getDeadlineReminderSettingsFromApp().catch(() => null);
      if (res?.success && res.data?.optInStatus === "unasked") {
        setOptInSheet({
          isOpen: true,
          exactAlarmAllowed: res.data.exactAlarmAllowed,
        });
      }
    })();
  }, [inApp, gateState, isInitialLoading]);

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
    mixpanelTrack.lmsEvent("스마트 감시 관리 이동", {
      활성_알림_수: activeAssignmentWatchCount,
    });
    navigate(buildSmartWatchUrl({ filter: "assignment", from: "lms" }));
  }, [activeAssignmentWatchCount, navigate]);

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

  const loadData = useCallback(
    async (mode: "initial" | "refresh" | "manual" = "initial") => {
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
          mixpanelTrack.lmsEvent("접근 차단 화면 노출", { 사유: "계정_미연동", 모드: mode });
          return;
        }

        if (!hasPortalSyncConsent()) {
          setGateState("consent");
          setFatalError(null);
          mixpanelTrack.lmsEvent("접근 차단 화면 노출", { 사유: "동의_미완료", 모드: mode });
          return;
        }

        const [assignRes, courseRes, gradeRes, localWatchRes] =
          await Promise.all([
            fetchUpcomingLmsAssignments(),
            fetchMyLmsCourses(),
            fetchCourseGradesOverview(),
            getLocalWatchJobsFromApp().catch(() => ({
              success: false,
              data: [],
            })),
          ]);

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

        const authFailure = failures.find((f) => f.reason === "AUTH_EXPIRED");
        if (mode === "initial" && authFailure) {
          setGateState("fatal_error");
          setFatalError({
            reason: authFailure.reason,
            message: authFailure.message,
          });
          mixpanelTrack.lmsBridgeFailed("초기 진입 치명적 실패", {
            bridgeAction: "lmsHubInitialLoad",
            stage: "인증_만료",
            errorCode: authFailure.reason,
            errorMessage: authFailure.message,
            isBridgeAvailable: true,
            extra: { 실패_탭_수: failures.length },
          });
          return;
        }

        if (failures.length === 3) {
          if (mode === "initial") {
            const primaryFailure = authFailure || failures[0];
            setGateState("fatal_error");
            setFatalError({
              reason: primaryFailure.reason,
              message: primaryFailure.message,
            });
            mixpanelTrack.lmsBridgeFailed("전체 탭 로드 실패", {
              bridgeAction: "lmsHubInitialLoad",
              stage: classifyBridgeFailureStage(primaryFailure.reason, primaryFailure.message),
              errorCode: primaryFailure.reason,
              errorMessage: primaryFailure.message,
              isBridgeAvailable: true,
              extra: { 실패_탭_수: 3 },
            });
          } else {
            setRefreshError(true);
            mixpanelTrack.lmsEvent("새로고침 전체 실패", {
              모드: mode === "manual" ? "수동" : "자동",
            });
            if (mode === "manual") {
              showToast("이러닝 정보를 새로 불러오지 못했어요.", {
                bottomOffset: 84,
              });
            }
          }
          return;
        }

        const now = Date.now();
        setGateState("ready");
        setFatalError(null);
        setRefreshError(false);

        if (assignRes.ok) {
          setAssignments(assignRes.data);
          setAssignError(null);
        } else {
          setAssignError({
            reason: assignRes.reason,
            message: assignRes.message,
          });
        }

        if (courseRes.ok) {
          setCourses(courseRes.data);
          setCourseError(null);
        } else {
          setCourseError({
            reason: courseRes.reason,
            message: courseRes.message,
          });
        }

        if (gradeRes.ok) {
          setGrades(gradeRes.data);
          setGradeError(null);
        } else {
          setGradeError({
            reason: gradeRes.reason,
            message: gradeRes.message,
          });
        }

        setTabUpdatedAt((prev) => ({
          assignments: assignRes.ok ? now : prev.assignments,
          courses: courseRes.ok ? now : prev.courses,
          grades: gradeRes.ok ? now : prev.grades,
        }));

        if (mode === "manual") {
          if (failures.length === 0) {
            showToast("이러닝 정보를 새로 불러왔어요.", {
              bottomOffset: 84,
            });
          } else {
            showToast("일부 정보를 불러오지 못했어요.", {
              bottomOffset: 84,
            });
          }
        }
      } finally {
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [],
  );

  const retryTab = useCallback(async (tab: LmsTabKey) => {
    if (!isMobileAppEnvironment()) return;
    mixpanelTrack.lmsEvent("탭 재시도 클릭", {
      탭_이름: tab === "assignments" ? "마감 일정" : tab === "courses" ? "수강 강좌" : "성적 요약",
    });
    setRetryingTab(tab);
    try {
      if (tab === "assignments") {
        const res = await fetchUpcomingLmsAssignments();
        if (res.ok) {
          setAssignments(res.data);
          setAssignError(null);
          setRefreshError(false);
          setTabUpdatedAt((prev) => ({ ...prev, assignments: Date.now() }));
        } else {
          if (res.reason === "CONSENT_REQUIRED") {
            setGateState("consent");
            return;
          }
          setAssignError({ reason: res.reason, message: res.message });
        }
      } else if (tab === "courses") {
        const res = await fetchMyLmsCourses();
        if (res.ok) {
          setCourses(res.data);
          setCourseError(null);
          setRefreshError(false);
          setTabUpdatedAt((prev) => ({ ...prev, courses: Date.now() }));
        } else {
          if (res.reason === "CONSENT_REQUIRED") {
            setGateState("consent");
            return;
          }
          setCourseError({ reason: res.reason, message: res.message });
        }
      } else {
        const res = await fetchCourseGradesOverview();
        if (res.ok) {
          setGrades(res.data);
          setGradeError(null);
          setRefreshError(false);
          setTabUpdatedAt((prev) => ({ ...prev, grades: Date.now() }));
        } else {
          if (res.reason === "CONSENT_REQUIRED") {
            setGateState("consent");
            return;
          }
          setGradeError({ reason: res.reason, message: res.message });
        }
      }
    } finally {
      setRetryingTab(null);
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

  const handleOpenCourseDetail = useCallback(async (course: LmsCourse) => {
    mixpanelTrack.lmsEvent("강좌 상세 시트 열기", {
      강좌_id: course.id,
    });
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
  }, []);

  // courseId 기준 통합 파생 맵 (3개 탭 유기적 연동)
  const courseMap = useMemo(() => {
    const map = new Map<number, LmsCourse>();
    courses.forEach((c) => map.set(c.id, c));
    return map;
  }, [courses]);

  const courseNameFallbackMap = useMemo(() => {
    const map = new Map<number, string>();
    assignments.forEach((item) => {
      if (item.course?.id && item.course.fullname) {
        map.set(item.course.id, item.course.fullname);
      }
    });
    courses.forEach((c) => {
      if (c.fullname) {
        map.set(c.id, c.fullname);
      }
    });
    return map;
  }, [assignments, courses]);

  const courseSummaryMap = useMemo(() => {
    const map = new Map<number, CourseSummaryMeta>();
    assignments.forEach((item) => {
      const courseId = item.course?.id;
      if (!courseId) return;
      const prev = map.get(courseId) ?? { upcomingCount: 0, hasUrgent: false };
      const meta = getLmsDeadlineMeta(item.timesort);
      if (!meta.isOverdue) {
        prev.upcomingCount += 1;
        if (meta.isUrgent) prev.hasUrgent = true;
      }
      map.set(courseId, prev);
    });
    grades.forEach((g) => {
      const prev = map.get(g.courseid) ?? { upcomingCount: 0, hasUrgent: false };
      if (g.grade && g.grade !== "-") {
        prev.grade = g.grade;
      }
      map.set(g.courseid, prev);
    });
    return map;
  }, [assignments, grades]);

  const handleOpenCourseById = useCallback(
    (courseId: number, fallbackName?: string) => {
      const matched = courseMap.get(courseId);
      if (matched) {
        void handleOpenCourseDetail(matched);
        return;
      }
      void handleOpenCourseDetail({
        id: courseId,
        fullname:
          fallbackName ||
          courseNameFallbackMap.get(courseId) ||
          `과목 ID ${courseId}`,
        shortname: "",
      });
    },
    [courseMap, courseNameFallbackMap, handleOpenCourseDetail],
  );

  const handleOpenUrl = (url?: string) => {
    if (!url) return;
    mixpanelTrack.lmsEvent("외부 LMS 링크 열기", {
      링크_종류: url.includes("assign")
        ? "과제"
        : url.includes("quiz")
          ? "퀴즈"
          : url.includes("vod")
            ? "동영상"
            : "기타",
    });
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
        mixpanelTrack.lmsBridgeFailed("마감 알림 등록 실패", {
          bridgeAction: "registerLocalWatchJob",
          stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
          isBridgeAvailable: true,
          extra: {
            활동_유형: item.modulename || "과제",
            남은_시간_분: Math.round((dueTimestamp - Date.now()) / 60000),
          },
        });
        showAlert(
          "알림을 등록하지 못했어요",
          res.errorMessage || "잠시 후 다시 시도해 주세요.",
        );
        return;
      }

      mixpanelTrack.lmsEvent("마감 알림 등록 성공", {
        활동_유형: item.modulename || "과제",
        긴급_여부: Boolean(item.isUrgent),
      });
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
        }).then((ongoingRes) => {
          if (!ongoingRes.success) {
            mixpanelTrack.lmsBridgeFailed("마감 실시간 알림 시작 실패", {
              bridgeAction: "startLmsDeadlineOngoing",
              stage: classifyBridgeFailureStage(ongoingRes.errorCode, ongoingRes.errorMessage),
              errorCode: ongoingRes.errorCode,
              errorMessage: ongoingRes.errorMessage,
              isBridgeAvailable: true,
            });
          }
        }).catch((err: unknown) => {
          mixpanelTrack.lmsBridgeFailed("마감 실시간 알림 시작 예외", {
            bridgeAction: "startLmsDeadlineOngoing",
            stage: "알_수_없음",
            errorMessage: err,
            isBridgeAvailable: true,
          });
        });
      }

      showToast(`'${item.name}' 마감 알림을 켰어요.`, {
        bottomOffset: 84,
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
      showToast("마감 알림을 껐어요.", { bottomOffset: 84 });
    } finally {
      setIsCancellingReminder(false);
    }
  };

  const tabOptions: ReadonlyArray<SegmentedTabOption<LmsTabKey>> = useMemo(
    () => [
      {
        key: "assignments",
        label: "마감 일정",
        count: assignments.length,
        showDot: Boolean(assignError),
        dotTone: "error",
      },
      {
        key: "courses",
        label: "수강 강좌",
        count: courses.length,
        showDot: Boolean(courseError),
        dotTone: "error",
      },
      {
        key: "grades",
        label: "성적 요약",
        showDot: Boolean(gradeError),
        dotTone: "error",
      },
    ],
    [
      assignments.length,
      courses.length,
      assignError,
      courseError,
      gradeError,
    ],
  );

  const activeTabError =
    activeTab === "assignments"
      ? assignError
      : activeTab === "courses"
        ? courseError
        : gradeError;
  const hasAnyTabError = Boolean(assignError || courseError || gradeError);

  const syncStatus: RefreshSyncStatus =
    isRefreshing || retryingTab !== null
      ? "syncing"
      : refreshError || activeTabError
        ? "error"
        : hasAnyTabError
          ? "partial"
          : "synced";

  const currentLastUpdatedAt =
    tabUpdatedAt[activeTab] ??
    tabUpdatedAt.assignments ??
    tabUpdatedAt.courses ??
    tabUpdatedAt.grades;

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
            onChange={(nextTab) => {
              mixpanelTrack.lmsEvent("탭 전환", {
                탭_이름:
                  nextTab === "assignments"
                    ? "마감 일정"
                    : nextTab === "courses"
                      ? "수강 강좌"
                      : "성적 요약",
              });
              setActiveTab(nextTab);
            }}
            ariaLabel="이러닝 메뉴"
          />

          {activeTab === "assignments" && (
            <LmsAssignmentTab
              assignments={assignments}
              watchJobs={unifiedWatchJobs}
              registeringId={registeringId}
              errorMessage={assignError?.message ?? null}
              isAuthError={assignError?.reason === "AUTH_EXPIRED"}
              lastUpdatedAt={tabUpdatedAt.assignments}
              isRetrying={retryingTab === "assignments"}
              onRetry={() => void retryTab("assignments")}
              onRelinkPortal={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
              onOpenUrl={handleOpenUrl}
              onSelectCourseById={handleOpenCourseById}
              onToggleReminder={(item) =>
                void handleToggleAssignmentReminder(item)
              }
            />
          )}

          {activeTab === "courses" && (
            <LmsCourseTab
              courses={courses}
              courseSummaryMap={courseSummaryMap}
              errorMessage={courseError?.message ?? null}
              isAuthError={courseError?.reason === "AUTH_EXPIRED"}
              lastUpdatedAt={tabUpdatedAt.courses}
              isRetrying={retryingTab === "courses"}
              onRetry={() => void retryTab("courses")}
              onRelinkPortal={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
              onSelectCourse={(course) => void handleOpenCourseDetail(course)}
            />
          )}

          {activeTab === "grades" && (
            <LmsGradeTab
              grades={grades}
              courseNameMap={courseNameFallbackMap}
              errorMessage={gradeError?.message ?? null}
              isAuthError={gradeError?.reason === "AUTH_EXPIRED"}
              lastUpdatedAt={tabUpdatedAt.grades}
              isRetrying={retryingTab === "grades"}
              onRetry={() => void retryTab("grades")}
              onRelinkPortal={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
              onSelectCourseById={handleOpenCourseById}
            />
          )}
        </>
      )}

      <FloatingRefreshPill
        status={syncStatus}
        lastUpdatedAt={currentLastUpdatedAt}
        visible={gateState === "ready" && !isInitialLoading && !selectedCourse}
        onRefresh={() => void loadData("manual")}
      />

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

      <DeadlineReminderOptInSheet
        isOpen={optInSheet.isOpen}
        exactAlarmAllowed={optInSheet.exactAlarmAllowed}
        onClose={() => setOptInSheet((prev) => ({ ...prev, isOpen: false }))}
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
  padding: 16px ${MOBILE_PAGE_GUTTER} calc(88px + ${SAFE_AREA.BOTTOM});

  @media ${TABLET_MEDIA} {
    max-width: ${SUB_WIDE_MAX_WIDTH};
    padding: 24px 0 calc(88px + ${SAFE_AREA.BOTTOM});
  }
`;

const SkeletonSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;
