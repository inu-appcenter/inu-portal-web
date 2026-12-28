import axios, { AxiosError } from "axios";
import useUserStore from "@/stores/useUserStore";
import { refresh } from "@/apis/members";
import { resetMixpanel } from "@/utils/mixpanel";

const tokenInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

const EMPTY_TOKEN_INFO = {
  accessToken: "",
  accessTokenExpiredTime: "",
  refreshToken: "",
  refreshTokenExpiredTime: "",
};

// 401이 동시에 여러 개 터져도(화면 하나가 쿼리 여러 개를 병렬로 던지는 게 보통이다)
// 재발급은 한 번만 돌리고 나머지는 그 결과를 기다린다. 이게 없으면 요청 수만큼
// refresh를 때리고, 실패 시 요청 수만큼 만료 alert이 쌓인다.
let refreshPromise: Promise<string> | null = null;
// 만료 안내는 로그아웃 1회당 한 번만. 다시 로그인하면 아래 subscribe에서 풀린다.
let hasNotifiedExpiry = false;

import { safeLocalStorage } from "@/utils/safeStorage";

const clearAuth = () => {
  resetMixpanel();
  useUserStore.getState().setTokenInfo({ ...EMPTY_TOKEN_INFO });
  safeLocalStorage.removeItem("tokenInfo");
  safeLocalStorage.removeItem("fcmToken");
};

const isAuthRejectionError = (err: unknown): boolean => {
  if (!axios.isAxiosError(err)) return false;
  const status = err.response?.status;
  return status === 401 || status === 403;
};

const notifyExpiredOnce = () => {
  if (hasNotifiedExpiry) return;
  hasNotifiedExpiry = true;
  alert("로그인 정보가 만료되었습니다. 다시 로그인해 주세요.");
};

// 로그인(또는 네이티브발 토큰 동기화)으로 토큰이 다시 생기면 다음 만료 때 또 안내한다.
useUserStore.subscribe((state) => {
  if (state.tokenInfo.accessToken) hasNotifiedExpiry = false;
});

/** 재발급을 단 한 번만 수행하고, 동시 호출자에게는 같은 결과를 나눠준다. */
export const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = refresh()
      .then(({ data }) => {
        useUserStore.getState().setTokenInfo(data);
        tokenInstance.defaults.headers.common["Auth"] = data.accessToken;
        return data.accessToken;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

/**
 * 현재 메모리/스토리지의 accessToken이 유효한지(만료되었는지) 확인하고,
 * 만료되었거나 비어있으면 refreshAccessToken()을 수행하여 항상 유효한 accessToken을 반환합니다.
 */
export const getValidAccessToken = async (): Promise<string> => {
  const { tokenInfo } = useUserStore.getState();
  const accessToken = tokenInfo?.accessToken || "";
  const expiredTime = tokenInfo?.accessTokenExpiredTime;

  if (!accessToken) {
    return "";
  }

  let isExpired = false;
  if (expiredTime) {
    const expiryDate = new Date(expiredTime).getTime();
    // 만료 60초 전이거나 이미 지났으면 선제적 갱신
    if (!isNaN(expiryDate) && Date.now() >= expiryDate - 60000) {
      isExpired = true;
    }
  }

  if (isExpired && tokenInfo?.refreshToken) {
    try {
      return await refreshAccessToken();
    } catch (e) {
      console.warn("getValidAccessToken 선제적 재발급 실패:", e);
      return accessToken;
    }
  }

  return accessToken;
};

// 요청 인터셉터 - 토큰 설정
tokenInstance.interceptors.request.use(
  (config) => {
    const { accessToken } = useUserStore.getState().tokenInfo;
    if (accessToken) {
      config.headers["Auth"] = accessToken;
    }
    // else {
    //   alert("로그인이 필요합니다. 로그인해 주세요.");
    //   return Promise.reject(
    //     new axios.Cancel("토큰이 없어 요청이 취소되었습니다.")
    //   );
    // }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// 응답 인터셉터 - 401 에러 시 토큰 재발급 및 요청 재시도
tokenInstance.interceptors.response.use(
  (response) => {
    // 모든 응답의 response.data.msg 콘솔 출력
    if (response.data && response.data.msg) {
      console.log(response.data.msg);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const errorStatus = error.response?.status;
    const errorMessage = String(error.response?.data?.msg ?? "");

    if (
      errorStatus === 403 &&
      errorMessage.includes("신입생 임시 계정 유효기간이 만료")
    ) {
      if (!hasNotifiedExpiry) {
        hasNotifiedExpiry = true;
        alert(
          "신입생 임시 계정 유효기간이 만료되었어요. 정규 학번으로 포털 로그인하면 기존 데이터가 그대로 이어집니다.",
        );
      }
      clearAuth();
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.replace("/login");
      }
      return Promise.reject(error);
    }

    if (
      error.response &&
      error.response.status === 401 &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true; // 재시도 방지 플래그 설정

      // 이미 로그아웃된 상태(리프레시 토큰 없음)면 재발급을 시도할 것도, 만료를
      // 안내할 것도 없다. 여기서 걸러야 로그아웃 후 남은 요청들이 alert을 다시 띄우지 않는다.
      if (!useUserStore.getState().tokenInfo.refreshToken) {
        (error as AxiosError & { isRefreshError?: boolean }).isRefreshError =
          true;
        return Promise.reject(error);
      }

      try {
        const accessToken = await refreshAccessToken();

        // 새로운 토큰을 요청 헤더에 추가하여 원래 요청을 재시도
        originalRequest.headers["Auth"] = accessToken;

        return tokenInstance(originalRequest); // 기존 요청 재시도
      } catch (refreshError) {
        // 서버가 명시적으로 401/403을 응답한 경우에만 로그아웃 처리한다.
        // 배포 중 502/503/네트워크 오류에서는 기존 토큰을 유지한다.
        if (isAuthRejectionError(refreshError)) {
          notifyExpiredOnce();
          clearAuth();
        }

        (
          refreshError as AxiosError & { isRefreshError?: boolean }
        ).isRefreshError = true;
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export default tokenInstance;
