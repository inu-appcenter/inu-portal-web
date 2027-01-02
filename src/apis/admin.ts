import tokenInstance from "./tokenInstance.ts";
import { ApiResponse, Pagination } from "../types/common.ts";
import {
  AdminBoardCategory,
  AdminCategoryBotPolicyPayload,
  AdminStatsData,
  AiCurationLogItem,
  ApiLogData,
  BotTriggerResult,
  CommunityBotActivity,
  CommunityBotFlags,
  CommunityBotPayload,
  CommunityBotPolicy,
  CommunityBotPolicyOverview,
  CommunityBotProfile,
  FcmAdminLogData,
  FcmSendRequest,
  MemberLogData,
  ScheduledNotificationData,
} from "../types/admin.ts";

export const getMemberLogs = async (
  date: string,
): Promise<ApiResponse<MemberLogData>> => {
  try {
    const response = await tokenInstance.get<ApiResponse<MemberLogData>>(
      `/api/logs/members?date=${date}`,
    );
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("특정 날짜 접속 회원 조회에 실패했습니다.");
  }
};

export const getApiLogs = async (
  date: string,
): Promise<ApiResponse<ApiLogData[]>> => {
  try {
    const response = await tokenInstance.get<ApiResponse<ApiLogData[]>>(
      `/api/logs/apis?date=${date}`,
    );
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("API 호출 순위 조회에 실패했습니다.");
  }
};

/** 통계 대시보드. 기간을 생략하면 서버가 오늘까지 최근 30일로 조회한다. */
export const getAdminStats = async (params: {
  from?: string;
  to?: string;
  apiLimit?: number;
}): Promise<ApiResponse<AdminStatsData>> => {
  const response = await tokenInstance.get<ApiResponse<AdminStatsData>>(
    "/api/admin/stats",
    { params },
  );
  return response.data;
};

export const getFcmAdminLogs = async (
  page: number = 1,
): Promise<ApiResponse<FcmAdminLogData[]>> => {
  try {
    const response = await tokenInstance.get<ApiResponse<FcmAdminLogData[]>>(
      `/api/tokens/admin?page=${page}`,
    );
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("관리자 FCM 전송 이력 조회에 실패했습니다.");
  }
};

export const getFcmAdminLogResult = async (
  fcmMessageId: number,
): Promise<ApiResponse<FcmAdminLogData>> => {
  try {
    const response = await tokenInstance.get<ApiResponse<FcmAdminLogData>>(
      `/api/tokens/admin/${fcmMessageId}`,
    );
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("관리자 FCM 전송 결과 조회에 실패했습니다.");
  }
};

export const sendFcmAdminNotification = async (
  notificationData: FcmSendRequest,
): Promise<ApiResponse<number>> => {
  try {
    const response = await tokenInstance.post<ApiResponse<number>>(
      `/api/tokens/admin`,
      notificationData,
    );
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("회원 알림 전송에 실패했습니다.");
  }
};

/**
 * 실패한 관리자 알림을 재발송한다. 서버가 "전달 실패 회원"만 골라 그들의 현재 토큰으로 보내므로,
 * 이미 받은 사람에게 중복 푸시가 가지 않는다. 알림함 항목도 새로 생기지 않는다.
 */
export const retryFcmAdminNotification = async (
  fcmMessageId: number,
): Promise<ApiResponse<FcmAdminLogData>> => {
  const response = await tokenInstance.post<ApiResponse<FcmAdminLogData>>(
    `/api/tokens/admin/${fcmMessageId}/retry`,
  );
  return response.data;
};

export const getScheduledNotifications = async (
  page: number = 1,
): Promise<ApiResponse<Pagination<ScheduledNotificationData[]>>> => {
  try {
    const response = await tokenInstance.get<
      ApiResponse<Pagination<ScheduledNotificationData[]>>
    >(`/api/tokens/admin/scheduled?page=${page}`);
    return response.data;
  } catch (error) {
    console.error("API request error:", error);
    throw new Error("예약 알림 조회에 실패했습니다.");
  }
};

export const cancelScheduledNotification = async (
  scheduledNotificationId: number,
): Promise<ApiResponse<null>> => {
  const response = await tokenInstance.delete<ApiResponse<null>>(
    `/api/tokens/admin/scheduled/${scheduledNotificationId}`,
  );
  return response.data;
};

