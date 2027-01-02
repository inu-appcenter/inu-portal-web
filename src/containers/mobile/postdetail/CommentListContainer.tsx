import styled from "styled-components";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { Reply } from "@/types/posts";
import { useNavigate } from "react-router-dom";
import ReplyLikeButton from "@/components/desktop/posts/ReplyLikeButton";
import React, { useState } from "react";
import axios, { AxiosError } from "axios";
import { ROUTES } from "@/constants/routes";
import { deleteReply } from "@/apis/replies";
import useUserStore from "@/stores/useUserStore";
import Icon from "@/components/common/Icon";
import { formatTimeAgo } from "@/utils/date";
import { resolveProfileImageUrl } from "@/utils/userInfo";
import useHiddenContentStore from "@/stores/useHiddenContentStore";
import { isWithdrawnNickname } from "@/utils/withdrawnMember";

interface CommentListProps {
  postId?: number;
  like?: number;
  isLiked?: boolean;
  scrap?: number;
  isScraped?: boolean;
  title?: string;
  bestReply?: Reply;
  replies: Reply[];
  setReplyToReply: (reply: Reply | null) => void;
  setReplyToEdit: (reply: Reply | null) => void;
  setReplyContent: (content: string) => void;
  onCommentUpdate: () => void;
  onReportReply: (reply: Reply) => void;
  onBlockWriter: (replyId: number, nickname: string) => void;
}

