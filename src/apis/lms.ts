import {
  executeAgentActionBridge,
  checkLmsAccountLinked,
  isMobileAppEnvironment,
} from "./mobileAgentBridge";
import { getLmsDeadlineMeta } from "@/utils/lmsFormat";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";

export interface LmsAssignmentEvent {
  id: number;
  name: string;
  description?: string;
  course?: {
    id: number;
    fullname: string;
    shortname?: string;
  };
  modulename?: string;
  activityname?: string;
  timesort: number; // unix timestamp (seconds)
  formattedTime?: string;
  isUrgent?: boolean;
  isOverdue?: boolean;
  daysRemaining?: number;
  url?: string;
  actionName?: string;
  isCompleted?: boolean;
}

export interface LmsCourse {
  id: number;
  fullname: string;
  shortname: string;
  enrolledusercount?: number;
}

export interface LmsModule {
  id: number; // cmid
  name: string;
  modname: string; // 'vod', 'assign', 'quiz', 'ubboard', 'resource', 'folder'
  instance?: number;
  url?: string;
  isCompleted?: boolean;
}

export interface LmsSection {
  id: number;
  name: string;
  summary?: string;
  modules: LmsModule[];
}

export interface LmsCourseGrade {
  courseid: number;
  grade: string;
  rawgrade?: string;
  rank?: number;
}

export type LmsErrorReason =
  | "NOT_IN_APP"
  | "CONSENT_REQUIRED"
  | "AUTH_EXPIRED"
  | "NETWORK_ERROR"
  | "UNKNOWN";

export type LmsFetchResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: LmsErrorReason; message: string };

const LMS_SERVER_URL = "https://lms.inu.ac.kr/webservice/rest/server.php";
let cachedLmsUserId: number | null = null;

/**
 * 모바일 브릿지 오류 응답을 표준 LmsErrorReason으로 분류한다.
 */
export function classifyLmsBridgeError(res?: {
  errorCode?: string;
  errorMessage?: string;
}): LmsErrorReason {
  const code = (res?.errorCode || "").toUpperCase();
  const msg = (res?.errorMessage || "").toLowerCase();

  if (code === "NOT_IN_MOBILE_APP") {
    return "NOT_IN_APP";
  }
  if (code === "CONSENT_REQUIRED") {
    return "CONSENT_REQUIRED";
  }
  if (
    code.includes("AUTH") ||
    code.includes("TOKEN") ||
    code.includes("401") ||
    code.includes("LOGIN") ||
    msg.includes("auth") ||
    msg.includes("login") ||
    msg.includes("token") ||
    msg.includes("401") ||
    msg.includes("연동") ||
    msg.includes("만료") ||
    msg.includes("비밀번호")
  ) {
    return "AUTH_EXPIRED";
  }
  if (
    code.includes("TIMEOUT") ||
    code.includes("NETWORK") ||
    msg.includes("timeout") ||
    msg.includes("network") ||
    msg.includes("시간이 초과") ||
    msg.includes("네트워크")
  ) {
    return "NETWORK_ERROR";
  }
  return "UNKNOWN";
}

function getDefaultErrorMessage(reason: LmsErrorReason): string {
  switch (reason) {
    case "NOT_IN_APP":
      return "이러닝은 INTIP 모바일 앱에서 이용할 수 있어요.";
    case "CONSENT_REQUIRED":
      return "포털 정보 불러오기에 동의해야 이용할 수 있어요.";
    case "AUTH_EXPIRED":
      return "이러닝 인증이 만료됐거나 계정 정보가 맞지 않아요. 포털 계정을 다시 연동해 주세요.";
    case "NETWORK_ERROR":
      return "이러닝 서버 응답이 지연되고 있어요. 잠시 후 다시 시도해 주세요.";
    default:
      return "이러닝 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
  }
}

const LMS_ERROR_REASON_KO: Record<LmsErrorReason, string> = {
  NOT_IN_APP: "앱_환경_아님",
  CONSENT_REQUIRED: "동의_미완료",
  AUTH_EXPIRED: "인증_만료",
  NETWORK_ERROR: "네트워크_오류",
  UNKNOWN: "알_수_없음",
};

