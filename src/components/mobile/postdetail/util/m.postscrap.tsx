import { useEffect, useState } from "react";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { useNavigate } from "react-router-dom";
import { Bookmark } from "lucide-react";
import styled from "styled-components";
import { useQueryClient } from "@tanstack/react-query";
import { ROUTES } from "@/constants/routes";
import { putScrap } from "@/apis/posts";
import useUserStore from "@/stores/useUserStore";
import axios, { AxiosError } from "axios";
import { trackEvent } from "@/utils/mixpanel";

interface PostScrapProps {
  id: number;
  scrap: number;
  isScrapedProp: boolean;
}

export default function PostScrap({
  id,
  scrap,
  isScrapedProp,
}: PostScrapProps) {
  const [scrapState, setScrapState] = useState(scrap);
  const [isScrapedState, setIsScrapedState] = useState(isScrapedProp);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);

  useEffect(() => {
    setScrapState(scrap);
    setIsScrapedState(isScrapedProp);
  }, [scrap, isScrapedProp]);

  const confirmLoginRedirect = async () => {
    if (isLoggedIn) {
      return true;
    }

    const shouldMoveLoginPage = await showConfirm(
      "로그인이 필요해요. 로그인 페이지로 이동할까요?",
      { confirmText: "이동" },
    );

    if (shouldMoveLoginPage) {
      navigate(ROUTES.LOGIN);
    }

    return false;
  };

  const handleScrap = async () => {
    if (!(await confirmLoginRedirect())) {
      return;
    }

    try {
      const response = await putScrap(id);
      if (response.data === 1) {
        trackEvent("[게시판] 게시글 스크랩 추가", { 게시글_id: id });
        setScrapState(scrapState + 1);
        setIsScrapedState(!isScrapedState);
      } else {
        trackEvent("[게시판] 게시글 스크랩 취소", { 게시글_id: id });
        setScrapState(scrapState - 1);
        setIsScrapedState(!isScrapedState);
      }
      // 게시글 리스트(마이페이지, 커뮤니티 목록 등)가 들고 있는 캐시된 scrap
      // 값은 이 컴포넌트의 로컬 state와 별개라 갱신되지 않는다. 리스트를
      // 다시 불러오도록 무효화한다.
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    } catch (error) {
      console.error("스크랩 여부 변경 실패", error);
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        switch (error.response.status) {
          case 404:
            void showAlert("존재하지 않는 회원 또는 게시글이에요.");
            break;
          default:
            void showAlert("스크랩 변경에 실패했어요.");
            break;
        }
      }
    }
  };

  return (
    <ScrapContainer onClick={handleScrap}>
      <Bookmark
        size={24}
        color={isScrapedState ? "var(--interactive-primary)" : "var(--gray-800)"}
        fill={isScrapedState ? "var(--interactive-primary)" : "none"}
      />
      <span>{scrapState}</span>
    </ScrapContainer>
  );
}

const ScrapContainer = styled.div`
  display: flex;
  gap: 4px;
  align-items: center;
  height: 44px;
  cursor: pointer;

  span {
    font-family: Pretendard, sans-serif;
    font-size: 14px;
    font-weight: 400;
    line-height: 1.6;
    color: var(--text-secondary);
  }
`;
