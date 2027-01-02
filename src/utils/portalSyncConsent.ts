import { create } from "zustand";
import { safeLocalStorage } from "@/utils/safeStorage";
import { mixpanelTrack } from "@/utils/mixpanel";

/**
 * 포털 정보 불러오기(휴대폰이 학교 포털·이러닝·도서관에 대신 접속하는 기능) 동의.
 *
 * - [필수] 포털 정보 불러오기: 없으면 앱 브릿지의 스크래핑 요청을 보내지 않는다.
 * - [선택] AI 채팅 스크래핑 정보 활용: AI 채팅이 불러온 포털 정보를 참고해도 되는지.
 *
 * 서버에 동의 이력을 저장하는 API가 아직 없어 이용약관 동의(TermsAgreement)처럼
 * 기기 단위로 보관한다. 기기를 바꾸거나 앱을 재설치하면 다시 동의를 받는다.
 */

/** 동의 문구(상세 약관)를 바꾸면 올린다. 버전이 다르면 다시 동의를 받는다. */
export const PORTAL_SYNC_CONSENT_VERSION = "2026-10-15";

export const PORTAL_SYNC_CONSENT_STORAGE_KEY = "portalSyncConsent";

export interface PortalSyncConsent {
  version: string;
  /** [필수] 포털 정보 불러오기에 동의한 시각 */
  agreedAt: string;
  /** [선택] AI 채팅 스크래핑 정보 활용에 동의한 시각. 동의하지 않았으면 없음 */
  aiChatAgreedAt?: string;
}

function readConsent(): PortalSyncConsent | null {
  const stored = safeLocalStorage.getItem(PORTAL_SYNC_CONSENT_STORAGE_KEY);
  if (!stored) return null;

  try {
    const parsed = JSON.parse(stored) as Partial<PortalSyncConsent>;
    if (parsed.version !== PORTAL_SYNC_CONSENT_VERSION || !parsed.agreedAt) {
      return null;
    }
    return {
      version: parsed.version,
      agreedAt: parsed.agreedAt,
      ...(parsed.aiChatAgreedAt ? { aiChatAgreedAt: parsed.aiChatAgreedAt } : {}),
    };
  } catch {
    return null;
  }
}

function writeConsent(consent: PortalSyncConsent | null): void {
  if (consent) {
    safeLocalStorage.setItem(
      PORTAL_SYNC_CONSENT_STORAGE_KEY,
      JSON.stringify(consent),
    );
  } else {
    safeLocalStorage.removeItem(PORTAL_SYNC_CONSENT_STORAGE_KEY);
  }
  usePortalSyncConsentStore.setState({ consent });
}

interface PortalSyncConsentState {
  consent: PortalSyncConsent | null;
  /** 동의 시트를 띄워 달라는 요청이 진행 중인지 */
  requestOpen: boolean;
  /** 동의 시트를 그릴 호스트가 마운트돼 있는지 */
  hostMounted: boolean;
}

export const usePortalSyncConsentStore = create<PortalSyncConsentState>(() => ({
  consent: readConsent(),
  requestOpen: false,
  hostMounted: false,
}));

export function hasPortalSyncConsent(): boolean {
  return readConsent() !== null;
}

export function hasAiChatScrapingConsent(): boolean {
  return Boolean(readConsent()?.aiChatAgreedAt);
}

export interface PortalSyncConsentChoice {
  /** [선택] AI 채팅 스크래핑 정보 활용 */
  aiChat?: boolean;
}

export function recordPortalSyncConsent(choice: PortalSyncConsentChoice = {}): void {
  const now = new Date().toISOString();
  writeConsent({
    version: PORTAL_SYNC_CONSENT_VERSION,
    agreedAt: now,
    ...(choice.aiChat ? { aiChatAgreedAt: now } : {}),
  });
}

/**
 * 필수 동의가 있는 상태에서 [선택] AI 채팅 스크래핑 정보 활용 동의만 켜거나 끈다.
 * 필수 동의가 없으면 아무것도 기록하지 않는다.
 */
export function setAiChatScrapingConsent(agreed: boolean): void {
  const current = readConsent();
  if (!current) return;

  if (agreed) {
    writeConsent({
      version: current.version,
      agreedAt: current.agreedAt,
      aiChatAgreedAt: new Date().toISOString(),
    });
    return;
  }

  writeConsent({
    version: current.version,
    agreedAt: current.agreedAt,
  });
}

/**
 * 동의 이력을 지운다. 포털 연결 해제·회원 탈퇴 시 호출해,
 * 다시 연결할 때 동의를 새로 받는다.
 */
export function clearPortalSyncConsent(): void {
  writeConsent(null);
}

let pendingRequest: Promise<boolean> | null = null;
let resolvePending: ((agreed: boolean) => void) | null = null;

/**
 * 필수 동의가 있으면 바로 true. 없으면 동의 시트를 띄우고 사용자의 선택을 기다린다.
 * 동시에 여러 번 불려도 시트는 하나만 뜬다. 시트를 그릴 호스트가 없으면 false.
 */
export function requestPortalSyncConsent(sourceAction?: string): Promise<boolean> {
  if (hasPortalSyncConsent()) return Promise.resolve(true);
  if (pendingRequest) return pendingRequest;
  if (!usePortalSyncConsentStore.getState().hostMounted) {
    mixpanelTrack.portalConsentSheetEvent("거부", sourceAction ?? "호스트_미마운트");
    return Promise.resolve(false);
  }

  pendingRequest = new Promise<boolean>((resolve) => {
    resolvePending = resolve;
  });
  mixpanelTrack.portalConsentSheetEvent("노출", sourceAction);
  usePortalSyncConsentStore.setState({ requestOpen: true });
  return pendingRequest;
}

/** 동의 시트가 닫힐 때 호스트가 호출한다. */
export function settlePortalSyncConsentRequest(
  agreed: boolean,
  choice: PortalSyncConsentChoice = {},
): void {
  if (agreed) {
    recordPortalSyncConsent(choice);
    mixpanelTrack.portalConsentSheetEvent(
      "동의",
      choice.aiChat ? "포털+AI채팅" : "포털만",
    );
  } else {
    mixpanelTrack.portalConsentSheetEvent("거부", "사용자_닫기");
  }
  usePortalSyncConsentStore.setState({ requestOpen: false });
  resolvePending?.(agreed);
  resolvePending = null;
  pendingRequest = null;
}

export function setPortalSyncConsentHostMounted(mounted: boolean): void {
  usePortalSyncConsentStore.setState({ hostMounted: mounted });
  if (!mounted && pendingRequest) {
    settlePortalSyncConsentRequest(false);
  }
}
