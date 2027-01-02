import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Pencil } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { SAFE_AREA } from "@/styles/safeArea";
import {
  MAIN_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import LoginModal from "@/components/desktop/common/LoginModal";
import PrimaryFloatingButton from "@/components/common/PrimaryFloatingButton";
import useUserStore from "@/stores/useUserStore";
import { trackEvent } from "@/utils/mixpanel";

interface FloatingWriteButtonProps {
  category?: string;
}

export default function FloatingWriteButton({
  category,
}: FloatingWriteButtonProps) {
  const [isOpenModal, setIsOpenModal] = useState(false);
  const [isTop, setIsTop] = useState(true);
  const { tokenInfo } = useUserStore();
  const navigate = useNavigate();

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setIsTop(window.scrollY === 0);
        ticking = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const handleClick = () => {
    const isLoggedIn = Boolean(tokenInfo.accessToken);
    trackEvent("[게시판] 글쓰기 버튼 클릭", {
      카테고리: category || "전체",
      로그인_여부: isLoggedIn,
    });
    if (isLoggedIn) {
      const targetUrl = category
        ? `${ROUTES.BOARD.TIPS_WRITE}?category=${encodeURIComponent(category)}`
        : ROUTES.BOARD.TIPS_WRITE;
      navigate(targetUrl);
    } else {
      setIsOpenModal(true);
    }
  };

  const buttonContent = (
    <>
      <WriteButtonPositioner>
        <PrimaryFloatingButton
          icon={<Pencil size={18} color="white" />}
          label="글쓰기"
          expanded={isTop}
          onClick={handleClick}
        />
      </WriteButtonPositioner>
      {isOpenModal && (
        <LoginModal
          openModal={() => setIsOpenModal(true)}
          closeModal={() => setIsOpenModal(false)}
        />
      )}
    </>
  );

  return createPortal(buttonContent, document.body);
}

const WriteButtonPositioner = styled.div`
  position: fixed;
  bottom: calc(30px + ${SAFE_AREA.BOTTOM});
  right: 16px;
  z-index: 9999;

  @media ${TABLET_MEDIA} {
    right: max(
      ${MAIN_PAGE_GUTTER},
      calc((100vw - ${SUB_READING_MAX_WIDTH}) / 2 + ${MAIN_PAGE_GUTTER})
    );
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    bottom: calc(40px + ${SAFE_AREA.BOTTOM});
  }
`;
