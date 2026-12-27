import {
  Place,
  cafePlaces,
  places,
  restaurantPlaces,
  restPlaces,
  tumblerPlaces,
} from "../DB";
import { MAP_TAB_CONFIG, TabType } from "../constants/mapConfig";
import { extractBuildingKey } from "./findCampusPlaceByRoom";

export type CampusFilterType = "전체" | "송도캠퍼스" | "미추홀캠퍼스" | "제물포캠퍼스";

export interface CampusBuildingRoom {
  room: string;
  name: string;
}

export interface CampusBuildingFloor {
  floor: string;
  rooms: CampusBuildingRoom[];
}

export interface CampusCoord {
  X: number;
  Y: number;
}

export interface CampusPlaceEntry {
  id: string;
  tab: TabType;
  place: Place;
  title: string;
  subtitle: string;
  campus: "송도캠퍼스" | "미추홀캠퍼스" | "제물포캠퍼스" | null;
  searchText: string;
  placeId?: number;
  currentVersion?: number;
  lastEditorNickname?: string;
  updatedAt?: string;
  imageUrls?: string[];
  floors?: CampusBuildingFloor[];
  officialPhone?: string | null;
  aedLocations?: string[];
  source?: "server" | "local";
  rawAttributes?: Record<string, unknown>;
  serverCategory?: string;
  subCategory?: string | null;
  roomNumber?: string | null;
}

export const SONGDO_COORD: CampusCoord = {
  X: 37.374474020920864,
  Y: 126.63361466845616,
};

const firstMichuholPlace = places.find((p) => p.category === "미추홀캠퍼스");

export const MICHUHOL_COORD: CampusCoord = firstMichuholPlace
  ? {
      X: Number(firstMichuholPlace.latitude),
      Y: Number(firstMichuholPlace.longitude),
    }
  : SONGDO_COORD;

export const JEMULPO_COORD: CampusCoord = {
  X: 37.46605,
  Y: 126.66325,
};

const TAB_PLACES_MAP: Record<TabType, Place[]> = {
  학교: places,
  휴게실: restPlaces,
  카페: cafePlaces,
  식당: restaurantPlaces,
  텀블러: tumblerPlaces,
  AED: [],
};

function resolveCampus(place: Place): "송도캠퍼스" | "미추홀캠퍼스" | "제물포캠퍼스" | null {
  if (place.category === "제물포캠퍼스" || place.location.includes("제물포")) {
    return "제물포캠퍼스";
  }
  if (place.category === "미추홀캠퍼스" || place.location.includes("미추홀")) {
    return "미추홀캠퍼스";
  }
  if (place.category === "송도캠퍼스") {
    return "송도캠퍼스";
  }
  const lat = Number(place.latitude);
  if (Number.isFinite(lat) && lat >= 37.35 && lat <= 37.4) {
    return "송도캠퍼스";
  }
  return null;
}

export function buildTitleAndSubtitle(
  tab: TabType,
  place: Place,
): { title: string; subtitle: string } {
  switch (tab) {
    case "학교":
      return {
        title: `${place.location} ${place.place_name}`.trim(),
        subtitle: place.category,
      };
    case "휴게실": {
      const room = place.restareaInfo?.roomNumber ? ` ${place.restareaInfo.roomNumber}` : "";
      return {
        title: `${place.location}${room} ${place.category}`.trim(),
        subtitle: place.place_name,
      };
    }
    case "카페":
      return {
        title: place.cafePlaceInfo?.name || place.place_name,
        subtitle: `${place.location} ${place.place_name}`.trim(),
      };
    case "식당":
      return {
        title: place.restaurantInfo?.name || place.place_name,
        subtitle: `${place.category} · ${place.location} ${place.place_name}`.trim(),
      };
    case "텀블러":
      return {
        title: `${place.location} ${place.place_name}`.trim(),
        subtitle: "텀블러 세척기",
      };
    case "AED":
      return {
        title: `${place.location} ${place.place_name}`.trim(),
        subtitle: "자동심장충격기",
      };
  }
}

export function buildSearchText(
  place: Place,
  title: string,
  subtitle: string,
  floors?: CampusBuildingFloor[],
  officialPhone?: string | null,
  aedLocations?: string[],
): string {
  const floorTokens = (floors ?? []).flatMap((floor) => [
    floor.floor,
    ...floor.rooms.flatMap((room) => [room.room, room.name]),
  ]);
  const aedTokens =
    aedLocations && aedLocations.length > 0
      ? ["자동심장충격기", "aed", ...aedLocations]
      : [];

  const parts: string[] = [
    title,
    subtitle,
    place.location,
    place.place_name,
    place.category,
    place.note,
    place.cafePlaceInfo?.name ?? "",
    place.restaurantInfo?.name ?? "",
    place.restareaInfo?.roomNumber ?? "",
    officialPhone ?? "",
    ...(place.schoolPlaceInfo?.map((dept) => dept.name) ?? []),
    ...floorTokens,
    ...aedTokens,
  ];

  return parts.join(" ").toLowerCase().replace(/\s+/g, " ").trim();
}

