import axiosInstance from "@/apis/axiosInstance";
import tokenInstance from "@/apis/tokenInstance";
import type { Place, RestArea } from "@/components/map/DB";
import { MAP_TAB_CONFIG, TabType } from "@/components/map/constants/mapConfig";
import {
  buildSearchText,
  buildTitleAndSubtitle,
  CampusBuildingFloor,
  CampusBuildingRoom,
  CampusPlaceEntry,
} from "@/components/map/utils/campusSearch";

export type ServerCampusPlaceCategory =
  | "BUILDING"
  | "RESTROOM"
  | "CAFE"
  | "RESTAURANT"
  | "CONVENIENCE_STORE"
  | "TUMBLER"
  | "ETC";

export type ServerCampusType = "SONGDO" | "MICHUHOL" | "JEMULPO" | null;

export type RevisionActionType = "CREATE" | "UPDATE" | "ROLLBACK" | "ARCHIVE" | "RESTORE";

export type CampusPlaceReportStatus = "PENDING" | "RESOLVED" | "DISMISSED";

export interface CampusPlaceAdminReportDto {
  id: number;
  placeId: number;
  placeName: string;
  locationLabel: string;
  placeStatus: "ACTIVE" | "ARCHIVED" | null;
  currentPlaceVersion: number | null;
  revisionVersion: number | null;
  reason: string;
  status: CampusPlaceReportStatus;
  reporterNickname: string;
  handledByNickname?: string | null;
  handledAt?: string | null;
  createdAt?: string | null;
}

export interface CampusPlaceAdminRevisionDto {
  id: number;
  placeId: number;
  placeName: string;
  locationLabel: string;
  currentPlaceVersion: number | null;
  version: number;
  actionType: RevisionActionType;
  rolledBackFromVersion?: number | null;
  diff?: RevisionDiffItem[];
  editSummary?: string;
  authorNickname?: string;
  createdAt?: string;
}

export interface CampusPlaceDepartmentDto {
  code?: string | null;
  name?: string;
  homepageUrl?: string | null;
  noticeUrl?: string | null;
  noticeAvailable?: boolean;
}

export interface PublicSchoolDepartmentDto {
  code: string;
  name: string;
  noticeAvailable: boolean;
  /** 화면 표시용 단과대(홈페이지 기준). 연계전공·교양은 null, 이 필드가 없는 서버는 undefined. */
  displayCollegeName?: string | null;
}

export interface CampusPlaceDto {
  id?: number;
  legacyKey?: string | null;
  category?: ServerCampusPlaceCategory | string;
  campus?: ServerCampusType | string | null;
  subCategory?: string | null;
  name?: string;
  locationLabel?: string;
  roomNumber?: string | null;
  latitude?: number | string;
  longitude?: number | string;
  attributes?: Record<string, unknown> | null;
  departments?: CampusPlaceDepartmentDto[] | null;
  note?: string | null;
  imageUrls?: string[] | null;
  currentVersion?: number;
  status?: string;
  lastEditorNickname?: string | null;
  updatedAt?: string | null;
}

export interface RevisionDiffItem {
  field?: string;
  label?: string;
  before?: unknown;
  after?: unknown;
}

export interface CampusPlaceRevisionDto {
  id: number;
  placeId: number;
  version: number;
  actionType: RevisionActionType;
  rolledBackFromVersion?: number | null;
  diff?: RevisionDiffItem[];
  editSummary?: string;
  authorNickname?: string;
  createdAt?: string;
}

export interface CampusPlaceCreatePayload {
  category: ServerCampusPlaceCategory;
  campus: ServerCampusType;
  subCategory?: string | null;
  name: string;
  locationLabel: string;
  roomNumber?: string | null;
  latitude: number;
  longitude: number;
  attributes?: Record<string, unknown>;
  note?: string;
  imageUrls?: string[];
  editSummary: string;
}

export interface CampusPlaceUpdatePayload extends CampusPlaceCreatePayload {
  baseVersion: number;
}

export interface CampusPlaceRollbackPayload {
  baseVersion: number;
  targetVersion: number;
  editSummary?: string;
}

export interface CampusPlaceReportPayload {
  revisionVersion?: number | null;
  reason: string;
}

interface ApiEnvelope<T> {
  data: T;
  msg?: string;
}