// 버스 관리자 API
export interface RouteSectionRequest {
  sectionName: string;
  category: string;
  tabName: string;
  routeNo: string;
  startStop?: string;
  endStop?: string;
}

export interface TargetStopRequest {
  bstopId: string;
  bstopName: string;
  category?: string;
}

export const createAdminRouteSection = async (data: RouteSectionRequest) => {
  const response = await tokenInstance.post<ApiResponse<unknown>>(
    "/api/admin/buses/routes",
    data,
  );
  return response.data;
};

export const getAdminRouteSections = async () => {
  const response = await tokenInstance.get<ApiResponse<unknown[]>>(
    "/api/admin/buses/routes",
  );
  return response.data;
};

export const autoSyncAdminRouteSections = async () => {
  const response = await tokenInstance.post<ApiResponse<unknown[]>>(
    "/api/admin/buses/routes/auto-sync",
  );
  return response.data;
};

export const updateAdminRouteSection = async (
  id: number,
  data: {
    sectionName: string;
    category: string;
    tabName?: string;
    busNotice?: string;
    routeNotice?: string;
  },
) => {
  const response = await tokenInstance.put<ApiResponse<unknown>>(
    `/api/admin/buses/routes/${id}`,
    data,
  );
  return response.data;
};

export const deleteAdminRouteSection = async (id: number) => {
  const response = await tokenInstance.delete<ApiResponse<unknown>>(
    `/api/admin/buses/routes/${id}`,
  );
  return response.data;
};

export const searchAdminBusStops = async (keyword: string) => {
  const response = await tokenInstance.get<ApiResponse<unknown[]>>(
    `/api/admin/buses/stops/search?keyword=${encodeURIComponent(keyword)}`,
  );
  return response.data;
};

export const getAdminStopAliases = async () => {
  const response = await tokenInstance.get<ApiResponse<unknown[]>>(
    "/api/admin/buses/stop-aliases",
  );
  return response.data;
};

export const saveAdminStopAlias = async (data: {
  bstopId: string;
  bstopName: string;
  stopAlias: string;
  stopNotice?: string;
  memo?: string;
}) => {

  const response = await tokenInstance.post<ApiResponse<unknown>>(
    "/api/admin/buses/stop-aliases",
    data,
  );
  return response.data;
};

export const deleteAdminStopAlias = async (id: number) => {
  const response = await tokenInstance.delete<ApiResponse<unknown>>(
    `/api/admin/buses/stop-aliases/${id}`,
  );
  return response.data;
};

export const getAdminTargetRules = async () => {
  const response = await tokenInstance.get<ApiResponse<unknown[]>>(
    "/api/admin/buses/target-rules",
  );
  return response.data;
};

export const addAdminTargetRule = async (data: {
  category: string;
  tabName: string;
  startBstopId: string;
  startStopName: string;
  startStopAlias?: string;
  endBstopId?: string;
  endBstopName?: string;
  endStopAlias?: string;
  targetKeywords?: string;
}) => {
  const response = await tokenInstance.post<ApiResponse<unknown>>(
    "/api/admin/buses/target-rules",
    data,
  );
  return response.data;
};

export const updateAdminTargetRule = async (
  id: number,
  data: {
    category: string;
    tabName: string;
    startBstopId: string;
    startStopName: string;
    startStopAlias?: string;
    endBstopId?: string;
    endBstopName?: string;
    endStopAlias?: string;
    targetKeywords?: string;
  }
) => {
  const response = await tokenInstance.put<ApiResponse<unknown>>(
    `/api/admin/buses/target-rules/${id}`,
    data,
  );
  return response.data;
};

export const deleteAdminTargetRule = async (id: number) => {
  const response = await tokenInstance.delete<ApiResponse<unknown>>(
    `/api/admin/buses/target-rules/${id}`,
  );
  return response.data;
};


export const addAdminTargetStop = async (data: TargetStopRequest) => {
  const response = await tokenInstance.post<ApiResponse<unknown>>(
    "/api/admin/buses/target-stops",
    data,
  );
  return response.data;
};

