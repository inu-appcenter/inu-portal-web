import type { CurrentSeatInfo, StudyRoomDetail } from "@/apis/library";
import type { LocalWatchJob } from "@/apis/mobileAgentBridge";

export interface KstNow {
  hours: number;
  minutes: number;
  dateStr: string;
}

/**
 * 한국 표준시(KST, Asia/Seoul) 기준 현재 시, 분, YYYY-MM-DD 문자열을 반환합니다.
 */
export function getKstNow(): KstNow {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const getPart = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    const year = getPart("year");
    const month = getPart("month");
    const day = getPart("day");
    const rawHour = Number(getPart("hour"));
    const hours = Number.isFinite(rawHour) ? rawHour % 24 : (now.getUTCHours() + 9) % 24;
    const rawMin = Number(getPart("minute"));
    const minutes = Number.isFinite(rawMin) ? rawMin : now.getUTCMinutes();

    return {
      hours,
      minutes,
      dateStr: `${year}-${month}-${day}`,
    };
  } catch {
    const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return {
      hours: kst.getUTCHours(),
      minutes: kst.getUTCMinutes(),
      dateStr: kst.toISOString().split("T")[0],
    };
  }
}

/**
 * 한국 표준시(KST, UTC+9) 기준 YYYY-MM-DD 문자열을 반환합니다.
 */
export function getKstDateString(offsetDays: number = 0): string {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
    return kst.toISOString().split("T")[0];
  }
}