export function resolveCampusPlaceImageUrl(url: string): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url) || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
  const normalizedPath = url.startsWith("/") ? url : `/${url}`;
  return `${baseUrl}${normalizedPath}`;
}

function mapServerCategoryToTab(category?: string): TabType {
  switch (category) {
    case "RESTROOM":
      return "휴게실";
    case "CAFE":
      return "카페";
    case "RESTAURANT":
    case "CONVENIENCE_STORE":
      return "식당";
    case "TUMBLER":
      return "텀블러";
    case "BUILDING":
    case "ETC":
    default:
      return "학교";
  }
}

function mapServerCategoryToPlaceCategory(
  category?: string,
  campus?: string | null,
  subCategory?: string | null,
): Place["category"] {
  if (subCategory) {
    if (
      subCategory === "여자휴게실" ||
      subCategory === "남자휴게실" ||
      subCategory === "남녀공용 휴게실" ||
      subCategory === "송도캠퍼스" ||
      subCategory === "미추홀캠퍼스" ||
      subCategory === "제물포캠퍼스" ||
      subCategory === "카페" ||
      subCategory === "식당" ||
      subCategory === "편의점" ||
      subCategory === "텀블러 세척기"
    ) {
      return subCategory;
    }
  }

  switch (category) {
    case "RESTROOM":
      return "남녀공용 휴게실";
    case "CAFE":
      return "카페";
    case "RESTAURANT":
      return "식당";
    case "CONVENIENCE_STORE":
      return "편의점";
    case "TUMBLER":
      return "텀블러 세척기";
    case "BUILDING":
    case "ETC":
    default:
      if (campus === "JEMULPO") return "제물포캠퍼스";
      return campus === "MICHUHOL" ? "미추홀캠퍼스" : "송도캠퍼스";
  }
}

