import { create } from "zustand";

/**
 * 포털 계정 등록 바텀시트를 여는 유일한 입구. 시트는 RootLayout의 PortalAccountSheetHost가 하나만 그린다.
 * 화면마다 로그인 모달이나 페이지를 따로 두지 않고 openPortalAccountSheet()를 부른다.
 */
export interface PortalAccountSheetRequest {
  /** 제목 아래 설명. 없으면 기본 문구 */
  description?: string;
  /** 이미 등록된 계정을 바꾸는 경우 */
  relink?: boolean;
}

interface PortalAccountSheetState {
  request: PortalAccountSheetRequest | null;
  hostMounted: boolean;
}

export const usePortalAccountSheetStore = create<PortalAccountSheetState>(
  () => ({ request: null, hostMounted: false }),
);

let pending: Promise<boolean> | null = null;
let resolvePending: ((linked: boolean) => void) | null = null;

/** 시트를 연다. 등록을 마치면 true, 닫으면 false. 이미 열려 있으면 같은 결과를 기다린다. */
export function openPortalAccountSheet(
  request: PortalAccountSheetRequest = {},
): Promise<boolean> {
  if (pending) return pending;
  if (!usePortalAccountSheetStore.getState().hostMounted) {
    return Promise.resolve(false);
  }
  pending = new Promise<boolean>((resolve) => {
    resolvePending = resolve;
  });
  usePortalAccountSheetStore.setState({ request });
  return pending;
}

/** 시트가 끝날 때 호스트가 부른다. */
export function settlePortalAccountSheet(linked: boolean): void {
  const resolve = resolvePending;
  pending = null;
  resolvePending = null;
  usePortalAccountSheetStore.setState({ request: null });
  resolve?.(linked);
}

export function setPortalAccountSheetHostMounted(mounted: boolean): void {
  usePortalAccountSheetStore.setState({ hostMounted: mounted });
  if (!mounted && pending) settlePortalAccountSheet(false);
}
