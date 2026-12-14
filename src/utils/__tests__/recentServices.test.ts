import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearRecentServices,
  getRecentServiceIds,
  MAX_RECENT_SERVICES,
  RECENT_SERVICES_STORAGE_KEY,
  recordRecentService,
} from "../recentServices";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe("recentServices", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  it("빈 스토리지에서는 빈 배열을 반환한다", () => {
    expect(getRecentServiceIds()).toEqual([]);
  });

  it("서비스를 기록하면 최신순으로 정렬되고 중복은 맨 앞으로 이동한다", () => {
    recordRecentService("library");
    recordRecentService("lms");
    recordRecentService("cafeteria");
    expect(getRecentServiceIds()).toEqual(["cafeteria", "lms", "library"]);

    recordRecentService("library");
    expect(getRecentServiceIds()).toEqual(["library", "cafeteria", "lms"]);
  });

  it(`최대 ${MAX_RECENT_SERVICES}개까지만 보관한다`, () => {
    ["a", "b", "c", "d", "e", "f"].forEach((id) => recordRecentService(id));
    expect(getRecentServiceIds()).toEqual(["f", "e", "d", "c", "b"]);
  });

  it("손상된 JSON이 저장되어 있어도 안전하게 빈 배열을 반환한다", () => {
    window.localStorage.setItem(RECENT_SERVICES_STORAGE_KEY, "{broken-json");
    expect(getRecentServiceIds()).toEqual([]);
  });

  it("clearRecentServices 호출 시 기록을 비운다", () => {
    recordRecentService("library");
    clearRecentServices();
    expect(getRecentServiceIds()).toEqual([]);
  });
});