export const getAdminTargetStops = async () => {
  const response = await tokenInstance.get<ApiResponse<unknown[]>>(
    "/api/admin/buses/target-stops",
  );
  return response.data;
};

export const getAdminBusServiceStatus = async () => {
  const response = await tokenInstance.get<ApiResponse<boolean>>(
    "/api/admin/buses/service-status",
  );
  return response.data;
};

export const updateAdminBusServiceStatus = async (enabled: boolean) => {
  const response = await tokenInstance.post<ApiResponse<boolean>>(
    `/api/admin/buses/service-status?enabled=${enabled}`,
  );
  return response.data;
};

// 검색 엔진 색인 관리 API
export const reindexAllSearch = async (
  recreate: boolean = false,
): Promise<ApiResponse<number>> => {
  try {
    const response = await tokenInstance.post<ApiResponse<number>>(
      `/api/search/admin/reindex?recreate=${recreate}`,
    );
    return response.data;
  } catch (error) {
    console.error("전체 재색인 요청 실패:", error);
    throw new Error("전체 데이터 재색인에 실패했습니다.");
  }
};

export const reindexSearchDomain = async (
  domain: string,
): Promise<ApiResponse<number>> => {
  try {
    const response = await tokenInstance.post<ApiResponse<number>>(
      `/api/search/admin/reindex/${domain}`,
    );
    return response.data;
  } catch (error) {
    console.error(`도메인(${domain}) 재색인 요청 실패:`, error);
    throw new Error(`${domain} 도메인 재색인에 실패했습니다.`);
  }
};

export const getCommunityBots = async (): Promise<
  ApiResponse<CommunityBotProfile[]>
> => {
  const response = await tokenInstance.get<ApiResponse<CommunityBotProfile[]>>(
    "/api/admin/community-bots",
  );
  return response.data;
};

export const createCommunityBot = async (
  payload: CommunityBotPayload,
): Promise<ApiResponse<CommunityBotProfile>> => {
  const response = await tokenInstance.post<ApiResponse<CommunityBotProfile>>(
    "/api/admin/community-bots",
    payload,
  );
  return response.data;
};

export const seedDefaultCommunityBots = async (): Promise<
  ApiResponse<CommunityBotProfile[]>
> => {
  const response = await tokenInstance.post<ApiResponse<CommunityBotProfile[]>>(
    "/api/admin/community-bots/seed-defaults",
  );
  return response.data;
};

export const triggerCommunityBotPost = async (
  dryRun: boolean = false,
): Promise<ApiResponse<Record<string, unknown>>> => {
  const response = await tokenInstance.post<
    ApiResponse<Record<string, unknown>>
  >(`/api/admin/community-bots/trigger-post?dryRun=${dryRun}`);
  return response.data;
};

export const triggerCommunityBotReply = async (
  dryRun: boolean = false,
): Promise<ApiResponse<Record<string, unknown>>> => {
  const response = await tokenInstance.post<
    ApiResponse<Record<string, unknown>>
  >(`/api/admin/community-bots/trigger-reply?dryRun=${dryRun}`);
  return response.data;
};

export const triggerAiCuration = async (
  dryRun: boolean = false,
): Promise<ApiResponse<Record<string, unknown>>> => {
  const response = await tokenInstance.post<
    ApiResponse<Record<string, unknown>>
  >(`/api/admin/community-bots/trigger-ai-curate?dryRun=${dryRun}`);
  return response.data;
};

export const updateCommunityBot = async (
  botId: number,
  payload: CommunityBotPayload,
): Promise<ApiResponse<CommunityBotProfile>> => {
  const response = await tokenInstance.put<ApiResponse<CommunityBotProfile>>(
    `/api/admin/community-bots/${botId}`,
    payload,
  );
  return response.data;
};

export const toggleCommunityBot = async (
  botId: number,
): Promise<ApiResponse<CommunityBotProfile>> => {
  const response = await tokenInstance.patch<ApiResponse<CommunityBotProfile>>(
    `/api/admin/community-bots/${botId}/toggle`,
  );
  return response.data;
};

export const getCommunityBotActivity = async (
  botId: number,
): Promise<ApiResponse<CommunityBotActivity>> => {
  const response = await tokenInstance.get<ApiResponse<CommunityBotActivity>>(
    `/api/admin/community-bots/${botId}/activity`,
  );
  return response.data;
};

