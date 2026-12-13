import type {
  ServerCampusPlaceCategory,
  ServerCampusType,
} from "@/apis/campusMap";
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
    entry.campus === "미추홀캠퍼스"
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
  };
}

export function createEmptyFormValues(lat: number, lng: number): PlaceFormValues {
  return {
    category: "ETC",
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

export function buildAttributesFromForm(values: PlaceFormValues): Record<string, unknown> {
  if (values.category === "BUILDING") {
    const departmentCodes = values.selectedDepartments
      .map((d) => d.code)
      .filter((code): code is string => Boolean(code && code.trim()));
    const departments = values.selectedDepartments.map((d) => ({
      ...(d.code ? { code: d.code } : {}),
      name: d.name,
      link: "",
    }));
    const result: Record<string, unknown> = {};
    if (departmentCodes.length > 0) {
      result.departmentCodes = departmentCodes;
    }
    if (departments.length > 0) {
      result.departments = departments;
    }
    return result;
  }

  if (values.category === "RESTROOM") {
    return {
      hasFemaleProducts: parseTriStateToAttr(values.hasFemaleProducts),
      bedCount: values.bedCount.trim() || "미확인",
      hasChangingRoom: parseTriStateToAttr(values.hasChangingRoom),
      hasShowerRoom: parseTriStateToAttr(values.hasShowerRoom),
    };
  }

  return {};
}
