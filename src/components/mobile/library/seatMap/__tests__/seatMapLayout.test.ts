import { describe, expect, it } from "vitest";
import {
  getLayoutCoverage,
  getLibraryRoomLayout,
  getSeatClusters,
  getSeatZones,
  normalizeSeatCode,
  searchSeatsByCode,
} from "../seatMapLayout";

describe("getLibraryRoomLayout", () => {
  it("좌석 문자열을 위치로 풀고 기본 크기를 채운다", () => {
    const layout = getLibraryRoomLayout(1);
    expect(layout).not.toBeNull();
    const seat = layout!.seats.find((s) => s.code === "1");
    expect(seat).toEqual({ code: "1", x: 54, y: 54, w: 50, h: 36, rotate: 0 });
    expect(getLibraryRoomLayout(7)!.floorPlan?.key).toBe("3f");
  });

  it("기울어진 좌석은 회전값을 갖는다", () => {
    const layout = getLibraryRoomLayout(111)!;
    expect(layout.seats.find((s) => s.code === "C07")?.rotate).toBe(-45);
  });

  it("모든 열람실의 좌석이 배치 영역 안에 있고 코드가 겹치지 않는다", () => {
    for (const id of [1, 2, 3, 4, 124, 5, 107, 6, 7, 51, 108, 109, 110, 111]) {
      const layout = getLibraryRoomLayout(id)!;
      const codes = layout.seats.map((s) => s.code);
      expect(new Set(codes).size).toBe(codes.length);
      for (const s of layout.seats) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.y).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w).toBeLessThanOrEqual(layout.width);
        expect(s.y + s.h).toBeLessThanOrEqual(layout.height);
      }
    }
  });

  it("모르는 열람실이면 null", () => {
    expect(getLibraryRoomLayout(999999)).toBeNull();
  });
});

describe("getLayoutCoverage", () => {
  it("배치에서 찾은 좌석 비율을 돌려준다", () => {
    const layout = getLibraryRoomLayout(7)!;
    expect(
      getLayoutCoverage(layout, ["3FA-001", "3FA-002", "없는좌석", "또없음"]),
    ).toBe(0.5);
    expect(getLayoutCoverage(layout, [])).toBe(0);
  });
});

describe("getSeatClusters", () => {
  it("붙어 있는 좌석을 한 묶음으로, 떨어진 좌석은 다른 묶음으로 나눈다", () => {
    const layout = getLibraryRoomLayout(7)!;
    const clusters = getSeatClusters(layout);
    const all = clusters.flatMap((c) => c.codes);
    expect(all.sort()).toEqual(layout.seats.map((s) => s.code).sort());
    const withB001 = clusters.find((c) => c.codes.includes("3FB-001"))!;
    expect(withB001.codes).toContain("3FB-005");
    expect(withB001.codes).not.toContain("3FC-001");
  });
});

describe("searchSeatsByCode", () => {
  it("하이픈·대소문자·앞자리 0을 무시하고 찾는다", () => {
    expect(searchSeatsByCode("3fb20", [7])).toEqual([
      { roomId: 7, code: "3FB-020" },
    ]);
    expect(normalizeSeatCode("3FB-020")).toBe(normalizeSeatCode("3fb 20"));
  });

  it("같은 번호가 여러 열람실에 있으면 모두 돌려준다", () => {
    const hits = searchSeatsByCode("15", [1, 3]);
    expect(hits.slice(0, 2)).toEqual([
      { roomId: 1, code: "15" },
      { roomId: 3, code: "15" },
    ]);
  });

  it("숫자가 없으면 찾지 않는다", () => {
    expect(searchSeatsByCode("열람실", [1])).toEqual([]);
  });
});

describe("floorGuides", () => {
  it("층 안내도 표시 위치는 이미지 안에 있다", async () => {
    const { getFloorGuide } = await import("../floorGuides");
    for (const id of [1, 2, 3, 4, 124, 5, 6, 7, 51, 108, 109, 110, 111]) {
      const guide = getFloorGuide(id)!;
      expect(guide).not.toBeNull();
      for (const m of [...guide.markers, ...(guide.facilityPins ?? [])]) {
        expect(m.x).toBeGreaterThan(0);
        expect(m.x).toBeLessThan(guide.width);
        expect(m.y).toBeGreaterThan(0);
        expect(m.y).toBeLessThan(guide.height);
      }
    }
  });

  it("배치도 안 시설은 배치 영역 안에 있다", async () => {
    const { getMapLandmarks } = await import("../floorGuides");
    for (const id of [5, 7]) {
      const layout = getLibraryRoomLayout(id)!;
      for (const l of getMapLandmarks(id)) {
        expect(l.x).toBeLessThanOrEqual(layout.width);
        expect(l.y).toBeLessThanOrEqual(layout.height);
      }
    }
  });

  it("좌석 번호의 구역 글자로 영역을 나누고, 번호만 있는 열람실은 비운다", () => {
    expect(getSeatZones(getLibraryRoomLayout(1)!)).toEqual([]);
    expect(getSeatZones(getLibraryRoomLayout(5)!).map((z) => z.name)).toEqual([
      "A",
      "B",
      "C",
      "D",
      "E",
    ]);
    // 3FA는 두 군데로 떨어져 있어 한쪽 묶음만 영역이 된다
    const room7 = getLibraryRoomLayout(7)!;
    const a = getSeatZones(room7).find((z) => z.name === "A")!;
    expect(a.w).toBeLessThan(room7.width / 2);
  });
});
