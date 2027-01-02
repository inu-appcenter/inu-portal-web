import { TokenInfo, UserInfo, UserInfoInput } from "@/types/members";
import { normalizeUserInfo } from "@/utils/userInfo";
import { create } from "zustand";
import { getSignupCohort, getStudentYear, identifyUser } from "@/utils/mixpanel";
import { bridgeChannel } from "@/utils/bridgeChannel";
import { broadcastSync } from "@/stores/middleware/broadcastSync";
import { safeLocalStorage } from "@/utils/safeStorage";
import { secureStorage } from "@/utils/secureStorage";
import { queryClient } from "@/lib/queryClient";
import { getMemberIdFromToken } from "@/utils/token";
import { useTimetableStore } from "@/stores/useTimetableStore";

interface UserState {
  tokenInfo: TokenInfo;
  userInfo: UserInfo;
  setTokenInfo: (tokenInfo: TokenInfo, options?: { fromNative?: boolean }) => void;
  setUserInfo: (userProfile: UserInfoInput) => void;
  isLoading: boolean;
}

/**
 * 로그아웃 또는 사용자 계정 전환 시 기기 로컬에 잔류하지 않아야 하는 포털/학적/생활원 캐시 키 목록
 */
export const PORTAL_CACHE_KEYS = [
  "portal_student_info",
  "portal_info_last_updated",
  "portal_dormitory_student_info",
  "portal_dormitory_student_info_last_updated",
  "portal_lab_academic_report",
  "portal_lab_timetable_list",
  "portal_lab_timetable_last_updated",
] as const;

/**
 * 포털 학적/생활원 캐시 일괄 삭제 (로그아웃 연쇄 소거)
 */
export const clearPortalCaches = () => {
  try {
    PORTAL_CACHE_KEYS.forEach((key) => {
      secureStorage.removeItem(key);
    });
    secureStorage.clearMemoryCache();
    safeLocalStorage.removeItem("__intipFriendFavorites");
    safeLocalStorage.removeItem("__intipFriendSortOrder");
  } catch (e) {
    console.warn("[clearPortalCaches] Failed to clear portal cache:", e);
  }
};

/**
 * 계정이 바뀌면(로그아웃 포함) 이전 계정으로 받은 쿼리 데이터를 모두 비운다.
 *
 * - 시간표만이 아니라 성적·친구·알림 등 모든 쿼리가 대상이다.
 * - removeQueries/clear로 지우면 이미 마운트된 화면의 옵저버는 지워진 쿼리를 계속
 *   붙잡고 있어 이전 계정 데이터가 그대로 보인다. reset은 진행 중인 요청을 취소하고
 *   (늦게 도착한 이전 계정 응답이 캐시에 다시 들어가지 않는다) 데이터를 비운 뒤
 *   옵저버에 알린다.
 * - 다시 불러오기는 React가 새 로그인 상태로 다시 렌더한 뒤(로그인이 필요한 쿼리가
 *   enabled=false로 바뀐 뒤)에 활성 쿼리만 한다. 바로 부르면 로그아웃 직후 토큰
 *   없는 요청이 나간다.
 */
export const resetQueriesForAccountChange = () => {
  queryClient
    .getQueryCache()
    .findAll()
    .forEach((query) => query.reset());
  setTimeout(() => {
    void queryClient.refetchQueries({ type: "active" });
  }, 0);
};

const handleUserAuthChange = (
  prevToken?: string | null,
  nextToken?: string | null,
) => {
  const prevMemberId = getMemberIdFromToken(prevToken);
  const nextMemberId = getMemberIdFromToken(nextToken);

  if (prevMemberId !== nextMemberId) {
    useTimetableStore.getState().reloadTimetableCache(nextMemberId);
    resetQueriesForAccountChange();
    clearPortalCaches();
  }
};

