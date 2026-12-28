import tokenInstance from "./tokenInstance";
import { ApiResponse } from "@/types/common";

export type DataProposalAction = "CREATE" | "UPDATE" | "ARCHIVE";
export type DataProposalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUPERSEDED";
export type DataProposalConfidence = "HIGH" | "MEDIUM" | "LOW";
export type DataVerifyMode = "VERIFY" | "DISCOVER" | "BOTH";

export interface DataProposalEvidence {
  sourceUrl: string;
  crawledAt: string | null;
  contentHash: string;
  quote: string;
  quoteVerified: boolean;
}

export interface DataProposalItem {
  id: number;
  jobId: string;
  targetId: number | null;
  domain: string;
  action: DataProposalAction;
  targetEntityId: number | null;
  previousValue: Record<string, unknown> | null;
  proposedValue: Record<string, unknown> | null;
  evidence: DataProposalEvidence;
  reason: string;
  uncertaintyNote: string | null;
  deepVerified: boolean;
  deepTraceSteps: number;
  deepTrace: string[];
  confidence: DataProposalConfidence;
  status: DataProposalStatus;
  reviewedById: number | null;
  reviewedByNickname: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string | null;
}

export interface DataProposalPage {
  content: DataProposalItem[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

export type DataVerifyStrategy = "CORPUS_SOURCE" | "ENTITY_DRIVEN";

export interface DataVerificationTargetItem {
  id: number;
  domain: string;
  targetKey: string;
  mode: DataVerifyMode;
  strategy?: DataVerifyStrategy | null;
  rotationCursor?: number | null;
  batchSize?: number | null;
  sourcePathPattern: string;
  sourceSpecsJson?: string | null;
  maxPages?: number | null;
  deepVerifyEnabled?: boolean | null;
  deepVerifyMaxItems?: number | null;
  lastContentHash: string | null;
  lastVerifiedAt: string | null;
  lastRunStatus?: string | null;
  lastRunAt?: string | null;
  lastErrorDetail?: string | null;
  intervalDays: number;
  enabled: boolean;
}

export interface UpdateDataVerifyTargetRequest {
  strategy?: DataVerifyStrategy;
  rotationCursor?: number;
  batchSize?: number;
  sourceSpecsJson?: string;
  maxPages?: number;
  intervalDays?: number;
  enabled?: boolean;
  deepVerifyEnabled?: boolean;
  deepVerifyMaxItems?: number;
}

export interface DataProposalDiffEntry {
  key: string;
  label: string;
  beforeText: string;
  afterText: string;
  changed: boolean;
}

export interface ApproveDataProposalRequest {
  overrideValue?: Record<string, unknown>;
  reviewNote?: string;
}

export interface RejectDataProposalRequest {
  reviewNote?: string;
}

export interface TriggerDataVerifyRequest {
  targetKey: string;
  force?: boolean;
}

export interface OfficialCampusMapSyncResult {
  fetchedCount: number;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  imageProposalCount: number;
  skippedNonBuildingCount: number;
  failedCount: number;
  executedAt?: string | null;
}

const FIELD_LABELS: Record<string, string> = {
  category: "카테고리",
  name: "이름",
  locationLabel: "위치",
  roomNumber: "호실",
  phone: "전화번호",
  imageUrls: "건물 사진",
  floors: "층별 호실",
  buildingHint: "건물 힌트",
  latitude: "위도",
  longitude: "경도",
  campus: "캠퍼스",
  recommendation: "권장 조치",
};

const FIELD_ORDER = [
  "category",
  "name",
  "locationLabel",
  "roomNumber",
  "phone",
  "buildingHint",
  "latitude",
  "longitude",
  "campus",
  "recommendation",
];

const VALUE_LABELS: Record<string, Record<string, string>> = {
  category: {
    CAFE: "카페",
    RESTAURANT: "식당",
    CONVENIENCE_STORE: "편의점",
    TUMBLER: "텀블러 세척기",
    BUILDING: "학교 건물",
    RESTROOM: "휴게실",
    ETC: "기타",
  },
  recommendation: {
    APPLY_PROPOSED: "반영 권장",
    KEEP_CURRENT: "기존 유지 권장",
    NEEDS_REVIEW: "수동 확인 필요",
    MANUAL_REVIEW: "수동 확인 필요",
    ARCHIVE: "숨김 권장",
  },
  campus: {
    SONGDO: "송도캠퍼스",
    MICHUHOL: "미추홀캠퍼스",
    JEMULPO: "제물포캠퍼스",
  },
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseAction(raw: unknown): DataProposalAction {
  const s = asString(raw).toUpperCase();
  if (s === "CREATE" || s === "UPDATE" || s === "ARCHIVE") return s;
  return "UPDATE";
}

function parseStatus(raw: unknown): DataProposalStatus {
  const s = asString(raw).toUpperCase();
  if (
    s === "PENDING" ||
    s === "APPROVED" ||
    s === "REJECTED" ||
    s === "SUPERSEDED"
  ) {
    return s;
  }
  return "PENDING";
}

function parseConfidence(raw: unknown): DataProposalConfidence {
  const s = asString(raw).toUpperCase();
  if (s === "HIGH" || s === "MEDIUM" || s === "LOW") return s;
  return "MEDIUM";
}

function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "없음";
  if (typeof value === "object") return JSON.stringify(value);
  const str = String(value);
  const map = VALUE_LABELS[key];
  if (map) {
    return map[str.trim().toUpperCase()] ?? str;
  }
  return str;
}

export function isSafeHttpUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeDataProposal(raw: unknown): DataProposalItem {
  const r = asRecord(raw) ?? {};
  const ev = asRecord(r.evidence) ?? {};

  return {
    id: asNullableNumber(r.id) ?? 0,
    jobId: asString(r.jobId),
    targetId: asNullableNumber(r.targetId),
    domain: asString(r.domain),
    action: parseAction(r.action),
    targetEntityId: asNullableNumber(r.targetEntityId),
    previousValue: asRecord(r.previousValue),
    proposedValue: asRecord(r.proposedValue),
    evidence: {
      sourceUrl: asString(ev.sourceUrl),
      crawledAt: asNullableString(ev.crawledAt),
      contentHash: asString(ev.contentHash),
      quote: asString(ev.quote),
      quoteVerified: ev.quoteVerified === true,
    },
    reason: asString(r.reason),
    uncertaintyNote: asNullableString(r.uncertaintyNote),
    deepVerified: r.deepVerified === true,
    deepTraceSteps: asNullableNumber(r.deepTraceSteps) ?? 0,
    deepTrace: Array.isArray(r.deepTrace)
      ? r.deepTrace.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [],
    confidence: parseConfidence(r.confidence),
    status: parseStatus(r.status),
    reviewedById: asNullableNumber(r.reviewedById),
    reviewedByNickname: asNullableString(r.reviewedByNickname),
    reviewedAt: asNullableString(r.reviewedAt),
    reviewNote: asNullableString(r.reviewNote),
    createdAt: asNullableString(r.createdAt),
  };
}

export function computeProposalDiff(
  previousValue: Record<string, unknown> | null,
  proposedValue: Record<string, unknown> | null,
): DataProposalDiffEntry[] {
  const prev = previousValue ?? {};
  const next = proposedValue ?? {};
  const keySet = new Set<string>([...Object.keys(prev), ...Object.keys(next)]);
  keySet.delete("id");

  const orderedKeys = [
    ...FIELD_ORDER.filter((k) => keySet.has(k)),
    ...Array.from(keySet)
      .filter((k) => !FIELD_ORDER.includes(k))
      .sort(),
  ];

  const entries: DataProposalDiffEntry[] = [];
  for (const key of orderedKeys) {
    const beforeVal = prev[key];
    const afterVal = next[key];
    const beforeText = formatValue(key, beforeVal);
    const afterText = formatValue(key, afterVal);
    const changed = beforeText !== afterText;

    if (changed || next[key] !== undefined) {
      entries.push({
        key,
        label: FIELD_LABELS[key] ?? key,
        beforeText,
        afterText,
        changed,
      });
    }
  }
  return entries;
}

export async function getDataProposals(params: {
  domain?: string;
  status?: DataProposalStatus;
  quoteVerified?: boolean;
  deepVerified?: boolean;
  confidence?: DataProposalConfidence;
  page?: number;
  size?: number;
}): Promise<DataProposalPage> {
  const queryParams: Record<string, string | number | boolean> = {
    page: params.page ?? 0,
    size: params.size ?? 20,
  };
  if (params.domain && params.domain.trim()) {
    queryParams.domain = params.domain.trim();
  }
  if (params.status) {
    queryParams.status = params.status;
  }
  if (params.quoteVerified !== undefined) {
    queryParams.quoteVerified = params.quoteVerified;
  }
  if (params.deepVerified !== undefined) {
    queryParams.deepVerified = params.deepVerified;
  }
  if (params.confidence) {
    queryParams.confidence = params.confidence;
  }

  const response = await tokenInstance.get<
    ApiResponse<{
      content?: unknown[];
      totalElements?: number;
      totalPages?: number;
      number?: number;
      size?: number;
      first?: boolean;
      last?: boolean;
    }>
  >("/api/admin/data-proposals", { params: queryParams });

  const data = response.data?.data ?? {};
  const rawList = Array.isArray(data.content) ? data.content : [];

  return {
    content: rawList.map(normalizeDataProposal),
    totalElements: data.totalElements ?? rawList.length,
    totalPages: Math.max(data.totalPages ?? 1, 1),
    number: data.number ?? params.page ?? 0,
    size: data.size ?? params.size ?? 20,
    first: data.first ?? (data.number ?? 0) <= 0,
    last: data.last ?? true,
  };
}

export async function approveDataProposal(
  proposalId: number,
  body?: ApproveDataProposalRequest,
): Promise<DataProposalItem> {
  const response = await tokenInstance.post<ApiResponse<unknown>>(
    `/api/admin/data-proposals/${proposalId}/approve`,
    body ?? {},
  );
  return normalizeDataProposal(response.data?.data);
}

export async function rejectDataProposal(
  proposalId: number,
  body?: RejectDataProposalRequest,
): Promise<DataProposalItem> {
  const response = await tokenInstance.post<ApiResponse<unknown>>(
    `/api/admin/data-proposals/${proposalId}/reject`,
    body ?? {},
  );
  return normalizeDataProposal(response.data?.data);
}

export async function getDataVerifyTargets(): Promise<
  DataVerificationTargetItem[]
> {
  const response = await tokenInstance.get<
    ApiResponse<DataVerificationTargetItem[]>
  >("/api/admin/data-verify/targets");
  const list = response.data?.data;
  return Array.isArray(list) ? list : [];
}

export async function seedCampusMapVerifyTarget(): Promise<DataVerificationTargetItem> {
  const response = await tokenInstance.post<
    ApiResponse<DataVerificationTargetItem>
  >("/api/admin/data-verify/targets/seed");
  return response.data.data;
}

export async function updateDataVerifyTarget(
  targetKey: string,
  body: UpdateDataVerifyTargetRequest,
): Promise<DataVerificationTargetItem> {
  const response = await tokenInstance.patch<
    ApiResponse<DataVerificationTargetItem>
  >(`/api/admin/data-verify/targets/${encodeURIComponent(targetKey)}`, body);
  return response.data.data;
}

export async function triggerDataVerify(
  body: TriggerDataVerifyRequest,
): Promise<{ targetKey?: string; jobId?: string }> {
  const response = await tokenInstance.post<
    ApiResponse<{ targetKey?: string; jobId?: string }>
  >("/api/admin/data-verify/trigger", body);
  return response.data?.data ?? {};
}

export async function syncOfficialCampusMap(): Promise<OfficialCampusMapSyncResult> {
  const response = await tokenInstance.post<
    ApiResponse<OfficialCampusMapSyncResult>
  >("/api/admin/data-verify/campus-map/sync-official");
  return (
    response.data?.data ?? {
      fetchedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      unchangedCount: 0,
      imageProposalCount: 0,
      skippedNonBuildingCount: 0,
      failedCount: 0,
    }
  );
}
