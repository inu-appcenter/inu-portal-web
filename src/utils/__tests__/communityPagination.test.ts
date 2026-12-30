import { describe, expect, it } from "vitest";
import type { Post } from "@/types/posts";
import {
  COMMUNITY_MOBILE_PAGE_SIZE,
  flattenAndDedupePosts,
  getNextMobilePostsCursor,
  normalizeMobilePostsResponse,
  resolveSelectedTipsCategory,
  shouldTriggerNextPostsFetch,
  type NextPostsFetchCheckParams,
} from "../communityPagination";

function makePost(id: number): Post {
  return {
    id,
    title: `게시글 ${id}`,
    category: "자유게시판",
    writer: "작성자",
    memberId: 1,
    content: `내용 ${id}`,
    like: 0,
    scrap: 0,
    replyCount: 0,
    imageCount: 0,
    imageUrl: null,
    createDate: "2026-12-30T10:00:00",
    modifiedDate: "2026-12-30T10:00:00",
  };
}

function makePage(ids: number[]): Post[] {
  return ids.map((id) => makePost(id));
}

function makeFetchParams(
  overrides: Partial<NextPostsFetchCheckParams> = {},
): NextPostsFetchCheckParams {
  return {
    isActive: true,
    inView: true,
    hasNextPage: true,
    isLoading: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    ...overrides,
  };
}