function trackLmsFailure(
  actionLabel: string,
  wsfunction: string,
  startedAt: number,
  res?: { errorCode?: string; errorMessage?: string },
  extra?: Record<string, unknown>,
) {
  const reason = classifyLmsBridgeError(res);
  mixpanelTrack.lmsBridgeFailed(actionLabel, {
    bridgeAction: wsfunction,
    stage: classifyBridgeFailureStage(res?.errorCode, res?.errorMessage),
    errorCode: res?.errorCode,
    errorMessage: res?.errorMessage,
    durationMs: Date.now() - startedAt,
    isBridgeAvailable: isMobileAppEnvironment(),
    extra: {
      이러닝_오류_유형: LMS_ERROR_REASON_KO[reason],
      ...extra,
    },
  });
}

function makeFailure<T>(
  res?: { errorCode?: string; errorMessage?: string },
): LmsFetchResult<T> {
  const reason = classifyLmsBridgeError(res);
  return {
    ok: false,
    reason,
    message: res?.errorMessage || getDefaultErrorMessage(reason),
  };
}

interface RawLmsEvent {
  id: number;
  name: string;
  description?: string;
  course?: {
    id: number;
    fullname: string;
    shortname?: string;
  };
  modulename?: string;
  activityname?: string;
  timesort: number;
  url?: string;
  action?: {
    url?: string;
    name?: string;
  };
}

interface RawLmsCourse {
  id: number;
  fullname: string;
  shortname: string;
  enrolledusercount?: number;
}

interface RawLmsModule {
  id: number;
  name: string;
  modname: string;
  instance?: number;
  url?: string;
}

interface RawLmsSection {
  id: number;
  name?: string;
  summary?: string;
  modules?: RawLmsModule[];
}

interface RawLmsCompletionStatus {
  cmid: number;
  state?: number;
  isoverallcomplete?: boolean;
}

interface RawLmsGrade {
  courseid: number;
  grade: string;
  rawgrade?: string;
  rank?: number;
}

/**
 * 1. 다가오는 과제, 퀴즈 및 동영상 학습 일정 조회 (에러 상태 포함)
 */
export async function fetchUpcomingLmsAssignments(
  daysAhead = 14,
): Promise<LmsFetchResult<LmsAssignmentEvent[]>> {
  if (!isMobileAppEnvironment()) {
    return {
      ok: false,
      reason: "NOT_IN_APP",
      message: getDefaultErrorMessage("NOT_IN_APP"),
    };
  }

  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const timesortfrom = nowSec - 86400 * 2;
  const timesortto = nowSec + 86400 * daysAhead;

  try {
    const res = await executeAgentActionBridge({
      actionId: `act_lms_upcoming_${nowMs}`,
      authDomain: "LMS",
      request: {
        method: "GET",
        url: LMS_SERVER_URL,
        params: {
          wsfunction: "core_calendar_get_action_events_by_timesort",
          timesortfrom,
          timesortto,
          limitnum: 25,
        },
      },
    });

    if (!res.success) {
      trackLmsFailure("과제 일정 조회 실패", "core_calendar_get_action_events_by_timesort", nowMs, res, {
        조회_기간_일: daysAhead,
      });
      return makeFailure(res);
    }

    const dataObj = res.data as { events?: RawLmsEvent[] } | undefined;
    const rawEvents: RawLmsEvent[] = Array.isArray(dataObj?.events)
      ? dataObj.events
      : [];
    const mapped = rawEvents
      .map((ev: RawLmsEvent): LmsAssignmentEvent => {
        const meta = getLmsDeadlineMeta(ev.timesort, nowMs);
        return {
          id: ev.id,
          name: ev.name,
          description: ev.description,
          course: ev.course,
          modulename: ev.modulename,
          activityname: ev.activityname,
          timesort: ev.timesort,
          daysRemaining: meta.daysRemaining,
          isUrgent: meta.isUrgent,
          isOverdue: meta.isOverdue,
          url: ev.url || ev.action?.url,
          actionName: ev.action?.name,
        };
      })
      .sort((a, b) => a.timesort - b.timesort);

    mixpanelTrack.lmsEvent("과제 일정 조회 성공", {
      조회_기간_일: daysAhead,
      과제_수: mapped.length,
      긴급_과제_수: mapped.filter((e) => e.isUrgent).length,
      마감_초과_과제_수: mapped.filter((e) => e.isOverdue).length,
      소요_시간_ms: Date.now() - nowMs,
    });
    return { ok: true, data: mapped };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    trackLmsFailure("과제 일정 조회 예외", "core_calendar_get_action_events_by_timesort", nowMs, {
      errorCode: "LMS_EXCEPTION",
      errorMessage: message,
    });
    return makeFailure({ errorMessage: message });
  }
}

