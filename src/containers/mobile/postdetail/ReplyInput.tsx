import styled, { keyframes } from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { SAFE_AREA } from "@/styles/safeArea";
import { SUB_READING_MAX_WIDTH, TABLET_MEDIA } from "@/styles/responsive";
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios, { AxiosError } from "axios";
import { Reply } from "@/types/posts";
import { ROUTES } from "@/constants/routes";
import useUserStore from "@/stores/useUserStore";
import { postReply, postReReply, putReply } from "@/apis/replies";
import {
  buildProfanityAlertMessage,
  checkProfanity,
} from "@/utils/profanityFilter";
import { mixpanelTrack } from "@/utils/mixpanel";
import { CheckSquare, Square, CornerDownLeft, Loader2 } from "lucide-react";

interface ReplyInputProps {
  postId: number;
  replyContent: string;
  isAnonymous: boolean;
  replyToEdit: Reply | null;
  replyToReply: Reply | null;
  setReplyToEdit: (reply: Reply | null) => void;
  setReplyToReply: (reply: Reply | null) => void;
  setReplyContent: (content: string) => void;
  setIsAnonymous: (value: boolean) => void;
  onCommentUpdate: () => void;
  cancelEditOrReply: () => void;
}

export default function ReplyInput({
  postId,
  replyContent,
  isAnonymous,
  replyToEdit,
  replyToReply,
  setReplyToEdit,
  setReplyContent,
  setReplyToReply,
  setIsAnonymous,
  onCommentUpdate,
  cancelEditOrReply,
}: ReplyInputProps) {
  const [loading, setLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);

  // 텍스트 길이 변경 시 높이 동적 조절
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [replyContent]);

  const handleLoginRedirect = () => {
    navigate(ROUTES.LOGIN);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      if (e.nativeEvent.isComposing) {
        return;
      }
      e.preventDefault();
      handleCreateReply();
    }
  };

  const showReplyError = (
    error: unknown,
    mode: "reply" | "reReply" | "edit",
  ) => {
    if (
      axios.isAxiosError(error) &&
      !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
      error.response
    ) {
      const status = error.response.status;

      if (mode === "edit") {
        switch (status) {
          case 403:
            void showAlert("해당 댓글을 수정할 권한이 없어요.");
            return;
          case 404:
            void showAlert("존재하지 않는 회원 또는 댓글이에요.");
            return;
          default:
            void showAlert("댓글 수정에 실패했어요.");
            return;
        }
      }

      if (mode === "reReply") {
        switch (status) {
          case 404:
            void showAlert("존재하지 않는 회원, 게시글 또는 댓글이에요.");
            return;
          default:
            void showAlert(
              error.response?.data?.msg || "대댓글 등록에 실패했어요.",
            );
            return;
        }
      }

      switch (status) {
        case 404:
          void showAlert("존재하지 않는 회원 또는 게시글이에요.");
          return;
        default:
          void showAlert(
            error.response?.data?.msg || "댓글 등록에 실패했어요.",
          );
      }
    }
  };

  const handleCreateReply = async () => {
    if (!isLoggedIn) {
      handleLoginRedirect();
      return;
    }
    if (loading) {
      return;
    }
    if (!replyContent.trim()) {
      void showAlert("댓글 내용을 작성해 주세요.");
      return;
    }

    // 욕설·혐오·성적 표현은 등록 전에 차단한다 (커뮤니티 무관용 정책)
    const profanity = checkProfanity(replyContent);
    if (profanity.hasProfanity) {
      void showAlert(buildProfanityAlertMessage(profanity.matched));
      return;
    }

    setLoading(true);

    try {
      if (replyToReply) {
        await postReReply(replyToReply.id, replyContent, isAnonymous);
        mixpanelTrack.boardInteraction("Comment", "TIPS", "Re-Reply");
        setReplyToReply(null);
      } else if (replyToEdit) {
        await putReply(replyToEdit.id, replyContent, isAnonymous);
        setReplyToEdit(null);
      } else {
        await postReply(postId, replyContent, isAnonymous);
        mixpanelTrack.boardInteraction("Comment", "TIPS", "Reply");
      }

      setReplyContent("");
      onCommentUpdate();
    } catch (error) {
      console.error("댓글 처리 실패", error);
      showReplyError(
        error,
        replyToEdit ? "edit" : replyToReply ? "reReply" : "reply",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <StyledReplyInput>
      {isLoggedIn && (replyToEdit || replyToReply) && (
        <EditOrReplyBanner>
          {replyToEdit && (
            <>
              댓글 수정 중
              <button onClick={cancelEditOrReply} disabled={loading}>
                취소
              </button>
            </>
          )}
          {replyToReply && (
            <>
              {replyToReply.writer}에게 답글 작성 중
              <button onClick={cancelEditOrReply} disabled={loading}>
                취소
              </button>
            </>
          )}
        </EditOrReplyBanner>
      )}

      <div className="wrapper">
        <span
          className="anonymous-wrapper"
          onClick={
            isLoggedIn
              ? () => {
                  if (!loading) setIsAnonymous(!isAnonymous);
                }
              : handleLoginRedirect
          }
        >
          {isAnonymous ? (
            <CheckSquare size={18} color={loading ? "var(--text-tertiary)" : "var(--text-brand)"} />
          ) : (
            <Square size={18} color="var(--text-disabled)" />
          )}
          <span>익명</span>
        </span>
        {isLoggedIn ? (
          <>
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder={loading ? "댓글 등록 중..." : "댓글을 입력하세요"}
              value={replyContent}
              disabled={loading}
              onChange={(e) => setReplyContent(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            <SendButtonBtn onClick={handleCreateReply} $disabled={loading}>
              {loading ? (
                <SpinIcon size={20} color="var(--text-brand)" />
              ) : (
                <CornerDownLeft size={20} color="var(--text-brand)" />
              )}
            </SendButtonBtn>
          </>
        ) : (
          <textarea
            className="login-placeholder"
            rows={1}
            placeholder="여기를 눌러 로그인하세요."
            readOnly
            value=""
            onClick={handleLoginRedirect}
            onFocus={(e) => e.target.blur()}
          />
        )}
      </div>
    </StyledReplyInput>
  );
}

const StyledReplyInput = styled.div`
  position: fixed;
  bottom: calc(16px + ${SAFE_AREA.BOTTOM});
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 480px;
  z-index: 9999;

  @media ${TABLET_MEDIA} {
    max-width: calc(${SUB_READING_MAX_WIDTH} - 48px);
  }
  background: var(--bg-base);
  border: 1px solid var(--border-strong);
  border-radius: 24px;
  box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(10px);
  padding: 4px;
  box-sizing: border-box;

  .wrapper {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    width: 100%;
  }

  .anonymous-wrapper {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 44px;
    padding-left: 12px;
    padding-right: 8px;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;

    img {
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      display: block;
    }

    span {
      font-family: Pretendard, sans-serif;
      font-size: 12px;
      line-height: 16px;
      color: var(--text-disabled);
      white-space: nowrap;
    }
  }

  textarea {
    flex: 1;
    min-width: 0;
    display: block;
    margin: 0;
    min-height: 24px;
    max-height: 72px;
    height: 24px;
    border: none;
    background: transparent;
    padding: 10px 8px;
    font-family: Pretendard, sans-serif;
    font-size: 15px;
    line-height: 24px;
    color: var(--text-secondary);
    outline: none;
    box-sizing: border-box;
    resize: none;
    overflow-y: auto;

    &::placeholder {
      color: var(--text-disabled);
    }
  }

  .login-placeholder {
    cursor: pointer;
  }
`;

const spinAnimation = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const SpinIcon = styled(Loader2)`
  animation: ${spinAnimation} 1s linear infinite;
`;

const SendButtonBtn = styled.div<{ $disabled?: boolean }>`
  flex: 0 0 36px;
  width: 36px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  opacity: ${({ $disabled }) => ($disabled ? 0.6 : 1)};
  border-radius: 50%;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease;

  &:active {
    background-color: ${({ $disabled }) =>
      $disabled ? "transparent" : "var(--bg-brand)"};
  }
`;

const EditOrReplyBanner = styled.div`
  position: absolute;
  top: -28px;
  left: 16px;
  font-family: Pretendard, sans-serif;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-base);
  padding: 4px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  box-shadow: 0px 2px 6px rgba(0, 0, 0, 0.05);

  button {
    font-family: Pretendard, sans-serif;
    font-size: 13px;
    padding: 0;
    color: var(--text-tertiary);
    background-color: transparent;
    border: none;
    cursor: pointer;
  }
`;
