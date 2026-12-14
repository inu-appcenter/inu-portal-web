import { describe, expect, it } from "vitest";
import type { ArrivalInfo, BusData } from "@/types/bus";
import { sortBusesByArrival, uniqueBusesByRoute } from "../busArrivalSort";

const bus = (id: number, arrivalInfo?: ArrivalInfo): BusData => ({
  id,
  number: String(id),
  routeId: String(id),
  route: [],
  arrivalInfo,
});

describe("sortBusesByArrival", () => {
  it("정보 없는 노선은 seconds가 0이어도 맨 아래에 노선 순서대로 둔다", () => {
    const buses = [
      bus(1, { time: "도착정보 없음", seconds: 0 }),
      bus(2, { time: "9분 0초", seconds: 540 }),
      bus(3),
      bus(4, { time: "0분 0초", seconds: 0 }),
      bus(5, { time: "2분 0초", seconds: 120 }),
    ];

    expect(sortBusesByArrival(buses, buses).map(({ id }) => id)).toEqual([
      4, 5, 2, 1, 3,
    ]);
  });
});

describe("uniqueBusesByRoute", () => {
  it("같은 노선이 두 정류장에 서면 먼저 오는 쪽 한 줄만 남긴다", () => {
    const lotte = { ...bus(10, { time: "4분 0초", seconds: 240 }), routeId: "R46" };
    const exit1 = { ...bus(11, { time: "3분 0초", seconds: 180 }), routeId: "R46" };
    const other = bus(12, { time: "9분 0초", seconds: 540 });
    const sorted = sortBusesByArrival([lotte, other, exit1], [lotte, other, exit1]);

    expect(uniqueBusesByRoute(sorted).map(({ id }) => id)).toEqual([11, 12]);
  });
});
