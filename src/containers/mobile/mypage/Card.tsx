import { useNavigate } from "react-router-dom";
import { useState } from "react";
import styled from "styled-components";
import { deletePost, putLike } from "@/apis/posts";
import { ROUTES } from "@/constants/routes";
import Icon from "@/components/common/Icon";
import { useResetTipsStore } from "@/reducer/resetTipsStore";
import { Post } from "@/types/posts";
import PostItem from "@/components/mobile/notice/PostItem";
import Box from "@/components/common/Box";
import Divider from "@/components/common/Divider";
import { Fragment } from "react";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { formatTimeAgo } from "@/utils/date";
import usePostModeration from "@/hooks/usePostModeration";
import { showAlert } from "@/stores/useDialogStore";

interface TipsCardContainerProps {
  post: Post[];
  onUpdate: () => void; // 콜백 함수
  type: "like" | "post";
}

export default function Card({ post, onUpdate, type }: TipsCardContainerProps) {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const [activePostId, setActivePostId] = useState<number | null>(null);
  const triggerReset = useResetTipsStore((state) => state.triggerReset);
  // 좋아요 목록은 남이 쓴 글이라 신고/차단/숨기기가 필요하다
  // (App Store 가이드라인 1.2 — UGC). 내가 쓴 글 목록은 X 버튼으로 바로 삭제한다.
  const moderation = usePostModeration();
  const visiblePosts = moderation.filterHidden(post);

  const handleDocumentClick = (id: number) => {
    navigate(ROUTES.BOARD.TIPS_DETAIL(id));
  };

  const handleXButtonClick = (id: number) => {
    setActivePostId(id);
    setShowModal(true);
  };

  const handleCancel = () => {
    setShowModal(false);
    setActivePostId(null);
  };

  const handleConfirm = async () => {
    if (activePostId) {
      try {
        if (type === "post") {
          // 글 삭제
          await deletePost(activePostId);
          void showAlert("게시글이 삭제되었어요.");
          triggerReset();
          onUpdate(); // 콜백 함수 호출하여 목록 갱신
        } else if (type === "like") {
          // 좋아요 삭제
          await putLike(activePostId);
          void showAlert("좋아요가 삭제되었어요.");
          onUpdate(); // 콜백 함수 호출하여 목록 갱신
        }
      } catch (error) {
        console.error("작업 중 오류 발생:", error);
        void showAlert("작업 중 오류가 발생했어요.");
      } finally {
        handleCancel(); // 작업 후 모달 닫기
      }
    }
  };

  return (
    <CardWrapper>
      <p>
        <span>All</span> {visiblePosts.length}
      </p>
      <Box>
        {visiblePosts.map((p, index) => (
          <Fragment key={p.id}>
            <RelativeWrapper>
              <XButton
                name="close-md"
                size={10}
                label="삭제"
                onClick={(e) => {
                  e.stopPropagation(); // Prevent card click when X is clicked
                  handleXButtonClick(p.id);
                }}
              />
              <PostItem
                title={p.title}
                category={p.category}
                date={formatTimeAgo(p.createDate)}
                writer={p.writer}
                menuSlot={
                  type === "like" ? moderation.renderMenu(p) : undefined
                }
                onClick={() => handleDocumentClick(p.id)}
              />
            </RelativeWrapper>
            {index < visiblePosts.length - 1 && <Divider margin="0" />}
          </Fragment>
        ))}
      </Box>

      {/* Modal for Delete or Unlike Confirmation */}
      {showModal && (
        <ModalOverlay>
          <ModalWrapper>
            <ModalTop>
              <Description>
                {type === "post"
                  ? "작성하신 글은 목록과 게시글 상에서 삭제되어 복구할 수 없습니다"
                  : "좋아요 한 글은 목록에서 삭제되어 복구할 수 없습니다"}
              </Description>
              <span></span>
              <DeleteButton onClick={handleConfirm}>삭제</DeleteButton>
            </ModalTop>
            <ModalBottom onClick={handleCancel}>취소</ModalBottom>
          </ModalWrapper>
        </ModalOverlay>
      )}
      {moderation.modals}
    </CardWrapper>
  );
}

const CardWrapper = styled.div`
  //padding: 0 8px 10px 28px;
  padding: 0 ${MOBILE_PAGE_GUTTER};
  box-sizing: border-box;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-brand);

  @media ${DESKTOP_MEDIA} {
    padding: 0;
  }

  span {
    color: var(--text-tertiary);
  }
`;

const XButton = styled(Icon)`
  position: absolute;
  top: 0;
  right: 0;
  width: 100px;
  height: 10px;
  cursor: pointer;
  z-index: 10;
  padding: 5px; // Click area
  object-fit: contain;
  width: fit-content;
`;

const RelativeWrapper = styled.div`
  position: relative;
  width: 100%;
`;

// Modal Styles
const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: end;
  justify-content: center;
  z-index: 1000;
`;

const ModalWrapper = styled.div`
  margin-bottom: 100px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 90%;
`;

const ModalTop = styled.div`
  background-color: var(--bg-base);
  border-radius: 10px;
  width: 100%;
  height: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-evenly;
  span {
    height: 1px;
    width: 100%;
    background-color: var(--gray-300);
  }
`;

const Description = styled.div`
  color: var(--gray-600);
  font-size: 12px;
  font-weight: 600;
`;

const DeleteButton = styled.div`
  color: var(--text-error);
  font-size: 16px;
  font-weight: 500;
  width: 100%;
  text-align: center;
`;

const ModalBottom = styled.div`
  background-color: var(--bg-base);
  border-radius: 10px;
  width: 100%;
  height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-brand);
  font-size: 16px;
  font-weight: 500;
`;