export function parseTimeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function formatMinutesToTime(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h < 10 ? `0${h}` : h}:${m === 0 ? "00" : m < 10 ? `0${m}` : m}`;
}

// 09:00 ~ 22:00 10분 단위 시간 옵션
export const timeOptions10Min: string[] = Array.from({ length: 13 * 6 + 1 }, (_, i) =>
  formatMinutesToTime(9 * 60 + i * 10)
);

export interface Study2HourOccupancyInfo {
  isCurrentOccupied: boolean;
  currentOccupiedUntil: string | null;
  availableMinutesFromNow: number;
  summaryText: string;
  badgeLabel: string;
  badgeType: "avail" | "warning" | "occupied" | "closed" | "unverified" | "neutral";
  previewSlots: Array<{
    timeStr: string;
    type: "avail" | "occ" | "past";
    label: string;
  }>;
}

export function computeStudyRoom2HourStatus(
  detail: StudyRoomDetail | undefined,
  isAppEnv: boolean = true
): Study2HourOccupancyInfo {
  if (!isAppEnv) {
    return {
      isCurrentOccupied: false,
      currentOccupiedUntil: null,
      availableMinutesFromNow: 0,
      summaryText: "모바일 앱에서 시간표를 확인할 수 있어요",
      badgeLabel: "앱에서 확인",
      badgeType: "unverified",
      previewSlots: [],
    };
  }

  const { hours: kstHours, minutes: kstMinutes } = getKstNow();
  const currentSlotIndex = Math.floor(kstMinutes / 10);
  const currentTotalMin = kstHours * 60 + currentSlotIndex * 10;

  if (kstHours < 9 || kstHours >= 22) {
    return {
      isCurrentOccupied: false,
      currentOccupiedUntil: null,
      availableMinutesFromNow: 0,
      summaryText: "운영 시간 외 (09:00 ~ 22:00)",
      badgeLabel: "운영 종료",
      badgeType: "closed",
      previewSlots: [],
    };
  }

  if (!detail || !detail.timeLine || detail.timeLine.length === 0) {
    return {
      isCurrentOccupied: false,
      currentOccupiedUntil: null,
      availableMinutesFromNow: 0,
      summaryText: "",
      badgeLabel: "시간표 확인",
      badgeType: "neutral",
      previewSlots: [],
    };
  }

  const slotMap = new Map<number, { isOcc: boolean; isPast: boolean }>();
  detail.timeLine.forEach((slot) => {
    slot.minutes.forEach((m, mIdx) => {
      const minKey = slot.hour * 60 + mIdx * 10;
      slotMap.set(minKey, {
        isOcc: m.class === "occupied",
        isPast: m.class === "disabled",
      });
    });
  });

  const previewSlots: Array<{ timeStr: string; type: "avail" | "occ" | "past"; label: string }> = [];
  let availableConsecutiveMin = 0;
  let isCountingConsecutive = true;
  let isCurrentOccupied = false;
  let occupiedUntilMin: number | null = null;

  for (let i = 0; i < 12; i++) {
    const slotMin = currentTotalMin + i * 10;
    const h = Math.floor(slotMin / 60);
    const timeStr = formatMinutesToTime(slotMin);

    if (h >= 22) {
      previewSlots.push({ timeStr, type: "past", label: `${timeStr} (마감)` });
      isCountingConsecutive = false;
      continue;
    }

    const slotData = slotMap.get(slotMin);
    const isOcc = slotData ? slotData.isOcc : false;
    const isPast = slotData ? slotData.isPast : false;

    if (i === 0) {
      isCurrentOccupied = isOcc;
    }

    if (isCurrentOccupied && !isOcc && occupiedUntilMin === null) {
      occupiedUntilMin = slotMin;
    }

    if (!isOcc && !isPast && isCountingConsecutive) {
      availableConsecutiveMin += 10;
    } else {
      isCountingConsecutive = false;
    }

    previewSlots.push({
      timeStr,
      type: isPast ? "past" : isOcc ? "occ" : "avail",
      label: `${timeStr} ${isPast ? "(마감)" : isOcc ? "(이용 중)" : "(이용 가능)"}`,
    });
  }

  const currentOccupiedUntilStr = occupiedUntilMin !== null ? formatMinutesToTime(occupiedUntilMin) : null;

  let badgeLabel = "이용 중";
  let badgeType: Study2HourOccupancyInfo["badgeType"] = "occupied";

  if (!isCurrentOccupied && availableConsecutiveMin > 0) {
    badgeType = "avail";
    badgeLabel = "예약 가능";
  }

  return {
    isCurrentOccupied,
    currentOccupiedUntil: currentOccupiedUntilStr,
    availableMinutesFromNow: availableConsecutiveMin,
    summaryText: "",
    badgeLabel,
    badgeType,
    previewSlots,
  };
}

/**
 * 선택한 [beginTime, endTime) 구간에 점유(occupied) 또는 마감(disabled) 10분 슬롯이 포함되는지 검사합니다.
 */
export function hasStudyTimeConflict(
  detail: StudyRoomDetail | null,
  beginTime: string,
  endTime: string
): boolean {
  if (!detail?.timeLine || detail.timeLine.length === 0) return false;
  const beginMin = parseTimeToMinutes(beginTime);
  const endMin = parseTimeToMinutes(endTime);
  if (endMin <= beginMin) return true;

  const slotMap = new Map<number, string>();
  detail.timeLine.forEach((slot) => {
    slot.minutes.forEach((m, mIdx) => {
      slotMap.set(slot.hour * 60 + mIdx * 10, m.class);
    });
  });

  for (let min = beginMin; min < endMin; min += 10) {
    const cls = slotMap.get(min);
    if (cls === "occupied" || cls === "disabled") {
      return true;
    }
  }
  return false;
}

/**
 * KST 현재 시각 기준으로 다음 10분 단위 시작 시각과 기본 2시간 종료 시각을 계산합니다.
 */
export function getDefaultStudyTimeRange(): { beginTime: string; endTime: string } {
  const { hours, minutes } = getKstNow();
  const nextSlotMin = Math.ceil(minutes / 10) * 10;
  let startH = hours;
  let startM = nextSlotMin;
  if (startM >= 60) {
    startH += 1;
    startM = 0;
  }
  if (startH < 9) {
    startH = 9;
    startM = 0;
  } else if (startH >= 20) {
    startH = 20;
    startM = 0;
  }
  const beginMin = startH * 60 + startM;
  const endMin = Math.min(22 * 60, beginMin + 120);
  return {
    beginTime: formatMinutesToTime(beginMin),
    endTime: formatMinutesToTime(endMin),
  };
}

function parseKstTimestamp(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoLike = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const hasTz = /[zZ]|[+-]\d{2}:?\d{2}$/.test(isoLike);
  const parsed = Date.parse(hasTz ? isoLike : `${isoLike}+09:00`);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * 임시 배정 좌석의 입실 확정 마감까지 남은 초(sec)를 계산합니다.
 */
export function calcTempCheckinRemainingSec(seat: CurrentSeatInfo): number | null {
  if (!seat.isTempCharge) return null;

  if (seat.checkinExpiryDate) {
    const expiryMs = parseKstTimestamp(seat.checkinExpiryDate);
    if (expiryMs !== null) {
      return Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
    }
  }

  if (seat.beginTime) {
    const beginMs = parseKstTimestamp(seat.beginTime);
    if (beginMs !== null) {
      const deadlineMs = beginMs + 20 * 60 * 1000;
      return Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
    }
  }

  return null;
}

export function formatRemainingMinutes(minutes?: number): string | null {
  if (minutes === undefined || minutes === null || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분 남음`;
  if (h > 0) return `${h}시간 남음`;
  return `${m}분 남음`;
}

/** 빈자리 알림 등록 토스트. iOS는 위치 권한 결과에 따라 백그라운드 동작 여부가 달라 함께 안내한다. */
export function watchRegisteredMessage(target: string, mode?: LocalWatchJob["keepAliveMode"]): string {
  const base = `'${target}' 빈자리 알림을 켰어요.`;
  if (mode === "ALWAYS" || mode === "NOT_NEEDED") return `${base} 앱을 닫아도 자리가 나면 알려드려요.`;
  if (mode === "WHEN_IN_USE") return `${base} 앱을 완전히 끄면 횃불이도 찾기를 멈춰요.`;
  if (mode === "NONE") return `${base} 위치 권한이 없어 앱을 켜 둔 동안만 확인해요.`;
  return base;
}
