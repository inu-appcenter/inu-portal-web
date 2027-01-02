import { useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Bot, MessageSquare, Trash2 } from "lucide-react";
import CapsuleButton from "@/components/common/CapsuleButton";
import Modal from "@/components/common/Modal";
import { deleteAgentReminder, toggleAgentReminder } from "@/apis/agentReminder";
import type { AgentReminder } from "@/types/agentReminder";
import { agentRecipeGoal, agentRecipeLastStatusText } from "@/utils/agentRecipe";
import { notifyRoutineUpdated } from "@/utils/routineSync";
import { sanitizeErrorMessage, trackEvent } from "@/utils/mixpanel";

/**
 * 에이전트 작업(AGENT_RECIPE) 상세: 읽기 전용 카드.
 * 레시피는 에이전트가 만들고 고친다. 일반 루틴 편집 화면으로 그리면 날씨 루틴으로 보이고,
 * 저장하면 레시피를 덮어쓰므로 여기서는 켜기·끄기·삭제와 "에이전트에서 수정"만 둔다.
 */
export default function AgentRecipeRoutineView({
  reminder,
  onChange,
}: {
  reminder: AgentReminder;
  onChange: (next: AgentReminder) => void;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const goal = agentRecipeGoal(reminder);
  const schedule = [reminder.repeatTypeDesc, reminder.targetTime].filter(Boolean).join(" ");
  const stopped = reminder.lastStatus === "STOPPED";

  const toggle = async () => {
    const next = !reminder.enabled;
    setBusy(true);
    onChange({ ...reminder, enabled: next });
    try {
      await toggleAgentReminder(reminder.id, next);
      trackEvent("[데일리브리핑] 에이전트 작업 토글", {
        작업_id: reminder.id,
        활성_여부: next,
      });
      notifyRoutineUpdated();
    } catch (err) {
      trackEvent("[데일리브리핑] 에이전트 작업 토글 실패", {
        작업_id: reminder.id,
        오류_메시지: sanitizeErrorMessage(err),
      });
      onChange(reminder);
      void showAlert("작업 상태를 바꾸지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    try {
      await deleteAgentReminder(reminder.id);
      trackEvent("[데일리브리핑] 에이전트 작업 삭제", {
        작업_id: reminder.id,
      });
      notifyRoutineUpdated();
      navigate(-1);
    } catch (err) {
      trackEvent("[데일리브리핑] 에이전트 작업 삭제 실패", {
        작업_id: reminder.id,
        오류_메시지: sanitizeErrorMessage(err),
      });
      void showAlert("작업을 삭제하지 못했어요.");
    }
  };

  return (
    <Wrapper>
      <Hero>
        <IconBadge aria-hidden>
          <Bot size={28} color="var(--text-inverse)" />
        </IconBadge>
        <Badge>에이전트 작업</Badge>
        <Goal>{goal}</Goal>
      </Hero>

      <Card>
        <Row>
          <Label>일정</Label>
          <Value>{schedule || "-"}</Value>
        </Row>
        <Divider />
        <Row>
          <Label>마지막 결과</Label>
          <Value $error={stopped}>{agentRecipeLastStatusText(reminder.lastStatus)}</Value>
        </Row>
        <Divider />
        <Row>
          <Label>상태</Label>
          <Value>{reminder.enabled ? "켜짐" : "꺼짐"}</Value>
        </Row>
      </Card>

      <Help>
        정해진 시각마다 에이전트가 공개 정보를 확인하고, 조건이 맞을 때만 알려 드려요. 확인 방법은 에이전트 대화에서 바꿀 수
        있어요.
      </Help>

      <Actions>
        <CapsuleButton variant={reminder.enabled ? "secondary" : "primary"} onClick={toggle} disabled={busy} fullWidth>
          {reminder.enabled ? "작업 끄기" : "작업 켜기"}
        </CapsuleButton>
        <CapsuleButton variant="secondary" onClick={() => navigate("/agent")} fullWidth>
          <MessageSquare size={18} style={{ marginRight: 6 }} />
          에이전트에서 수정
        </CapsuleButton>
        <DeleteButton type="button" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={18} />
          삭제
        </DeleteButton>
      </Actions>

      <Modal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="이 작업을 삭제할까요?"
        description="더 이상 알림이 오지 않고, 에이전트 설정의 작업 목록에서도 사라져요."
        secondaryButton={{ text: "취소", onClick: () => setConfirmDelete(false) }}
        primaryButton={{ text: "삭제", variant: "danger", onClick: remove }}
      />
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 20px 24px;
`;

const Hero = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
`;

const IconBadge = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: var(--interactive-primary);
`;

const Badge = styled.span`
  padding: 4px 10px;
  border-radius: 9999px;
  background: var(--gray-100);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 700;
`;

const Goal = styled.h2`
  margin: 0;
  color: var(--text-primary);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
  word-break: keep-all;
`;

const Card = styled.div`
  border-radius: 20px;
  background: var(--background-secondary, var(--gray-50));
  padding: 4px 16px;
`;

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
`;

const Label = styled.span`
  color: var(--text-secondary);
  font-size: 15px;
`;

const Value = styled.span<{ $error?: boolean }>`
  color: ${({ $error }) => ($error ? "var(--text-error)" : "var(--text-primary)")};
  font-size: 15px;
  font-weight: 600;
  text-align: right;
`;

const Divider = styled.div`
  height: 1px;
  background: var(--gray-100);
`;

const Help = styled.p`
  margin: 0;
  color: var(--text-secondary);
  font-size: 13.5px;
  line-height: 1.5;
`;

const Actions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const DeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 44px;
  border: none;
  background: transparent;
  color: var(--text-error);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
`;
