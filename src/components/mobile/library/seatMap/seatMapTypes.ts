/** 배치도에 좌석과 함께 그리는 고정물 */
export interface SeatMapShape {
  /** pillar: 기둥(채움) · wall: 벽·구획선(테두리) · zone: 구역(옅은 채움) · round: 원형 테이블 · label: 글자만 */
  kind: "pillar" | "wall" | "zone" | "round" | "label";
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

/** 이룸관 층별 평면도 배경 */
export type FloorPlanKey = "bf" | "2f" | "3f";

/** seatMapLayouts.ts에 저장된 열람실 하나의 배치(좌석은 압축 문자열) */
export interface LibraryRoomLayoutSource {
  width: number;
  height: number;
  seatWidth: number;
  seatHeight: number;
  floorPlan?: { key: FloorPlanKey; x: number; y: number };
  shapes: SeatMapShape[];
  seats: string;
}

export interface SeatMapSeatPosition {
  code: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 회전(도). 마름모·비스듬히 놓인 좌석만 0이 아니다. */
  rotate: number;
}

/** 좌석 문자열을 풀어 놓은 배치 */
export interface LibraryRoomLayout extends Omit<
  LibraryRoomLayoutSource,
  "seats"
> {
  seats: SeatMapSeatPosition[];
}
