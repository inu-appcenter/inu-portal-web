import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import FreshmanAppInstallPrompt from "../FreshmanAppInstallPrompt";
import { APP_STORE_URL, PLAY_STORE_URL } from "../../../../utils/appStoreLinks";

vi.mock("../../../../utils/mixpanel", () => ({
  mixpanelTrack: {
    freshmanLoginOpened: vi.fn(),
    promotionImpression: vi.fn(),
    promotionClicked: vi.fn(),
  },
}));

vi.mock("../../../common/BottomSheet", () => ({
  default: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div data-testid="bottom-sheet">{children}</div> : null,
}));

vi.mock("../../../common/Modal", () => ({
  default: ({
    isOpen,
    title,
    description,
    children,
  }: {
    isOpen: boolean;
    title: string;
    description?: string;
    children?: ReactNode;
  }) =>
    isOpen ? (
      <div data-testid="modal">
        <h2>{title}</h2>
        <p>{description}</p>
        {children}
      </div>
    ) : null,
}));

const UA = {
  desktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36",
} as const;

describe("FreshmanAppInstallPrompt", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("PC 환경에서는 Modal 안에 QR 코드와 스토어 링크, 링크 복사 버튼을 노출한다", () => {
    vi.stubGlobal("navigator", { userAgent: UA.desktop });

    const html = renderToStaticMarkup(
      <FreshmanAppInstallPrompt isOpen onClose={vi.fn()} />,
    );

    expect(html).toContain('data-testid="modal"');
    expect(html).toContain("인팁 앱에서 신입생 로그인을 지원해요");
    expect(html).toContain("<svg");
    expect(html).toContain(APP_STORE_URL);
    expect(html).toContain(PLAY_STORE_URL);
    expect(html).toContain("링크 복사");
  });

  it("iOS 모바일 웹에서는 BottomSheet 안에 App Store 설치 버튼을 주 CTA로 노출한다", () => {
    vi.stubGlobal("navigator", { userAgent: UA.ios });

    const html = renderToStaticMarkup(
      <FreshmanAppInstallPrompt isOpen onClose={vi.fn()} />,
    );

    expect(html).toContain('data-testid="bottom-sheet"');
    expect(html).toContain("App Store에서 설치하기");
    expect(html).toContain("Android 기기인가요? Google Play로 이동");
  });

  it("Android 모바일 웹에서는 BottomSheet 안에 Google Play 설치 버튼을 주 CTA로 노출한다", () => {
    vi.stubGlobal("navigator", { userAgent: UA.android });

    const html = renderToStaticMarkup(
      <FreshmanAppInstallPrompt isOpen onClose={vi.fn()} />,
    );

    expect(html).toContain('data-testid="bottom-sheet"');
    expect(html).toContain("Google Play에서 설치하기");
    expect(html).toContain("iPhone인가요? App Store로 이동");
  });
});
