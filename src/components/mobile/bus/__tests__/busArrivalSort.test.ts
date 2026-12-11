import { describe, expect, it } from "vitest";
import type { ArrivalInfo, BusData } from "@/types/bus";
import { sortBusesByArrival } from "../busArrivalSort";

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
