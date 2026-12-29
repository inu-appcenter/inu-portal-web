import { describe, expect, it } from "vitest";
import { toTime } from "../busArrivalUtils";

describe("busArrivalUtils.toTime", () => {
  it("비숫자 및 NaN 입력에 도착정보 없음을 반환한다", () => {
    expect(toTime("abc")).toBe("도착정보 없음");
    expect(toTime(Number.NaN)).toBe("도착정보 없음");
    expect(toTime(-1)).toBe("도착정보 없음");
  });

  it("30초 이하일 때 곧 도착, 초과 시 분/초를 반환한다", () => {
    expect(toTime(0)).toBe("곧 도착");
    expect(toTime(30)).toBe("곧 도착");
    expect(toTime(95)).toBe("1분 35초");
  });
});