function createEntriesForTab(tab: TabType): CampusPlaceEntry[] {
  const config = MAP_TAB_CONFIG[tab];
  return TAB_PLACES_MAP[tab].map((place, index) => {
    const { title, subtitle } = buildTitleAndSubtitle(tab, place);
    const markerKey = config.getMarkerId(place);
    return {
      id: `${tab}:${markerKey}:${index}`,
      tab,
      place,
      title,
      subtitle,
      campus: resolveCampus(place),
      searchText: buildSearchText(place, title, subtitle),
    };
  });
}

const ENTRIES_BY_TAB: Record<TabType, CampusPlaceEntry[]> = {
  학교: createEntriesForTab("학교"),
  휴게실: createEntriesForTab("휴게실"),
  카페: createEntriesForTab("카페"),
  식당: createEntriesForTab("식당"),
  텀블러: createEntriesForTab("텀블러"),
  AED: [],
};

const ALL_CAMPUS_ENTRIES: CampusPlaceEntry[] = [
  ...ENTRIES_BY_TAB.학교,
  ...ENTRIES_BY_TAB.휴게실,
  ...ENTRIES_BY_TAB.카페,
  ...ENTRIES_BY_TAB.식당,
  ...ENTRIES_BY_TAB.텀블러,
];

export function getEntriesByTab(
  tab: TabType,
  campusFilter: CampusFilterType = "전체",
  sourceEntries?: CampusPlaceEntry[],
): CampusPlaceEntry[] {
  if (tab === "AED") {
    const schoolEntries = sourceEntries
      ? sourceEntries.filter((entry) => entry.tab === "학교")
      : ENTRIES_BY_TAB.학교;
    const withAed = schoolEntries
      .filter((entry) => (entry.aedLocations?.length ?? 0) > 0)
      .map((entry) => ({
        ...entry,
        id: `aed:${entry.id}`,
        tab: "AED" as const,
        subtitle: (entry.aedLocations ?? []).join(" · "),
      }));
    if (campusFilter === "전체") {
      return withAed;
    }
    return withAed.filter((entry) => entry.campus === campusFilter);
  }
  const entries = sourceEntries
    ? sourceEntries.filter((entry) => entry.tab === tab)
    : ENTRIES_BY_TAB[tab];
  if (campusFilter === "전체") {
    return entries;
  }
  return entries.filter((entry) => entry.campus === campusFilter);
}

export function getAllCampusEntries(): CampusPlaceEntry[] {
  return ALL_CAMPUS_ENTRIES;
}

export function findSchoolEntryByRoom(
  raw: string,
  sourceEntries?: CampusPlaceEntry[],
): CampusPlaceEntry | null {
  const key = extractBuildingKey(raw);
  if (!key) {
    return null;
  }
  const schoolEntries = sourceEntries
    ? sourceEntries.filter((entry) => entry.tab === "학교")
    : ENTRIES_BY_TAB.학교;
  return schoolEntries.find((entry) => entry.place.location === `${key}호관`) ?? null;
}

export function searchCampusPlaces(
  query: string,
  sourceEntries: CampusPlaceEntry[] = ALL_CAMPUS_ENTRIES,
): CampusPlaceEntry[] {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) {
    return [];
  }

  const results: CampusPlaceEntry[] = [];
  const seenIds = new Set<string>();

  const buildingMatch = findSchoolEntryByRoom(query, sourceEntries);
  if (buildingMatch) {
    results.push(buildingMatch);
    seenIds.add(buildingMatch.id);
  }

  const tokens = normalized.split(" ").filter(Boolean);

  for (const entry of sourceEntries) {
    if (seenIds.has(entry.id)) {
      continue;
    }
    const matchesAllTokens = tokens.every((token) => entry.searchText.includes(token));
    if (matchesAllTokens) {
      results.push(entry);
      seenIds.add(entry.id);
    }
  }

  return results;
}

export function getKakaoMapDirectionsUrl(place: Place, title: string): string {
  return `https://map.kakao.com/link/to/${encodeURIComponent(title)},${place.latitude},${place.longitude}`;
}
