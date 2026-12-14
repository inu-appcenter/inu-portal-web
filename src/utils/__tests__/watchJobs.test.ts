import { describe, expect, it } from "vitest";
import type { CampusWatchJob } from "../../apis/agent";
import type { LocalWatchJob } from "../../apis/mobileAgentBridge";
import { ROUTES } from "../../constants/routes";
import {
  buildSmartWatchUrl,
  buildUnifiedWatchJobs,
  countActiveWatchJobsByCategory,
  findActiveAssignmentWatch,
  findActiveRoomWatch,
  findActiveSeatExpirationWatch,
  findActiveSeatWatch,
  findActiveStudySlotWatch,
} from "../watchJobs";

const makeServerJob = (overrides: Partial<CampusWatchJob> = {}): CampusWatchJob => ({
  id: 10,
  domain: "LIBRARY_SEAT",
  domainDescription: "도서관 열람실",
  targetId: "5",
  targetName: "제1열람실",
  conditionType: "ANY_SEAT",
  status: "ACTIVE",
  statusDescription: "감시 중",
  createdAt: "2026-12-04T00:00:00Z",
  expiresAt: "2026-12-04T03:00:00Z",
  remainingMinutes: 120,
  ...overrides,
});

const makeLocalJob = (overrides: Partial<LocalWatchJob> = {}): LocalWatchJob => ({
  id: "local-1",
  type: "SPECIFIC_SEAT_SNIPER",
  title: "제1열람실 42번",
  targetName: "제1열람실 42번",
  roomId: 5,
  seatId: 420,
  seatNo: "42",
  createdAt: 1_700_000_000_000,
  expiresAt: 1_700_003_600_000,
  status: "ACTIVE",
  ...overrides,
});

describe("watchJobs 유틸", () => {
  it("서버와 로컬 감시 목록을 통합하고 딥링크 경로를 생성한다", () => {
    const jobs = buildUnifiedWatchJobs(
      [makeServerJob()],
      [
        makeLocalJob(),
        makeLocalJob({
          id: "local-study",
          type: "STUDY_ROOM_SNIPER",
          title: "스터디룸 A",
          roomId: 12,
          hopeDate: "2026-12-05",
          targetHour: 14,
          seatId: undefined,
        }),
        makeLocalJob({
          id: "local-assign",
          type: "ASSIGNMENT_REMINDER",
          title: "[운영체제] 3차 과제",
          roomId: undefined,
          seatId: undefined,
        }),
      ],
      1_700_000_000_000,
    );

    expect(jobs).toHaveLength(4);
    expect(jobs[0]).toMatchObject({
      source: "SERVER",
      category: "library",
      targetRoute: `${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=5`,
    });
    expect(jobs[1]).toMatchObject({
      source: "LOCAL",
      category: "library",
      remainingMinutes: 60,
      targetRoute: `${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=5&seatId=420`,
    });
    expect(jobs[2]).toMatchObject({
      category: "library",
      targetRoute: `${ROUTES.SERVICES.LIBRARY}?tab=study&roomId=12&date=2026-12-05&hour=14`,
    });
    expect(jobs[3]).toMatchObject({
      category: "assignment",
      targetRoute: ROUTES.SERVICES.LMS,
    });
  });

  it("null/undefined 입력을 안전하게 빈 배열로 처리한다", () => {
    expect(buildUnifiedWatchJobs(null, undefined)).toEqual([]);
  });

  it("ACTIVE 상태인 항목만 매칭하고 CANCELLED/EXPIRED는 제외한다", () => {
    const jobs = buildUnifiedWatchJobs(
      [
        makeServerJob({ id: 1, targetId: "7", status: "CANCELLED" }),
        makeServerJob({ id: 2, targetId: "8", status: "ACTIVE" }),
      ],
      [
        makeLocalJob({ id: "l1", type: "SPECIFIC_SEAT_SNIPER", seatId: 100, status: "EXPIRED" }),
        makeLocalJob({ id: "l2", type: "SPECIFIC_SEAT_SNIPER", seatId: 101, status: "ACTIVE" }),
        makeLocalJob({
          id: "l3",
          type: "STUDY_ROOM_SNIPER",
          roomId: 3,
          hopeDate: "2026-12-04",
          targetHour: 15,
          status: "ACTIVE",
        }),
        makeLocalJob({ id: "l4", type: "SEAT_EXPIRATION", status: "ACTIVE" }),
        makeLocalJob({
          id: "l5",
          type: "ASSIGNMENT_REMINDER",
          title: "[알고리즘] 과제 1",
          status: "ACTIVE",
        }),
      ],
    );

    expect(findActiveRoomWatch(jobs, 7)).toBeUndefined();
    expect(findActiveRoomWatch(jobs, 8)?.id).toBe(2);
    expect(findActiveSeatWatch(jobs, 100)).toBeUndefined();
    expect(findActiveSeatWatch(jobs, 101)?.id).toBe("l2");
    expect(findActiveStudySlotWatch(jobs, 3, "2026-12-04", 15)?.id).toBe("l3");
    expect(findActiveStudySlotWatch(jobs, 3, "2026-12-04", 16)).toBeUndefined();
    expect(findActiveSeatExpirationWatch(jobs)?.id).toBe("l4");
    expect(findActiveAssignmentWatch(jobs, "[알고리즘] 과제 1")?.id).toBe("l5");

    expect(countActiveWatchJobsByCategory(jobs, "library")).toBe(4);
    expect(countActiveWatchJobsByCategory(jobs, "assignment")).toBe(1);
  });

  it("buildSmartWatchUrl이 알림함 빈자리·마감 탭 URL과 filter/from 쿼리를 올바르게 조합한다", () => {
    expect(buildSmartWatchUrl()).toBe(`${ROUTES.BOARD.ALERT}?tab=watch`);
    expect(buildSmartWatchUrl({ filter: "all" })).toBe(
      `${ROUTES.BOARD.ALERT}?tab=watch`,
    );
    expect(buildSmartWatchUrl({ filter: "library", from: "library" })).toBe(
      `${ROUTES.BOARD.ALERT}?tab=watch&filter=library&from=library`,
    );
    expect(buildSmartWatchUrl({ filter: "assignment", from: "lms" })).toBe(
      `${ROUTES.BOARD.ALERT}?tab=watch&filter=assignment&from=lms`,
    );
  });
});
