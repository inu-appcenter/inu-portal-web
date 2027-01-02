/** 공간관리시스템(fm.inu.ac.kr). 앱(intip-mobile-app `src/agent/space*.ts`)이 돌려주는 형식과 같다. */
export type SpaceCampus = "songdo" | "michuhol" | "jemulpo";

/** 공간 하나를 가리키는 식별자. 목록에서 받은 값을 그대로 쓴다. */
export interface SpaceRoomRef {
  buildingId: string;
  floorId: string;
  roomId: string;
}

export interface SpaceRoom extends SpaceRoomRef {
  name: string;
  capacity: number | null;
  /** 학기 기준 이용시간. 방학에는 다르므로 빈 시간 판단에 쓰지 않는다. */
  hours: string;
  closedDays: string;
  approval: string;
  notice: string;
}

export interface SpaceEvent {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  /** 수업 | 예약 */
  type: string;
}

export interface SpaceTimeRange {
  start: string;
  end: string;
}

export interface SpaceDayAvailability {
  date: string;
  weekday: string;
  free: SpaceTimeRange[];
  booked: (SpaceTimeRange & { title: string })[];
  /** 하루 전체를 예약할 수 없을 때의 이유 */
  closedReason?: string;
}

export interface SpaceAvailability {
  approval: string;
  /** 계정의 예약 한도 상태. 사이트 문구 그대로 온다('예약가능', '한도초과(…)'). */
  limitStatus: string;
  bookableFrom: string;
  bookableUntil: string;
  /** 조회한 날짜가 속한 일요일부터 토요일까지 */
  days: SpaceDayAvailability[];
}

export interface SpaceMyReservation {
  id: string;
  building: string;
  roomId: string;
  roomName: string;
  date: string;
  start: string;
  end: string;
  title: string;
  preliminaryStatus: string;
  finalStatus: string;
  approval: string;
}

export interface SpaceReservationDetail {
  id: string;
  building: string;
  room: string;
  date: string;
  time: string;
  people: string;
  purpose: string;
  details: string;
  status: string;
  preliminaryApprover: string;
  finalApprover: string;
  attachment: string;
  notice: string;
}

export interface SpaceReserveRequest extends SpaceRoomRef {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 30분 단위 */
  start: string;
  end: string;
  people: number;
  purpose: string;
  details: string;
}

export interface SpaceConsent {
  /** 이번 학기 개인정보 처리 동의 여부 */
  given: boolean;
  /** 사이트의 동의 안내문 */
  notice: string;
}
