import type { ChatNotificationMode } from "@/utils/chatNotificationMode";
import { getApiErrorStatus } from "@/utils/apiError";
import tokenInstance from "./tokenInstance";
import {
  CreateChatRoomResponse,
  JoinChatRoomResponse,
  GetChatRoomResponse,
  GetPreviousChatMessagesResponse,
  ChatMessage,
  ChatMessageReactionDetail,
  ChatPinnedNotice,
  ChatReactionSummary,
  GetPublicChatMessagesResponse,
  ChatRoomType,
  ChatIdentityMode,
  MyChatRoomResponseDto,
  UnreadTotalCountResponseDto,
  ChatRoomMemberResponseDto,
  OpenChatRoomResponseDto,
} from "@/types/chat";
import axiosInstance from "@/apis/axiosInstance";
import { ApiResponse, PageResponse } from "@/types/common";
import { MemberProfileResponseDto } from "@/types/members";
import { mixpanelTrack } from "@/utils/mixpanel";

// 채팅방 생성
export const createChatRoom = async (
  title: string,
  maxCapacity: number,
  isAnonymous: boolean,
  type: ChatRoomType,
  description?: string,
  thumbnail?: File,
  identityMode?: ChatIdentityMode,
): Promise<CreateChatRoomResponse> => {
  const formData = new FormData();
  const resolvedAnonymous = identityMode
    ? identityMode === "ANONYMOUS"
    : isAnonymous;
  formData.append(
    "roomDto",
    new Blob(
      [
        JSON.stringify({
          title,
          maxCapacity,
          isAnonymous: resolvedAnonymous,
          ...(identityMode ? { identityMode } : {}),
          type,
          description,
        }),
      ],
      { type: "application/json" },
    ),
  );

  if (thumbnail) {
    formData.append("thumbnail", thumbnail);
  }

  const response = await tokenInstance.post<CreateChatRoomResponse>(
    "/api/chat-rooms",
    formData,
  );
  return response.data;
};

// 채팅방 참여
export const joinChatRoom = async (
  roomId: string | number,
): Promise<JoinChatRoomResponse> => {
  const response = await tokenInstance.post<JoinChatRoomResponse>(
    `/api/chat-rooms/${roomId}/join`,
  );
  return response.data;
};

// 채팅방 정보 및 초기 메시지 로드
export const getChatMessages = async (
  roomId: string | number,
): Promise<GetChatRoomResponse> => {
  const response = await tokenInstance.get<GetChatRoomResponse>(
    `/api/chat-rooms/${roomId}`,
  );
  return response.data;
};

// 이전 채팅 메시지 로드
export const getPreviousMessages = async (
  roomId: string | number,
  lastId: string,
): Promise<GetPreviousChatMessagesResponse> => {
  const response = await tokenInstance.get<GetPreviousChatMessagesResponse>(
    `/api/chat-rooms/${roomId}/messages`,
    {
      params: { lastId },
    },
  );
  return response.data;
};

// 내가 참여 중인 채팅방 목록 조회
export const getMyChatRooms = async (): Promise<
  ApiResponse<MyChatRoomResponseDto[]>
> => {
  const response =
    await tokenInstance.get<ApiResponse<MyChatRoomResponseDto[]>>(
      "/api/chat-rooms/my",
    );
  return response.data;
};

// 전체 오픈채팅방 목록 조회
export const getOpenChatRooms = async (
  page: number = 0,
  search?: string,
): Promise<ApiResponse<PageResponse<OpenChatRoomResponseDto>>> => {
  const params = new URLSearchParams({ page: String(page) });
  if (search && search.trim()) {
    params.set("search", search.trim());
  }
  const response = await tokenInstance.get<
    ApiResponse<PageResponse<OpenChatRoomResponseDto>>
  >(`/api/chat-rooms/open?${params.toString()}`);
  return response.data;
};