const getInitialToken = () => {
  const stored = safeLocalStorage.getItem("tokenInfo");
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return {
        accessToken: "",
        accessTokenExpiredTime: "",
        refreshToken: "",
        refreshTokenExpiredTime: "",
      };
    }
  }
  return {
    accessToken: "",
    accessTokenExpiredTime: "",
    refreshToken: "",
    refreshTokenExpiredTime: "",
  };
};

const useUserStore = create<UserState>()(
  broadcastSync<UserState>({
    // RN 멀티 웹뷰 환경에서 로그인 화면이 별도 WebView(네이티브 스택 push)로
    // 뜨는 경우, 그 웹뷰에서 로그인해도 이전 화면의 useUserStore는 in-memory
    // 상태라 갱신되지 않는다(새로고침/앱 재시작해야만 localStorage를 다시 읽어
    // 살아남). 이 채널로 tokenInfo/userInfo 변경을 다른 웹뷰에도 즉시 반영한다.
    name: "user-store-sync",
    partialize: (state) => ({ tokenInfo: state.tokenInfo, userInfo: state.userInfo }),
    onReceive: (partial, state) => {
      if (partial.tokenInfo) {
        const prevToken = state.tokenInfo.accessToken;
        safeLocalStorage.setItem("tokenInfo", JSON.stringify(partial.tokenInfo));
        handleUserAuthChange(prevToken, partial.tokenInfo.accessToken);
      }
    },
  })((set, get) => ({
    tokenInfo: getInitialToken(),
    userInfo: normalizeUserInfo(),
    isLoading: false, // 초기화 완료됨

    setTokenInfo: (tokenInfo, options) => {
      const prevToken = get().tokenInfo.accessToken;
      set(() => ({ tokenInfo }));
      safeLocalStorage.setItem("tokenInfo", JSON.stringify(tokenInfo));
      handleUserAuthChange(prevToken, tokenInfo.accessToken);

    // 네이티브 셸(intip-mobile-app)로 JWT를 미러링해 SecureStore에 보관시킨다 —
    // 백그라운드 FCM 토큰 등록 등 네이티브가 웹뷰 없이 자체적으로 API를 호출해야
    // 하는 시점의 인증에 쓰인다. fromNative=true(네이티브가 자체 리프레시한 값을
    // echo-back으로 적용하는 경우)면 재전송을 생략해 무한 루프 없이 최대 1회
    // echo에서 자연 종료된다.
    if (bridgeChannel && !options?.fromNative) {
      (bridgeChannel as unknown as { send: (type: string, payload: unknown) => void }).send(
        "syncTokenInfo",
        tokenInfo,
      );
    }
  },
  setUserInfo: (userInfo) => {
    const normalized = normalizeUserInfo(userInfo);
    set(() => ({ userInfo: normalized }));

      // Mixpanel 사용자 식별
      if (normalized.id) {
        const cohort = getSignupCohort(normalized.joinedAt);
        identifyUser(
          String(normalized.id),
          {
            nickname: normalized.nickname,
            department: normalized.department,
            memberId: normalized.id,
            role: normalized.role,
            // 학번 전체는 넣지 않고 입학연도만 남긴다.
            student_year: getStudentYear(normalized.studentId),
            joined_at: normalized.joinedAt,
            signup_cohort_month: cohort?.month,
            signup_cohort_week: cohort?.week,
          },
          { first_seen: new Date().toISOString() },
        );
      }
    },
  })),
);

// 네이티브가 자체 리프레시(백그라운드 FCM 토큰 등록 등)한 JWT를 store/localStorage에 반영.
// (bridgeChannel.ts가 아닌 여기서 결선: bridgeChannel.ts → useUserStore.ts 순환 참조를
// 피해야 broadcastSync가 store 생성 시점에 bridgeChannel을 참조해도 TDZ 에러가 나지 않는다.)
if (bridgeChannel) {
  bridgeChannel.on("tokenInfoUpdated", (tokenInfo) => {
    useUserStore.getState().setTokenInfo(tokenInfo, { fromNative: true });
  });
}

export default useUserStore;
