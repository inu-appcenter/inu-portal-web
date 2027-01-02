import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../mixpanel", () => ({
  mixpanelTrack: {
    portalConsentSheetEvent: vi.fn(),
  },
}));

const storage = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, String(value)),
  removeItem: (key: string) => storage.delete(key),
  clear: () => storage.clear(),
};
Object.defineProperty(globalThis, "localStorage", {
  value: localStorageMock,
  writable: true,
});
// safeLocalStorage는 window.localStorage가 있는지 먼저 본다.
Object.defineProperty(globalThis, "window", {
  value: globalThis,
  writable: true,
});

const {
  PORTAL_SYNC_CONSENT_STORAGE_KEY,
  PORTAL_SYNC_CONSENT_VERSION,
  clearPortalSyncConsent,
  hasAiChatScrapingConsent,
  hasPortalSyncConsent,
  recordPortalSyncConsent,
  requestPortalSyncConsent,
  setAiChatScrapingConsent,
  setPortalSyncConsentHostMounted,
  settlePortalSyncConsentRequest,
  usePortalSyncConsentStore,
} = await import("../portalSyncConsent");

describe("portalSyncConsent", () => {
  beforeEach(() => {
    localStorage.clear();
    usePortalSyncConsentStore.setState({
      consent: null,
      requestOpen: false,
      hostMounted: false,
    });
  });

  it("동의 전에는 없다", () => {
    expect(hasPortalSyncConsent()).toBe(false);
  });

  it("동의 기록 후에는 통과한다", () => {
    recordPortalSyncConsent();
    expect(hasPortalSyncConsent()).toBe(true);
  });

  it("버전이 다른 동의는 없는 것으로 본다", () => {
    localStorage.setItem(
      PORTAL_SYNC_CONSENT_STORAGE_KEY,
      JSON.stringify({ version: "old", agreedAt: "2026-01-01T00:00:00.000Z" }),
    );
    expect(hasPortalSyncConsent()).toBe(false);
  });

  it("과거 형식(aiAgreedAt 포함)도 같은 버전이면 동의로 인정한다", () => {
    localStorage.setItem(
      PORTAL_SYNC_CONSENT_STORAGE_KEY,
      JSON.stringify({
        version: PORTAL_SYNC_CONSENT_VERSION,
        agreedAt: "2026-10-15T00:00:00.000Z",
        aiAgreedAt: null,
      }),
    );
    expect(hasPortalSyncConsent()).toBe(true);
  });

  it("철회하면 지워진다", () => {
    recordPortalSyncConsent();
    clearPortalSyncConsent();
    expect(hasPortalSyncConsent()).toBe(false);
    expect(usePortalSyncConsentStore.getState().consent).toBeNull();
  });

  it("이미 동의했으면 시트를 띄우지 않고 바로 통과한다", async () => {
    recordPortalSyncConsent();
    await expect(requestPortalSyncConsent()).resolves.toBe(true);
    expect(usePortalSyncConsentStore.getState().requestOpen).toBe(false);
  });

  it("시트를 그릴 곳이 없으면 기다리지 않고 거절한다", async () => {
    await expect(requestPortalSyncConsent()).resolves.toBe(false);
  });

  it("동시에 여러 번 요청해도 시트는 하나만 뜨고 같은 결과를 받는다", async () => {
    setPortalSyncConsentHostMounted(true);
    const first = requestPortalSyncConsent();
    const second = requestPortalSyncConsent();
    expect(usePortalSyncConsentStore.getState().requestOpen).toBe(true);

    settlePortalSyncConsentRequest(true);
    await expect(first).resolves.toBe(true);
    await expect(second).resolves.toBe(true);
    expect(usePortalSyncConsentStore.getState().requestOpen).toBe(false);
  });

  it("시트를 닫으면 거절로 끝나고 동의는 남지 않는다", async () => {
    setPortalSyncConsentHostMounted(true);
    const request = requestPortalSyncConsent();
    settlePortalSyncConsentRequest(false);
    await expect(request).resolves.toBe(false);
    expect(hasPortalSyncConsent()).toBe(false);
  });

  it("필수 동의가 있을 때 AI 채팅 선택 동의를 켜면 기존 필수 동의 시각은 유지된다", () => {
    const agreedAt = "2026-10-15T00:00:00.000Z";
    localStorage.setItem(
      PORTAL_SYNC_CONSENT_STORAGE_KEY,
      JSON.stringify({ version: PORTAL_SYNC_CONSENT_VERSION, agreedAt }),
    );

    setAiChatScrapingConsent(true);

    expect(hasAiChatScrapingConsent()).toBe(true);
    expect(usePortalSyncConsentStore.getState().consent?.agreedAt).toBe(agreedAt);
  });

  it("AI 채팅 선택 동의를 철회해도 필수 동의는 유지된다", () => {
    recordPortalSyncConsent({ aiChat: true });
    expect(hasAiChatScrapingConsent()).toBe(true);

    setAiChatScrapingConsent(false);

    expect(hasAiChatScrapingConsent()).toBe(false);
    expect(hasPortalSyncConsent()).toBe(true);
  });

  it("필수 동의가 없으면 AI 채팅 선택 동의를 변경해도 저장되지 않는다", () => {
    setAiChatScrapingConsent(true);

    expect(hasPortalSyncConsent()).toBe(false);
    expect(hasAiChatScrapingConsent()).toBe(false);
    expect(usePortalSyncConsentStore.getState().consent).toBeNull();
  });
});
