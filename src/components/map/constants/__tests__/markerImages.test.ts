import { describe, expect, it } from "vitest";
import { getBuildingIcon, imageSources } from "../markerImages";

describe("markerImages.getBuildingIcon", () => {
  it("미등록 건물명 또는 빈 값일 때 기본 마커 아이콘으로 폴백한다", () => {
    expect(getBuildingIcon("")).toBe(imageSources[0]);
    expect(getBuildingIcon(undefined as unknown as string)).toBe(imageSources[0]);
    expect(getBuildingIcon("등록되지않은호관")).toBe(imageSources[0]);
  });
});
