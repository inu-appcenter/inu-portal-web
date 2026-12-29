import { describe, expect, it } from "vitest";
import { DEFAULT_BUILDING_PIN } from "../../../../resources/assets/illustrations/map/pins";
import { getBuildingIcon, imageSources } from "../markerImages";

describe("markerImages.getBuildingIcon", () => {
  it("미등록 건물명 또는 빈 값일 때 자체 기본 마커 아이콘(DEFAULT_BUILDING_PIN)으로 폴백한다", () => {
    expect(getBuildingIcon("")).toBe(DEFAULT_BUILDING_PIN);
    expect(getBuildingIcon(undefined as unknown as string)).toBe(DEFAULT_BUILDING_PIN);
    expect(getBuildingIcon("등록되지않은호관")).toBe(DEFAULT_BUILDING_PIN);
    expect(imageSources[0]).toBe(DEFAULT_BUILDING_PIN);
    expect(DEFAULT_BUILDING_PIN).not.toContain("marker_red.png");
  });

  it("41호관 및 송도/미추홀/제물포캠퍼스 전용 핀 아이콘을 반환한다", () => {
    for (const name of ["41호관", "송도캠퍼스", "미추홀캠퍼스", "제물포캠퍼스"]) {
      const icon = getBuildingIcon(name);
      expect(icon).toBeTruthy();
      expect(icon).not.toBe(DEFAULT_BUILDING_PIN);
      expect(icon).not.toContain("marker_red.png");
    }
  });
});
