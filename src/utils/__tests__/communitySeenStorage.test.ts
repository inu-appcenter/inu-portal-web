import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  COMMUNITY_LAST_SEEN_KEY,
  COMMUNITY_SEEN_EVENT,
  NEW_COMMUNITY_POST_WINDOW_HOURS,
  getCommunityLastSeenMap,
  hasNewCategoryPost,
  markCategoryPostSeen,
  parseCommunityPostDate,
} from "../communitySeenStorage";

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

const memoryStorage = createMemoryStorage();
const dispatchEventSpy = vi.fn();

vi.stubGlobal("localStorage", memoryStorage);
vi.stubGlobal("window", {
  localStorage: memoryStorage,
  dispatchEvent: dispatchEventSpy,
});

const HOUR_MS = 60 * 60 * 1000;

describe("communitySeenStorage", () => {
  beforeEach(() => {
    memoryStorage.clear();
    dispatchEventSpy.mockClear();
  });

  describe("parseCommunityPostDate", () => {
    it("점 구분 포맷과 ISO 포맷을 파싱한다", () => {
      const dotTime = parseCommunityPostDate("2026.12.28 03:15:00");
      const isoTime = parseCommunityPostDate("2026-12-28T03:15:00");

      expect(dotTime).not.toBeNull();
      expect(dotTime).toBe(isoTime);
    });

    it("빈 값이나 잘못된 문자열은 null을 반환한다", () => {
      expect(parseCommunityPostDate(null)).toBeNull();
      expect(parseCommunityPostDate(undefined)).toBeNull();
      expect(parseCommunityPostDate("")).toBeNull();
      expect(parseCommunityPostDate("not-a-date")).toBeNull();
    });
  });

  describe("hasNewCategoryPost", () => {
    const now = new Date("2026-12-28T12:00:00").getTime();
    const toDateStr = (timestamp: number) => {
      const d = new Date(timestamp);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    };

    it("게시글이 없으면 false를 반환한다", () => {
      expect(hasNewCategoryPost(null, undefined, now)).toBe(false);
      expect(hasNewCategoryPost(undefined, undefined, now)).toBe(false);
    });

    it("최초 방문 시 24시간 이내 글은 true, 경계 이상 지난 글은 false를 반환한다", () => {
      const windowMs = NEW_COMMUNITY_POST_WINDOW_HOURS * HOUR_MS;

      expect(
        hasNewCategoryPost(
          { id: 10, createDate: toDateStr(now - windowMs + 60 * 1000) },
          undefined,
          now,
        ),
      ).toBe(true);

      expect(
        hasNewCategoryPost(
          { id: 10, createDate: toDateStr(now - windowMs) },
          undefined,
          now,
        ),
      ).toBe(false);

      expect(
        hasNewCategoryPost(
          { id: 10, createDate: toDateStr(now - windowMs - 1000) },
          undefined,
          now,
        ),
      ).toBe(false);
    });

    it("읽음 처리된 ID 이하의 글은 false, 더 큰 ID의 새 글은 true를 반환한다", () => {
      const recentDate = toDateStr(now - HOUR_MS);

      expect(
        hasNewCategoryPost({ id: 100, createDate: recentDate }, 100, now),
      ).toBe(false);

      // 최신 글 삭제 후 이전 글이 최상단으로 내려온 경우
      expect(
        hasNewCategoryPost({ id: 99, createDate: recentDate }, 100, now),
      ).toBe(false);

      // 확인 후 더 새로운 글이 올라온 경우
      expect(
        hasNewCategoryPost({ id: 101, createDate: recentDate }, 100, now),
      ).toBe(true);
    });
  });

  describe("getCommunityLastSeenMap & markCategoryPostSeen", () => {
    it("카테고리별로 마지막 확인 게시글 ID를 독립 저장한다", () => {
      markCategoryPostSeen("자유게시판", 10);
      markCategoryPostSeen("꿀팁", 25);

      expect(getCommunityLastSeenMap()).toEqual({
        자유게시판: 10,
        꿀팁: 25,
      });
      expect(dispatchEventSpy).toHaveBeenCalledTimes(2);
      expect(dispatchEventSpy.mock.calls[0][0].type).toBe(COMMUNITY_SEEN_EVENT);
    });

    it("더 작은 또는 같은 postId로는 덮어쓰지 않고 이벤트도 발행하지 않는다", () => {
      markCategoryPostSeen("자유게시판", 50);
      dispatchEventSpy.mockClear();

      markCategoryPostSeen("자유게시판", 50);
      markCategoryPostSeen("자유게시판", 30);

      expect(getCommunityLastSeenMap()).toEqual({ 자유게시판: 50 });
      expect(dispatchEventSpy).not.toHaveBeenCalled();
    });

    it("손상된 JSON 또는 비정상 값은 무시하고 안전하게 복구한다", () => {
      memoryStorage.setItem(COMMUNITY_LAST_SEEN_KEY, "{broken");
      expect(getCommunityLastSeenMap()).toEqual({});

      memoryStorage.setItem(
        COMMUNITY_LAST_SEEN_KEY,
        JSON.stringify({
          valid: 12,
          str: "abc",
          negative: -1,
          zero: 0,
          empty: null,
        }),
      );
      expect(getCommunityLastSeenMap()).toEqual({ valid: 12 });

      markCategoryPostSeen("자유게시판", 5);
      expect(getCommunityLastSeenMap()).toEqual({ valid: 12, 자유게시판: 5 });
    });
  });
});
