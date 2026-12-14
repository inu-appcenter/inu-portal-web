function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * 마지막 갱신 시각을 상대 시간 또는 HH:mm 형식으로 포맷한다.
 */
export function formatLastUpdatedLabel(
  updatedAtMs: number | null,
  nowMs: number = Date.now(),
): string {
  if (updatedAtMs === null || !Number.isFinite(updatedAtMs)) {
    return "";
  }

  const diffSec = Math.floor((nowMs - updatedAtMs) / 1000);
  if (diffSec < 60) {
    return "방금 업데이트";
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}분 전 업데이트`;
  }

  const date = new Date(updatedAtMs);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} 업데이트`;
}

/**
 * 빈 상태 등에서 기준 시각을 HH:mm 형식으로 반환한다.
 */
export function formatSyncClock(updatedAtMs: number | null): string {
  if (updatedAtMs === null || !Number.isFinite(updatedAtMs)) {
    return "";
  }
  const date = new Date(updatedAtMs);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}
