import type { Post } from "@/types/posts";
import { safeLocalStorage } from "@/utils/safeStorage";

export const COMMUNITY_LAST_SEEN_KEY = "community:lastSeenPostIds";

/** 같은 탭 안에서 커뮤니티 읽음 상태 변경을 구독하기 위한 커스텀 이벤트 */
export const COMMUNITY_SEEN_EVENT = "community-seen-change";

/** 저장된 기록이 없는 사용자에게 오래된 글을 새 글로 보여주지 않기 위한 기준(시간) */
export const NEW_COMMUNITY_POST_WINDOW_HOURS = 24;

const NEW_COMMUNITY_POST_WINDOW_MS =
  NEW_COMMUNITY_POST_WINDOW_HOURS * 60 * 60 * 1000;

/**
 * 게시글 createDate는 "2026.12.28 03:15:00" 또는 ISO 형태로 내려오므로
 * noticeSeenStorage와 동일하게 정규화해 타임스탬프로 변환한다.
 */
export const parseCommunityPostDate = (value?: string | null): number | null => {
  if (!value) return null;

  const normalized = value
    .trim()
    .replace(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/, "$1-$2-$3")
    .replace(" ", "T")
    .replace(/(\.\d{3})\d+/, "$1");

  const time = new Date(normalized).getTime();
  return Number.isNaN(time) ? null : time;
};

export const getCommunityLastSeenMap = (): Record<string, number> => {
  const stored = safeLocalStorage.getItem(COMMUNITY_LAST_SEEN_KEY);
  if (!stored) return {};

  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
};

/** 카테고리별 마지막으로 확인한 게시글 ID를 기록한다(뒤로 되돌리지는 않는다). */
export const markCategoryPostSeen = (category: string, postId: number): void => {
  if (!category || !Number.isFinite(postId) || postId <= 0) return;

  const map = getCommunityLastSeenMap();
  const prev = map[category];
  if (prev !== undefined && prev >= postId) return;

  map[category] = postId;
  safeLocalStorage.setItem(COMMUNITY_LAST_SEEN_KEY, JSON.stringify(map));

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(COMMUNITY_SEEN_EVENT));
  }
};

/**
 * 최근 NEW_COMMUNITY_POST_WINDOW_HOURS 이내에 작성되었고
 * 아직 확인하지 않은 새 글인지 판정한다.
 */
export const hasNewCategoryPost = (
  post: Pick<Post, "id" | "createDate"> | null | undefined,
  lastSeenPostId: number | undefined,
  now: number = Date.now(),
): boolean => {
  if (!post) return false;

  const postTime = parseCommunityPostDate(post.createDate);
  if (postTime === null) return false;
  if (postTime <= now - NEW_COMMUNITY_POST_WINDOW_MS) return false;
  if (lastSeenPostId !== undefined && post.id <= lastSeenPostId) return false;

  return true;
};