/**
 * 1-legacy. 다가오는 과제, 퀴즈 및 동영상 학습 일정 조회
 */
export async function getUpcomingLmsAssignments(
  daysAhead = 14,
): Promise<LmsAssignmentEvent[]> {
  const res = await fetchUpcomingLmsAssignments(daysAhead);
  return res.ok ? res.data : [];
}

async function resolveLmsUserId(): Promise<LmsFetchResult<number>> {
  const lmsStatus = await checkLmsAccountLinked();
  const linkedUserId = lmsStatus.user?.id as number | undefined;
  if (linkedUserId) {
    cachedLmsUserId = linkedUserId;
    return { ok: true, data: linkedUserId };
  }

  if (!lmsStatus.linked) {
    cachedLmsUserId = null;
    return {
      ok: false,
      reason: "AUTH_EXPIRED",
      message: getDefaultErrorMessage("AUTH_EXPIRED"),
    };
  }

  if (cachedLmsUserId) {
    return { ok: true, data: cachedLmsUserId };
  }

  // linked=true이지만 user.id가 캐시되지 않은 경우 사이트 정보 API로 userid 보완 조회
  const siteRes = await executeAgentActionBridge({
    actionId: `act_lms_site_info_${Date.now()}`,
    authDomain: "LMS",
    request: {
      method: "GET",
      url: LMS_SERVER_URL,
      params: {
        wsfunction: "core_webservice_get_site_info",
      },
    },
  });

  if (!siteRes.success) {
    return makeFailure<number>(siteRes);
  }

  const siteData = siteRes.data as { userid?: number } | undefined;
  if (typeof siteData?.userid === "number" && siteData.userid > 0) {
    cachedLmsUserId = siteData.userid;
    return { ok: true, data: siteData.userid };
  }

  return {
    ok: false,
    reason: "AUTH_EXPIRED",
    message: getDefaultErrorMessage("AUTH_EXPIRED"),
  };
}

/**
 * 2. 수강 중인 강좌 목록 조회 (에러 상태 포함)
 */