// 비로그인 오픈채팅방 맛보기 조회 (구버전 서버 401/403 시 빈 목록으로 안전 폴백)
export const getPublicOpenChatRooms = async (
  page: number = 0,
  size: number = 5,
): Promise<ApiResponse<PageResponse<OpenChatRoomResponseDto>>> => {
  try {
    const response = await axiosInstance.get<
      ApiResponse<PageResponse<OpenChatRoomResponseDto>>
    >("/api/chat-rooms/open", { params: { page, size } });
    return response.data;
  } catch (error: unknown) {
    const status = getApiErrorStatus(error);
    if (status === 401 || status === 403) {
      return {
        result: [],
        data: {
          content: [],
          totalPages: 0,
          totalElements: 0,
          size,
          number: page,
          numberOfElements: 0,
          first: true,
          last: true,
          empty: true,
        },
        msg: "",
      };
    }
    throw error;
  }
};

// 안 읽은 메시지 총합 조회
export const getUnreadTotalCount = async (): Promise<
  ApiResponse<UnreadTotalCountResponseDto>
> => {
  const response = await tokenInstance.get<
    ApiResponse<UnreadTotalCountResponseDto>
  >("/api/chat-rooms/unread-total-count");
  return response.data;
};

// 채팅방 나가기
export const leaveChatRoom = async (
  roomId: string | number,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.delete<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/leave`,
  );
  return response.data;
};

// 오픈채팅방 폐쇄
export const closeChatRoom = async (
  roomId: string | number,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.patch<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/close`,
  );
  return response.data;
};

// 채팅방 멤버 목록 조회
export const getChatRoomMembers = async (
  roomId: string | number,
): Promise<ApiResponse<ChatRoomMemberResponseDto[]>> => {
  const response = await tokenInstance.get<
    ApiResponse<ChatRoomMemberResponseDto[]>
  >(`/api/chat-rooms/${roomId}/members`);
  return response.data;
};

export const sendImageMessage = async (
  roomId: number,
  content: string,
  isAnonymous: boolean,
  imageFiles: File[],
  onProgress?: (progressEvent: { loaded: number; total?: number }) => void,
  replyToMessageId?: string | null,
): Promise<ChatMessage> => {
  const formData = new FormData();
  formData.append(
    "messageDto",
    new Blob(
      [
        JSON.stringify({
          roomId,
          content,
          isAnonymous,
          imageCount: imageFiles.length,
          ...(replyToMessageId ? { replyToMessageId } : {}),
        }),
      ],
      { type: "application/json" },
    ),
  );

  imageFiles.forEach((file) => {
    formData.append("images", file);
  });

  const response = await tokenInstance.post<ChatMessage>(
    "/api/chat/messages",
    formData,
    {
      onUploadProgress: onProgress,
    },
  );
  return response.data;
};

// 채팅방 최신 메시지 2개 조회 (Public)
export const getPublicChatMessages = async (
  roomId: number,
): Promise<GetPublicChatMessagesResponse> => {
  const response = await axiosInstance.get<GetPublicChatMessagesResponse>(
    `/api/chat-rooms/${roomId}/messages/public`,
  );
  return response.data;
};

export const createPersonalChatRoom = async (
  targetFriendIds: number[],
  title?: string,
  adminMode?: boolean,
): Promise<CreateChatRoomResponse> => {
  const response = await tokenInstance.post<CreateChatRoomResponse>(
    "/api/chat-rooms/personal",
    { targetFriendIds, title, adminMode },
  );
  mixpanelTrack.contentCreated("chat", "personal_chat_room", {
    member_count: targetFriendIds.length,
  });
  return response.data;
};

/**
 * 채팅방 이름 변경
 * PATCH /api/chat-rooms/{roomId}/title
 */
