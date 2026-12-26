import type {
  ServerCampusPlaceCategory,
  ServerCampusType,
} from "@/apis/campusMap";
import type { TabType } from "../constants/mapConfig";
import type { CampusPlaceEntry } from "./campusSearch";

export interface SelectedDepartmentItem {
  code?: string;
  name: string;
}

export interface PlaceFormValues {
  category: ServerCampusPlaceCategory;
  campus: ServerCampusType;
  subCategory: string;
  name: string;
  locationLabel: string;
  roomNumber: string;
  latitude: number;
  longitude: number;
  selectedDepartments: SelectedDepartmentItem[];
  hasFemaleProducts: string;
  bedCount: string;
  hasChangingRoom: string;
  hasShowerRoom: string;
  note: string;
  imageUrls: string[];
  editSummary: string;
  preservedAttributes?: Record<string, unknown>;
}

const FORM_MANAGED_ATTRIBUTE_KEYS = new Set([
  "departments",
  "departmentCodes",
  "hasFemaleProducts",
  "bedCount",
  "hasChangingRoom",
  "hasShowerRoom",
]);

function extractPreservedAttributes(
  raw: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  const preserved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!FORM_MANAGED_ATTRIBUTE_KEYS.has(key)) {
      preserved[key] = value;
    }
  }
  return preserved;
}

function parseTriStateFromPlace(val: boolean | "미확인" | undefined): string {
  if (val === true) return "true";
  if (val === false) return "false";
  return "미확인";
}

function parseTriStateToAttr(val: string): boolean | "미확인" {
  if (val === "true") return true;
  if (val === "false") return false;
  return "미확인";
}

export function createFormValuesFromEntry(entry: CampusPlaceEntry): PlaceFormValues {
  const { place } = entry;
  const rawCategory = (entry.serverCategory ?? "BUILDING") as ServerCampusPlaceCategory;
  const campus: ServerCampusType =
    entry.campus === "제물포캠퍼스"
      ? "JEMULPO"
      : entry.campus === "미추홀캠퍼스"
        ? "MICHUHOL"
        : entry.campus === "송도캠퍼스"
          ? "SONGDO"
          : null;

  const selectedDepartments: SelectedDepartmentItem[] = (
    place.schoolPlaceInfo ?? []
  )
    .filter((d) => Boolean(d.name?.trim()))
    .map((d) => ({
      ...(d.code ? { code: d.code } : {}),
      name: d.name.trim(),
    }));

  const rest = place.restareaInfo;

  return {
    category: rawCategory,
    campus,
    subCategory: entry.subCategory ?? place.category ?? "",
    name: place.place_name,
    locationLabel: place.location,
    roomNumber: entry.roomNumber ?? rest?.roomNumber ?? "",
    latitude: Number(place.latitude),
    longitude: Number(place.longitude),
    selectedDepartments,
    hasFemaleProducts: parseTriStateFromPlace(rest?.hasFemaleProducts),
    bedCount: rest?.bedCount != null ? String(rest.bedCount) : "미확인",
    hasChangingRoom: parseTriStateFromPlace(rest?.hasChangingRoom),
    hasShowerRoom: parseTriStateFromPlace(rest?.hasShowerRoom),
    note: place.note ?? "",
    imageUrls: entry.imageUrls ?? [],
    editSummary: "",
    preservedAttributes: extractPreservedAttributes(entry.rawAttributes),
  };
}

export function mapTabToServerCategory(tab: TabType): ServerCampusPlaceCategory {
  switch (tab) {
    case "학교":
    case "AED":
      return "BUILDING";
    case "휴게실":
      return "RESTROOM";
    case "카페":
      return "CAFE";
    case "식당":
      return "RESTAURANT";
    case "텀블러":
      return "TUMBLER";
  }
}

export function createEmptyFormValues(
  lat: number,
  lng: number,
  initialCategory: ServerCampusPlaceCategory = "BUILDING",
): PlaceFormValues {
  return {
    category: initialCategory,
    campus: "SONGDO",
    subCategory: "",
    name: "",
    locationLabel: "",
    roomNumber: "",
    latitude: lat,
    longitude: lng,
    selectedDepartments: [],
    hasFemaleProducts: "미확인",
    bedCount: "미확인",
    hasChangingRoom: "미확인",
    hasShowerRoom: "미확인",
    note: "",
    imageUrls: [],
    editSummary: "",
  };
}

export function getMissingRequiredFieldHint(values: PlaceFormValues): string | null {
  if (!values.name.trim()) {
    return "장소 이름을 입력하면 저장할 수 있어요.";
  }
  if (!values.locationLabel.trim()) {
    return "위치나 호관을 입력하면 저장할 수 있어요.";
  }
  if (!values.editSummary.trim()) {
    return "아래 변경 사유를 입력하면 저장할 수 있어요.";
  }
  return null;
}

export function formatRevisionDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "없음";
  if (typeof val === "boolean") return val ? "있음" : "없음";
  if (Array.isArray(val)) {
    if (val.length === 0) return "없음";
    const names = val
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "name" in item) {
          const nameVal = (item as { name?: unknown }).name;
          return typeof nameVal === "string" ? nameVal.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
    return names.length > 0 ? names.join(", ") : `${val.length}건`;
  }
  if (typeof val === "object") {
    const entries = Object.entries(val as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${formatRevisionDiffValue(v)}`)
      .slice(0, 4);
    return entries.length > 0 ? entries.join(", ") : "없음";
  }
  return String(val);
}

export function buildAttributesFromForm(values: PlaceFormValues): Record<string, unknown> {
  const base: Record<string, unknown> = values.preservedAttributes
    ? { ...values.preservedAttributes }
    : {};

  if (values.category === "BUILDING") {
    const departmentCodes = values.selectedDepartments
      .map((d) => d.code)
      .filter((code): code is string => Boolean(code && code.trim()));
    const departments = values.selectedDepartments.map((d) => ({
      ...(d.code ? { code: d.code } : {}),
      name: d.name,
      link: "",
    }));
    if (departmentCodes.length > 0) {
      base.departmentCodes = departmentCodes;
    }
    if (departments.length > 0) {
      base.departments = departments;
    }
    return base;
  }

  if (values.category === "RESTROOM") {
    return {
      ...base,
      hasFemaleProducts: parseTriStateToAttr(values.hasFemaleProducts),
      bedCount: values.bedCount.trim() || "미확인",
      hasChangingRoom: parseTriStateToAttr(values.hasChangingRoom),
      hasShowerRoom: parseTriStateToAttr(values.hasShowerRoom),
    };
  }

  return base;
}