export async function fetchMyLmsCourses(): Promise<LmsFetchResult<LmsCourse[]>> {
  if (!isMobileAppEnvironment()) {
    return {
      ok: false,
      reason: "NOT_IN_APP",
      message: getDefaultErrorMessage("NOT_IN_APP"),
    };
  }

  const startedAt = Date.now();
  try {
    const userRes = await resolveLmsUserId();
    if (!userRes.ok) {
      trackLmsFailure("수강 강좌 조회 실패", "resolveLmsUserId", startedAt, {
        errorCode: userRes.reason,
        errorMessage: userRes.message,
      });
      return userRes;
    }

    const res = await executeAgentActionBridge({
      actionId: `act_lms_courses_${Date.now()}`,
      authDomain: "LMS",
      request: {
        method: "GET",
        url: LMS_SERVER_URL,
        params: {
          wsfunction: "core_enrol_get_users_courses",
          userid: userRes.data,
        },
      },
    });

    if (!res.success) {
      trackLmsFailure("수강 강좌 조회 실패", "core_enrol_get_users_courses", startedAt, res);
      return makeFailure(res);
    }

    const list: RawLmsCourse[] = Array.isArray(res.data)
      ? (res.data as RawLmsCourse[])
      : [];
    mixpanelTrack.lmsEvent("수강 강좌 조회 성공", {
      강좌_수: list.length,
      소요_시간_ms: Date.now() - startedAt,
    });
    return {
      ok: true,
      data: list.map((c: RawLmsCourse) => ({
        id: c.id,
        fullname: c.fullname,
        shortname: c.shortname,
        enrolledusercount: c.enrolledusercount,
      })),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    trackLmsFailure("수강 강좌 조회 예외", "core_enrol_get_users_courses", startedAt, {
      errorCode: "LMS_EXCEPTION",
      errorMessage: message,
    });
    return makeFailure({ errorMessage: message });
  }
}

/**
 * 2-legacy. 수강 중인 강좌 목록 조회 (core_enrol_get_users_courses)
 */
export async function getMyLmsCourses(): Promise<LmsCourse[]> {
  const res = await fetchMyLmsCourses();
  return res.ok ? res.data : [];
}

/**
 * 3. 강좌별 주차/섹션 학습 콘텐츠 목록 조회 (에러 상태 포함)
 */
export async function fetchCourseContents(
  courseId: number,
): Promise<LmsFetchResult<LmsSection[]>> {
  if (!isMobileAppEnvironment()) {
    return {
      ok: false,
      reason: "NOT_IN_APP",
      message: getDefaultErrorMessage("NOT_IN_APP"),
    };
  }

  const startedAt = Date.now();
  try {
    const res = await executeAgentActionBridge({
      actionId: `act_course_contents_${courseId}_${Date.now()}`,
      authDomain: "LMS",
      request: {
        method: "GET",
        url: LMS_SERVER_URL,
        params: {
          wsfunction: "core_course_get_contents",
          courseid: courseId,
        },
      },
    });

    if (!res.success) {
      trackLmsFailure("강좌 콘텐츠 조회 실패", "core_course_get_contents", startedAt, res, {
        강좌_id: courseId,
      });
      return makeFailure(res);
    }

    const sections: RawLmsSection[] = Array.isArray(res.data)
      ? (res.data as RawLmsSection[])
      : [];
    mixpanelTrack.lmsEvent("강좌 콘텐츠 조회 성공", {
      강좌_id: courseId,
      섹션_수: sections.length,
      모듈_수: sections.reduce((sum, s) => sum + (s.modules?.length ?? 0), 0),
      소요_시간_ms: Date.now() - startedAt,
    });
    return {
      ok: true,
      data: sections.map((sec: RawLmsSection) => ({
        id: sec.id,
        name: sec.name || "주차",
        summary: sec.summary,
        modules: (sec.modules || []).map((m: RawLmsModule) => ({
          id: m.id,
          name: m.name,
          modname: m.modname,
          instance: m.instance,
          url: m.url,
        })),
      })),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    trackLmsFailure("강좌 콘텐츠 조회 예외", "core_course_get_contents", startedAt, {
      errorCode: "LMS_EXCEPTION",
      errorMessage: message,
    }, { 강좌_id: courseId });
    return makeFailure({ errorMessage: message });
  }
}

/**
 * 3-legacy. 강좌별 주차/섹션 학습 콘텐츠 목록 조회 (core_course_get_contents)
 */
export async function getCourseContents(courseId: number): Promise<LmsSection[]> {
  const res = await fetchCourseContents(courseId);
  return res.ok ? res.data : [];
}

/**
 * 4. 강좌별 학습 활동 완료 상태 조회 (에러 상태 포함)
 */
export async function fetchCourseCompletionMap(
  courseId: number,
): Promise<LmsFetchResult<Record<number, boolean>>> {
  if (!isMobileAppEnvironment()) {
    return {
      ok: false,
      reason: "NOT_IN_APP",
      message: getDefaultErrorMessage("NOT_IN_APP"),
    };
  }

  const startedAt = Date.now();
  try {
    const userRes = await resolveLmsUserId();
    if (!userRes.ok) {
      trackLmsFailure("학습 완료 현황 조회 실패", "resolveLmsUserId", startedAt, {
        errorCode: userRes.reason,
        errorMessage: userRes.message,
      }, { 강좌_id: courseId });
      return userRes;
    }

    const res = await executeAgentActionBridge({
      actionId: `act_course_completion_${courseId}_${Date.now()}`,
      authDomain: "LMS",
      request: {
        method: "GET",
        url: LMS_SERVER_URL,
        params: {
          wsfunction: "core_completion_get_activities_completion_status",
          courseid: courseId,
          userid: userRes.data,
        },
      },
    });

    if (!res.success) {
      trackLmsFailure(
        "학습 완료 현황 조회 실패",
        "core_completion_get_activities_completion_status",
        startedAt,
        res,
        { 강좌_id: courseId },
      );
      return makeFailure(res);
    }

    const completionMap: Record<number, boolean> = {};
    const statusData = res.data as
      | { statuses?: RawLmsCompletionStatus[] }
      | undefined;
    if (Array.isArray(statusData?.statuses)) {
      statusData.statuses.forEach((st: RawLmsCompletionStatus) => {
        completionMap[st.cmid] =
          st.state === 1 || st.state === 2 || Boolean(st.isoverallcomplete);
      });
    }

    return { ok: true, data: completionMap };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    return makeFailure({ errorMessage: message });
  }
}

/**
 * 4-legacy. 강좌별 학습 활동 완료 상태 조회 (core_completion_get_activities_completion_status)
 */
export async function getCourseCompletionMap(
  courseId: number,
): Promise<Record<number, boolean>> {
  const res = await fetchCourseCompletionMap(courseId);
  return res.ok ? res.data : {};
}

/**
 * 5. 강좌 성적 개요 조회 (에러 상태 포함)
 */
export async function fetchCourseGradesOverview(): Promise<
  LmsFetchResult<LmsCourseGrade[]>
> {
  if (!isMobileAppEnvironment()) {
    return {
      ok: false,
      reason: "NOT_IN_APP",
      message: getDefaultErrorMessage("NOT_IN_APP"),
    };
  }

  const startedAt = Date.now();
  try {
    const res = await executeAgentActionBridge({
      actionId: `act_course_grades_${Date.now()}`,
      authDomain: "LMS",
      request: {
        method: "GET",
        url: LMS_SERVER_URL,
        params: {
          wsfunction: "gradereport_overview_get_course_grades",
        },
      },
    });

    if (!res.success) {
      trackLmsFailure("성적 개요 조회 실패", "gradereport_overview_get_course_grades", startedAt, res);
      return makeFailure(res);
    }

    const gradeData = res.data as { grades?: RawLmsGrade[] } | undefined;
    const list: RawLmsGrade[] = Array.isArray(gradeData?.grades)
      ? gradeData.grades
      : [];
    mixpanelTrack.lmsEvent("성적 개요 조회 성공", {
      강좌_수: list.length,
      소요_시간_ms: Date.now() - startedAt,
    });
    return {
      ok: true,
      data: list.map((g: RawLmsGrade) => ({
        courseid: g.courseid,
        grade: g.grade,
        rawgrade: g.rawgrade,
        rank: g.rank,
      })),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : undefined;
    trackLmsFailure("성적 개요 조회 예외", "gradereport_overview_get_course_grades", startedAt, {
      errorCode: "LMS_EXCEPTION",
      errorMessage: message,
    });
    return makeFailure({ errorMessage: message });
  }
}

/**
 * 5-legacy. 강좌 성적 개요 조회 (gradereport_overview_get_course_grades)
 */
export async function getCourseGradesOverview(): Promise<LmsCourseGrade[]> {
  const res = await fetchCourseGradesOverview();
  return res.ok ? res.data : [];
}
