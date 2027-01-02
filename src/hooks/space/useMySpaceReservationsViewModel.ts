import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { cancelSpaceReservation, getMySpaceReservations } from "@/apis/space";
import type { SpaceMyReservation } from "@/types/space";
import { canCancel, isCancelled } from "@/utils/spaceReservation";
import { toBlockerView } from "./blockerView";
import { createConfirmedAction } from "./confirmedAction";
import {
  useMySpaceReservationsQuery,
  useSpaceReservationDetailQuery,
  useSpaceStudentKey,
} from "./useSpaceQueries";

/**
 * 내 공간 예약 목록·상세와 취소.
 * `requestCancel` → `cancellation.status === "confirming"`일 때 확인 화면
 * → `confirmCancel`에서만 전송한다.
 */
export function useMySpaceReservationsViewModel() {
  const queryClient = useQueryClient();
  const student = useSpaceStudentKey();
  const query = useMySpaceReservationsQuery();
  const [selectedId, selectReservation] = useState<string | null>(null);
  const detail = useSpaceReservationDetailQuery(selectedId);

  const [action] = useState(() =>
    createConfirmedAction<SpaceMyReservation, true>({
      run: async ({ id }) => {
        await cancelSpaceReservation(id);
        return true;
      },
      verify: async ({ id }) => {
        const found = (await getMySpaceReservations()).find((r) => r.id === id);
        return !found || isCancelled(found) ? true : null;
      },
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: ["space", student] });
      },
    }),
  );
  const cancellation = useStore(action.store);

  return {
    reservations: (query.data ?? []).map((r) => ({
      ...r,
      isCancelled: isCancelled(r),
      canCancel: canCancel(r),
    })),
    isLoading: query.isLoading,
    isEmpty: query.data?.length === 0,
    isRefreshing: query.isFetching && !query.isLoading,
    refresh: query.refetch,
    blocker: toBlockerView(query.error, query.refetch),

    selectedId,
    selectReservation,
    detail: detail.data ?? null,
    isDetailLoading: detail.isLoading,
    detailBlocker: toBlockerView(detail.error, detail.refetch),

    cancellation,
    requestCancel: (id: string) => {
      const target = query.data?.find((r) => r.id === id);
      if (target && canCancel(target)) action.request(target);
    },
    confirmCancel: action.confirm,
    verifyCancel: action.verify,
    dismissCancel: action.dismiss,
  };
}
