import tokenInstance from "./tokenInstance";
import { ApiResponse } from "@/types/common";
import { ChatIdentityMode, ChatRoomStatus } from "@/types/chat";

export type AutoJoinTargetType =
  | "ALL"
  | "FRESHMAN"
  | "ADMISSION_YEAR"
  | "COLLEGE"
  | "SCHOOL_DEPARTMENT";

export type AdminChatPresetType =
  | "FRESHMAN_YEAR"
  | "ALL_COLLEGES"
  | "ALL_DEPARTMENTS";

export interface AdminOfficialChatRoomDto {
  roomId: number;
  title: string;
  description: string | null;
  identityMode: ChatIdentityMode;
  status: ChatRoomStatus;
  maxCapacity: number;
  currentParticipants: number;
  targetType: AutoJoinTargetType;
  targetValue: string | null;
  autoJoinEnabled: boolean;
  discoverable: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createDate: string;
}

export interface CreateAdminOfficialChatRoomRequest {
  title: string;
  description?: string;
  maxCapacity: number;
  identityMode: ChatIdentityMode;
  targetType: AutoJoinTargetType;
  targetValue?: string;
  autoJoinEnabled: boolean;
  discoverable: boolean;
}

export interface CreateAdminPresetChatRoomsRequest {
  presetType: AdminChatPresetType;
  admissionYear?: number;
  identityMode?: ChatIdentityMode;
  maxCapacity?: number;
}

export interface AdminChatSyncResult {
  roomId: number;
  addedCount: number;
  skippedCount: number;
}

export interface AdminChatPresetResult {
  createdCount: number;
  skippedCount: number;
  totalAutoJoinedCount: number;
}

export interface AdminChatCreateResult {
  room: AdminOfficialChatRoomDto;
  autoJoinedCount: number;
}

export const getAdminOfficialChatRooms = async (): Promise<
  ApiResponse<AdminOfficialChatRoomDto[]>
> => {
  const response = await tokenInstance.get<
    ApiResponse<AdminOfficialChatRoomDto[]>
  >("/api/admin/chat-rooms");
  return response.data;
};

export const createAdminOfficialChatRoom = async (
  payload: CreateAdminOfficialChatRoomRequest,
): Promise<ApiResponse<AdminChatCreateResult>> => {
  const response = await tokenInstance.post<ApiResponse<AdminChatCreateResult>>(
    "/api/admin/chat-rooms",
    payload,
  );
  return response.data;
};

export const createAdminPresetChatRooms = async (
  payload: CreateAdminPresetChatRoomsRequest,
): Promise<ApiResponse<AdminChatPresetResult>> => {
  const response = await tokenInstance.post<ApiResponse<AdminChatPresetResult>>(
    "/api/admin/chat-rooms/presets",
    payload,
  );
  return response.data;
};

export const syncAdminOfficialChatRoom = async (
  roomId: number,
): Promise<ApiResponse<AdminChatSyncResult>> => {
  const response = await tokenInstance.post<ApiResponse<AdminChatSyncResult>>(
    `/api/admin/chat-rooms/${roomId}/sync`,
  );
  return response.data;
};

export const toggleAdminOfficialChatAutoJoin = async (
  roomId: number,
): Promise<ApiResponse<boolean>> => {
  const response = await tokenInstance.patch<ApiResponse<boolean>>(
    `/api/admin/chat-rooms/${roomId}/auto-join`,
  );
  return response.data;
};

export const closeAdminOfficialChatRoom = async (
  roomId: number,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.patch<ApiResponse<void>>(
    `/api/admin/chat-rooms/${roomId}/close`,
  );
  return response.data;
};
