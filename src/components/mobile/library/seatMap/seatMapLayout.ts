import {
  libraryFloorPlan2f,
  libraryFloorPlan3f,
  libraryFloorPlanBf,
} from "@/resources/assets/illustrations/library";
import { LIBRARY_ROOM_LAYOUTS } from "./seatMapLayouts";
import type {
  FloorPlanKey,
  LibraryRoomLayout,
  SeatMapSeatPosition,
} from "./seatMapTypes";

export const FLOOR_PLAN_IMAGES: Record<FloorPlanKey, string> = {
  bf: libraryFloorPlanBf,
  "2f": libraryFloorPlan2f,
  "3f": libraryFloorPlan3f,
};

const cache = new Map<number, LibraryRoomLayout>();

/** 열람실 배치를 돌려준다. 배치를 모르는 열람실이면 null. */
export function getLibraryRoomLayout(roomId: number): LibraryRoomLayout | null {
  const cached = cache.get(roomId);
  if (cached) return cached;

  const source = LIBRARY_ROOM_LAYOUTS[roomId];
  if (!source) return null;

  const seats: SeatMapSeatPosition[] = source.seats.split(";").map((entry) => {
    const [code, x, y, w, h, rotate] = entry.split(",");
    return {
      code,
      x: Number(x),
      y: Number(y),
      w: w ? Number(w) : source.seatWidth,
      h: h ? Number(h) : source.seatHeight,
      rotate: rotate ? Number(rotate) : 0,
    };
  });

  const layout: LibraryRoomLayout = { ...source, seats };
  cache.set(roomId, layout);
  return layout;
}

/**
 * 받아 온 좌석 중 배치에서 위치를 찾은 비율.
 * 도서관이 좌석을 바꿔 배치가 낡으면 배치도 대신 목록으로 보여주려고 쓴다.
 */
export function getLayoutCoverage(
  layout: LibraryRoomLayout,
  seatCodes: string[],
): number {
  if (seatCodes.length === 0) return 0;
  const known = new Set(layout.seats.map((s) => s.code));
  const matched = seatCodes.filter((code) => known.has(code)).length;
  return matched / seatCodes.length;
}

/** 붙어 있는 좌석 묶음(책상·테이블 하나). 전체 보기에서 누르면 이 영역으로 확대한다. */
export interface SeatCluster {
  x: number;
  y: number;
  w: number;
  h: number;
  codes: string[];
}

/** 좌석 사이 간격이 이보다 작으면 같은 묶음으로 본다(px) */
const CLUSTER_GAP = 12;
/** 묶음 테두리를 좌석 바깥으로 이만큼 넓힌다(px) */
const CLUSTER_PADDING = 6;

const clusterCache = new WeakMap<LibraryRoomLayout, SeatCluster[]>();

export function getSeatClusters(layout: LibraryRoomLayout): SeatCluster[] {
  const cached = clusterCache.get(layout);
  if (cached) return cached;

  const seats = layout.seats;
  const parent = seats.map((_, i) => i);
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]));

  for (let i = 0; i < seats.length; i++) {
    for (let j = i + 1; j < seats.length; j++) {
      const a = seats[i];
      const b = seats[j];
      const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
      const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
      if (gapX <= CLUSTER_GAP && gapY <= CLUSTER_GAP) {
        parent[find(i)] = find(j);
      }
    }
  }

  const groups = new Map<number, SeatMapSeatPosition[]>();
  seats.forEach((seat, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), seat]);
  });

  const clusters = [...groups.values()].map((group) => {
    const minX = Math.min(...group.map((s) => s.x));
    const minY = Math.min(...group.map((s) => s.y));
    const maxX = Math.max(...group.map((s) => s.x + s.w));
    const maxY = Math.max(...group.map((s) => s.y + s.h));
    return {
      x: minX - CLUSTER_PADDING,
      y: minY - CLUSTER_PADDING,
      w: maxX - minX + CLUSTER_PADDING * 2,
      h: maxY - minY + CLUSTER_PADDING * 2,
      codes: group.map((s) => s.code),
    };
  });

  clusterCache.set(layout, clusters);
  return clusters;
}

