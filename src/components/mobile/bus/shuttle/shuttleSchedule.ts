import {
  COMMUTE_SHUTTLE,
  type ShuttleTimetable,
} from "@/constants/shuttleTimetable";
import { getSeoulClock, toMinutes } from "@/utils/seoulTime";

/** 아직 끝나지 않은 첫 회차(마지막 정류장 도착 전)의 인덱스. 없으면 -1. */
export function getNextTripIndex(timetable: ShuttleTimetable, now: Date) {
  const { minutes } = getSeoulClock(now);
  return timetable.trips.findIndex(
    (trip) => toMinutes(trip[trip.length - 1]) >= minutes,
  );
}

/** 회차가 이미 끝났는지(마지막 정류장 도착 시각이 지났는지). */
export function isTripPast(trip: string[], now: Date) {
  return toMinutes(trip[trip.length - 1]) < getSeoulClock(now).minutes;
}

export type CommuteShuttleStatus =
  | { kind: "weekend" }
  | { kind: "to-school-running"; end: string }
  | { kind: "to-school-later"; start: string }
  | { kind: "to-home-next"; departure: string; minutesLeft: number }
  | { kind: "done" };

/**
 * 인천대입구 셔틀의 지금 상태. 등교 수시 운행 중이면 그 사실을, 아니면 다음 하교 출발을 알려 준다.
 * 공휴일은 알 수 없어 주말만 거른다(화면에 "공휴일 미운행" 안내를 함께 둔다).
 */
export function getCommuteShuttleStatus(now: Date): CommuteShuttleStatus {
  const { isWeekday, minutes } = getSeoulClock(now);

  if (COMMUTE_SHUTTLE.weekdaysOnly && !isWeekday) {
    return { kind: "weekend" };
  }

  const { start, end } = COMMUTE_SHUTTLE.toSchool.window;
  if (minutes < toMinutes(start)) {
    return { kind: "to-school-later", start };
  }
  if (minutes <= toMinutes(end)) {
    return { kind: "to-school-running", end };
  }

  const next = COMMUTE_SHUTTLE.toHome.departures.find(
    (departure) => toMinutes(departure) >= minutes,
  );
  if (next) {
    return {
      kind: "to-home-next",
      departure: next,
      minutesLeft: toMinutes(next) - minutes,
    };
  }

  return { kind: "done" };
}

/** 등교 셔틀 수시 운행 시간인지. 지도 시트의 셔틀 행 문구가 쓴다. */
export function isCommuteShuttleToSchoolRunning(now: Date) {
  return getCommuteShuttleStatus(now).kind === "to-school-running";
}

/** 남은 시간 문구. 60분 이상이면 "N시간 M분 뒤". */
export function formatMinutesLeft(minutesLeft: number) {
  if (minutesLeft <= 0) return "곧";
  if (minutesLeft < 60) return `${minutesLeft}분 뒤`;
  const hours = Math.floor(minutesLeft / 60);
  const minutes = minutesLeft % 60;
  return minutes ? `${hours}시간 ${minutes}분 뒤` : `${hours}시간 뒤`;
}
