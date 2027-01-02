import { useCallback, useEffect, useRef, useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import TipsCard from "@/components/mobile/tips/TipsCard";
import { deleteFoldersPosts, getFoldersPosts } from "@/apis/folders";
import { getMembersScraps } from "@/apis/members";
import { getSearchFolderScrap, getSearchScrap } from "@/apis/search";
import { putScrap } from "@/apis/posts";
import SaveSearchForm from "@/components/mobile/save/SaveSearchForm";
import { editButton } from "@/resources/assets/icons/save";
import FolderListDropDowns from "@/components/mobile/save/MobileFolderListDropDowns";
import DeleteConfirmModal from "@/components/mobile/save/DeleteConfirmModal";
import Trash from "@/resources/assets/illustrations/mobile-save/trash.svg";
import { Folder } from "@/types/folders";
import { Post } from "@/types/posts";
import axios, { AxiosError } from "axios";
import useAppStateStore from "@/stores/useAppStateStore";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import usePostModeration from "@/hooks/usePostModeration";

interface ScrapContentsProps {
  folders: Folder[];
  folder: Folder | null;
}

export default function ScrapContents({ folders, folder }: ScrapContentsProps) {
  const [posts, setPosts] = useState<(Post | { page: number })[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [query, setQuery] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [selectedPosts, setSelectedPosts] = useState<number[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [postToDelete, setPostToDelete] = useState<number | null>(null); // 삭제할 게시물 ID 상태 추가
  const { isAppUrl } = useAppStateStore();
  // 스크랩 목록도 남이 쓴 글이라 신고/차단/숨기기가 있어야 한다
  // (App Store 가이드라인 1.2 — UGC).
  const moderation = usePostModeration();

  // 데이터 가져오기 함수
  const fetchData = useCallback(
    async (pageToLoad: number, searchQuery = "") => {
      if (!folder) return;
      setLoading(true);
      try {
        let response;
        if (folder.id === 0) {
          // '전체' 폴더
          response = searchQuery
            ? await getSearchScrap(searchQuery, "date", pageToLoad)
            : await getMembersScraps("date", pageToLoad);
        } else {
          response = searchQuery
            ? await getSearchFolderScrap(
              searchQuery,
              "date",
              pageToLoad,
              folder.id,
            )
            : await getFoldersPosts(folder.id, "date", pageToLoad);
        }
        const newPosts = response.data.contents;
        setPosts((prev) =>
          pageToLoad === 1
            ? [{ page: pageToLoad }, ...newPosts]
            : [...prev, { page: pageToLoad }, ...newPosts],
        );
        setTotalPages(response.data.pages);
        setTotal(response.data.total);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
      setLoading(false);
    },
    [folder],
  );

  const fetchInitialData = useCallback(
    async (searchQuery = "") => {
      setIsEditing(false);
      setSelectedPosts([]);
      if (!folder) return;
      setLoading(true);
      try {
        let responsePage1;
        let responsePage2;

        if (folder.id === 0) {
          // '전체' 폴더
          responsePage1 = searchQuery
            ? await getSearchScrap(searchQuery, "date", 1)
            : await getMembersScraps("date", 1);
          responsePage2 = searchQuery
            ? await getSearchScrap(searchQuery, "date", 2)
            : await getMembersScraps("date", 2);
        } else {
          responsePage1 = searchQuery
            ? await getSearchFolderScrap(searchQuery, "date", 1, folder.id)
            : await getFoldersPosts(folder.id, "date", 1);
          responsePage2 = searchQuery
            ? await getSearchFolderScrap(searchQuery, "date", 2, folder.id)
            : await getFoldersPosts(folder.id, "date", 2);
        }
        const newPostsPage1 = responsePage1.data.contents;
        const newPostsPage2 = responsePage2.data.contents;
        setPosts([
          { page: 1 },
          ...newPostsPage1,
          { page: 2 },
          ...newPostsPage2,
        ]);
        setTotalPages(responsePage1.data.pages);
        setTotal(responsePage1.data.total);
      } catch (error) {
        console.error("Error fetching data:", error);
      }
      setLoading(false);
    },
    [folder],
  );

  // 데이터 더 가져오기 함수
  const loadMoreData = useCallback(async () => {
    if (page <= totalPages) {
      await fetchData(page, query);
      setPage((prev) => prev + 1);
    }
  }, [fetchData, page, totalPages, query]);

  useEffect(() => {
    if (folder) {
      setPage(3); // 초기 로드 시 두 페이지를 로드하기 때문에 페이지 번호를 3으로 설정합니다.
      fetchInitialData(query);
      if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
    }
  }, [folder, fetchInitialData, query]);

  // 스크롤 핸들러
  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      if (scrollTop + clientHeight >= scrollHeight - 5 && !loading) {
        loadMoreData();
      }
    }
  };

  useEffect(() => {
    const currentRef = containerRef.current;
    if (currentRef) {
      currentRef.addEventListener("scroll", handleScroll);
    }
    return () => {
      if (currentRef) {
        currentRef.removeEventListener("scroll", handleScroll);
      }
    };
  }, [handleScroll]);

  const handleEditToggle = () => {
    setIsEditing(!isEditing);
    setSelectedPosts([]);
    setIsDropdownVisible(false);
  };

  const handlePostSelect = (postId: number) => {
    setSelectedPosts((prev) =>
      prev.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...prev, postId],
    );
  };

  const handleShowDropDown = () => {
    if (selectedPosts.length === 0) {
      void showAlert("선택된 게시물이 없어요.");
      return;
    }
    setIsDropdownVisible(true);
  };

  const handleAddPosts = () => {
    setIsDropdownVisible(false);
    setIsEditing(false);
    setSelectedPosts([]);
  };

  const handleRemovePosts = () => {
    if (!folder) return;
    if (selectedPosts.length === 0) {
      void showAlert("선택된 게시물이 없어요.");
      return;
    }
    setShowConfirmModal(true);
  };

  // 다중 삭제
  const confirmRemovePosts = async () => {
    if (!folder) return;
    try {
      for (const postId of selectedPosts) {
        if (folder.id === 0) {
          await putScrap(postId);
        } else {
          await deleteFoldersPosts(folder.id, [postId]);
        }
      }
      fetchInitialData(query);
      setIsEditing(false);
      setSelectedPosts([]);
    } catch (error) {
      console.error("스크랩폴더에서 게시글 빼기 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        void showAlert("스크랩 폴더에서 게시글을 빼지 못했어요.");
      }
    }
    setShowConfirmModal(false);
  };

  const cancelRemovePosts = () => {
    setShowConfirmModal(false);
  };

  const handleDeleteButtonClick = (postId: number) => {
    setPostToDelete(postId);
    setShowConfirmModal(true);
  };

  // 단일 삭제
  const confirmDeletePost = async () => {
    if (!folder || postToDelete === null) return;
    try {
      if (folder.id === 0) {
        await putScrap(postToDelete);
      } else {
        await deleteFoldersPosts(folder.id, [postToDelete]);
      }
      fetchInitialData(query);
      setPostToDelete(null);
    } catch (error) {
      console.error("스크랩폴더에서 게시글 빼기 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        void showAlert("스크랩 폴더에서 게시글을 빼지 못했어요.");
      }
    }
    setShowConfirmModal(false);
  };

  // 페이지별로 그룹화된 데이터를 렌더링
  const renderPosts = () => {
    const groupedPosts: JSX.Element[] = [];
    let currentPage = 1;
    let pagePosts: (Post | { page: number })[] = [];

    // 신고/차단/숨김 처리한 글은 즉시 목록에서 사라진다. 페이지 구분자
    // ({ page })는 그대로 두고 게시글만 걸러낸다.
    const visible = posts.filter(
      (post) => "page" in post || moderation.filterHidden([post]).length > 0,
    );

    visible.forEach((post, index) => {
      if ("page" in post) {
        if (pagePosts.length > 0) {
          groupedPosts.push(
            <PageGroup key={`page-${currentPage}`}>
              <PageMarker>Page {currentPage}</PageMarker>
              <TipsCardWrapper $viewMode="list">
                {pagePosts.map((p, i) => (
                  <PostWrapper
                    key={`post-${index}-${i}`}
                    onClick={() => handlePostSelect(Number((p as Post).id))}
                  >
                    {isEditing && (
                      <CheckBox
                        checked={selectedPosts.includes(Number((p as Post).id))}
                      />
                    )}
                    <TipsCard
                      post={p as Post}
                      docType="TIPS"
                      viewMode="list"
                      isEditing={isEditing}
                      moderationMenu={moderation.renderMenu(p as Post)}
                    />
                    <DeleteButton
                      onClick={() =>
                        handleDeleteButtonClick(Number((p as Post).id))
                      }
                    >
                      <img src={Trash} />
                    </DeleteButton>
                  </PostWrapper>
                ))}
              </TipsCardWrapper>
            </PageGroup>,
          );
          pagePosts = [];
        }
        currentPage = post.page;
      } else {
        pagePosts.push(post);
      }
    });

    if (pagePosts.length > 0) {
      groupedPosts.push(
        <PageGroup key={`page-${currentPage}`}>
          <PageMarker>Page {currentPage}</PageMarker>
          <TipsCardWrapper $viewMode="list">
            {pagePosts.map((p, i) => (
              <PostWrapper
                key={`post-${currentPage}-${i}`}
                onClick={() => handlePostSelect(Number((p as Post).id))}
              >
                {isEditing && (
                  <CheckBox
                    checked={selectedPosts.includes(Number((p as Post).id))}
                  />
                )}
                <TipsCard
                  post={p as Post}
                  docType="TIPS"
                  viewMode="list"
                  isEditing={isEditing}
                  moderationMenu={moderation.renderMenu(p as Post)}
                />
                <DeleteButton
                  onClick={() =>
                    handleDeleteButtonClick(Number((p as Post).id))
                  }
                >
                  <img src={Trash} />
                </DeleteButton>
              </PostWrapper>
            ))}
          </TipsCardWrapper>
        </PageGroup>,
      );
    }

    return groupedPosts;
  };

  const handleSearch = (searchQuery: string) => {
    setQuery(searchQuery);
    setPage(3); // 초기 로드 시 두 페이지를 로드하기 때문에 페이지 번호를 3으로 설정합니다.
    fetchInitialData(searchQuery);
  };

  const handleResetSearch = () => {
    setQuery("");
    setPage(3); // 초기 로드 시 두 페이지를 로드하기 때문에 페이지 번호를 3으로 설정합니다.
    fetchInitialData();
  };

  return (
    <ScrapContentsContainerWrapper>
      <SaveSearchForm onSearch={handleSearch} />
      <ScrapHeader>
        <div className="AllScrapsWrapper">
          <div className="AllScraps">All Scraps</div>
          <div className="total">{total}</div>
        </div>
        {query && (
          <ResetButton onClick={handleResetSearch}>검색 초기화 ↺</ResetButton>
        )}
        {isEditing ? (
          <EditingButtons>
            <Button onClick={handleShowDropDown}>담기</Button>
            <Button onClick={handleRemovePosts}>삭제</Button>
            <Button onClick={() => setIsEditing(false)}>취소</Button>
          </EditingButtons>
        ) : (
          <div className="editWrapper" onClick={handleEditToggle}>
            <img src={editButton} />
            <div className="edit">편집</div>
          </div>
        )}
      </ScrapHeader>
      <Wrapper>
        <ScrapContentsWrapper ref={containerRef} $isAppUrl={isAppUrl}>
          {isDropdownVisible && (
            <DropdownWrapper>
              <FolderListDropDowns
                folders={folders}
                postIds={selectedPosts}
                handleAddPosts={() => handleAddPosts()}
                onClose={() => setIsDropdownVisible(false)}
              />
            </DropdownWrapper>
          )}
          {renderPosts()}
          {loading && <Loader>로딩 중...</Loader>}
          {!loading && page > totalPages && (
            <EndMarker>모든 스크랩을 불러왔습니다.</EndMarker>
          )}
        </ScrapContentsWrapper>
      </Wrapper>
      {showConfirmModal && (
        <DeleteConfirmModal
          onConfirm={
            postToDelete === null ? confirmRemovePosts : confirmDeletePost
          } // postToDelete가 null이면 다중 삭제, 아니면 단일 삭제
          onCancel={cancelRemovePosts}
        />
      )}
      {moderation.modals}
    </ScrapContentsContainerWrapper>
  );
}

const ScrapContentsContainerWrapper = styled.div`
  height: 100%;
  width: calc(100% - 32px);
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media ${DESKTOP_MEDIA} {
    width: 100%;
  }
`;

const ScrapHeader = styled.div`
  font-size: 15px;
  font-weight: 600;
  display: flex;
  height: 16px;
  width: calc(100% - 16px);
  padding-right: 16px;
  align-items: center;
  justify-content: space-between;

  .AllScrapsWrapper {
    display: flex;
    align-items: center;
    height: 16px;
    gap: 8px;

    .AllScraps {
      color: var(--text-tertiary);
    }

    .total {
      color: var(--text-brand);
    }
  }

  .editWrapper {
    display: flex;
    align-items: center;
    height: 16px;
    gap: 10px;

    .edit {
      font-size: 14px;
      font-weight: 400;
      color: var(--text-brand);
    }
  }
`;

const ResetButton = styled.div`
  font-size: 12px;
  color: var(--text-brand);
`;

const Wrapper = styled.div`
  position: relative;
  left: -16px;
  display: flex;
  width: 100svw;
  height: 100%;

  @media ${DESKTOP_MEDIA} {
    left: 0;
    width: 100%;
  }
`;

const ScrapContentsWrapper = styled.div<{
  $isAppUrl: string;
}>`
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: ${({ $isAppUrl }) =>
    $isAppUrl === "/m"
      ? " calc(100svh - 72px - 64px - 16px - 32px - 42px - 49px - 16px)" // 100% 로 하면 안먹혀서 header, nav, gap, ScrapFolders, SearchForm, ScrapHeader 크기 직접 빼주기
      : " calc(100svh - 64px - 16px - 32px - 42px - 49px - 16px)" // isAppUrl이 "/app" 이면 nav는 없음
  };
  overflow-y: auto;
  position: relative;

  @media ${DESKTOP_MEDIA} {
    height: auto;
    max-height: calc(100vh - 280px);
  }
`;

const PageGroup = styled.div`
  margin-bottom: 16px;
`;

const TipsCardWrapper = styled.div<{ $viewMode: "grid" | "list" }>`
  display: ${({ $viewMode }) => ($viewMode === "grid" ? "grid" : "flex")};
  flex-direction: ${({ $viewMode }) =>
    $viewMode === "list" ? "column" : "unset"};
  gap: 8px;
  width: 100%;
  grid-template-columns: ${({ $viewMode }) =>
    $viewMode === "grid" ? "repeat(2, 1fr)" : "unset"};
`;

const PostWrapper = styled.div`
  position: relative;
  width: calc(100% - 32px);
  padding-left: 16px;
  display: flex;
  flex-direction: row;
  overflow-x: scroll;

  @media ${DESKTOP_MEDIA} {
    width: 100%;
    padding-left: 0;
  }
  /* 스크롤바 숨기기 */
  scrollbar-width: none; // Firefox용
  -ms-overflow-style: none; // IE 및 Edge용

  &::-webkit-scrollbar {
    display: none; // WebKit 기반 브라우저(Chrome, Safari)용
  }
`;

const CheckBox = styled.div<{ checked: boolean }>`
  position: absolute;
  top: 8px;
  right: calc(5% + 4px);
  width: 16px;
  height: 16px;
  border: 1px solid var(--border-brand);
  border-radius: 50%;
  background-color: var(--bg-base);
  z-index: 1;

  ${({ checked }) =>
    checked &&
    `
      &::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background-color: var(--interactive-primary);
      }
    `}
`;

const Loader = styled.div`
  width: 100%;
  padding: 4px 0;
  text-align: center;
  font-weight: bold;
`;

const PageMarker = styled.div`
  display: none; // 개발용
  width: 100%;
  text-align: center;
  font-weight: bold;
  padding: 4px 0;
`;

const EndMarker = styled.div`
  width: 100%;
  text-align: center;
  font-weight: bold;
  padding: 4px 0;
`;

const EditingButtons = styled.div`
  display: flex;
  gap: 12px;
`;

const Button = styled.div`
  color: var(--text-brand);
  font-size: 14px;
  font-weight: 400;
`;

const DropdownWrapper = styled.div`
  position: absolute;
  top: -30px;
  right: calc(207px + 4%);
  z-index: 1000;
`;

const DeleteButton = styled.div`
  position: absolute;
  top: 0;
  right: -30px;
  width: 51px;
  height: 97px;
  border-radius: 10px;
  background: linear-gradient(148.85deg, var(--blue-150) 10.65%, var(--blue-200) 89.35%);
  border: 1px solid var(--blue-300);
  z-index: 10;
  transform: translateX(50%);

  display: flex;
  align-items: center;
  justify-content: center;
`;
