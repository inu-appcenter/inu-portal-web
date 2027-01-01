import styled from "styled-components";
import { useHeader } from "@/context/HeaderContext";
import CategorySelectorNew from "@/components/mobile/common/CategorySelectorNew";
import { Fragment, useEffect, useMemo, useState } from "react";
import Box from "@/components/common/Box";
import { getTipsCategories } from "@/apis/categories";
import { getPostsMobile } from "@/apis/posts";
import Divider from "@/components/common/Divider";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import PostItem from "@/components/mobile/notice/PostItem";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  DESKTOP_CONTENT_MAX_WIDTH,
  DESKTOP_MEDIA,
} from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";
import MobileWriteButton from "@/components/mobile/tips/MobileWriteButton";
import SwipeChevronGuides from "@/components/mobile/common/SwipeChevronGuides";
import { Swiper, SwiperSlide } from "swiper/react";
import { Swiper as SwiperClass } from "swiper";
import "swiper/css";
import { resetScrollToTop } from "@/utils/scroll";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useInView } from "react-intersection-observer";
import usePostModeration from "@/hooks/usePostModeration";
import { useSwiperAutoHeight } from "@/hooks/useSwiperAutoHeight";
import { markCategoryPostSeen } from "@/utils/communitySeenStorage";
import {
  flattenAndDedupePosts,
  getNextMobilePostsCursor,
  normalizeMobilePostsResponse,
  resolveSelectedTipsCategory,
  shouldTriggerNextPostsFetch,
} from "@/utils/communityPagination";

const PostListSkeleton = ({ keyPrefix }: { keyPrefix: string }) => (
  <Box style={{ border: 0, borderRadius: 0, background: "transparent" }}>
    {Array.from({ length: 6 }).map((_, index) => (
      <Fragment key={`post-skeleton-${keyPrefix}-${index}`}>
        <PostItem isLoading />
        {index < 5 && <Divider margin="0" />}
      </Fragment>
    ))}
  </Box>
);

interface CategoryPostListProps {
  category: string;
  isActive: boolean;
}

