import type { CampusWatchJob } from "../apis/agent";
import type { LocalWatchJob } from "../apis/mobileAgentBridge";
import { ROUTES } from "../constants/routes";

export type WatchCategory = "library" | "assignment";
export type WatchFilterParam = "all" | WatchCategory;
export type WatchFromParam = "library" | "lms";

export interface UnifiedWatchJob {
  source: "SERVER" | "LOCAL";
  id: string | number;
  category: WatchCategory;
  domainName: string;
  targetName: string;
  conditionDesc: string;
  status: "ACTIVE" | "NOTIFIED" | "EXPIRED" | "CANCELLED";
  remainingMinutes?: number;
  createdAt: string | number;
  targetRoute?: string;
  rawServerJob?: CampusWatchJob;
  rawLocalJob?: LocalWatchJob;
}

function buildServerTargetRoute(job: CampusWatchJob): string {
  const domain = (job.domain || "").toUpperCase();
  if (domain.includes("LMS") || domain.includes("ASSIGNMENT")) {
    return ROUTES.SERVICES.LMS;
  }

  const parsedRoomId = Number(job.targetId);
  if (Number.isInteger(parsedRoomId) && parsedRoomId > 0) {
    return `${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=${parsedRoomId}`;
  }
  return ROUTES.SERVICES.LIBRARY;
}

function buildLocalTargetRoute(job: LocalWatchJob): string {
  switch (job.type) {
    case "ROOM_ANY_SEAT":
      return job.roomId
        ? `${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=${job.roomId}`
        : `${ROUTES.SERVICES.LIBRARY}?tab=seats`;
    case "SPECIFIC_SEAT_SNIPER":
      if (job.roomId) {
        return `${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=${job.roomId}${
          job.seatId ? `&seatId=${job.seatId}` : ""
        }`;
      }
      return `${ROUTES.SERVICES.LIBRARY}?tab=seats`;
    case "STUDY_ROOM_SNIPER":
      if (job.roomId) {
        const params = new URLSearchParams({
          tab: "study",
          roomId: String(job.roomId),
        });
        if (job.hopeDate) params.set("date", job.hopeDate);
        if (job.targetHour !== undefined) {
          params.set("hour", String(job.targetHour));
        }
        return `${ROUTES.SERVICES.LIBRARY}?${params.toString()}`;
      }
      return `${ROUTES.SERVICES.LIBRARY}?tab=study`;
    case "SEAT_EXPIRATION":
      return `${ROUTES.SERVICES.LIBRARY}?tab=my`;
    case "ASSIGNMENT_REMINDER":
      return ROUTES.SERVICES.LMS;
    default:
      return ROUTES.SERVICES.LIBRARY;
  }
}

export function buildUnifiedWatchJobs(
  serverJobs: CampusWatchJob[] | null | undefined,
  localJobs: LocalWatchJob[] | null | undefined,
  nowMs: number = Date.now(),
): UnifiedWatchJob[] {
  const serverItems: UnifiedWatchJob[] = (
    Array.isArray(serverJobs) ? serverJobs : []
  ).map((s) => {
    const domain = (s.domain || "").toUpperCase();
    const isAssignment = domain.includes("LMS") || domain.includes("ASSIGNMENT");

    return {
      source: "SERVER",
      id: s.id,
      category: isAssignment ? "assignment" : "library",
      domainName: s.domainDescription || "도서관 열람실",
      targetName: s.targetName,
      conditionDesc: isAssignment
        ? "과제 마감 전에 알려드려요."
        : "빈자리가 생기면 알려드려요.",
      status: s.status,
      remainingMinutes: s.remainingMinutes,
      createdAt: s.createdAt,
      targetRoute: buildServerTargetRoute(s),
      rawServerJob: s,
    };
  });

  const localItems: UnifiedWatchJob[] = (
    Array.isArray(localJobs) ? localJobs : []
  ).map((l) => {
    const remainMs = Math.max(0, (l.expiresAt || 0) - nowMs);
    const remainMin = Math.ceil(remainMs / (60 * 1000));

    let category: WatchCategory = "library";
    let domainName = "도서관 알림";
    let conditionDesc = "조건을 만족하면 알려드려요.";

    if (l.type === "STUDY_ROOM_SNIPER") {
      domainName = "스터디룸 취소표";
      conditionDesc = "선택한 시간대에 취소표가 나오면 알려드려요.";
    } else if (l.type === "SPECIFIC_SEAT_SNIPER") {
      domainName = "특정 좌석 빈자리";
      conditionDesc = "해당 좌석이 반납되면 알려드려요.";
    } else if (l.type === "ROOM_ANY_SEAT") {
      domainName = "열람실 빈자리";
      conditionDesc = "열람실에 빈자리가 생기면 알려드려요.";
    } else if (l.type === "SEAT_EXPIRATION") {
      domainName = "좌석 만료 알림";
      conditionDesc = "이용 종료 20분 전에 알려드려요.";
    } else if (l.type === "ASSIGNMENT_REMINDER") {
      category = "assignment";
      domainName = "과제 마감 알림";
      conditionDesc = "과제 마감 전에 알려드려요.";
    }

    return {
      source: "LOCAL",
      id: l.id,
      category,
      domainName,
      targetName: l.title || l.targetName,
      conditionDesc,
      status: l.status,
      remainingMinutes: remainMin,
      createdAt: l.createdAt,
      targetRoute: buildLocalTargetRoute(l),
      rawLocalJob: l,
    };
  });

  return [...serverItems, ...localItems];
}

