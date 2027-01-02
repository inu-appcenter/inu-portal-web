import { useEffect, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getPostsByCategories } from "@/apis/posts";
import { CategoryPosts } from "@/types/posts";
import Box from "@/components/common/Box";
import Skeleton from "@/components/common/Skeleton";
import { ROUTES } from "@/constants/routes";
import {
  COMMUNITY_LAST_SEEN_KEY,
  COMMUNITY_SEEN_EVENT,
  getCommunityLastSeenMap,
  hasNewCategoryPost,
  markCategoryPostSeen,
} from "@/utils/communitySeenStorage";
import { trackEvent } from "@/utils/mixpanel";

export default function CommunityWidget() {
  const navigate = useNavigate();
  const [seenMap, setSeenMap] = useState<Record<string, number>>(() =>
    getCommunityLastSeenMap(),
  );

  useEffect(() => {
    const syncSeenMap = () => {
      setSeenMap(getCommunityLastSeenMap());
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === COMMUNITY_LAST_SEEN_KEY) {
        syncSeenMap();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncSeenMap();
      }
    };

    window.addEventListener(COMMUNITY_SEEN_EVENT, syncSeenMap);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", syncSeenMap);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener(COMMUNITY_SEEN_EVENT, syncSeenMap);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", syncSeenMap);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const { data: categoryPosts = [], isLoading } = useQuery({
    queryKey: ["posts", "community"],
    queryFn: async () => {
      const response = await getPostsByCategories(1);
      return (response.data || []) as CategoryPosts[];
    },
    staleTime: 1000 * 60 * 5,
  });

  return (
    <Box style={{ padding: 0 }}>
      <ListContainer>
        {isLoading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={`community-skeleton-${index}`} style={{ width: "100%" }}>
              <SkeletonRow>
                <Skeleton width={60} height={18} />
                <Skeleton width={10} height={14} />
                <Skeleton width="60%" height={18} />
              </SkeletonRow>
              {index < 3 && <ItemDivider />}
            </div>
          ))
        ) : categoryPosts.length === 0 ? (
          <EmptyContainer>
            <EmptyText>등록된 게시글이 없습니다.</EmptyText>
          </EmptyContainer>
        ) : (
          categoryPosts.map((item, index) => {
            const latestPost =
              item.posts && item.posts.length > 0 ? item.posts[0] : null;
            const hasNewPost = hasNewCategoryPost(
              latestPost,
              seenMap[item.category],
            );

            const handleClick = () => {
              trackEvent("[홈] 커뮤니티 위젯 카테고리 클릭", {
                카테고리: item.category,
                새글_여부: hasNewPost,
              });
              if (latestPost) {
                markCategoryPostSeen(item.category, latestPost.id);
              }
              navigate(`${ROUTES.BOARD.TIPS}?category=${encodeURIComponent(item.category)}`);
            };

            return (
              <div key={item.category} style={{ width: "100%" }}>
                <ItemRow onClick={handleClick}>
                  <CategoryName>{item.category}</CategoryName>
                  <Dash>-</Dash>
                  <PostTitle $hasPost={!!latestPost}>
                    {latestPost ? latestPost.title : "게시글이 없습니다."}
                  </PostTitle>
                  {hasNewPost && (
                    <NewPostDot role="status" aria-label="새 글 있음" />
                  )}
                </ItemRow>
                {index < categoryPosts.length - 1 && <ItemDivider />}
              </div>
            );
          })
        )}
      </ListContainer>
    </Box>
  );
}

// Styled Components
const ListContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const ItemRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  width: 100%;
  box-sizing: border-box;
  cursor: pointer;
  transition: background-color 0.15s ease-in-out;

  &:active {
    background-color: var(--bg-subtle);
  }
`;

const CategoryName = styled.span`
  color: var(--text-brand);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
`;

const Dash = styled.span`
  color: var(--text-tertiary);
  font-size: 13px;
  flex-shrink: 0;
`;

const PostTitle = styled.span<{ $hasPost: boolean }>`
  color: ${(props) =>
    props.$hasPost
      ? "var(--text-primary)"
      : "var(--text-tertiary)"};
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
  text-align: left;
`;

const NewPostDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--text-brand);
  flex-shrink: 0;
`;

const ItemDivider = styled.div`
  width: 100%;
  height: 1px;
  background-color: var(--border-default);
`;

const EmptyContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
  width: 100%;
  box-sizing: border-box;
`;

const EmptyText = styled.span`
  font-size: 14px;
  color: var(--text-tertiary);
`;

const SkeletonRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  width: 100%;
  box-sizing: border-box;
`;