const CategoryPostList = ({ category, isActive }: CategoryPostListProps) => {
  const navigate = useNavigate();
  // App Store 가이드라인 1.2(UGC) — 커뮤니티 피드에서 신고/작성자 차단/즉시 숨김.
  const moderation = usePostModeration();
  const { filterHidden } = moderation;
  // 가로 스와이퍼 인접 슬라이드와 교차하지 않도록 좌우 마진은 0px로 제한한다.
  const { ref: loadMoreRef, inView } = useInView({
    rootMargin: "0px 0px 240px 0px",
    skip: !isActive,
  });

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
    isError,
    isFetchNextPageError,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["posts", "mobile", category],
    queryFn: async ({ pageParam }) => {
      const response = await getPostsMobile(pageParam, category);
      return normalizeMobilePostsResponse(response?.data);
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage, allPages) =>
      getNextMobilePostsCursor(lastPage, allPages),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
  });

  const posts = useMemo(() => {
    // 신고/차단/숨김 처리한 글은 서버 검토를 기다리지 않고 피드에서 바로 뺀다.
    return filterHidden(flattenAndDedupePosts(data?.pages));
  }, [data?.pages, filterHidden]);

  useEffect(() => {
    if (
      shouldTriggerNextPostsFetch({
        isActive,
        inView,
        hasNextPage: Boolean(hasNextPage),
        isLoading,
        isFetching,
        isFetchingNextPage,
        isFetchNextPageError,
      })
    ) {
      void fetchNextPage();
    }
  }, [
    fetchNextPage,
    hasNextPage,
    inView,
    isActive,
    isFetchNextPageError,
    isFetching,
    isFetchingNextPage,
    isLoading,
  ]);

  useEffect(() => {
    if (!isActive || posts.length === 0) return;
    markCategoryPostSeen(category, posts[0].id);
  }, [category, isActive, posts]);

  return (
    <ListContainer>
      {isLoading && posts.length === 0 ? (
        <PostListSkeleton keyPrefix={category} />
      ) : isError && !isFetchNextPageError && posts.length === 0 ? (
        <StateBlock>
          <StateMessage>게시글을 불러오지 못했어요.</StateMessage>
          <RetryButton type="button" onClick={() => void refetch()}>
            다시 시도
          </RetryButton>
        </StateBlock>
      ) : posts.length === 0 && isFetchNextPageError ? (
        <StateBlock>
          <StateMessage>다음 게시글을 불러오지 못했어요.</StateMessage>
          <RetryButton type="button" onClick={() => void fetchNextPage()}>
            다시 시도
          </RetryButton>
        </StateBlock>
      ) : posts.length === 0 && Boolean(hasNextPage) ? (
        <>
          <PostListSkeleton keyPrefix={category} />
          <LoadMoreSentinel ref={loadMoreRef} aria-hidden="true" />
        </>
      ) : posts.length === 0 ? (
        <EmptyState>해당 카테고리의 게시글이 없습니다.</EmptyState>
      ) : (
        <>
          <Box style={{ border: 0, borderRadius: 0, background: "transparent" }}>
            {posts.map((post, index) => (
              <Fragment key={post.id}>
                <PostItem
                  id={post.id}
                  title={post.title}
                  content={post.content}
                  date={post.createDate}
                  writer={post.writer}
                  like={post.like}
                  scrap={post.scrap}
                  replyCount={post.replyCount}
                  imageCount={post.imageCount}
                  imageUrl={post.imageUrl}
                  menuSlot={moderation.renderMenu(post)}
                  onClick={() => {
                    mixpanelTrack.tipViewed(category, post.title);
                    navigate(ROUTES.BOARD.TIPS_DETAIL(post.id));
                  }}
                />
                {index < posts.length - 1 && <Divider margin="0" />}
              </Fragment>
            ))}
          </Box>
          {isFetchNextPageError ? (
            <StateBlock>
              <StateMessage>다음 게시글을 불러오지 못했어요.</StateMessage>
              <RetryButton type="button" onClick={() => void fetchNextPage()}>
                다시 시도
              </RetryButton>
            </StateBlock>
          ) : hasNextPage ? (
            <>
              {isFetchingNextPage && (
                <Box style={{ border: 0, borderRadius: 0, background: "transparent" }}>
                  <Divider margin="0" />
                  <PostItem isLoading />
                </Box>
              )}
              <LoadMoreSentinel ref={loadMoreRef} aria-hidden="true" />
            </>
          ) : (
            <LoadingText>더 이상 게시물이 없습니다.</LoadingText>
          )}
        </>
      )}
      {moderation.modals}
    </ListContainer>
  );
};

const MobileTipsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const requestedCategory = params.get("category");

  const [swiperRef, setSwiperRef] = useState<SwiperClass | null>(null);
  const [hasSwiped, setHasSwiped] = useState(() => {
    return localStorage.getItem("has_swiped_tips") === "true";
  });

  const {
    data: categoryResData,
    isLoading: isCategoryLoading,
    isError: isCategoryError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["categories", "tips"],
    queryFn: async () => {
      const res = await getTipsCategories();
      return (res.data || []) as string[];
    },
    staleTime: 1000 * 60 * 30,
  });

  const categoryList = useMemo(() => categoryResData ?? [], [categoryResData]);

  useSwiperAutoHeight(swiperRef, categoryList.length);

  const selectedCategory = useMemo(
    () =>
      resolveSelectedTipsCategory({
        requestedCategory,
        categoryList,
      }),
    [categoryList, requestedCategory],
  );

  const currentIndex = useMemo(() => {
    if (!selectedCategory) return 0;
    const idx = categoryList.indexOf(selectedCategory);
    return idx === -1 ? 0 : idx;
  }, [categoryList, selectedCategory]);

  useEffect(() => {
    if (categoryList.length === 0 || !selectedCategory) return;
    if (requestedCategory === selectedCategory) return;

    const nextParams = new URLSearchParams(location.search);
    nextParams.set("category", selectedCategory);
    navigate(`${location.pathname}?${nextParams.toString()}`, { replace: true });
  }, [categoryList.length, location.pathname, location.search, navigate, requestedCategory, selectedCategory]);

  useEffect(() => {
    if (swiperRef && swiperRef.activeIndex !== currentIndex) {
      swiperRef.slideTo(currentIndex);
    }
  }, [currentIndex, swiperRef]);

  useEffect(() => {
    if (!swiperRef || swiperRef.destroyed) return;

    const raf = requestAnimationFrame(() => {
      if (!swiperRef.destroyed) {
        swiperRef.update();
        swiperRef.updateAutoHeight(0);
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [selectedCategory, swiperRef]);

  const handleSlideChange = (s: SwiperClass) => {
    const nextCategory = categoryList[s.activeIndex];

    if (!hasSwiped) {
      setHasSwiped(true);
      localStorage.setItem("has_swiped_tips", "true");
    }

    if (nextCategory && nextCategory !== selectedCategory) {
      window.scrollTo(0, 0);
      resetScrollToTop();
      const nextParams = new URLSearchParams(location.search);
      nextParams.set("category", nextCategory);
      navigate(`${location.pathname}?${nextParams.toString()}`, { replace: true });
    }
  };

  const subHeader = useMemo(
    () => (
      <CategorySelectorNew
        categories={categoryList}
        selectedCategory={selectedCategory ?? undefined}
        onSelectCategory={(nextCategory) => {
          if (nextCategory !== selectedCategory) {
            window.scrollTo(0, 0);
            resetScrollToTop();
          }
        }}
      />
    ),
    [categoryList, selectedCategory],
  );

  useHeader({
    title: "커뮤니티",
    hasback: true,
    showSearch: true,
    searchPath: `${ROUTES.UNIFIED_SEARCH}?tab=POST`,
    subHeader,
    floatingSubHeader: true,
  });

  return (
    <MobileTipsPageWrapper>
      {categoryList.length > 0 ? (
        <Swiper
          onSwiper={setSwiperRef}
          initialSlide={currentIndex}
          onSlideChange={handleSlideChange}
          speed={320}
          autoHeight={true}
          observer={true}
          observeParents={true}
          style={{ width: "100%" }}
        >
          {categoryList.map((category) => (
            <SwiperSlide key={category} style={{ height: "auto" }}>
              <CategoryPostList
                category={category}
                isActive={selectedCategory === category}
              />
            </SwiperSlide>
          ))}
        </Swiper>
      ) : selectedCategory !== null ? (
        <CategoryPostList category={selectedCategory} isActive />
      ) : isCategoryLoading ? (
        <ListContainer>
          <PostListSkeleton keyPrefix="categories" />
        </ListContainer>
      ) : isCategoryError ? (
        <ListContainer>
          <StateBlock>
            <StateMessage>카테고리 목록을 불러오지 못했어요.</StateMessage>
            <RetryButton type="button" onClick={() => void refetchCategories()}>
              다시 시도
            </RetryButton>
          </StateBlock>
        </ListContainer>
      ) : (
        <ListContainer>
          <EmptyState>등록된 게시판 카테고리가 없습니다.</EmptyState>
        </ListContainer>
      )}
      <SwipeChevronGuides
        hasSwiped={hasSwiped}
        currentIndex={currentIndex}
        totalSlides={categoryList.length}
      />
      <MobileWriteButton category={selectedCategory ?? undefined} />
    </MobileTipsPageWrapper>
  );
};

export default MobileTipsPage;

const MobileTipsPageWrapper = styled.div`
  width: 100%;
  position: relative;

  .swiper-autoheight {
    transition: height 0ms !important;
  }

  @media ${DESKTOP_MEDIA} {
    width: min(100%, ${DESKTOP_CONTENT_MAX_WIDTH});
    margin: 0 auto;
  }
`;

const ListContainer = styled.div`
  width: 100%;
  padding: 0 0 calc(96px + ${SAFE_AREA.BOTTOM});
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    padding: 0 0 120px;
  }
`;

const EmptyState = styled.div`
  font-size: 14px;
  color: var(--text-disabled);
  text-align: center;
  padding: 40px 20px;
`;

const LoadingText = styled.h4`
  text-align: center;
  padding: 20px 0;
  color: var(--text-tertiary);
  font-size: 14px;
`;

const LoadMoreSentinel = styled.div`
  width: 100%;
  height: 20px;
`;

const StateBlock = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 20px;
  text-align: center;
`;

const StateMessage = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--text-secondary);
`;

const RetryButton = styled.button`
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
