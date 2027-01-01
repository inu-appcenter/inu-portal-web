import type { ChatNotificationMode } from "@/utils/chatNotificationMode";
import axiosInstance from "@/apis/axiosInstance";
import tokenInstance from "@/apis/tokenInstance";
import refreshInstance from "@/apis/refreshInstance";
import { ApiResponse, Pagination } from "@/types/common";
import {
  ApiLog,
  MembersReplies,
  Notification,
  TokenInfo,
  UpdateRealNameRequest,
  UserInfoInput,
  FreshmanLoginRequest,
  OnboardingRequest,
  MergeFreshmanRequest,
  MergeFreshmanResponse,
  SyncAcademicRequest,
} from "@/types/members";
import { Post } from "@/types/posts";

// 회원 가져오기
export const getMembers = async (): Promise<ApiResponse<UserInfoInput>> => {
  const response =
    await tokenInstance.get<ApiResponse<UserInfoInput>>(`/api/members`);
  return response.data;
};

// 회원 닉네임/횃불이 이미지 변경
export const putMembers = async (
  nickname: string | null,
  fireId: number,
): Promise<ApiResponse<number>> => {
  if (nickname) {
    const response = await tokenInstance.put<ApiResponse<number>>(
      `/api/members`,
      { nickname, fireId },
    );
    return response.data;
  } else {
    const response = await tokenInstance.put<ApiResponse<number>>(
      `/api/members`,
      { fireId },
    );
    return response.data;
  }
};

// 회원 학과 수정
export const putMemberDepartment = async (
  department: string,
): Promise<ApiResponse<UserInfoInput>> => {
  const normalizedDepartment = department.trim();

  if (!normalizedDepartment) {
    throw new Error("Department is required.");
  }

  const response = await tokenInstance.put<ApiResponse<UserInfoInput>>(
    `/api/members/department?department=${encodeURIComponent(normalizedDepartment)}`,
  );
  return response.data;
};

// 학교 강좌 데이터 기반 회원 학과 수정
export const patchSchoolDepartment = async (
  departmentCode: string,
): Promise<ApiResponse<UserInfoInput>> => {
  const normalizedDepartmentCode = departmentCode.trim();

  if (!normalizedDepartmentCode) {
    throw new Error("Department is required.");
  }

  const response = await tokenInstance.patch<ApiResponse<UserInfoInput>>(
    "/api/members/school-department",
    { departmentCode: normalizedDepartmentCode },
  );
  return response.data;
};

// 회원 삭제
export const deleteMembers = async (): Promise<ApiResponse<number>> => {
  const response =
    await tokenInstance.delete<ApiResponse<number>>(`/api/members`);
  return response.data;
};

// 로그인
export const login = async (
  studentId: string,
  password: string,
): Promise<ApiResponse<TokenInfo>> => {
  const response = await axiosInstance.post<ApiResponse<TokenInfo>>(
    `/api/members/login`,
    {
      studentId,
      password,
    },
  );
  return response.data;
};

// 토큰 재발급
export const refresh = async (): Promise<ApiResponse<TokenInfo>> => {
  const response =
    await refreshInstance.post<ApiResponse<TokenInfo>>(`/api/members/refresh`);
  return response.data;
};

// 회원이 스크랩한 모든 글 가져오기
export const getMembersScraps = async (
  sort: string,
  page: number,
): Promise<ApiResponse<Pagination<Post[]>>> => {
  const response = await tokenInstance.get<ApiResponse<Pagination<Post[]>>>(
    `/api/members/scraps?sort=${sort}&page=${page}`,
  );
  return response.data;
};

// 회원이 작성한 모든 댓글 가져오기
export const getMembersReplies = async (
  sort: string,
): Promise<ApiResponse<MembersReplies[]>> => {
  const response = await tokenInstance.get<ApiResponse<MembersReplies[]>>(
    `/api/members/replies?sort=${sort}`,
  );
  return response.data;
};

// 회원이 작성한 모든 글 가져오기
export const getMembersPosts = async (
  sort: string,
): Promise<ApiResponse<Post[]>> => {
  const response = await tokenInstance.get<ApiResponse<Post[]>>(
    `/api/members/posts?sort=${sort}`,
  );
  return response.data;
};

// 회원이 좋아요한 모든 글 가져오기
export const getMembersLikes = async (
  sort: string,
): Promise<ApiResponse<Post[]>> => {
  const response = await tokenInstance.get<ApiResponse<Post[]>>(
    `/api/members/likes?sort=${sort}`,
  );
  return response.data;
};

//회원이 받은 알림 목록 가져오기
export const getAlerts = async (
  page: number,
): Promise<ApiResponse<Pagination<Notification[]>>> => {
  const params: { [key: string]: number } = {
    page,
  };
  const response = await tokenInstance.get<
    ApiResponse<Pagination<Notification[]>>
  >("/api/tokens", { params });
  return response.data;
};

// 단건 알림 읽음 처리
export const readNotification = async (
  memberFcmMessageId: number,
): Promise<ApiResponse<null>> => {
  const response = await tokenInstance.patch<ApiResponse<null>>(
    `/api/tokens/notifications/${memberFcmMessageId}/read`,
  );
  return response.data;
};

