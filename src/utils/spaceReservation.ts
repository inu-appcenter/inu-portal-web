import { SpaceApiError } from "@/apis/space";
import type {
  SpaceAvailability,
  SpaceDayAvailability,
  SpaceMyReservation,
  SpaceReserveRequest,
  SpaceRoomRef,
} from "@/types/space";

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const SLOT_MIN = 30;

const kstNow = (now: number) => new Date(now + KST_OFFSET_MS).toISOString();

export const getKstToday = (now: number = Date.now()) =>
  kstNow(now).slice(0, 10);

/** 날짜가 속한 주의 일요일. 빈 시간은 일~토 단위로 온다. */
export function getWeekStart(date: string): string {
  const ms = Date.parse(`${date}T00:00:00Z`);
  return new Date(ms - new Date(ms).getUTCDay() * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

function slots(from: number, to: number): string[] {
  const result: string[] = [];
  for (let min = from; min <= to; min += SLOT_MIN) result.push(toTime(min));
  return result;
}

export const getStartOptions = (day?: SpaceDayAvailability): string[] =>
  (day?.free ?? []).flatMap((range) =>
    slots(toMinutes(range.start), toMinutes(range.end) - SLOT_MIN),
  );

/** 시작 시각부터 끊기지 않고 비어 있는 종료 시각들 */
export function getEndOptions(
  day: SpaceDayAvailability | undefined,
  start: string,
): string[] {
  const range = day?.free.find((r) => r.start <= start && start < r.end);
  return range
    ? slots(toMinutes(start) + SLOT_MIN, toMinutes(range.end))
    : [];
}

export interface SpaceReserveForm {
  date: string;
  start: string;
  end: string;
  people: number | null;
  purpose: string;
  details: string;
}

export type SpaceReserveFormErrors = Partial<
  Record<keyof SpaceReserveForm | "limit", string>
>;

/** 최소 인원과 최대 시간은 방마다 다르고 조회 결과에 없어, 전송 직전에 앱이 검사한다. */
export function validateReserveForm(
  form: SpaceReserveForm,
  availability: SpaceAvailability,
): SpaceReserveFormErrors {
  const errors: SpaceReserveFormErrors = {};
  const day = availability.days.find((d) => d.date === form.date);

  if (availability.limitStatus.includes("초과")) {
    errors.limit = `예약 한도를 넘었어요. (${availability.limitStatus})`;
  }
  if (!day || day.closedReason) {
    errors.date = day?.closedReason ?? "예약할 수 없는 날짜예요.";
  } else if (!getStartOptions(day).includes(form.start)) {
    errors.start = "시작 시간을 선택해 주세요.";
  } else if (!getEndOptions(day, form.start).includes(form.end)) {
    errors.end = "종료 시간을 선택해 주세요.";
  }
  if (
    form.people === null ||
    !Number.isInteger(form.people) ||
    form.people < 1 ||
    form.people > 9999
  ) {
    errors.people = "사용 인원을 입력해 주세요.";
  }
  const purpose = form.purpose.trim();
  if (!purpose) errors.purpose = "사용 목적을 입력해 주세요.";
  else if (purpose.length > 100) errors.purpose = "100자까지 입력할 수 있어요.";
  const details = form.details.trim();
  if (!details) errors.details = "사용 내용을 입력해 주세요.";
  else if (details.length > 1000)
    errors.details = "1000자까지 입력할 수 있어요.";
  return errors;
}

/** 검증을 통과한 양식만 넣는다. */
export const toReserveRequest = (
  room: SpaceRoomRef,
  form: SpaceReserveForm,
): SpaceReserveRequest => ({
  buildingId: room.buildingId,
  floorId: room.floorId,
  roomId: room.roomId,
  date: form.date,
  start: form.start,
  end: form.end,
  people: form.people ?? 0,
  purpose: form.purpose.trim(),
  details: form.details.trim(),
});

export const isCancelled = (reservation: SpaceMyReservation) =>
  reservation.finalStatus.includes("취소");

export const canCancel = (
  reservation: SpaceMyReservation,
  now: number = Date.now(),
) =>
  !isCancelled(reservation) &&
  `${reservation.date}T${reservation.end}` > kstNow(now).slice(0, 16);

export const findReservation = (
  reservations: SpaceMyReservation[],
  request: SpaceReserveRequest,
) =>
  reservations.find(
    (r) =>
      r.roomId === request.roomId &&
      r.date === request.date &&
      r.start === request.start &&
      r.end === request.end &&
      !isCancelled(r),
  );

/** 사용자가 무엇을 해야 풀리는지로 나눈 조회 실패 */
export type SpaceBlockerKind =
  /** 앱이 아니다 */
  | "NOT_IN_APP"
  /** 공간 예약을 모르는 옛 앱이다 */
  | "APP_UPDATE"
  /** INTIP의 포털 정보 불러오기 동의가 없다 */
  | "PORTAL_SYNC_CONSENT"
  /** 앱에 포털 계정이 연동돼 있지 않다 */
  | "PORTAL_ACCOUNT"
  /** 다시 시도해 볼 수 있다 */
  | "RETRYABLE";

export interface SpaceBlocker {
  kind: SpaceBlockerKind;
  message: string;
}

export function toSpaceError(error: unknown): SpaceApiError {
  if (error instanceof SpaceApiError) return error;
  return new SpaceApiError(
    "UNKNOWN",
    error instanceof Error ? error.message : "알 수 없는 오류가 발생했어요.",
  );
}

export function toSpaceBlocker(error: unknown): SpaceBlocker | null {
  if (!error) return null;
  const { code, message } = toSpaceError(error);
  switch (code) {
    case "NOT_IN_MOBILE_APP":
      return { kind: "NOT_IN_APP", message };
    case "UNAUTHORIZED_TARGET":
      return {
        kind: "APP_UPDATE",
        message: "앱을 최신 버전으로 업데이트하면 이용할 수 있어요.",
      };
    case "CONSENT_REQUIRED":
      return { kind: "PORTAL_SYNC_CONSENT", message };
    case "AUTH_REQUIRED":
      return { kind: "PORTAL_ACCOUNT", message };
    default:
      return { kind: "RETRYABLE", message };
  }
}

/**
 * 학교에 반영되지 않은 것이 확실한 쓰기 실패. 여기 없는 코드(응답 시간 초과,
 * RESULT_UNKNOWN, 모르는 코드)는 이미 반영됐을 수 있으므로 바로 다시 보내면 안 된다.
 */
const NOT_APPLIED_CODES = new Set([
  "NOT_IN_MOBILE_APP",
  "UNAUTHORIZED_TARGET",
  "CONSENT_REQUIRED",
  "AUTH_REQUIRED",
  "NETWORK_EXCEPTION",
  "INVALID_REQUEST",
  "SLOT_UNAVAILABLE",
  "LIMIT_EXCEEDED",
  "MANAGER_REQUIRED",
  "PROFILE_INCOMPLETE",
  "NOT_FOUND",
  "ALREADY_CANCELLED",
  "NOT_CONFIRMED",
  "SITE_CHANGED",
]);

export const isNotApplied = (error: SpaceApiError) =>
  NOT_APPLIED_CODES.has(error.code);