export function findActiveRoomWatch(
  jobs: UnifiedWatchJob[],
  roomId: number,
): UnifiedWatchJob | undefined {
  return jobs.find((job) => {
    if (job.status !== "ACTIVE") return false;
    if (job.source === "LOCAL" && job.rawLocalJob) {
      return (
        job.rawLocalJob.type === "ROOM_ANY_SEAT" &&
        job.rawLocalJob.roomId === roomId
      );
    }
    if (job.source === "SERVER" && job.rawServerJob) {
      return Number(job.rawServerJob.targetId) === roomId;
    }
    return false;
  });
}

export function findActiveSeatWatch(
  jobs: UnifiedWatchJob[],
  seatId: number,
): UnifiedWatchJob | undefined {
  return jobs.find(
    (job) =>
      job.status === "ACTIVE" &&
      job.source === "LOCAL" &&
      job.rawLocalJob?.type === "SPECIFIC_SEAT_SNIPER" &&
      job.rawLocalJob.seatId === seatId,
  );
}

export function findActiveStudySlotWatch(
  jobs: UnifiedWatchJob[],
  roomId: number,
  hopeDate: string,
  targetHour: number,
): UnifiedWatchJob | undefined {
  return jobs.find(
    (job) =>
      job.status === "ACTIVE" &&
      job.source === "LOCAL" &&
      job.rawLocalJob?.type === "STUDY_ROOM_SNIPER" &&
      job.rawLocalJob.roomId === roomId &&
      job.rawLocalJob.hopeDate === hopeDate &&
      job.rawLocalJob.targetHour === targetHour,
  );
}

export function findActiveSeatExpirationWatch(
  jobs: UnifiedWatchJob[],
): UnifiedWatchJob | undefined {
  return jobs.find(
    (job) =>
      job.status === "ACTIVE" &&
      job.source === "LOCAL" &&
      job.rawLocalJob?.type === "SEAT_EXPIRATION",
  );
}

export function findActiveAssignmentWatch(
  jobs: UnifiedWatchJob[],
  reminderTitle: string,
): UnifiedWatchJob | undefined {
  return jobs.find(
    (job) =>
      job.status === "ACTIVE" &&
      job.source === "LOCAL" &&
      job.rawLocalJob?.type === "ASSIGNMENT_REMINDER" &&
      (job.rawLocalJob.title === reminderTitle ||
        job.targetName === reminderTitle),
  );
}

export function countActiveWatchJobsByCategory(
  jobs: UnifiedWatchJob[],
  category: WatchCategory,
): number {
  return jobs.filter(
    (job) => job.status === "ACTIVE" && job.category === category,
  ).length;
}

export function buildSmartWatchUrl(options?: {
  filter?: WatchFilterParam;
  from?: WatchFromParam;
}): string {
  const params = new URLSearchParams();
  if (options?.filter && options.filter !== "all") {
    params.set("filter", options.filter);
  }
  if (options?.from) {
    params.set("from", options.from);
  }
  const query = params.toString();
  return query
    ? `${ROUTES.MYPAGE.SMART_WATCH}?${query}`
    : ROUTES.MYPAGE.SMART_WATCH;
}