/** 좌석 번호의 구역 글자로 나눈 영역. "BFA-001"·"3FB-020"·"A12" → A·B·A */
export interface SeatZone {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const ZONE_CODE = /^(?:[B\d]F)?([A-Z])-?\d+$/;
const zoneCache = new WeakMap<LibraryRoomLayout, SeatZone[]>();

/** 구역 글자가 둘 이상인 열람실만 영역을 돌려준다(번호만 있는 열람실은 빈 배열) */
export function getSeatZones(layout: LibraryRoomLayout): SeatZone[] {
  const cached = zoneCache.get(layout);
  if (cached) return cached;

  const byZone = new Map<string, SeatMapSeatPosition[]>();
  for (const seat of layout.seats) {
    const name = ZONE_CODE.exec(seat.code)?.[1];
    if (!name) continue;
    byZone.set(name, [...(byZone.get(name) ?? []), seat]);
  }

  // 같은 구역이라도 멀리 떨어진 좌석은 따로 묶고, 가장 큰 묶음을 그 구역의 자리로 본다
  const reach = Math.max(layout.seatWidth, layout.seatHeight) * 3;
  const zones =
    byZone.size < 2
      ? []
      : [...byZone.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([name, seats]) => {
            const parent = seats.map((_, i) => i);
            const find = (i: number): number =>
              parent[i] === i ? i : (parent[i] = find(parent[i]));
            for (let i = 0; i < seats.length; i++) {
              for (let j = i + 1; j < seats.length; j++) {
                const p = seats[i];
                const q = seats[j];
                const gapX = Math.max(q.x - (p.x + p.w), p.x - (q.x + q.w), 0);
                const gapY = Math.max(q.y - (p.y + p.h), p.y - (q.y + q.h), 0);
                if (gapX <= reach && gapY <= reach) parent[find(i)] = find(j);
              }
            }
            const groups = new Map<number, SeatMapSeatPosition[]>();
            seats.forEach((seat, i) => {
              const root = find(i);
              groups.set(root, [...(groups.get(root) ?? []), seat]);
            });
            const main = [...groups.values()].reduce((best, group) =>
              group.length > best.length ? group : best,
            );
            const x1 = Math.min(...main.map((s) => s.x));
            const y1 = Math.min(...main.map((s) => s.y));
            const x2 = Math.max(...main.map((s) => s.x + s.w));
            const y2 = Math.max(...main.map((s) => s.y + s.h));
            return { name, x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
          });
  zoneCache.set(layout, zones);
  return zones;
}

/** "3FB-020", "3fb20", "3FB 20"을 같은 값으로 본다 */
export function normalizeSeatCode(code: string): string {
  return code
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, " ")
    .trim()
    .split(/\s+/)
    .join("")
    .replace(/([A-Z])0+(?=\d)/g, "$1")
    .replace(/^0+(?=\d)/, "");
}

export interface SeatSearchHit {
  roomId: number;
  code: string;
}

/**
 * 모든 열람실 배치에서 좌석 번호를 찾는다. 정확히 같은 번호를 먼저, 그다음 앞부분이 같은 번호.
 * 좌석 번호만 친 경우(숫자 없음)는 찾지 않는다.
 */
export function searchSeatsByCode(
  query: string,
  roomIds: number[],
  limit = 8,
): SeatSearchHit[] {
  if (!/\d/.test(query)) return [];
  const q = normalizeSeatCode(query);
  if (!q) return [];

  const exact: SeatSearchHit[] = [];
  const prefix: SeatSearchHit[] = [];
  for (const roomId of roomIds) {
    const layout = getLibraryRoomLayout(roomId);
    if (!layout) continue;
    for (const seat of layout.seats) {
      const normalized = normalizeSeatCode(seat.code);
      if (normalized === q) exact.push({ roomId, code: seat.code });
      else if (normalized.startsWith(q))
        prefix.push({ roomId, code: seat.code });
    }
  }
  return [...exact, ...prefix].slice(0, limit);
}
