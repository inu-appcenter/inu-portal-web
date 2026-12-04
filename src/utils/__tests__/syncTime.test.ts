import { describe, expect, it } from "vitest";
import { formatLastUpdatedLabel, formatSyncClock } from "../syncTime";

describe("syncTime 유틸", () => {
  it("null 또는 유효하지 않은 값은 빈 문자열을 반환한다", () => {
    expect(formatLastUpdatedLabel(null)).toBe("");
    expect(formatLastUpdatedLabel(Number.NaN)).toBe("");
    expect(formatSyncClock(null)).toBe("");
    expect(formatSyncClock(Number.NaN)).toBe("");
  });

  it("60초 미만(미래 시각 포함)은 '방금 업데이트'를 반환한다", () => {
    const base = new Date(2026, 11, 4, 9, 15, 0).getTime();
    expect(formatLastUpdatedLabel(base, base)).toBe("방금 업데이트");
    expect(formatLastUpdatedLabel(base, base + 59_000)).toBe("방금 업데이트");
    expect(formatLastUpdatedLabel(base + 10_000, base)).toBe("방금 업데이트");
  });

  it("1분 이상 60분 미만은 'N분 전 업데이트'를 반환한다", () => {
    const base = new Date(2026, 11, 4, 9, 15, 0).getTime();
    expect(formatLastUpdatedLabel(base, base + 60_000)).toBe("1분 전 업데이트");
    expect(formatLastUpdatedLabel(base, base + 59 * 60_000 + 30_000)).toBe(
      "59분 전 업데이트",
    );
  });

  it("60분 이상 경과 시 'HH:mm 업데이트' 형식을 반환한다", () => {
    const updated = new Date(2026, 11, 4, 8, 5, 0).getTime();
    const now = updated + 60 * 60_000;
    expect(formatLastUpdatedLabel(updated, now)).toBe("08:05 업데이트");
  });

  it("formatSyncClock이 HH:mm 2자리 패딩으로 반환한다", () => {
    const morning = new Date(2026, 11, 4, 9, 4, 0).getTime();
    const night = new Date(2026, 11, 4, 21, 30, 0).getTime();
    expect(formatSyncClock(morning)).toBe("09:04");
    expect(formatSyncClock(night)).toBe("21:30");
  });
});