export default function CommentListMobile({
  bestReply,
  replies,
  setReplyToReply,
  setReplyToEdit,
  setReplyContent,
  onCommentUpdate,
  onReportReply,
  onBlockWriter,
}: CommentListProps) {
  const navigate = useNavigate();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const hiddenReplyIds = useHiddenContentStore((state) => state.replyIds);

  const rawComments = bestReply
    ? [bestReply, ...replies.filter((reply) => reply.id !== bestReply.id)]
    : replies;

  // 신고한 댓글은 서버 검토 전이라도 내 화면에서 즉시 사라져야 한다.
  const allComments = rawComments
    .filter((reply) => !hiddenReplyIds.includes(reply.id))
    .map((reply) => ({
      ...reply,
      reReplies: reply.reReplies?.filter(
        (reReply) => !hiddenReplyIds.includes(reReply.id),
      ),
    }));

  const handleDeleteReply = async (replyId: number) => {
    const confirmed = await showConfirm("이 댓글을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (confirmed) {
      try {
        await deleteReply(replyId);
        void showAlert("댓글이 삭제되었어요.");
        setActiveMenuId(null);
        onCommentUpdate();
      } catch (error) {
        console.error("댓글 삭제 실패", error);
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

  const handleReplyTo = (targetReply: Reply, targetWriter?: string) => {
    if (!isLoggedIn) {
      navigate(ROUTES.LOGIN);
      return;
    }
    setReplyToReply({
      ...targetReply,
      writer: targetWriter || targetReply.writer,
    });
    setReplyToEdit(null);
    setReplyContent("");
  };

  const handleEditReply = (reply: Reply) => {
    setReplyToReply(null);
    setReplyToEdit(reply);
    setReplyContent(reply.content);
    setActiveMenuId(null);
  };

  // 본인 댓글이면 수정/삭제, 타인 댓글이면 신고/차단 노출
  const renderCommentMenu = (reply: Reply) => (
    <MenuWrapper>
      <MenuIconBtn
        onClick={() =>
          setActiveMenuId(activeMenuId === reply.id ? null : reply.id)
        }
      >
        <Icon name="dot-vertical" size={20} color="var(--text-tertiary)" />
      </MenuIconBtn>
      {activeMenuId === reply.id && (
        <>
          <MenuBackdrop onClick={() => setActiveMenuId(null)} />
          <DropdownMenu>
            {reply.hasAuthority ? (
              <>
                <DropdownItem onClick={() => handleEditReply(reply)}>
                  수정
                </DropdownItem>
                <DropdownItem onClick={() => handleDeleteReply(reply.id)}>
                  삭제
                </DropdownItem>
              </>
            ) : (
              <>
                <DropdownItem
                  $danger
                  onClick={() => {
                    setActiveMenuId(null);
                    onReportReply(reply);
                  }}
                >
                  신고
                </DropdownItem>
                {/* 탈퇴한 사용자는 차단할 대상이 없다. */}
                {!isWithdrawnNickname(reply.writer) && (
                  <DropdownItem
                    $danger
                    onClick={() => {
                      setActiveMenuId(null);
                      onBlockWriter(reply.id, reply.writer || "작성자");
                    }}
                  >
                    차단
                  </DropdownItem>
                )}
              </>
            )}
          </DropdownMenu>
        </>
      )}
    </MenuWrapper>
  );

  return (
    <CommentSectionWrapper>
      {allComments.length > 0 ? (
        allComments.map((reply) => (
          <React.Fragment key={reply.id}>
            <CommentItemRow>
              <Avatar
                src={resolveProfileImageUrl(reply.fireId, reply.isAnonymous)}
                alt={reply.writer || "프로필"}
              />
              <CommentContentBody>
                <CommentHeaderRow>
                  <UserIdGroup>
                    <WriterName>{reply.writer}</WriterName>
                    <TimeText>{formatTimeAgo(reply.createDate)}</TimeText>
                  </UserIdGroup>

                  {renderCommentMenu(reply)}
                </CommentHeaderRow>

                <CommentText>{reply.content}</CommentText>

                <CommentFooterRow>
                  <ReplyActionBtn onClick={() => handleReplyTo(reply)}>
                    답글 달기
                  </ReplyActionBtn>
                  <HeartGroup>
                    <ReplyLikeButton
                      id={reply.id}
                      like={reply.like}
                      isLiked={reply.isLiked}
                    />
                  </HeartGroup>
                </CommentFooterRow>
              </CommentContentBody>
            </CommentItemRow>

            {reply.reReplies?.map((reReply) => (
              <ReCommentItemRow key={reReply.id}>
                <SubAvatar
                  src={resolveProfileImageUrl(
                    reReply.fireId,
                    reReply.isAnonymous,
                  )}
                  alt={reReply.writer || "프로필"}
                />
                <CommentContentBody>
                  <CommentHeaderRow>
                    <UserIdGroup>
                      <WriterName>{reReply.writer}</WriterName>
                      <TimeText>{formatTimeAgo(reReply.createDate)}</TimeText>
                    </UserIdGroup>

                    {renderCommentMenu(reReply)}
                  </CommentHeaderRow>

                  <CommentText>{reReply.content}</CommentText>

                  <CommentFooterRow>
                    <ReplyActionBtn
                      onClick={() => handleReplyTo(reply, reReply.writer)}
                    >
                      답글 달기
                    </ReplyActionBtn>
                    <HeartGroup>
                      <ReplyLikeButton
                        id={reReply.id}
                        like={reReply.like}
                        isLiked={reReply.isLiked}
                      />
                    </HeartGroup>
                  </CommentFooterRow>
                </CommentContentBody>
              </ReCommentItemRow>
            ))}
          </React.Fragment>
        ))
      ) : (
        <EmptyCommentMsg>아직 댓글이 없어요 🤫</EmptyCommentMsg>
      )}
    </CommentSectionWrapper>
  );
}

const CommentSectionWrapper = styled.div`
  background: var(--bg-base);
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  box-shadow: 0px -2px 8px 0px rgba(0, 0, 0, 0.04);
  padding: 12px 0 140px;
  display: flex;
  flex-direction: column;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
`;

const CommentItemRow = styled.div`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 16px;
  width: 100%;
  box-sizing: border-box;
`;

const ReCommentItemRow = styled.div`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 16px 12px 52px;
  width: 100%;
  box-sizing: border-box;
`;

const Avatar = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
`;

const SubAvatar = styled.img`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
`;

const CommentContentBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
`;

const CommentHeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const UserIdGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const WriterName = styled.span`
  font-family: Pretendard, sans-serif;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  color: var(--text-secondary);
`;

const TimeText = styled.span`
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.6;
  color: var(--text-tertiary);
`;

const CommentText = styled.div`
  font-family: Pretendard, sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 1.6;
  color: var(--text-secondary);
  word-break: break-word;
  white-space: pre-wrap;
`;

const CommentFooterRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const ReplyActionBtn = styled.button`
  font-family: Pretendard, sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 1.6;
  color: var(--text-tertiary);
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;

  &:hover {
    color: var(--text-secondary);
  }
`;

const HeartGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const MenuWrapper = styled.div`
  position: relative;
`;

const MenuIconBtn = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  cursor: pointer;
`;

const DropdownMenu = styled.div`
  position: absolute;
  top: 24px;
  right: 0;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  box-shadow: 0px 4px 12px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  z-index: 10;
  overflow: hidden;
`;

const DropdownItem = styled.div<{ $danger?: boolean }>`
  padding: 8px 16px;
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  color: ${({ $danger }) =>
    $danger ? "var(--text-error)" : "var(--text-secondary)"};
  cursor: pointer;
  white-space: nowrap;

  &:hover {
    background-color: var(--bg-subtle);
  }
`;

const MenuBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 9;
`;

const EmptyCommentMsg = styled.div`
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  color: var(--text-tertiary);
  text-align: center;
  padding: 20px 16px;
`;
