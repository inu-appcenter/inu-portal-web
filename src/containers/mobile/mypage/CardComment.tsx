import { useNavigate } from "react-router-dom";
import { useState } from "react";
import styled from "styled-components";
import { heartFilled as HeartFilledImg } from "@/resources/assets/icons/posts";
import Icon from "@/components/common/Icon";
import { MembersReplies } from "@/types/members";
import { deleteReply } from "@/apis/replies";
import axios, { AxiosError } from "axios";
import { formatTimeAgo } from "@/utils/date";
import { showAlert } from "@/stores/useDialogStore";

interface TipsCardContainerProps {
  posts: MembersReplies[];
  onCommentsUpdate: () => void; // 댓글 업데이트 콜백 함수
}

export default function CardComment({
  posts,
  onCommentsUpdate,
}: TipsCardContainerProps) {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false); // Modal visibility state
  const [activeCardId, setActiveCardId] = useState<number | null>(null); // Active card state

  const handleDocumentClick = (id: number) => {
    navigate(`/postdetail?id=${id}`);
  };

  const handleXButtonClick = (id: number) => {
    setActiveCardId(id);
    setShowModal(true);
  };

  const handleCancel = () => {
    setShowModal(false);
    setActiveCardId(null);
  };

  const handleDelete = async () => {
    if (activeCardId) {
      try {
        await deleteReply(activeCardId);
        void showAlert("댓글이 삭제되었어요.");
        onCommentsUpdate();
        setActiveCardId(null);
        setShowModal(false);
      } catch (error) {
        console.error("댓글 삭제 실패", error);
        // refreshError가 아닌 경우 처리
        if (
          axios.isAxiosError(error) &&
          !(error as AxiosError & { isRefreshError?: boolean })
            .isRefreshError &&
          error.response
        ) {
          switch (error.response.status) {
            case 403:
              void showAlert("이 댓글의 수정/삭제 권한이 없어요.");
              break;
            case 404:
              void showAlert("존재하지 않는 회원 또는 댓글이에요.");
              break;
            default:
              void showAlert("댓글 삭제에 실패했어요.");
              break;
          }
        }
      }
    }
  };

  return (
    <CardWrapper>
      <p>
        <span>All</span> {posts.length}
      </p>
      <TipsCardListWrapper>
        {posts.map((p) => (
          <TipsCardWrapper
            key={p.id}
            onClick={() => handleDocumentClick(p.postId)}
          >
            <XButton
              name="close-md"
              size={10}
              label="삭제"
              onClick={(e) => {
                e.stopPropagation(); // Prevent card click when X is clicked
                handleXButtonClick(p.id);
              }}
            />
            <Date>{formatTimeAgo(p.createDate)}</Date>
            <Content>{p.content}</Content>
            <Title>
              제목 : {p.title}
              <LikeWrapper>
                <img src={HeartFilledImg} alt="like" />
                <Like>{p.like}</Like>
                <Like>·</Like>
                <Like>댓글 {p.replyCount}</Like>
              </LikeWrapper>
            </Title>
          </TipsCardWrapper>
        ))}
      </TipsCardListWrapper>

      {/* Modal for Delete Confirmation */}
      {showModal && (
        <ModalOverlay>
          <ModalWrapper>
            <ModalTop>
              <Description>
                작성한 댓글은 목록과 게시물에서 삭제되어 복구할 수 없습니다
              </Description>
              <span></span>
              <DeleteButton onClick={handleDelete}>삭제</DeleteButton>
            </ModalTop>
            <ModalBottom onClick={handleCancel}>취소</ModalBottom>
          </ModalWrapper>
        </ModalOverlay>
      )}
    </CardWrapper>
  );
}

const CardWrapper = styled.div`
  font-size: 15px;
  font-weight: 600;
  color: var(--text-brand);

  span {
    color: var(--text-tertiary);
  }

  p {
    padding-left: 28px;
  }
`;

const TipsCardListWrapper = styled.div`
  background-color: var(--bg-subtle);
  min-height: calc(100svh - 72px - 49px - 18px - 64px - 78px);
  height: 100%;
  padding-top: 24px;
  padding-bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  justify-content: center;
  align-items: center;
`;

const TipsCardWrapper = styled.div`
  position: relative;
  height: 126px;
  width: calc(100% - 32px);
  padding: 16px;
  box-sizing: border-box;

  background-color: var(--bg-base);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  cursor: pointer;
`;

const XButton = styled(Icon)`
  position: absolute;
  top: 20px;
  right: 20px;
  width: 10px;
  height: 10px;
  cursor: pointer;
`;

const Date = styled.div`
  font-size: 12px;
  font-weight: 400;
  color: var(--gray-600);
`;

const Content = styled.div`
  font-size: 14px;
  font-weight: 400;
  color: var(--text-primary);
  height: 40px;
`;

const LikeWrapper = styled.div`
  display: flex;
  gap: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--gray-600);
  height: 10px;
  align-items: center;

  img {
    height: 10px;
  }
`;

const Like = styled.div`
  display: flex;
  align-items: center;
`;

const Title = styled.div`
  padding: 4px 12px;
  width: 100%;
  max-width: 90%;
  height: fit-content;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
  background-color: var(--bg-muted);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  align-items: start;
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
  z-index: 1000; /* Ensure it overlays above everything else */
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
