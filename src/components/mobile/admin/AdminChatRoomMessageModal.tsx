import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import styled from "styled-components";
import { sendAdminChatRoomMessage } from "@/apis/adminChat";
import { getApiErrorMessage } from "@/utils/apiError";

const MAX_LENGTH = 1000;

interface AdminChatRoomMessageModalProps {
  isOpen: boolean;
  roomId: number | string | null;
  roomTitle: string;
  onClose: () => void;
  onSent?: (pinned: boolean) => void;
}

export default function AdminChatRoomMessageModal({
  isOpen,
  roomId,
  roomTitle,
  onClose,
  onSent,
}: AdminChatRoomMessageModalProps) {
  const [content, setContent] = useState("");
  const [pinAsNotice, setPinAsNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setContent("");
      setPinAsNotice(false);
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, roomId]);

  const trimmedLength = content.trim().length;
  const canSubmit =
    !isSubmitting &&
    roomId !== null &&
    trimmedLength > 0 &&
    content.length <= MAX_LENGTH;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || roomId === null) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await sendAdminChatRoomMessage(roomId, {
        content: content.trim(),
        pinAsNotice,
      });
      onSent?.(pinAsNotice);
      onClose();
    } catch (error: unknown) {
      setErrorMessage(
        getApiErrorMessage(error, "운영자 메시지를 보내지 못했어요."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Overlay />
        <Content>
          <Header>
            <TitleGroup>
              <Dialog.Title asChild>
                <Title>INTIP 운영자 메시지</Title>
              </Dialog.Title>
              <Dialog.Description asChild>
                <Subtitle>
                  개인 계정이 아닌 INTIP 운영자 명의로 발송해요.
                </Subtitle>
              </Dialog.Description>
            </TitleGroup>
            <CloseButton
              type="button"
              aria-label="닫기"
              disabled={isSubmitting}
              onClick={onClose}
            >
              ✕
            </CloseButton>
          </Header>

          <Form onSubmit={handleSubmit}>
            <RoomTarget>
              <TargetLabel>받는 채팅방</TargetLabel>
              <TargetValue>{roomTitle}</TargetValue>
            </RoomTarget>

            <Field>
              <FieldHeader>
                <FieldLabel htmlFor="admin-official-msg">메시지 내용</FieldLabel>
                <CharCount>
                  {content.length} / {MAX_LENGTH}
                </CharCount>
              </FieldHeader>
              <Textarea
                id="admin-official-msg"
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, MAX_LENGTH))}
                placeholder="안내할 내용을 입력해주세요."
                rows={5}
                disabled={isSubmitting}
                autoFocus
              />
            </Field>

            <CheckboxRow>
              <Checkbox
                id="admin-official-pin"
                type="checkbox"
                checked={pinAsNotice}
                onChange={(e) => setPinAsNotice(e.target.checked)}
                disabled={isSubmitting}
              />
              <CheckboxLabel htmlFor="admin-official-pin">
                채팅방 상단 공지로도 고정
              </CheckboxLabel>
            </CheckboxRow>

            {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

            <Actions>
              <SecondaryButton
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
              >
                취소
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={!canSubmit}>
                {isSubmitting ? "보내는 중..." : "운영자 명의로 보내기"}
              </PrimaryButton>
            </Actions>
          </Form>
        </Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const Overlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 6100;
  background-color: rgba(0, 0, 0, 0.45);
`;

const Content = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 6101;
  width: min(440px, calc(100vw - 32px));
  max-height: calc(100dvh - 48px);
  overflow-y: auto;
  background-color: var(--bg-base);
  border-radius: 20px;
  padding: 20px;
  box-sizing: border-box;
  outline: none;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.16);
`;

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
`;

const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
`;

const Subtitle = styled.p`
  margin: 0;
  font-size: 13px;
  color: var(--text-tertiary);
`;

const CloseButton = styled.button`
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 18px;
  line-height: 1;
  padding: 4px 6px;
  cursor: pointer;
  border-radius: 8px;

  &:hover:not(:disabled) {
    background-color: var(--bg-subtle);
  }
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const RoomTarget = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border-radius: 12px;
  background-color: var(--bg-subtle);
`;

const TargetLabel = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const TargetValue = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: break-word;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FieldHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const FieldLabel = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
`;

const CharCount = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const Textarea = styled.textarea`
  width: 100%;
  box-sizing: border-box;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  color: var(--text-primary);
  padding: 12px;
  font-size: 14px;
  line-height: 1.5;
  resize: vertical;
  min-height: 112px;
  font-family: inherit;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
  }
`;

const CheckboxRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Checkbox = styled.input`
  width: 16px;
  height: 16px;
  cursor: pointer;
`;

const CheckboxLabel = styled.label`
  font-size: 14px;
  color: var(--text-primary);
  cursor: pointer;
  user-select: none;
`;

const ErrorBanner = styled.div`
  padding: 10px 12px;
  border-radius: 10px;
  background-color: var(--bg-error);
  color: var(--text-error);
  font-size: 13px;
`;

const Actions = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.6fr;
  gap: 8px;
  margin-top: 4px;
`;

const BaseButton = styled.button`
  height: 44px;
  border-radius: 12px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled(BaseButton)`
  background-color: var(--bg-muted);
  color: var(--text-secondary);
`;

const PrimaryButton = styled(BaseButton)`
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
`;
