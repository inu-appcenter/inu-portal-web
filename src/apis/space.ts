import type {
  SpaceAvailability,
  SpaceCampus,
  SpaceConsent,
  SpaceEvent,
  SpaceMyReservation,
  SpaceReservationDetail,
  SpaceReserveRequest,
  SpaceRoom,
  SpaceRoomRef,
} from "@/types/space";
import {
  executeAgentActionBridge,
  isMobileAppEnvironment,
} from "./mobileAgentBridge";

/**
 * 공간관리시스템 조회·신청·취소. 앱의 숨은 웹뷰가 실행한다.
 *
 * 앱은 아무것도 다시 묻지 않는다. 신청·취소·동의 함수는 부르는 즉시 학교에 전송되므로
 * 화면에서 직접 부르지 말고 `hooks/space`의 뷰모델을 거쳐 사용자 확인을 받는다.
 */
const BASE = "https://fm.inu.ac.kr/icu";

/** 예약할 수 있는 공간이 있는 송도캠퍼스 건물(2026-12 기준) */
export const SPACE_SONGDO_BUILDINGS = [
  { code: "01", name: "대학본부" },
  { code: "05", name: "자연과학대학·생명과학기술대학" },
  { code: "07", name: "정보기술대학" },
  { code: "11", name: "복지회관" },
  { code: "13", name: "사회과학대학" },
  { code: "14", name: "동북아경제·경영" },
  { code: "15", name: "인문대학" },
  { code: "16", name: "예술체육대학" },
  { code: "17", name: "학생회관" },
  { code: "19", name: "국제교류관" },
  { code: "20", name: "스포츠센터" },
  { code: "21", name: "체육관" },
  { code: "27", name: "스터디룸 및 세미나실" },
  { code: "28", name: "스터디룸 및 세미나실" },
  { code: "29", name: "스터디룸" },
  { code: "92", name: "테니스장" },
  { code: "93", name: "운동장" },
] as const;

export class SpaceApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "SpaceApiError";
  }
}

/**
 * 앱의 웹뷰는 한 번에 한 작업만 하고, 다른 요청이 오면 앞 작업을 취소한다.
 * 조회가 진행 중인 신청을 끊지 않도록 웹에서 차례로 보낸다.
 */
let tail: Promise<unknown> = Promise.resolve();

function call<T>(
  name: string,
  request: {
    method: "GET" | "POST";
    page: string;
    params?: Record<string, string>;
    body?: unknown;
  },
  signal?: AbortSignal,
): Promise<T> {
  const run = async (): Promise<T> => {
    // 기다리는 동안 필요 없어진 조회는 보내지 않는다.
    if (signal?.aborted) throw new SpaceApiError("ABORTED", "취소된 조회입니다.");
    // PC 확장 프로그램은 공간관리시스템을 지원하지 않는다.
    if (!isMobileAppEnvironment()) {
      throw new SpaceApiError(
        "NOT_IN_MOBILE_APP",
        "공간 예약은 INTIP 앱에서만 이용할 수 있어요.",
      );
    }
    const { method, page, params, body } = request;
    const res = await executeAgentActionBridge({
      actionId: `act_space_${name}_${Date.now()}`,
      authDomain: "SPACE",
      ...(method === "POST" ? { actionType: "MUTATION" } : {}),
      request: {
        method,
        url: `${BASE}/${page}`,
        ...(params ? { params } : {}),
        ...(body ? { body } : {}),
      },
    });
    if (!res.success) {
      throw new SpaceApiError(
        res.errorCode || "UNKNOWN",
        res.errorMessage || "공간관리시스템 요청에 실패했어요.",
      );
    }
    return res.data as T;
  };
  const result = tail.then(run);
  tail = result.catch(() => undefined);
  return result;
}

const roomParams = (room: SpaceRoomRef) => ({
  bl_id: room.buildingId,
  fl_id: room.floorId,
  rm_id: room.roomId,
});

/** @param building 송도캠퍼스일 때만 쓰는 호관 번호('07') */
export async function getSpaceRooms(
  campus: SpaceCampus,
  building?: string,
  signal?: AbortSignal,
): Promise<SpaceRoom[]> {
  const page = {
    songdo: "reserve_map_so.jsp",
    michuhol: "reserve_map_mi.jsp",
    jemulpo: "reserve_map_je.jsp",
  }[campus];
  const params =
    campus === "songdo" ? { building: building ?? "" } : undefined;
  const data = await call<{ rooms: SpaceRoom[] }>(
    "rooms",
    { method: "GET", page, params },
    signal,
  );
  return data.rooms;
}

/** @param month 'YYYY-MM' */
export async function getSpaceRoomSchedule(
  room: SpaceRoomRef,
  month: string,
  signal?: AbortSignal,
): Promise<SpaceEvent[]> {
  const data = await call<{ events: SpaceEvent[] }>(
    "schedule",
    {
      method: "GET",
      page: "reserve_map_status_month.jsp",
      params: { ...roomParams(room), date: `${month}-01` },
    },
    signal,
  );
  return data.events;
}

/** 이번 학기 동의 전에 부르면 앱이 동의를 자동으로 제출한다. 동의를 확인한 뒤에만 부른다. */
export async function getSpaceAvailability(
  room: SpaceRoomRef,
  date: string,
  signal?: AbortSignal,
): Promise<SpaceAvailability> {
  const data = await call<{ availability: SpaceAvailability }>(
    "availability",
    {
      method: "GET",
      page: "reserve_map_popup.jsp",
      params: { ...roomParams(room), date },
    },
    signal,
  );
  return data.availability;
}

export async function getMySpaceReservations(
  signal?: AbortSignal,
): Promise<SpaceMyReservation[]> {
  const data = await call<{ reservations: SpaceMyReservation[] }>(
    "my",
    { method: "GET", page: "reserve_cancel_my.jsp" },
    signal,
  );
  return data.reservations;
}

export async function getSpaceReservationDetail(
  reservationId: string,
  signal?: AbortSignal,
): Promise<SpaceReservationDetail> {
  const data = await call<{ reservation: SpaceReservationDetail }>(
    "detail",
    {
      method: "GET",
      page: "reserve_map_my_reserve.jsp",
      params: { auto_number: reservationId },
    },
    signal,
  );
  return data.reservation;
}

export async function getSpaceConsent(
  signal?: AbortSignal,
): Promise<SpaceConsent> {
  const data = await call<{ consent: SpaceConsent }>(
    "consent",
    { method: "GET", page: "reserve_map_privacy_agree.jsp" },
    signal,
  );
  return data.consent;
}

/** 부르는 즉시 이번 학기 개인정보 처리 동의가 제출된다. */
export async function giveSpaceConsent(): Promise<void> {
  await call("consent_give", {
    method: "POST",
    page: "reserve_map_privacy_agree_com.jsp",
  });
}

/** 부르는 즉시 신청된다. 동의 전이면 앱이 동의도 함께 제출한다. */
export async function reserveSpace(
  request: SpaceReserveRequest,
): Promise<SpaceMyReservation> {
  const data = await call<{ reservation: SpaceMyReservation }>("reserve", {
    method: "POST",
    page: "reserve_map_popup_check.jsp",
    body: request,
  });
  return data.reservation;
}

/** 부르는 즉시 취소된다. */
export async function cancelSpaceReservation(
  reservationId: string,
): Promise<void> {
  await call("cancel", {
    method: "POST",
    page: "rm_update_secure.jsp",
    body: { reservationId },
  });
}
