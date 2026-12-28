import { Place } from "../DB";
import {
  CafeIcon,
  TumblerWasherIcon,
  getBuildingIcon,
  getRestaurantIcon,
  getRestIcon,
} from "./markerImages";
import { SchoolimageMap } from "@/resources/assets/photos/map/buildings";
import { CafeimageMap } from "@/resources/assets/photos/map/cafes";
import { RestaurantimageMap } from "@/resources/assets/photos/map/restaurants";

// 바텀시트 기본 레이아웃 상수 (공용 MapSheetShell 연동)
export const CAMPUS_SHEET_CONFIG = {
  PEEK_HEIGHT_PX: 88,
  DEFAULT_RATIO: 0.46,
  TOP_CLEARANCE_PX: 68,
  DESKTOP_WIDTH_PX: 380,
} as const;

export type TabType = "학교" | "휴게실" | "카페" | "식당" | "텀블러" | "AED";

export const MAP_TABS: readonly { id: TabType; label: string }[] = [
  { id: "학교", label: "학교" },
  { id: "휴게실", label: "휴게실" },
  { id: "카페", label: "카페" },
  { id: "식당", label: "식당/편의점" },
  { id: "텀블러", label: "텀블러 세척기" },
  { id: "AED", label: "AED" },
] as const;

const schoolImageLookup: Record<string, string> = SchoolimageMap;
const cafeImageLookup: Record<string, string> = CafeimageMap;
const restaurantImageLookup: Record<string, string> = RestaurantimageMap;

export function getPlaceImage(tab: TabType, place: Place): string | null {
  switch (tab) {
    case "학교":
    case "AED":
      return schoolImageLookup[place.location] ?? null;
    case "카페":
      return place.cafePlaceInfo?.name
        ? (cafeImageLookup[place.cafePlaceInfo.name] ?? null)
        : null;
    case "식당":
      return place.restaurantInfo?.name
        ? (restaurantImageLookup[place.restaurantInfo.name] ?? null)
        : null;
    default:
      return null;
  }
}

export function hasPlaceHeroImage(
  tab: TabType,
  place: Place,
  imageUrls?: string[],
): boolean {
  return Boolean(imageUrls?.[0] || getPlaceImage(tab, place));
}

export const MAP_TAB_CONFIG: Record<
  TabType,
  {
    getIcon: (place: Place) => string;
    getMarkerId: (place: Place) => string;
    getPlaceTitle: (place: Place) => string;
  }
> = {
  학교: {
    getIcon: (p) => getBuildingIcon(p.location),
    getMarkerId: (p) => p.location,
    getPlaceTitle: (p) => `${p.location} ${p.place_name}`.trim(),
  },
  휴게실: {
    getIcon: (p) => getRestIcon(p.category),
    getMarkerId: (p) => `${p.location}:${p.restareaInfo?.roomNumber ?? ""}`,
    getPlaceTitle: (p) =>
      `${p.place_name} ${p.location} ${p.restareaInfo?.roomNumber ?? ""}`.trim(),
  },
  카페: {
    getIcon: () => CafeIcon,
    getMarkerId: (p) => `${p.location}:${p.cafePlaceInfo?.name ?? ""}`,
    getPlaceTitle: (p) => p.cafePlaceInfo?.name || `${p.location} ${p.place_name}`.trim(),
  },
  식당: {
    getIcon: (p) => getRestaurantIcon(p.category),
    getMarkerId: (p) => `${p.location}:${p.restaurantInfo?.name ?? ""}`,
    getPlaceTitle: (p) => p.restaurantInfo?.name || `${p.location} ${p.place_name}`.trim(),
  },
  텀블러: {
    getIcon: () => TumblerWasherIcon,
    getMarkerId: (p) => `${p.location}:${p.place_name}`,
    getPlaceTitle: (p) => `${p.location} ${p.place_name}`.trim(),
  },
  AED: {
    getIcon: (p) => getBuildingIcon(p.location),
    getMarkerId: (p) => `aed:${p.location}`,
    getPlaceTitle: (p) => `${p.location} ${p.place_name}`.trim(),
  },
};
