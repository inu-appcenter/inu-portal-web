import { useEffect, useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import axios, { AxiosError } from "axios";
import Modal from "@/components/common/Modal";
import { postReplyReport, postReports } from "@/apis/reports";
import { reportsReasons } from "@/resources/strings/reportsReasons";
import useHiddenContentStore from "@/stores/useHiddenContentStore";
import { mixpanelTrack } from "@/utils/mixpanel";

export type ReportTarget =
  | { type: "POST"; postId: number }
  | { type: "REPLY"; postId: number; replyId: number };

interface ReportModalProps {
  /** null 이면 닫힌 상태 */
  target: ReportTarget | null;
  onClose: () => void;
  /**
   * 신고 접수 성공 후 호출된다.
   * 신고한 콘텐츠는 이미 숨김 처리된 상태이므로, 화면 이탈/목록 갱신 등
   * 화면별 후처리만 하면 된다.
   */
  onReported?: (target: ReportTarget) => void;
}

export default function ReportModal({
  target,
  onClose,
  onReported,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState("");
  const [detail, setDetail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hidePost = useHiddenContentStore((state) => state.hidePost);
  const hideReply = useHiddenContentStore((state) => state.hideReply);

  // 대상이 바뀔 때마다 입력값 초기화
  useEffect(() => {
    if (target) {
      setSelectedReason("");
      setDetail("");
    }
  }, [target]);

  const handleSubmit = async () => {
    if (!target || isSubmitting) return;
    if (!selectedReason) {
      void showAlert("신고 사유를 선택해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (target.type === "REPLY") {
        await postReplyReport(
          target.postId,
          target.replyId,
          selectedReason,
          detail,
        );
      } else {
        await postReports(target.postId, selectedReason, detail.trim());
      }
      mixpanelTrack.contentCreated("moderation", "report", {
        target_type: target.type === "REPLY" ? "reply" : "post",
        reason: selectedReason,
      });
      // 신고한 콘텐츠는 검토 결과를 기다리지 않고 내 화면에서 즉시 숨긴다.
      if (target.type === "REPLY") {
        hideReply(target.replyId);
      } else {
        hidePost(target.postId);
      }

      void showAlert(
        "신고가 접수되었어요.\n해당 게시물은 회원님의 화면에서 바로 숨겨지며,\n운영자가 24시간 이내에 검토 후 조치할 예정이에요.",
      );
      onClose();
      onReported?.(target);
    } catch (error) {
      console.error("신고하기 실패", error);
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        switch (error.response.status) {
          case 401:
          case 403:
            void showAlert("로그인 후 신고할 수 있어요.");
            break;
          case 404:
            void showAlert("이미 삭제되었거나 존재하지 않는 게시물이에요.");
            break;
          case 409:
            void showAlert("이미 신고한 게시물이에요.");
            break;
          default:
            void showAlert("신고 접수에 실패했어요. 잠시 후 다시 시도해 주세요.");
            break;
        }
      } else {
        void showAlert("신고 접수에 실패했어요. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(target)}
      onClose={onClose}
      title={target?.type === "REPLY" ? "댓글 신고하기" : "게시글 신고하기"}
      description={
        "신고하면 해당 게시물은 회원님의 화면에서 즉시 숨겨집니다.\n접수된 신고는 운영자가 24시간 이내에 검토하며,\n규정 위반이 확인되면 게시물이 삭제되고 작성자의 이용이 제한됩니다."
      }
      primaryButton={{
        text: "신고 접수",
        onClick: handleSubmit,
        variant: "danger",
        disabled: !selectedReason || isSubmitting,
        loading: isSubmitting,
      }}
      secondaryButton={{ text: "취소", onClick: onClose }}
    >
      <FormArea>
        <FieldLabel>신고 사유</FieldLabel>
        <ReasonList>
          {reportsReasons.map((reason) => (
            <ReasonItem
              key={reason}
              type="button"
              $selected={selectedReason === reason}
              onClick={() => setSelectedReason(reason)}
            >
              {reason}
            </ReasonItem>
          ))}
        </ReasonList>
        <DetailInput
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="상세 내용을 입력해주세요. (선택)"
          maxLength={500}
        />
      </FormArea>
    </Modal>
  );
}

const FormArea = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  width: 100%;
  text-align: left;
`;

const FieldLabel = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: var(--gray-600);
`;

const ReasonList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-height: 216px;
  overflow-y: auto;
`;

const ReasonItem = styled.button<{ $selected: boolean }>`
  width: 100%;
  padding: 10px 12px;
  border-radius: 12px;
  box-sizing: border-box;
  text-align: left;
  font-size: 14px;
  line-height: 1.4;
  word-break: keep-all;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
  border: 1px solid
    ${({ $selected }) =>
      $selected ? "var(--border-brand)" : "var(--border-default)"};
  background-color: ${({ $selected }) =>
    $selected ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-brand)" : "var(--gray-800)"};
  font-weight: ${({ $selected }) => ($selected ? 600 : 400)};
`;

const DetailInput = styled.textarea`
  width: 100%;
  min-height: 72px;
  padding: 10px 12px;
  box-sizing: border-box;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  color: var(--gray-800);
  resize: none;
  outline: none;

  &::placeholder {
    color: var(--text-tertiary);
  }

  &:focus {
    border-color: var(--border-brand);
  }
`;
