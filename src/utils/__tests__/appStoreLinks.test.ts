import { describe, expect, it } from "vitest";
import {
  APP_STORE_URL,
  PLAY_STORE_URL,
  buildAppDownloadUrl,
  detectStoreTarget,
  getStoreUrlByTarget,
} from "../appStoreLinks";

const UA = {
  iosSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iosKakao:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.5.0",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
} as const;

describe("detectStoreTarget", () => {
  it("iOS Safari 및 인앱 브라우저는 ios를 반환한다", () => {
    expect(detectStoreTarget(UA.iosSafari)).toBe("ios");
    expect(detectStoreTarget(UA.iosKakao)).toBe("ios");
  });

  it("Android 브라우저는 android를 반환한다", () => {
    expect(detectStoreTarget(UA.androidChrome)).toBe("android");
  });

  it("PC 브라우저는 desktop을 반환한다", () => {
    expect(detectStoreTarget(UA.windowsChrome)).toBe("desktop");
    expect(detectStoreTarget(UA.macSafari)).toBe("desktop");
  });
});

describe("getStoreUrlByTarget", () => {
  it("OS에 맞는 스토어 URL을 반환한다", () => {
    expect(getStoreUrlByTarget("ios")).toBe(APP_STORE_URL);
    expect(getStoreUrlByTarget("android")).toBe(PLAY_STORE_URL);
  });
});

describe("buildAppDownloadUrl", () => {
  it("from 파라미터 없이 기본 다운로드 URL을 만든다", () => {
    expect(buildAppDownloadUrl("https://portal.inuappcenter.kr")).toBe(
      "https://portal.inuappcenter.kr/app-download",
    );
    expect(buildAppDownloadUrl("https://portal.inuappcenter.kr/")).toBe(
      "https://portal.inuappcenter.kr/app-download",
    );
  });

  it("from 파라미터가 있으면 쿼리로 인코딩해 붙인다", () => {
    expect(
      buildAppDownloadUrl("https://portal-dev.inuappcenter.kr", "freshman"),
    ).toBe("https://portal-dev.inuappcenter.kr/app-download?from=freshman");
  });
});
