import { beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from "axios";

const refreshMock = vi.fn();
const showAlertMock = vi.fn(() => Promise.resolve());

vi.mock("../../stores/useDialogStore", () => ({
  showAlert: (...args: unknown[]) => showAlertMock(...args),
}));

const tokenState = {
  tokenInfo: {
    accessToken: "expired-access",
    accessTokenExpiredTime: "2026-01-01T00:00:00",
    refreshToken: "valid-refresh",
    refreshTokenExpiredTime: "2027-01-01T00:00:00",
  },
  setTokenInfo: (next: typeof tokenState.tokenInfo) => {
    tokenState.tokenInfo = { ...next };
  },
};

vi.mock("../members", () => ({
  refresh: () => refreshMock(),
}));

vi.mock("../../stores/useUserStore", () => ({
  default: {
    getState: () => tokenState,
    subscribe: () => () => {},
  },
}));

vi.mock("../../utils/mixpanel", () => ({
  resetMixpanel: vi.fn(),
}));

vi.mock("../../utils/safeStorage", () => ({
  safeLocalStorage: {
    getItem: (key: string) => localStorage.getItem(key),
    setItem: (key: string, value: string) => localStorage.setItem(key, value),
    removeItem: (key: string) => localStorage.removeItem(key),
  },
}));

const INITIAL_TOKEN = {
  accessToken: "expired-access",
  accessTokenExpiredTime: "2026-01-01T00:00:00",
  refreshToken: "valid-refresh",
  refreshTokenExpiredTime: "2027-01-01T00:00:00",
};

const makeAxiosError = (
  status: number | undefined,
  config: InternalAxiosRequestConfig,
) => {
  const response =
    status === undefined
      ? undefined
      : ({
          status,
          statusText: String(status),
          headers: {},
          config,
          data: { msg: "error" },
        } as AxiosResponse);
  return new AxiosError(
    status === undefined ? "Network Error" : `Request failed with status code ${status}`,
    status === undefined ? "ERR_NETWORK" : "ERR_BAD_RESPONSE",
    config,
    {},
    response,
  );
};

describe("tokenInstance 401 refresh error handling", () => {
  let storage: Map<string, string>;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    storage = new Map<string, string>();
    const localStorageMock = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, String(value));
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => {
        storage.clear();
      },
      key: (index: number) => Array.from(storage.keys())[index] ?? null,
      get length() {
        return storage.size;
      },
    };
    vi.stubGlobal("localStorage", localStorageMock);
    vi.stubGlobal("window", {
      localStorage: localStorageMock,
      location: { pathname: "/home", replace: vi.fn() },
    });
    localStorage.setItem("tokenInfo", JSON.stringify(INITIAL_TOKEN));
    tokenState.tokenInfo = { ...INITIAL_TOKEN };
  });

  it("401 응답 후 refresh가 성공하면 새 토큰으로 원래 요청을 재시도한다", async () => {
    const { default: tokenInstance } = await import("../tokenInstance");

    let callCount = 0;
    tokenInstance.defaults.adapter = async (config) => {
      callCount += 1;
      if (callCount === 1) {
        throw makeAxiosError(401, config);
      }
      expect(config.headers["Auth"]).toBe("new-access");
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: "ok" },
      };
    };

    refreshMock.mockResolvedValueOnce({
      data: {
        accessToken: "new-access",
        accessTokenExpiredTime: "2026-12-30T00:00:00",
        refreshToken: "new-refresh",
        refreshTokenExpiredTime: "2027-06-30T00:00:00",
      },
    });

    const res = await tokenInstance.get("/api/test");
    expect(res.data).toEqual({ data: "ok" });
    expect(callCount).toBe(2);
    expect(tokenState.tokenInfo.accessToken).toBe("new-access");
    expect(showAlertMock).not.toHaveBeenCalled();
  });

  it("401 응답 후 refresh가 401로 실패하면 토큰을 지우고 만료 alert을 1회 띄운다", async () => {
    const { default: tokenInstance } = await import("../tokenInstance");

    tokenInstance.defaults.adapter = async (config) => {
      throw makeAxiosError(401, config);
    };

    refreshMock.mockRejectedValueOnce(
      makeAxiosError(401, { headers: {} } as InternalAxiosRequestConfig),
    );

    await expect(tokenInstance.get("/api/test")).rejects.toThrow();
    expect(tokenState.tokenInfo.accessToken).toBe("");
    expect(tokenState.tokenInfo.refreshToken).toBe("");
    expect(localStorage.getItem("tokenInfo")).toBeNull();
    expect(showAlertMock).toHaveBeenCalledTimes(1);
  });

  it("401 응답 후 refresh가 502로 실패하면 토큰을 유지하고 alert을 띄우지 않는다", async () => {
    const { default: tokenInstance } = await import("../tokenInstance");

    tokenInstance.defaults.adapter = async (config) => {
      throw makeAxiosError(401, config);
    };

    refreshMock.mockRejectedValueOnce(
      makeAxiosError(502, { headers: {} } as InternalAxiosRequestConfig),
    );

    await expect(tokenInstance.get("/api/test")).rejects.toThrow();
    expect(tokenState.tokenInfo.accessToken).toBe("expired-access");
    expect(tokenState.tokenInfo.refreshToken).toBe("valid-refresh");
    expect(localStorage.getItem("tokenInfo")).not.toBeNull();
    expect(showAlertMock).not.toHaveBeenCalled();
  });

  it("401 응답 후 refresh가 네트워크 오류(response 없음)로 실패하면 토큰을 유지하고 alert을 띄우지 않는다", async () => {
    const { default: tokenInstance } = await import("../tokenInstance");

    tokenInstance.defaults.adapter = async (config) => {
      throw makeAxiosError(401, config);
    };

    refreshMock.mockRejectedValueOnce(
      makeAxiosError(undefined, { headers: {} } as InternalAxiosRequestConfig),
    );

    await expect(tokenInstance.get("/api/test")).rejects.toThrow();
    expect(tokenState.tokenInfo.accessToken).toBe("expired-access");
    expect(tokenState.tokenInfo.refreshToken).toBe("valid-refresh");
    expect(localStorage.getItem("tokenInfo")).not.toBeNull();
    expect(showAlertMock).not.toHaveBeenCalled();
  });
});
