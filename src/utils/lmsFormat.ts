export const LMS_URGENT_DAYS_THRESHOLD = 3;

export interface LmsDeadlineMeta {
  isOverdue: boolean;
  isToday: boolean;
  isUrgent: boolean;
  daysRemaining: number;
  badgeText: string;
  formattedDue: string;
}

/**
 * LMS 마감 타임스탬프(초 단위)를 기준으로 D-Day, 긴급 여부, 포맷된 일시를 계산한다.
 */
export function getLmsDeadlineMeta(
  timesortSec: number,
  nowMs: number = Date.now(),
): LmsDeadlineMeta {
  const dueMs = timesortSec * 1000;
  const diffMs = dueMs - nowMs;
  const isOverdue = diffMs < 0;

  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const daysRemaining = isOverdue
    ? -Math.floor(Math.abs(diffMs) / (24 * 60 * 60 * 1000))
    : Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  const isToday = !isOverdue && diffMs < 24 * 60 * 60 * 1000;
  const isUrgent = !isOverdue && daysRemaining <= LMS_URGENT_DAYS_THRESHOLD;

  let badgeText: string;
  if (isOverdue) {
    badgeText = "마감됨";
  } else if (diffHours < 1) {
    badgeText = "곧 마감";
  } else if (diffHours < 24) {
    badgeText = `${diffHours}시간 남음`;
  } else {
    badgeText = `D-${daysRemaining}`;
  }

  let formattedDue = "";
  if (Number.isFinite(dueMs)) {
    try {
      formattedDue = new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(dueMs));
    } catch {
      formattedDue = new Date(dueMs).toLocaleDateString("ko-KR");
    }
  }

  return {
    isOverdue,
    isToday,
    isUrgent,
    daysRemaining,
    badgeText,
    formattedDue,
  };
}

/**
 * LMS 모듈 유형 코드를 사용자용 한국어 라벨로 변환한다.
 */
export function getLmsModuleTypeLabel(modname?: string): string {
  switch (modname) {
    case "vod":
      return "온라인 강의";
    case "assign":
      return "과제";
    case "quiz":
      return "퀴즈/시험";
    case "folder":
    case "resource":
      return "자료";
    default:
      return "학습";
  }
}

/**
 * 출석·제출·응시 완료 추적 대상 모듈인지 확인한다.
 */
export function isTrackableLmsModule(modname?: string): boolean {
  return modname === "vod" || modname === "assign" || modname === "quiz";
}

/**
 * 과제/학습 항목의 마감 알림 등록 키를 생성한다.
 * 모바일 앱의 LocalWatchJob(ASSIGNMENT_REMINDER)과 매칭하기 위해 사용한다.
 */
export function buildLmsReminderTitle(courseName: string | undefined, itemName: string): string {
  return `[과제/학습 마감] ${courseName || "LMS"}: ${itemName}`;
}
