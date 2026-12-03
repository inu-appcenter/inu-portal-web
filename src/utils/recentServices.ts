export const RECENT_SERVICES_STORAGE_KEY = "intip_recent_services_v1";
export const MAX_RECENT_SERVICES = 5;

/**
 * 최근 이용한 서비스 ID 목록을 반환한다.
 * 스토리지 접근 불가 또는 파싱 실패 시 빈 배열을 반환한다.
 */
export function getRecentServiceIds(): string[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return [];
    }
    const raw = window.localStorage.getItem(RECENT_SERVICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.length > 0)
      .slice(0, MAX_RECENT_SERVICES);
  } catch {
    return [];
  }
}

/**
 * 선택한 서비스 ID를 최근 목록 최상단에 기록하고 최대 5개까지 유지한다.
 */
export function recordRecentService(serviceId: string): string[] {
  if (!serviceId) return getRecentServiceIds();
  const current = getRecentServiceIds();
  const next = [serviceId, ...current.filter((id) => id !== serviceId)].slice(
    0,
    MAX_RECENT_SERVICES,
  );
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(
        RECENT_SERVICES_STORAGE_KEY,
        JSON.stringify(next),
      );
    }
  } catch {
    // 시크릿 모드나 저장 공간 한도 초과 시 저장 실패는 무시한다.
  }
  return next;
}

/**
 * 최근 이용한 서비스 기록을 모두 삭제한다.
 */
export function clearRecentServices(): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(RECENT_SERVICES_STORAGE_KEY);
    }
  } catch {
    // 무시
  }
}
