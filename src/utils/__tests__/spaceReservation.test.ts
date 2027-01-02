import { describe, expect, it } from "vitest";
import { SpaceApiError } from "../../apis/space";
import type { SpaceAvailability, SpaceMyReservation } from "../../types/space";
import {
  canCancel,
  findReservation,
  getEndOptions,
  getKstToday,
  getStartOptions,
  getWeekStart,
  toReserveRequest,
  toSpaceBlocker,
  validateReserveForm,
} from "../spaceReservation";

const day = {
  date: "2027-01-05",
  weekday: "화",
  free: [
    { start: "09:00", end: "10:00" },
    { start: "13:00", end: "14:30" },
  ],
  booked: [],
};
const availability: SpaceAvailability = {
  approval: "", limitStatus: "예약가능", bookableFrom: "2027-01-03", bookableUntil: "2027-01-07",
  days: [day, { date: "2027-01-09", weekday: "토", free: [], booked: [], closedReason: "예약 불가 요일" }],
};
const form = {
  date: "2027-01-05", start: "13:00", end: "14:00", people: 4, purpose: " 스터디 ", details: "알고리즘",
};
const room = { buildingId: "127", floorId: "FL01", roomId: "102A" };
const mine: SpaceMyReservation = {
  id: "9", building: "", roomId: "102A", roomName: "", date: "2027-01-05", start: "13:00", end: "14:00",
  title: "", preliminaryStatus: "", finalStatus: "신청중", approval: "",
};

describe("공간 예약 계산", () => {
  it("한국 날짜와 주의 시작을 구한다", () => {
    expect(getKstToday(Date.parse("2027-01-02T15:30:00Z"))).toBe("2027-01-03");
    expect(getWeekStart("2027-01-02")).toBe("2026-12-27");
    expect(getWeekStart("2027-01-03")).toBe("2027-01-03");
  });

  it("시작과 종료 시간은 끊기지 않고 빈 구간 안에서만 고른다", () => {
    expect(getStartOptions(day)).toEqual(["09:00", "09:30", "13:00", "13:30", "14:00"]);
    expect(getEndOptions(day, "13:30")).toEqual(["14:00", "14:30"]);
    expect(getEndOptions(day, "10:00")).toEqual([]);
    expect(getEndOptions(undefined, "09:00")).toEqual([]);
  });

  it("양식을 검사하고 앱에 보낼 형태로 바꾼다", () => {
    expect(validateReserveForm(form, availability)).toEqual({});
    expect(toReserveRequest(room, form)).toEqual({ ...room, ...form, purpose: "스터디" });
  });

  it.each([
    [{ start: "10:00" }, "start"],
    [{ end: "15:00" }, "end"],
    [{ date: "2027-01-09" }, "date"],
    [{ date: "2027-02-01" }, "date"],
    [{ people: 1.5 }, "people"],
    [{ people: null }, "people"],
    [{ purpose: "  " }, "purpose"],
    [{ details: "가".repeat(1001) }, "details"],
  ])("%j은 막는다", (over, field) => {
    expect(Object.keys(validateReserveForm({ ...form, ...over }, availability))).toEqual([field]);
  });

  it("예약 한도를 넘었으면 막는다", () => {
    expect(
      validateReserveForm(form, { ...availability, limitStatus: "한도초과(1인1일1회)" }).limit,
    ).toContain("한도초과");
  });

  it("취소된 예약은 신청 결과로 보지 않고, 지난 예약은 취소할 수 없다", () => {
    const request = toReserveRequest(room, form);
    const cancelled = { ...mine, id: "8", finalStatus: "취소" };
    expect(findReservation([cancelled, mine], request)?.id).toBe("9");
    expect(findReservation([cancelled], request)).toBeUndefined();
    expect(canCancel(mine, Date.parse("2027-01-05T04:30:00Z"))).toBe(true);
    expect(canCancel(mine, Date.parse("2027-01-05T05:00:00Z"))).toBe(false);
    expect(canCancel(cancelled, 0)).toBe(false);
  });

  it("실패를 사용자가 할 수 있는 일로 나눈다", () => {
    const kind = (code: string) => toSpaceBlocker(new SpaceApiError(code, ""))?.kind;
    expect(toSpaceBlocker(null)).toBeNull();
    expect(kind("UNAUTHORIZED_TARGET")).toBe("APP_UPDATE");
    expect(kind("AUTH_REQUIRED")).toBe("PORTAL_ACCOUNT");
    expect(kind("CONSENT_REQUIRED")).toBe("PORTAL_SYNC_CONSENT");
    expect(kind("NETWORK_EXCEPTION")).toBe("RETRYABLE");
  });
});
