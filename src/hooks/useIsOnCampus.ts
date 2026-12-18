import { useEffect, useState } from "react";
import { isOnSongdoCampus } from "@/utils/campusArea";

const CACHE_KEY = "intip:on-campus";
/** 방금 확인한 결과는 이 시간 동안 다시 묻지 않고 바로 쓴다. */
const CACHE_TTL_MS = 10 * 60 * 1000;

type CachedResult = { onCampus: boolean; checkedAt: number };

function readCache(): boolean | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as CachedResult;
    return Date.now() - cached.checkedAt < CACHE_TTL_MS
      ? cached.onCampus
      : null;
  } catch {
    return null;
  }
}

function writeCache(onCampus: boolean) {
  try {
    const value: CachedResult = { onCampus, checkedAt: Date.now() };
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch {
    // 저장소를 못 쓰면 다음에 다시 확인하면 된다.
  }
}

async function isPermissionDenied() {
  try {
    const status = await navigator.permissions?.query({
      name: "geolocation",
    });
    return status?.state === "denied";
  } catch {
    return false;
  }
}

/**
 * 지금 송도캠퍼스 안에 있는지. 확인 전이거나 위치를 못 쓰면 null.
 * 위치 권한을 거부한 사용자에게는 다시 묻지 않는다.
 */
export function useIsOnCampus(): boolean | null {
  const [onCampus, setOnCampus] = useState<boolean | null>(readCache);

  useEffect(() => {
    if (onCampus !== null || !navigator.geolocation) return;
    let cancelled = false;

    isPermissionDenied().then((denied) => {
      if (denied || cancelled) return;
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const result = isOnSongdoCampus(coords.latitude, coords.longitude);
          writeCache(result);
          if (!cancelled) setOnCampus(result);
        },
        () => {
          // 실패하면 시간표 기준 추천을 그대로 쓴다.
        },
        // 캠퍼스 안팎만 가르면 되니 정밀도보다 속도를 택한다.
        { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 8000 },
      );
    });

    return () => {
      cancelled = true;
    };
    // 처음 한 번만 확인한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return onCampus;
}