export const deleteCommunityBotPost = async (
  postId: number,
): Promise<ApiResponse<number>> => {
  const response = await tokenInstance.delete<ApiResponse<number>>(
    `/api/admin/community-bots/posts/${postId}`,
  );
  return response.data;
};

export const deleteCommunityBotReply = async (
  replyId: number,
): Promise<ApiResponse<number>> => {
  const response = await tokenInstance.delete<ApiResponse<number>>(
    `/api/admin/community-bots/replies/${replyId}`,
  );
  return response.data;
};

export const getAdminCategories = async (): Promise<
  ApiResponse<AdminBoardCategory[]>
> => {
  const response = await tokenInstance.get<ApiResponse<AdminBoardCategory[]>>(
    "/api/admin/categories",
  );
  return response.data;
};

export const createAdminCategory = async (
  name: string,
  options?: AdminCategoryBotPolicyPayload,
): Promise<ApiResponse<AdminBoardCategory>> => {
  const response = await tokenInstance.post<ApiResponse<AdminBoardCategory>>(
    "/api/admin/categories",
    { name, ...options },
  );
  return response.data;
};

export const renameAdminCategory = async (
  id: number,
  name: string,
  options?: AdminCategoryBotPolicyPayload,
): Promise<ApiResponse<AdminBoardCategory>> => {
  const response = await tokenInstance.patch<ApiResponse<AdminBoardCategory>>(
    `/api/admin/categories/${id}`,
    { name, ...options },
  );
  return response.data;
};

export const updateAdminCategoryBotPolicy = async (
  id: number,
  payload: AdminCategoryBotPolicyPayload,
): Promise<ApiResponse<AdminBoardCategory>> => {
  const response = await tokenInstance.patch<ApiResponse<AdminBoardCategory>>(
    `/api/admin/categories/${id}/bot-policy`,
    payload,
  );
  return response.data;
};

export const deleteAdminCategory = async (
  id: number,
  migrateTo?: string,
): Promise<ApiResponse<null>> => {
  const response = await tokenInstance.delete<ApiResponse<null>>(
    `/api/admin/categories/${id}`,
    {
      params: migrateTo ? { migrateTo } : undefined,
    },
  );
  return response.data;
};

export const getCommunityBotPolicy = async (): Promise<
  ApiResponse<CommunityBotPolicyOverview>
> => {
  const response = await tokenInstance.get<
    ApiResponse<CommunityBotPolicyOverview>
  >("/api/admin/community-bots/policy");
  return response.data;
};

export const updateCommunityBotPolicy = async (
  payload: CommunityBotPolicy,
): Promise<ApiResponse<CommunityBotPolicy>> => {
  const response = await tokenInstance.put<ApiResponse<CommunityBotPolicy>>(
    "/api/admin/community-bots/policy",
    payload,
  );
  return response.data;
};

export const updateCommunityBotFlags = async (
  payload: Partial<CommunityBotFlags>,
): Promise<ApiResponse<CommunityBotFlags>> => {
  const response = await tokenInstance.patch<ApiResponse<CommunityBotFlags>>(
    "/api/admin/community-bots/flags",
    payload,
  );
  return response.data;
};

export const getAiCurationLogs = async (
  limit: number = 30,
): Promise<ApiResponse<AiCurationLogItem[]>> => {
  const response = await tokenInstance.get<ApiResponse<AiCurationLogItem[]>>(
    "/api/admin/community-bots/ai-logs",
    { params: { limit } },
  );
  return response.data;
};

export const triggerCommunityBotPostPreview = async (): Promise<
  ApiResponse<BotTriggerResult>
> => {
  const response = await tokenInstance.post<ApiResponse<BotTriggerResult>>(
    "/api/admin/community-bots/trigger-post?dryRun=true",
  );
  return response.data;
};

export const triggerAiCurationPreview = async (): Promise<
  ApiResponse<BotTriggerResult>
> => {
  const response = await tokenInstance.post<ApiResponse<BotTriggerResult>>(
    "/api/admin/community-bots/trigger-ai-curate?dryRun=true",
  );
  return response.data;
};



