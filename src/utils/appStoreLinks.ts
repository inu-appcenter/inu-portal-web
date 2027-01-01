/**
 * 앱 스토어 URL 및 접속 환경(OS) 판별 유틸리티.
 *
 * 여러 화면(상단 설치 배너, 강제 업데이트 모달, 신입생 로그인 앱 설치 안내,
 * `/app-download` 리다이렉트 페이지)에서 같은 스토어 주소를 쓰도록 단일 모듈로 둔다.
 */

export const APP_STORE_APP_ID = "6740070975";

export const APP_STORE_URL = `https://apps.apple.com/kr/app/id${APP_STORE_APP_ID}`;

export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=inu.appcenter.intip_android";

export type StoreTarget = "ios" | "android" | "desktop";

/** UA 문자열로 이동할 스토어 대상(ios / android / desktop)을 판별한다. */
export function detectStoreTarget(userAgent: string): StoreTarget {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "desktop";
}

export function getStoreUrlByTarget(target: "ios" | "android"): string {
  return target === "ios" ? APP_STORE_URL : PLAY_STORE_URL;
}

/**
 * 현재 origin 기준으로 스마트 앱 다운로드(`/app-download`) URL을 조립한다.
 * 개발/테스트/운영 환경마다 QR 코드가 해당 환경 도메인으로 연결된다.
 */
export function buildAppDownloadUrl(origin: string, from?: string): string {
  const base = `${origin.replace(/\/$/, "")}/app-download`;
  if (!from) return base;
  return `${base}?from=${encodeURIComponent(from)}`;
}