describe("communityPagination", () => {
  describe("normalizeMobilePostsResponse", () => {
    it("배열 응답을 그대로 정규화한다", () => {
      const posts = makePage([10, 9]);
      expect(normalizeMobilePostsResponse(posts)).toEqual(posts);
    });

    it("contents 필드로 감싼 응답도 수용한다", () => {
      const posts = makePage([20, 19]);
      expect(normalizeMobilePostsResponse({ contents: posts })).toEqual(posts);
    });

    it("null, undefined, 비정상 객체와 유효하지 않은 id 항목을 걸러낸다", () => {
      expect(normalizeMobilePostsResponse(null)).toEqual([]);
      expect(normalizeMobilePostsResponse(undefined)).toEqual([]);
      expect(normalizeMobilePostsResponse("invalid")).toEqual([]);
      expect(normalizeMobilePostsResponse({ data: [] })).toEqual([]);

      const validPost = makePost(7);
      const mixed = [
        validPost,
        null,
        { title: "id 없음" },
        { id: "7", title: "문자열 id" },
        { id: Number.NaN, title: "NaN id" },
        { id: Number.POSITIVE_INFINITY, title: "Infinity id" },
      ];
      expect(normalizeMobilePostsResponse(mixed)).toEqual([validPost]);
    });
  });

  describe("getNextMobilePostsCursor", () => {
    it("8건이 반환되면 마지막 게시글 id를 커서로 반환한다", () => {
      const page1 = makePage([108, 107, 106, 105, 104, 103, 102, 101]);
      expect(page1).toHaveLength(COMMUNITY_MOBILE_PAGE_SIZE);
      expect(getNextMobilePostsCursor(page1, [page1])).toBe(101);
    });

    it("8건 미만(0건, 1건, 7건)이면 undefined를 반환한다", () => {
      expect(getNextMobilePostsCursor([], [[]])).toBeUndefined();
      expect(getNextMobilePostsCursor(makePage([1]), [makePage([1])])).toBeUndefined();
      expect(
        getNextMobilePostsCursor(
          makePage([7, 6, 5, 4, 3, 2, 1]),
          [makePage([7, 6, 5, 4, 3, 2, 1])],
        ),
      ).toBeUndefined();
      expect(getNextMobilePostsCursor(null)).toBeUndefined();
      expect(getNextMobilePostsCursor(undefined)).toBeUndefined();
    });

    it("이전 페이지와 마지막 id 커서가 같으면 순환 조회를 멈춘다", () => {
      const page1 = makePage([20, 19, 18, 17, 16, 15, 14, 13]);
      const page2 = makePage([30, 29, 28, 27, 26, 25, 24, 13]);
      expect(getNextMobilePostsCursor(page2, [page1, page2])).toBeUndefined();
    });

    it("마지막 페이지 항목이 모두 이전 페이지에 이미 포함된 id면 중단한다", () => {
      const page1 = makePage([20, 19, 18, 17, 16, 15, 14, 13]);
      const page2 = makePage([13, 14, 15, 16, 17, 18, 19, 20]);
      expect(getNextMobilePostsCursor(page2, [page1, page2])).toBeUndefined();
    });

    it("이전 페이지와 겹치지 않는 새 항목이 포함된 8건 페이지면 마지막 id를 반환한다", () => {
      const page1 = makePage([20, 19, 18, 17, 16, 15, 14, 13]);
      const page2 = makePage([13, 12, 11, 10, 9, 8, 7, 6]);
      expect(getNextMobilePostsCursor(page2, [page1, page2])).toBe(6);
    });
  });

  describe("flattenAndDedupePosts", () => {
    it("여러 페이지를 순서대로 합치면서 중복 id를 제거한다", () => {
      const page1 = makePage([10, 9, 8]);
      const page2 = makePage([8, 7, 6]);
      const page3 = makePage([6, 5]);
      const flattened = flattenAndDedupePosts([page1, page2, page3]);
      expect(flattened.map((post) => post.id)).toEqual([10, 9, 8, 7, 6, 5]);
    });

    it("빈 입력이나 undefined면 빈 배열을 반환한다", () => {
      expect(flattenAndDedupePosts(undefined)).toEqual([]);
      expect(flattenAndDedupePosts([])).toEqual([]);
    });
  });

  describe("shouldTriggerNextPostsFetch", () => {
    it("활성 슬라이드에서 센티넬이 보이고 추가 페이지가 있으며 유휴 상태면 true를 반환한다", () => {
      expect(shouldTriggerNextPostsFetch(makeFetchParams())).toBe(true);
    });

    it("조건 중 하나라도 충족하지 않으면 false를 반환한다", () => {
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ isActive: false }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ inView: false }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ hasNextPage: false }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ isLoading: true }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ isFetching: true }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ isFetchingNextPage: true }))).toBe(false);
      expect(shouldTriggerNextPostsFetch(makeFetchParams({ isFetchNextPageError: true }))).toBe(false);
    });
  });

  describe("resolveSelectedTipsCategory", () => {
    it("카테고리 목록 로딩 전 쿼리가 없으면 null을 반환한다", () => {
      expect(
        resolveSelectedTipsCategory({ requestedCategory: null, categoryList: [] }),
      ).toBeNull();
      expect(
        resolveSelectedTipsCategory({ requestedCategory: "   ", categoryList: [] }),
      ).toBeNull();
    });

    it("카테고리 목록 로딩 전 쿼리가 지정되면 공백 제거 후 해당 카테고리를 반환한다", () => {
      expect(
        resolveSelectedTipsCategory({ requestedCategory: "질문", categoryList: [] }),
      ).toBe("질문");
      expect(
        resolveSelectedTipsCategory({ requestedCategory: " 정보 ", categoryList: [] }),
      ).toBe("정보");
    });

    it("카테고리 목록이 로드되면 유효한 쿼리는 유지하고 무효한 쿼리는 첫 카테고리로 대체한다", () => {
      const categoryList = ["자유게시판", "질문", "정보"];
      expect(
        resolveSelectedTipsCategory({ requestedCategory: "질문", categoryList }),
      ).toBe("질문");
      expect(
        resolveSelectedTipsCategory({ requestedCategory: "없는게시판", categoryList }),
      ).toBe("자유게시판");
      expect(
        resolveSelectedTipsCategory({ requestedCategory: null, categoryList }),
      ).toBe("자유게시판");
    });
  });
});
