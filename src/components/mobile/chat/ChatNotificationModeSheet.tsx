import styled from "styled-components";
import BottomSheet from "@/components/common/BottomSheet";
import {
  CHAT_NOTIFICATION_MODE_OPTIONS,
  type ChatNotificationMode,
} from "@/utils/chatNotificationMode";

interface ChatNotificationModeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  value: ChatNotificationMode;
  onSelect: (mode: ChatNotificationMode) => void;
  disabled?: boolean;
  /** 방별 설정 시 전역 설정으로 인한 실효 동작 안내용 */
  globalMode?: ChatNotificationMode;
}

export default function ChatNotificationModeSheet({
  open,
  onOpenChange,
  title,
  value,
  onSelect,
  disabled = false,
  globalMode,
}: ChatNotificationModeSheetProps) {
  const showGlobalNotice =
    globalMode === "OFF" || globalMode === "SILENT";

  const globalNoticeText =
    globalMode === "OFF"
      ? "전체 채팅 알림이 꺼져 있어 이 방도 알림이 오지 않아요."
      : "전체 채팅 알림이 무음으로 설정되어 있어 무음으로 도착해요.";

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      zIndex={1200}
      handle="compact"
    >
      <SheetBody>
        <SheetTitle>{title}</SheetTitle>

        {showGlobalNotice && (
          <NoticeBanner role="note">{globalNoticeText}</NoticeBanner>
        )}

        <OptionList role="radiogroup" aria-label={title}>
          {CHAT_NOTIFICATION_MODE_OPTIONS.map((option) => {
            const selected = option.mode === value;
            return (
              <OptionButton
                key={option.mode}
                type="button"
                role="radio"
                aria-checked={selected}
                $selected={selected}
                disabled={disabled}
                onClick={() => onSelect(option.mode)}
              >
                <OptionText>
                  <OptionLabel $selected={selected}>
                    {option.label}
                  </OptionLabel>
                  <OptionDescription>{option.description}</OptionDescription>
                </OptionText>
                <RadioIndicator $selected={selected} aria-hidden="true">
                  {selected && <RadioDot />}
                </RadioIndicator>
              </OptionButton>
            );
          })}
        </OptionList>
      </SheetBody>
    </BottomSheet>
  );
}

const SheetBody = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SheetTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.35;
`;

const NoticeBanner = styled.div`
  width: 100%;
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 12px;
  background-color: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.45;
  word-break: keep-all;
`;

const OptionList = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const OptionButton = styled.button<{ $selected: boolean }>`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid
    ${({ $selected }) =>
      $selected ? "var(--border-brand)" : "var(--border-default)"};
  background-color: ${({ $selected }) =>
    $selected ? "var(--bg-brand)" : "var(--bg-base)"};
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease,
    transform 0.1s ease;

  &:active:not(:disabled) {
    transform: scale(0.99);
  }

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const OptionText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
`;

const OptionLabel = styled.span<{ $selected: boolean }>`
  font-size: 15px;
  font-weight: 600;
  color: ${({ $selected }) =>
    $selected ? "var(--text-brand)" : "var(--text-primary)"};
  line-height: 1.35;
`;

const OptionDescription = styled.span`
  font-size: 13px;
  color: var(--text-tertiary);
  line-height: 1.4;
  word-break: keep-all;
`;

const RadioIndicator = styled.span<{ $selected: boolean }>`
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  border: 2px solid
    ${({ $selected }) =>
      $selected ? "var(--interactive-primary)" : "var(--border-default)"};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const RadioDot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  background-color: var(--interactive-primary);
`;