function sanitizeDepartmentLink(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase().includes("example.com")) {
    return "";
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

function parseDepartmentsFromDto(
  dtoDepartments: CampusPlaceDepartmentDto[] | null | undefined,
  rawAttrDepartments: unknown,
): Place["schoolPlaceInfo"] {
  if (Array.isArray(dtoDepartments) && dtoDepartments.length > 0) {
    const resolved = dtoDepartments
      .map((item) => {
        const name = typeof item?.name === "string" ? item.name.trim() : "";
        if (!name) return null;
        return {
          code: typeof item.code === "string" && item.code.trim() ? item.code.trim() : undefined,
          name,
          link: sanitizeDepartmentLink(item.homepageUrl),
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);
    if (resolved.length > 0) return resolved;
  }

  if (!Array.isArray(rawAttrDepartments)) return null;
  const list = rawAttrDepartments
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        return { name: item.trim(), link: "" };
      }
      if (item && typeof item === "object") {
        const obj = item as { code?: unknown; name?: unknown; link?: unknown };
        if (typeof obj.name === "string" && obj.name.trim()) {
          return {
            code: typeof obj.code === "string" && obj.code.trim() ? obj.code.trim() : undefined,
            name: obj.name.trim(),
            link: sanitizeDepartmentLink(obj.link),
          };
        }
      }
      return null;
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  return list.length > 0 ? list : null;
}

function parseBooleanOrUnknown(val: unknown): boolean | "미확인" {
  if (typeof val === "boolean") return val;
  if (val === "true") return true;
  if (val === "false") return false;
  return "미확인";
}

function parseRestAreaInfo(
  tab: TabType,
  roomNumber: string | null | undefined,
  attributes: Record<string, unknown>,
): RestArea | null {
  if (tab !== "휴게실") return null;
  const rawBed = attributes.bedCount;
  const bedCount: number | string | "미확인" =
    typeof rawBed === "number" || typeof rawBed === "string" ? rawBed : "미확인";

  return {
    roomNumber: roomNumber ?? "",
    hasFemaleProducts: parseBooleanOrUnknown(attributes.hasFemaleProducts),
    bedCount,
    hasChangingRoom: parseBooleanOrUnknown(attributes.hasChangingRoom),
    hasShowerRoom: parseBooleanOrUnknown(attributes.hasShowerRoom),
  };
}

function parseBuildingFloors(raw: unknown): CampusBuildingFloor[] {
  if (!Array.isArray(raw)) return [];
  const floors: CampusBuildingFloor[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as { floor?: unknown; rooms?: unknown };
    const floor = typeof obj.floor === "string" ? obj.floor.trim() : "";
    if (!floor || !Array.isArray(obj.rooms)) continue;
    const rooms: CampusBuildingRoom[] = [];
    for (const rawRoom of obj.rooms) {
      if (!rawRoom || typeof rawRoom !== "object") continue;
      const roomObj = rawRoom as { room?: unknown; name?: unknown };
      const room = typeof roomObj.room === "string" ? roomObj.room.trim() : "";
      const name = typeof roomObj.name === "string" ? roomObj.name.trim() : "";
      if (!room && !name) continue;
      rooms.push({ room, name });
    }
    if (rooms.length > 0) {
      floors.push({ floor, rooms });
    }
  }
  return floors;
}

function parseOfficialPhone(attributes: Record<string, unknown>): string | null {
  const raw = attributes.phone;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseAedLocations(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function adaptCampusPlaceDto(dto: CampusPlaceDto): CampusPlaceEntry {
  const tab = mapServerCategoryToTab(dto?.category);
  const attributes =
    dto?.attributes && typeof dto.attributes === "object" ? dto.attributes : {};
  const locationLabel = dto?.locationLabel ?? "";
  const name = dto?.name ?? "이름 없는 장소";
  const placeCategory = mapServerCategoryToPlaceCategory(
    dto?.category,
    dto?.campus ?? null,
    dto?.subCategory ?? null,
  );

  const place: Place = {
    latitude: String(dto?.latitude ?? "37.374474"),
    longitude: String(dto?.longitude ?? "126.633614"),
    location: locationLabel,
    place_name: name,
    category: placeCategory,
    restareaInfo: parseRestAreaInfo(tab, dto?.roomNumber, attributes),
    schoolPlaceInfo:
      tab === "학교"
        ? parseDepartmentsFromDto(dto?.departments, attributes.departments)
        : null,
    cafePlaceInfo: tab === "카페" ? { name } : null,
    restaurantInfo: tab === "식당" ? { name } : null,
    note: dto?.note ?? "",
  };

  const { title, subtitle } = buildTitleAndSubtitle(tab, place);
  const markerKey = MAP_TAB_CONFIG[tab].getMarkerId(place);
  const id = dto?.id != null ? `server:${dto.id}` : `server:${tab}:${markerKey}:${name}`;
  const campus: "송도캠퍼스" | "미추홀캠퍼스" | "제물포캠퍼스" | null =
    dto?.campus === "JEMULPO" || placeCategory === "제물포캠퍼스"
      ? "제물포캠퍼스"
      : dto?.campus === "MICHUHOL" || placeCategory === "미추홀캠퍼스"
        ? "미추홀캠퍼스"
        : dto?.campus === "SONGDO" || placeCategory === "송도캠퍼스"
          ? "송도캠퍼스"
          : null;

  const floors = tab === "학교" ? parseBuildingFloors(attributes.floors) : [];
  const officialPhone = parseOfficialPhone(attributes);
  const aedLocations = tab === "학교" ? parseAedLocations(attributes.aedLocations) : [];

  const imageUrls = Array.isArray(dto?.imageUrls)
    ? dto.imageUrls.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
    : [];

  return {
    id,
    tab,
    place,
    title,
    subtitle,
    campus,
    searchText: buildSearchText(place, title, subtitle, floors, officialPhone, aedLocations),
    placeId: dto?.id,
    currentVersion: dto?.currentVersion ?? 1,
    lastEditorNickname: dto?.lastEditorNickname ?? undefined,
    updatedAt: dto?.updatedAt ?? undefined,
    imageUrls: imageUrls.map(resolveCampusPlaceImageUrl),
    floors,
    officialPhone,
    aedLocations,
    source: "server",
    rawAttributes: attributes,
    serverCategory: dto?.category ?? "ETC",
    subCategory: dto?.subCategory ?? null,
    roomNumber: dto?.roomNumber ?? null,
  };
}

export async function fetchPublicSchoolDepartments(): Promise<PublicSchoolDepartmentDto[]> {
  const { data } = await axiosInstance.get<ApiEnvelope<PublicSchoolDepartmentDto[]>>(
    "/api/departments",
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function fetchCampusPlaces(): Promise<CampusPlaceDto[]> {
  const { data } = await axiosInstance.get<ApiEnvelope<CampusPlaceDto[]>>(
    "/api/campus-map/places",
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function fetchCampusPlaceRevisions(
  placeId: number,
  page = 0,
  size = 20,
): Promise<CampusPlaceRevisionDto[]> {
  const { data } = await axiosInstance.get<ApiEnvelope<CampusPlaceRevisionDto[]>>(
    `/api/campus-map/places/${placeId}/revisions`,
    { params: { page, size } },
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function createCampusPlace(
  payload: CampusPlaceCreatePayload,
): Promise<CampusPlaceDto> {
  const { data } = await tokenInstance.post<ApiEnvelope<CampusPlaceDto>>(
    "/api/campus-map/places",
    payload,
  );
  return data.data;
}

export async function updateCampusPlace(
  placeId: number,
  payload: CampusPlaceUpdatePayload,
): Promise<CampusPlaceDto> {
  const { data } = await tokenInstance.put<ApiEnvelope<CampusPlaceDto>>(
    `/api/campus-map/places/${placeId}`,
    payload,
  );
  return data.data;
}

export async function rollbackCampusPlace(
  placeId: number,
  payload: CampusPlaceRollbackPayload,
): Promise<CampusPlaceDto> {
  const { data } = await tokenInstance.post<ApiEnvelope<CampusPlaceDto>>(
    `/api/campus-map/places/${placeId}/rollback`,
    payload,
  );
  return data.data;
}

export async function uploadCampusPlaceImage(
  placeId: number,
  file: File,
): Promise<string> {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await tokenInstance.post<ApiEnvelope<string>>(
    `/api/campus-map/places/${placeId}/images`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return resolveCampusPlaceImageUrl(data.data);
}

export async function reportCampusPlace(
  placeId: number,
  payload: CampusPlaceReportPayload,
): Promise<number> {
  const { data } = await tokenInstance.post<ApiEnvelope<number>>(
    `/api/campus-map/places/${placeId}/reports`,
    payload,
  );
  return data.data;
}

export async function archiveCampusPlace(
  placeId: number,
  payload: { baseVersion: number; editSummary?: string },
): Promise<CampusPlaceDto> {
  const { data } = await tokenInstance.post<ApiEnvelope<CampusPlaceDto>>(
    `/api/campus-map/places/${placeId}/archive`,
    payload,
  );
  return data.data;
}

export async function fetchAdminCampusReports(
  status: "ALL" | CampusPlaceReportStatus = "ALL",
): Promise<CampusPlaceAdminReportDto[]> {
  const { data } = await tokenInstance.get<ApiEnvelope<CampusPlaceAdminReportDto[]>>(
    "/api/campus-map/admin/reports",
    { params: { status } },
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function handleAdminCampusReport(
  reportId: number,
  status: CampusPlaceReportStatus,
): Promise<CampusPlaceAdminReportDto> {
  const { data } = await tokenInstance.patch<ApiEnvelope<CampusPlaceAdminReportDto>>(
    `/api/campus-map/admin/reports/${reportId}`,
    { status },
  );
  return data.data;
}

export async function fetchAdminCampusRevisions(
  page = 0,
  size = 30,
): Promise<CampusPlaceAdminRevisionDto[]> {
  const { data } = await tokenInstance.get<ApiEnvelope<CampusPlaceAdminRevisionDto[]>>(
    "/api/campus-map/admin/revisions",
    { params: { page, size } },
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function fetchAdminCampusPlaces(
  status: "ALL" | "ACTIVE" | "ARCHIVED" = "ALL",
): Promise<CampusPlaceDto[]> {
  const { data } = await tokenInstance.get<ApiEnvelope<CampusPlaceDto[]>>(
    "/api/campus-map/admin/places",
    { params: { status } },
  );
  return Array.isArray(data?.data) ? data.data : [];
}

export async function restoreAdminCampusPlace(
  placeId: number,
): Promise<CampusPlaceDto> {
  const { data } = await tokenInstance.post<ApiEnvelope<CampusPlaceDto>>(
    `/api/campus-map/admin/places/${placeId}/restore`,
  );
  return data.data;
}
