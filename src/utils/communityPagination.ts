import type { Post } from "@/types/posts";

export const COMMUNITY_MOBILE_PAGE_SIZE = 8;

function isValidPostRecord(item: unknown): item is Post {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as { id?: unknown };
  return typeof candidate.id === "number" && Number.isFinite(candidate.id);
}

/**
 * 모바일 게시글 목록 응답을 배열 형태로 정규화한다.
 * 배열 응답과 { contents: [...] } 래핑 응답을 모두 수용하고,
 * id가 유효한 숫자가 아닌 항목은 제외한다.
 */
export function normalizeMobilePostsResponse(rawData: unknown): Post[] {
  let candidateList: unknown[] = [];

  if (Array.isArray(rawData)) {
    candidateList = rawData;
  } else if (
    typeof rawData === "object" &&
    rawData !== null &&
    Array.isArray((rawData as { contents?: unknown }).contents)
  ) {
    candidateList = (rawData as { contents: unknown[] }).contents;
  }

  return candidateList.filter(isValidPostRecord);
}

/**
 * 마지막 페이지와 이전 페이지 이력을 바탕으로 다음 lastPostId 커서를 계산한다.
 * 페이지 크기가 8건 미만이면 마지막 페이지로 판단하고,
 * 동일 커서 반복이나 전체 중복 페이지가 감지되면 중단해 순환 호출을 막는다.
 */
export function getNextMobilePostsCursor(
  lastPage: readonly Post[] | undefined | null,
  allPages: ReadonlyArray<readonly Post[]> = [],
): number | undefined {
  if (!lastPage || lastPage.length < COMMUNITY_MOBILE_PAGE_SIZE) {
    return undefined;
  }

  const lastId = lastPage[lastPage.length - 1]?.id;
  if (typeof lastId !== "number" || !Number.isFinite(lastId)) {
    return undefined;
  }

  const previousPages = allPages.length > 1 ? allPages.slice(0, -1) : [];
  if (previousPages.length > 0) {
    const hasSameTailCursor = previousPages.some(
      (page) => page.length > 0 && page[page.length - 1]?.id === lastId,
    );
    if (hasSameTailCursor) {
      return undefined;
    }

    const seenIds = new Set<number>();
    for (const page of previousPages) {
      for (const post of page) {
        seenIds.add(post.id);
      }
    }
    if (lastPage.every((post) => seenIds.has(post.id))) {
      return undefined;
    }
  }

  return lastId;
}

/**
 * 여러 페이지를 원래 순서대로 합치면서 중복 게시글 id를 제거한다.
 */
export function flattenAndDedupePosts(
  pages: ReadonlyArray<readonly Post[]> | undefined,
): Post[] {
  if (!pages || pages.length === 0) {
    return [];
  }

  const seenIds = new Set<number>();
  const result: Post[] = [];

  for (const page of pages) {
    for (const post of page) {
      if (seenIds.has(post.id)) continue;
      seenIds.add(post.id);
      result.push(post);
    }
  }

  return result;
}

export interface NextPostsFetchCheckParams {
  isActive: boolean;
  inView: boolean;
  hasNextPage: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
}

/**
 * 비활성 슬라이드, 중복 요청, 추가 조회 실패 상태에서는 자동 호출을 막는다.
 */
export function shouldTriggerNextPostsFetch(
  params: NextPostsFetchCheckParams,
): boolean {
  return (
    params.isActive &&
    params.inView &&
    params.hasNextPage &&
    !params.isLoading &&
    !params.isFetching &&
    !params.isFetchingNextPage &&
    !params.isFetchNextPageError
  );
}

/**
 * 카테고리 목록 로딩 상태와 URL 쿼리를 고려해 현재 선택 카테고리를 결정한다.
 * 카테고리 목록이 비어 있고 쿼리도 없으면 null을 반환해 임의 카테고리 선행 조회를 막는다.
 */
export function resolveSelectedTipsCategory(params: {
  requestedCategory: string | null;
  categoryList: readonly string[];
}): string | null {
  const { requestedCategory, categoryList } = params;

  if (categoryList.length > 0) {
    if (requestedCategory && categoryList.includes(requestedCategory)) {
      return requestedCategory;
    }
    return categoryList[0];
  }

  const trimmed = requestedCategory?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}
