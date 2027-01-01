import {
  libraryFloorGuideCentral1,
  libraryFloorGuideCentral2,
  libraryFloorGuideCentralB1,
  libraryFloorGuideEroom1,
  libraryFloorGuideEroom2,
  libraryFloorGuideEroom3,
  libraryFloorGuideEroomB1,
} from "@/resources/assets/illustrations/library";

/**
 * 열람실이 층 어디에 있는지 보여주는 층 안내도.
 * 이미지는 도서관 홈페이지 층별안내(/library-guide/introduction/floors)의 것이다.
 * - 중앙관: 2D 평면도. 남·여 화장실, 엘리베이터, 계단 아이콘이 그려져 있다.
 * - 이룸관: 3D 조감도. 시설 아이콘은 없고 공간 번호 핀만 있다.
 */
export interface FloorGuide {
  building: "중앙관" | "이룸관";
  floor: string;
  src: string;
  /** 이미지 원본 크기(px) */
  width: number;
  height: number;
  /** 이 열람실의 위치(이미지 px). 안내도 번호와 확실히 맞는 열람실만 둔다. */
  markers: { x: number; y: number }[];
  /** 이미지에 그려진 시설. 범례로 보여준다. */
  facilities: FacilityKind[];
  /** 층 안내도 범례에서 이 열람실의 이름 */
  label?: string;
  /** 안내도 위에 이름을 붙여 줄 시설 핀(이미지 px) */
  facilityPins?: { kind: FacilityKind; x: number; y: number }[];
}

export type FacilityKind = "restroom" | "elevator" | "stairs" | "connection";

export const FACILITY_LABELS: Record<FacilityKind, string> = {
  restroom: "화장실",
  elevator: "엘리베이터",
  stairs: "계단",
  connection: "구관 연결 출입구",
};

const CENTRAL_FACILITIES: FacilityKind[] = ["restroom", "elevator", "stairs"];

const CENTRAL_B1 = {
  building: "중앙관",
  floor: "B1F",
  src: libraryFloorGuideCentralB1,
  width: 420,
  height: 393,
  facilities: CENTRAL_FACILITIES,
} as const;

const CENTRAL_1 = {
  building: "중앙관",
  floor: "1F",
  src: libraryFloorGuideCentral1,
  width: 439,
  height: 393,
  facilities: CENTRAL_FACILITIES,
} as const;

/** 열람실 id → 층 안내도 */
const FLOOR_GUIDES: Record<number, FloorGuide> = {
  1: { ...CENTRAL_B1, markers: [{ x: 68, y: 45 }], label: "일반열람실1" },
  2: { ...CENTRAL_B1, markers: [{ x: 233, y: 216 }], label: "일반열람실2" },
  3: { ...CENTRAL_B1, markers: [{ x: 69, y: 278 }], label: "일반열람실3" },
  4: { ...CENTRAL_B1, markers: [{ x: 118, y: 117 }], label: "노트북실 1-A" },
  124: { ...CENTRAL_B1, markers: [{ x: 33, y: 363 }], label: "노트북실 3-A" },
  // 중앙관 1F 안내도의 번호와 범례가 맞지 않아 위치 표시는 하지 않는다
  108: { ...CENTRAL_1, markers: [] },
  109: { ...CENTRAL_1, markers: [] },
  110: { ...CENTRAL_1, markers: [] },
  111: {
    building: "중앙관",
    floor: "2F",
    src: libraryFloorGuideCentral2,
    width: 438,
    height: 386,
    facilities: CENTRAL_FACILITIES,
    markers: [{ x: 222, y: 73 }],
    label: "연속간행물실",
  },
  5: {
    building: "이룸관",
    floor: "B1F",
    src: libraryFloorGuideEroomB1,
    width: 803,
    height: 577,
    facilities: ["connection"],
    markers: [
      { x: 376, y: 190 },
      { x: 497, y: 285 },
    ],
    label: "ICT 라운지",
    facilityPins: [{ kind: "connection", x: 518, y: 398 }],
  },
  51: {
    building: "이룸관",
    floor: "1F",
    src: libraryFloorGuideEroom1,
    width: 725,
    height: 613,
    facilities: ["connection"],
    markers: [{ x: 643, y: 312 }],
    label: "영상제작실",
    facilityPins: [{ kind: "connection", x: 205, y: 377 }],
  },
  6: {
    building: "이룸관",
    floor: "2F",
    src: libraryFloorGuideEroom2,
    width: 762,
    height: 550,
    facilities: ["connection"],
    markers: [
      { x: 273, y: 208 },
      { x: 162, y: 177 },
    ],
    label: "오픈라운지·포커스라운지",
    facilityPins: [{ kind: "connection", x: 253, y: 468 }],
  },
  7: {
    building: "이룸관",
    floor: "3F",
    src: libraryFloorGuideEroom3,
    width: 795,
    height: 605,
    facilities: ["connection"],
    markers: [{ x: 493, y: 303 }],
    label: "오픈라운지",
    facilityPins: [{ kind: "connection", x: 510, y: 22 }],
  },
};

export function getFloorGuide(roomId: number): FloorGuide | null {
  return FLOOR_GUIDES[roomId] ?? null;
}

/**
 * 배치도 안에서 직접 보이는 시설(배치 px). 이룸관 평면도 배경에 그려진
 * 계단·엘리베이터를 또렷한 아이콘으로 다시 올린다.
 */
export interface MapLandmark {
  kind: "stairs" | "elevator";
  x: number;
  y: number;
}

const MAP_LANDMARKS: Record<number, MapLandmark[]> = {
  // ICT 라운지 (이룸관 B1F). 오른쪽 계단은 평면도에 두 줄로 그려져 있어 바깥 줄만 둔다.
  5: [
    { kind: "elevator", x: 1433, y: 55 },
    { kind: "stairs", x: 66, y: 175 },
    { kind: "stairs", x: 213, y: 240 },
    { kind: "stairs", x: 213, y: 397 },
    { kind: "stairs", x: 1604, y: 242 },
    { kind: "stairs", x: 1604, y: 397 },
    { kind: "stairs", x: 66, y: 757 },
  ],
  // 오픈라운지 (이룸관 3F)
  7: [{ kind: "stairs", x: 1785, y: 32 }],
};

export function getMapLandmarks(roomId: number): MapLandmark[] {
  return MAP_LANDMARKS[roomId] ?? [];
}
