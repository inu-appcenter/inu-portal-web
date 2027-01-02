import { toSpaceBlocker, type SpaceBlocker } from "@/utils/spaceReservation";
import { requestPortalSyncConsent } from "@/utils/portalSyncConsent";

export interface SpaceBlockerView extends SpaceBlocker {
  /** 원인을 풀고 다시 조회한다. 포털 불러오기 동의가 없으면 기존 동의 시트를 먼저 띄운다. */
  retry: () => Promise<void>;
}

/** 조회 실패를 화면이 안내할 수 있는 형태로 바꾼다. */
export function toBlockerView(
  error: unknown,
  refetch: () => Promise<unknown>,
): SpaceBlockerView | null {
  const blocker = toSpaceBlocker(error);
  if (!blocker) return null;
  return {
    ...blocker,
    retry: async () => {
      if (
        blocker.kind === "PORTAL_SYNC_CONSENT" &&
        !(await requestPortalSyncConsent())
      )
        return;
      await refetch();
    },
  };
}