// 푸시 탭 진입용 읽음 처리: 인증된 회원과 fcmMessageId로 개인 알림 행을 찾는다.
export const readNotificationByFcmMessageId = async (
  fcmMessageId: number,
): Promise<ApiResponse<null>> => {
  const response = await tokenInstance.patch<ApiResponse<null>>(
    `/api/tokens/notifications/fcm-messages/${fcmMessageId}/read`,
  );
  return response.data;
};

// 안 읽은 알림 존재 여부 확인
export const getUnreadStatus = async (): Promise<ApiResponse<boolean>> => {
  const response = await tokenInstance.get<ApiResponse<boolean>>(
    "/api/tokens/unread-status",
  );
  return response.data;
};

// FCM 토큰 등록
export const postFcmToken = async (
  token: string,
  deviceType?: string,
): Promise<ApiResponse<number>> => {
  const response = await tokenInstance.post<ApiResponse<number>>(
    "/api/tokens",
    { token, deviceType },
  );
  return response.data;
};

// FCM 토큰 삭제
export const deleteFcmToken = async (
  token: string,
): Promise<ApiResponse<number>> => {
  const response = await tokenInstance.delete<ApiResponse<number>>(
    "/api/tokens",
    { data: { token } },
  );
  return response.data;
};

export const postApiLogs = async (
  uri: string,
): Promise<ApiResponse<ApiLog>> => {
  const response = await tokenInstance.post<ApiResponse<ApiLog>>(
    `/api/logs/apis`,
    { uri },
  );
  return response.data;
};



/**
 * 전체 채팅 푸시 알림 설정 토글
 */
export const patchChatPushSetting = async (): Promise<
  ApiResponse<{ chatPushEnabled: boolean }>
> => {
  const response = await tokenInstance.patch<
    ApiResponse<{ chatPushEnabled: boolean }>
  >("/api/members/push-setting/chat");
  return response.data;
};

/**
 * 전체 채팅 알림 모드 변경 (NORMAL / SILENT / OFF)
 */
export const patchGlobalChatNotificationMode = async (
  mode: ChatNotificationMode,
): Promise<ApiResponse<ChatNotificationMode>> => {
  const response = await tokenInstance.patch<ApiResponse<ChatNotificationMode>>(
    "/api/members/push-setting/chat/mode",
    { mode },
  );
  return response.data;
};

/**
 * 회원 닉네임 변경 (사칭 단어 예외 검증 포함)
 */
export const patchMemberNickname = async (
  nickname: string,
): Promise<ApiResponse<void>> => {
  const response = await tokenInstance.patch<ApiResponse<void>>(
    "/api/members/nickname",
    { nickname },
  );
  return response.data;
};

/**
 * 실명 저장·삭제 (API v3.4 3-13). 서버는 기존 `PUT /api/members`를 확장했고,
 * 보낸 칸만 바뀌므로 닉네임·횃불이는 건드리지 않는다. 응답 data는 회원 ID다.
 * 빈 문자열을 보내면 실명을 지운다(수집 동의 철회).
 */
export const putMemberRealName = async (
  request: UpdateRealNameRequest,
): Promise<ApiResponse<number>> => {
  const response = await tokenInstance.put<ApiResponse<number>>(
    "/api/members",
    request,
  );
  return response.data;
};

// 신입생 로그인/가입
export const freshmanLogin = async (
  payload: FreshmanLoginRequest,
  appCheckToken?: string,
): Promise<ApiResponse<TokenInfo>> => {
  const response = await axiosInstance.post<ApiResponse<TokenInfo>>(
    `/api/members/freshman-login`,
    payload,
    appCheckToken
      ? { headers: { "X-Firebase-AppCheck": appCheckToken } }
      : undefined,
  );
  return response.data;
};

// 온보딩 완료
export const postOnboarding = async (
  payload: OnboardingRequest,
): Promise<ApiResponse<UserInfoInput>> => {
  const response = await tokenInstance.post<ApiResponse<UserInfoInput>>(
    `/api/members/onboarding`,
    payload,
  );
  return response.data;
};

// 3월 신입생 계정 강제 통합 감지 및 병합
export const checkMergeFreshman = async (
  payload: MergeFreshmanRequest,
): Promise<ApiResponse<MergeFreshmanResponse>> => {
  const response = await tokenInstance.post<ApiResponse<MergeFreshmanResponse>>(
    `/api/members/check-merge-freshman`,
    payload,
  );
  return response.data;
};

// 사후 공식 학적 동기화
export const syncOfficialAcademic = async (
  payload: SyncAcademicRequest,
): Promise<ApiResponse<UserInfoInput>> => {
  const response = await tokenInstance.post<ApiResponse<UserInfoInput>>(
    `/api/members/sync-academic`,
    payload,
  );
  return response.data;
};

// 신입생 임시 계정에서 포털 학번·비밀번호 인증으로 정식 학생 계정 전환
export const convertFreshmanToStudent = async (
  studentId: string,
  password: string,
): Promise<ApiResponse<TokenInfo>> => {
  const response = await tokenInstance.post<ApiResponse<TokenInfo>>(
    `/api/members/freshman/convert`,
    { studentId, password },
  );
  return response.data;
};
