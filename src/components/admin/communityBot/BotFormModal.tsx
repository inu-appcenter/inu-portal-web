import styled from "styled-components";
import AdminModal from "@/components/admin/AdminModal";
import { CommunityBotPayload, CommunityBotProfile } from "@/types/admin";

interface BotFormModalProps {
  isOpen: boolean;
  editingBot: CommunityBotProfile | null;
  form: CommunityBotPayload;
  availableBoards: string[];
  submitting: boolean;
  onChange: (next: CommunityBotPayload) => void;
  onSave: () => void;
  onClose: () => void;
}

const BotFormModal = ({
  isOpen,
  editingBot,
  form,
  availableBoards,
  submitting,
  onChange,
  onSave,
  onClose,
}: BotFormModalProps) => {
  const selectedBoards = form.preferredCategories
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleBoard = (name: string) => {
    const exists = selectedBoards.includes(name);
    const next = exists
      ? selectedBoards.filter((b) => b !== name)
      : [...selectedBoards, name];
    if (next.length === 0) return;
    onChange({ ...form, preferredCategories: next.join(",") });
  };

  const chipList = Array.from(new Set([...availableBoards, ...selectedBoards]));

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={editingBot ? "페르소나 봇 수정" : "페르소나 봇 추가"}
    >
      <Body>
        {!editingBot && (
          <Field>
            <Label htmlFor="bot-code">봇 코드</Label>
            <Input
              id="bot-code"
              value={form.code || ""}
              placeholder="예: persona_011"
              onChange={(e) => onChange({ ...form, code: e.target.value })}
            />
          </Field>
        )}

        <Field>
          <Label htmlFor="bot-name">표시 이름</Label>
          <Input
            id="bot-name"
            value={form.displayName}
            placeholder="예: 통학생 공감형"
            onChange={(e) => onChange({ ...form, displayName: e.target.value })}
          />
        </Field>

        <Field>
          <Label htmlFor="bot-role">역할 설명</Label>
          <Input
            id="bot-role"
            value={form.personaRole}
            placeholder="예: 1호선 통학 2학년"
            onChange={(e) => onChange({ ...form, personaRole: e.target.value })}
          />
        </Field>

        <Field>
          <Label htmlFor="bot-tone">말투 지침</Label>
          <Textarea
            id="bot-tone"
            rows={3}
            value={form.tonePrompt}
            placeholder="담백한 학생 구어체, 짧은 문장 위주"
            onChange={(e) => onChange({ ...form, tonePrompt: e.target.value })}
          />
        </Field>

        <Field>
          <Label>선호 게시판 (최소 1개 선택)</Label>
          <ChipRow>
            {chipList.map((name) => {
              const active = selectedBoards.includes(name);
              return (
                <Chip
                  key={name}
                  type="button"
                  $active={active}
                  onClick={() => toggleBoard(name)}
                >
                  {name}
                </Chip>
              );
            })}
          </ChipRow>
        </Field>

        <LimitRow>
          <Field>
            <Label htmlFor="bot-post-limit">일일 글 상한</Label>
            <Input
              id="bot-post-limit"
              type="number"
              min={0}
              max={10}
              value={form.dailyPostLimit}
              onChange={(e) =>
                onChange({ ...form, dailyPostLimit: Number(e.target.value) || 0 })
              }
            />
          </Field>
          <Field>
            <Label htmlFor="bot-reply-limit">일일 댓글 상한</Label>
            <Input
              id="bot-reply-limit"
              type="number"
              min={0}
              max={20}
              value={form.dailyReplyLimit}
              onChange={(e) =>
                onChange({ ...form, dailyReplyLimit: Number(e.target.value) || 0 })
              }
            />
          </Field>
        </LimitRow>

        <CheckLabel>
          <input
            type="checkbox"
            checked={form.allowBotSeedReply}
            onChange={(e) =>
              onChange({ ...form, allowBotSeedReply: e.target.checked })
            }
          />
          다른 봇이 쓴 글에도 댓글 허용
        </CheckLabel>

        <Footer>
          <SecondaryButton type="button" disabled={submitting} onClick={onClose}>
            취소
          </SecondaryButton>
          <PrimaryButton type="button" disabled={submitting} onClick={onSave}>
            {submitting ? "저장 중..." : "저장"}
          </PrimaryButton>
        </Footer>
      </Body>
    </AdminModal>
  );
};

export default BotFormModal;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
`;

const Label = styled.label`
  font-size: 13px;
  font-weight: 500;
  color: #333d4b;
`;

const Input = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 14px;
  color: #191f28;
`;

const Textarea = styled.textarea`
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 14px;
  color: #191f28;
  resize: vertical;
`;

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const Chip = styled.button<{ $active: boolean }>`
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid ${({ $active }) => ($active ? "#191f28" : "#d1d6db")};
  background: ${({ $active }) => ($active ? "#191f28" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const LimitRow = styled.div`
  display: flex;
  gap: 10px;
`;

const CheckLabel = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #333d4b;
`;

const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
`;

const SecondaryButton = styled.button`
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  background: #ffffff;
  color: #333d4b;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
`;

const PrimaryButton = styled.button`
  padding: 10px 16px;
  border-radius: 10px;
  border: none;
  background: #191f28;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
