/** 인입런 허브에서 방향별로 마지막에 고른 정류장(탭 이름)을 기억한다. */
const RECENT_STOP_KEY_PREFIX = "inip-run-recent-stop";

function storageKey(direction: string) {
  return `${RECENT_STOP_KEY_PREFIX}:${direction}`;
}

export function getRecentBusStop(direction: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(direction));
  } catch {
    return null;
  }
}

export function setRecentBusStop(direction: string, tabLabel: string) {
  try {
    window.localStorage.setItem(storageKey(direction), tabLabel);
  } catch {
    // 저장소를 못 쓰는 환경(시크릿 모드 등)에서는 기억하지 않는다.
  }
}
