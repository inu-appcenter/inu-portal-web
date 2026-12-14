import { describe, expect, it } from "vitest";
import { classifyLmsBridgeError } from "../../apis/lms";
import {
  buildLmsReminderTitle,
  getLmsDeadlineMeta,
  getLmsModuleTypeLabel,
  isTrackableLmsModule,
} from "../lmsFormat";

describe("getLmsDeadlineMeta", () => {
  const baseNowMs = new Date("2026-12-04T12:00:00+09:00").getTime();

  it("마감 시간이 지났으면 마감됨과 isOverdue=true, isUrgent=false를 반환한다", () => {
    const pastSec = Math.floor((baseNowMs - 60 * 60 * 1000) / 1000);
    const meta = getLmsDeadlineMeta(pastSec, baseNowMs);

    expect(meta.isOverdue).toBe(true);
    expect(meta.isUrgent).toBe(false);
    expect(meta.badgeText).toBe("마감됨");
  });

  it("1시간 미만으로 남았으면 곧 마감과 isUrgent=true를 반환한다", () => {
    const soonSec = Math.floor((baseNowMs + 30 * 60 * 1000) / 1000);
    const meta = getLmsDeadlineMeta(soonSec, baseNowMs);

    expect(meta.isOverdue).toBe(false);
    expect(meta.isToday).toBe(true);
    expect(meta.isUrgent).toBe(true);
    expect(meta.badgeText).toBe("곧 마감");
  });

  it("5시간 남았으면 5시간 남음과 isUrgent=true를 반환한다", () => {
    const fiveHoursSec = Math.floor((baseNowMs + 5 * 60 * 60 * 1000) / 1000);
    const meta = getLmsDeadlineMeta(fiveHoursSec, baseNowMs);

    expect(meta.isOverdue).toBe(false);
    expect(meta.isToday).toBe(true);
    expect(meta.isUrgent).toBe(true);
    expect(meta.badgeText).toBe("5시간 남음");
    expect(meta.formattedDue.length).toBeGreaterThan(0);
  });

  it("D-3 이내는 isUrgent=true, D-4 이상은 isUrgent=false를 반환한다", () => {
    const threeDaysSec = Math.floor((baseNowMs + 72 * 60 * 60 * 1000) / 1000);
    const fourDaysSec = Math.floor((baseNowMs + 96 * 60 * 60 * 1000) / 1000);

    const d3 = getLmsDeadlineMeta(threeDaysSec, baseNowMs);
    const d4 = getLmsDeadlineMeta(fourDaysSec, baseNowMs);

    expect(d3.badgeText).toBe("D-3");
    expect(d3.isUrgent).toBe(true);

    expect(d4.badgeText).toBe("D-4");
    expect(d4.isUrgent).toBe(false);
  });
});

describe("LMS 모듈 및 리마인더 유틸", () => {
  it("모듈 유형 라벨과 추적 가능 여부를 올바르게 판별한다", () => {
    expect(getLmsModuleTypeLabel("vod")).toBe("온라인 강의");
    expect(getLmsModuleTypeLabel("assign")).toBe("과제");
    expect(getLmsModuleTypeLabel("quiz")).toBe("퀴즈/시험");
    expect(getLmsModuleTypeLabel("resource")).toBe("자료");

    expect(isTrackableLmsModule("vod")).toBe(true);
    expect(isTrackableLmsModule("assign")).toBe(true);
    expect(isTrackableLmsModule("quiz")).toBe(true);
    expect(isTrackableLmsModule("resource")).toBe(false);
  });

  it("리마인더 제목 키를 일관된 형식으로 생성한다", () => {
    expect(buildLmsReminderTitle("자료구조", "과제 1")).toBe(
      "[과제/학습 마감] 자료구조: 과제 1",
    );
    expect(buildLmsReminderTitle(undefined, "퀴즈")).toBe(
      "[과제/학습 마감] LMS: 퀴즈",
    );
  });
});

describe("classifyLmsBridgeError", () => {
  it("브릿지 오류 코드를 표준 LmsErrorReason으로 분류한다", () => {
    expect(classifyLmsBridgeError({ errorCode: "NOT_IN_MOBILE_APP" })).toBe(
      "NOT_IN_APP",
    );
    expect(classifyLmsBridgeError({ errorCode: "CONSENT_REQUIRED" })).toBe(
      "CONSENT_REQUIRED",
    );
    expect(classifyLmsBridgeError({ errorCode: "AUTH_FAILED" })).toBe(
      "AUTH_EXPIRED",
    );
    expect(
      classifyLmsBridgeError({ errorMessage: "세션이 만료되었습니다." }),
    ).toBe("AUTH_EXPIRED");
    expect(classifyLmsBridgeError({ errorCode: "TIMEOUT" })).toBe(
      "NETWORK_ERROR",
    );
    expect(classifyLmsBridgeError({ errorMessage: "알 수 없음" })).toBe(
      "UNKNOWN",
    );
  });
});
