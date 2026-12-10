import type { ArrivalInfo, DynamicArrivalStation } from "@/types/bus";

interface ArrivalStationTextOptions {
  compact?: boolean;
  now?: Date;
}

const SEOUL_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const DYNAMIC_STATION_TEXT: Record<DynamicArrivalStation, (date: Date) => string> = {
  "weekday-morning-shuttle": (date) =>
    isWeekdayMorningShuttleOperating(date)
      ? "수시 운행 중"
      : "운행 시간 아님",
};

/** 실시간이 아니라 시간표·통계·과거 기록으로 추정한 도착 정보의 station 문구. */
const ESTIMATED_STATION_TEXTS = new Set(["시간표 기반", "통계 추정", "과거 기록 기반"]);

/** 서버·변환 단계에서 내려오는 "도착 정보 없음" 계열 문구. */
const MISSING_ARRIVAL_TIME_TEXTS = ["도착정보 없음", "도착 정보 없음"];

/** 곧 도착으로 강조하는 기준(초). */
const IMMINENT_ARRIVAL_SECONDS = 90;

export type ArrivalBadgeKind = "live" | "estimated" | "last" | "unsupported";

export function getArrivalStationText(
  arrivalInfo?: ArrivalInfo | null,
  options: ArrivalStationTextOptions = {},
) {
  if (!arrivalInfo) {
    return "";
  }

  if (typeof arrivalInfo.restCount === "number") {
    return options.compact
      ? `${arrivalInfo.restCount} 전`
      : `${arrivalInfo.restCount} 정류장 전`;
  }

  if (arrivalInfo.station) {
    return arrivalInfo.station;
  }

  if (arrivalInfo.dynamicStation) {
    return (
      DYNAMIC_STATION_TEXT[arrivalInfo.dynamicStation]?.(
        options.now ?? new Date(),
      ) ?? ""
    );
  }

  return "";
}

/** 도착 시각 문구가 비어 있거나 "도착 정보 없음"류인지. */
export function isMissingArrivalTime(time?: string | null) {
  if (!time || time === "정보 없음") {
    return true;
  }

  return MISSING_ARRIVAL_TIME_TEXTS.some((text) => time.includes(text));
}

/** 시간표·통계·과거 기록으로 추정한 도착 정보인지. */
export function isEstimatedArrival(arrivalInfo?: ArrivalInfo | null) {
  return ESTIMATED_STATION_TEXTS.has(getArrivalStationText(arrivalInfo));
}

/**
 * 도착 시각 표시 문구. 정보가 없으면 "정보 없음", 추정치는 초를 버리고 "약 N분"으로 보인다
 * (과거 기록으로 만든 값을 초 단위로 보이면 실시간처럼 읽히기 때문).
 */
export function formatArrivalTime(arrivalInfo?: ArrivalInfo | null) {
  if (!arrivalInfo || isMissingArrivalTime(arrivalInfo.time)) {
    return "정보 없음";
  }

  if (isEstimatedArrival(arrivalInfo)) {
    if (typeof arrivalInfo.seconds === "number") {
      return `약 ${Math.max(1, Math.round(arrivalInfo.seconds / 60))}분`;
    }
    return arrivalInfo.time.replace(/\s*\d+초$/, "");
  }

  return arrivalInfo.time;
}

/**
 * 곧 도착(약 1분 이내)인지. 남은 초가 있으면 그 값으로, 없으면 문구로 판단한다.
 * 문구 판단은 "1분"으로 시작할 때만 맞다고 본다("11분"을 잘못 잡지 않도록).
 */
export function isImminentArrival(arrivalInfo?: ArrivalInfo | null) {
  // "도착정보 없음"도 seconds 0으로 내려오므로 먼저 걸러야 곧 도착으로 오인하지 않는다.
  if (
    !arrivalInfo ||
    isMissingArrivalTime(arrivalInfo.time) ||
    isEstimatedArrival(arrivalInfo)
  ) {
    return false;
  }

  if (typeof arrivalInfo.seconds === "number" && arrivalInfo.seconds >= 0) {
    return arrivalInfo.seconds <= IMMINENT_ARRIVAL_SECONDS;
  }

  const time = arrivalInfo.time ?? "";
  return time === "곧 도착" || /^1분(\s|$)/.test(time);
}

/**
 * 도착 정보에 붙일 상태 배지 종류. 실시간 행은 기본적으로 배지 없이 두고,
 * 추정·막차·실시간 미지원처럼 실시간과 다른 경우만 배지로 알린다.
 */
export function getArrivalBadgeKind(
  arrivalInfo: ArrivalInfo | null | undefined,
  options: { supportsLiveArrival?: boolean } = {},
): ArrivalBadgeKind | null {
  if (options.supportsLiveArrival === false) {
    return "unsupported";
  }

  if (!arrivalInfo || isMissingArrivalTime(arrivalInfo.time)) {
    return null;
  }

  if (isEstimatedArrival(arrivalInfo)) {
    return "estimated";
  }

  if (arrivalInfo.isLastBus) {
    return "last";
  }

  return null;
}

function isWeekdayMorningShuttleOperating(date: Date) {
  const dateParts = SEOUL_TIME_FORMATTER.formatToParts(date);
  const weekday = dateParts.find((part) => part.type === "weekday")?.value;
  const hour = Number(dateParts.find((part) => part.type === "hour")?.value);
  const minute = Number(
    dateParts.find((part) => part.type === "minute")?.value,
  );
  const isWeekday =
    weekday === "Mon" ||
    weekday === "Tue" ||
    weekday === "Wed" ||
    weekday === "Thu" ||
    weekday === "Fri";
  const currentMinutes = hour * 60 + minute;

  return (
    isWeekday &&
    currentMinutes >= 8 * 60 + 30 &&
    currentMinutes <= 10 * 60 + 30
  );
}