export const updateChatRoomTitle = async (
  roomId: number,
  title: string,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.patch<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/title`,
    { title },
  );
  return response.data;
};

/**
 * 특정 채팅방 푸시 알림 설정 토글
 */
export const patchRoomPushSetting = async (
  roomId: number | string,
): Promise<ApiResponse<{ pushEnabled: boolean }>> => {
  const response = await tokenInstance.patch<
    ApiResponse<{ pushEnabled: boolean }>
  >(`/api/chat-rooms/${roomId}/push-setting`);
  return response.data;
};

/**
 * 특정 채팅방 알림 모드 변경 (NORMAL / SILENT / OFF)
 */
export const patchRoomNotificationMode = async (
  roomId: number | string,
  mode: ChatNotificationMode,
): Promise<ApiResponse<ChatNotificationMode>> => {
  const response = await tokenInstance.patch<ApiResponse<ChatNotificationMode>>(
    `/api/chat-rooms/${roomId}/notification-mode`,
    { mode },
  );
  return response.data;
};

/**
 * 채팅방 정보 수정 (방 이름, 최대 인원, 썸네일 등)
 */
export const updateChatRoomInfo = async (
  roomId: number | string,
  info: {
    title?: string;
    maxCapacity?: number;
    description?: string;
    joinClosed?: boolean;
  },
  thumbnail?: File,
): Promise<ApiResponse<void>> => {
  const formData = new FormData();
  formData.append(
    "roomInfo",
    new Blob([JSON.stringify(info)], { type: "application/json" }),
  );
  if (thumbnail) {
    formData.append("thumbnail", thumbnail);
  }

  const response = await tokenInstance.patch<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/info`,
    formData,
  );
  return response.data;
};

export const delegateOwner = async (
  roomId: number | string,
  newOwnerChatRoomMemberId: number,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.post<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/delegate`,
    { newOwnerChatRoomMemberId },
  );
  return response.data;
};

export const kickMember = async (
  roomId: number | string,
  targetChatRoomMemberId: number,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.delete<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/members/${targetChatRoomMemberId}`,
  );
  return response.data;
};

/**
 * 채팅방 내 특정 멤버 프로필 조회
 */
export const getChatRoomMemberProfile = async (
  roomId: number | string,
  chatRoomMemberId: number,
): Promise<ApiResponse<MemberProfileResponseDto>> => {
  const response = await tokenInstance.get<
    ApiResponse<MemberProfileResponseDto>
  >(`/api/chat-rooms/${roomId}/members/${chatRoomMemberId}/profile`);
  return response.data;
};

/**
 * 단체 채팅방 친구 추가 초대
 */
export const inviteFriendsToChatRoom = async (
  roomId: number | string,
  targetFriendIds: number[],
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.post<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/invite`,
    { targetFriendIds },
  );
  return response.data;
};

/**
 * 단체방/오픈방 내부에서 1대1 개인 채팅방 즉시 개설
 */
export const createDirectPersonalChatRoom = async (
  roomId: number | string,
  chatRoomMemberId: number,
): Promise<CreateChatRoomResponse> => {
  const response = await tokenInstance.post<CreateChatRoomResponse>(
    `/api/chat-rooms/${roomId}/members/${chatRoomMemberId}/personal`,
  );
  mixpanelTrack.contentCreated("chat", "personal_chat_room", {
    member_count: 1,
    from_room: true,
  });
  return response.data;
};

/**
 * 채팅방 공지 등록
 */
export const pinChatRoomNotice = async (
  roomId: number | string,
  messageId: string,
): Promise<ApiResponse<ChatPinnedNotice>> => {
  const response = await tokenInstance.put<ApiResponse<ChatPinnedNotice>>(
    `/api/chat-rooms/${roomId}/notice`,
    { messageId },
  );
  return response.data;
};

/**
 * 채팅방 공지 해제
 */
export const clearChatRoomNotice = async (
  roomId: number | string,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.delete<ApiResponse<void>>(
    `/api/chat-rooms/${roomId}/notice`,
  );
  return response.data;
};

/**
 * 채팅 메시지 이모지 리액션 토글 (1인당 여러 이모지 중복 선택 가능)
 */
export const toggleChatMessageReaction = async (
  roomId: number | string,
  messageId: string,
  emoji: string,
): Promise<ApiResponse<ChatReactionSummary[]>> => {
  const response = await tokenInstance.post<ApiResponse<ChatReactionSummary[]>>(
    `/api/chat-rooms/${roomId}/messages/${messageId}/reactions`,
    { emoji },
  );
  return response.data;
};

/**
 * 채팅 메시지 리액션 참여자 상세 조회
 */
export const getChatMessageReactions = async (
  roomId: number | string,
  messageId: string,
): Promise<ApiResponse<ChatMessageReactionDetail[]>> => {
  const response = await tokenInstance.get<
    ApiResponse<ChatMessageReactionDetail[]>
  >(`/api/chat-rooms/${roomId}/messages/${messageId}/reactions`);
  return response.data;
};
