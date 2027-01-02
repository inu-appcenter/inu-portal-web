import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { getMySpaceReservations, reserveSpace } from "@/apis/space";
import type {
  SpaceMyReservation,
  SpaceReserveRequest,
  SpaceRoomRef,
} from "@/types/space";
import {
  findReservation,
  getEndOptions,
  getKstToday,
  getStartOptions,
  toReserveRequest,
  validateReserveForm,
  type SpaceReserveForm,
} from "@/utils/spaceReservation";
import { toBlockerView } from "./blockerView";
import { createConfirmedAction } from "./confirmedAction";
import {
  spaceKeys,
  useSpaceAvailabilityQuery,
  useSpaceStudentKey,
} from "./useSpaceQueries";
import { useSpaceConsentViewModel } from "./useSpaceConsentViewModel";

const emptyForm = (date: string): SpaceReserveForm => ({
  date,
  start: "",
  end: "",
  people: null,
  purpose: "",
  details: "",
});

/**
 * 공간 하나의 빈 시간 조회와 예약 신청.
 *
 * 화면 순서: `consent.required`면 동의 화면 → 날짜·시간·내용 입력 → `requestReserve`
 * → `reservation.status === "confirming"`일 때 확인 화면 → `confirmReserve`에서만 전송.
 * 방을 바꿀 때는 컴포넌트에 `key`를 주어 새로 만든다.
 */
export function useSpaceReserveViewModel(room: SpaceRoomRef) {
  const queryClient = useQueryClient();
  const student = useSpaceStudentKey();
  const consent = useSpaceConsentViewModel();
  const [form, setForm] = useState(() => emptyForm(getKstToday()));
  const query = useSpaceAvailabilityQuery(room, form.date, consent.given);

  const [action] = useState(() =>
    createConfirmedAction<SpaceReserveRequest, SpaceMyReservation>({
      run: reserveSpace,
      verify: async (request) =>
        findReservation(await getMySpaceReservations(), request) ?? null,
      onSettled: () => {
        void queryClient.invalidateQueries({ queryKey: spaceKeys.my(student) });
        void queryClient.invalidateQueries({
          queryKey: spaceKeys.availabilityAll(student),
        });
      },
    }),
  );
  const reservation = useStore(action.store);

  const availability = query.data;
  const day = availability?.days.find((d) => d.date === form.date);
  const errors = availability ? validateReserveForm(form, availability) : {};
  const canRequest =
    consent.given &&
    availability !== undefined &&
    !query.isError &&
    Object.keys(errors).length === 0;

  return {
    consent,

    availability,
    day,
    isLoading: query.isLoading,
    isRefreshing: query.isFetching && !query.isLoading,
    blocker: consent.blocker ?? toBlockerView(query.error, query.refetch),

    form,
    /** 비어 있는 칸도 포함한다. 언제 보여 줄지는 화면이 정한다. */
    errors,
    startOptions: getStartOptions(day),
    endOptions: getEndOptions(day, form.start),
    selectDate: (date: string) =>
      setForm((prev) => ({ ...prev, date, start: "", end: "" })),
    selectStart: (start: string) =>
      setForm((prev) => ({
        ...prev,
        start,
        end: getEndOptions(day, start).includes(prev.end) ? prev.end : "",
      })),
    selectEnd: (end: string) => setForm((prev) => ({ ...prev, end })),
    updateForm: (
      patch: Partial<Pick<SpaceReserveForm, "people" | "purpose" | "details">>,
    ) => setForm((prev) => ({ ...prev, ...patch })),

    canRequest,
    reservation,
    requestReserve: () => {
      if (canRequest) action.request(toReserveRequest(room, form));
    },
    confirmReserve: action.confirm,
    verifyReserve: action.verify,
    dismissReserve: action.dismiss,
  };
}
