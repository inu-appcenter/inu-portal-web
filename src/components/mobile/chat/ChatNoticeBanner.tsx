import { useEffect, useState } from "react";
import styled from "styled-components";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ChatPinnedNotice } from "@/types/chat";
import { safeLocalStorage } from "@/utils/safeStorage";

interface ChatNoticeBannerProps {
  roomId: string;
  notice: ChatPinnedNotice | null | undefined;
  canManageNotice: boolean;
  onClearNotice: () => void;
}

export default function ChatNoticeBanner({
  roomId,
  notice,
  canManageNotice,
  onClearNotice,
}: ChatNoticeBannerProps) {
  const storageKey = `chatNoticeDismissed:${roomId}`;
  const [expanded, setExpanded] = useState(false);
  const [dismissedMessageId, setDismissedMessageId] = useState<string | null>(
    () => safeLocalStorage.getItem(storageKey),
  );

  useEffect(() => {
    setDismissedMessageId(safeLocalStorage.getItem(storageKey));
    setExpanded(false);
  }, [storageKey, notice?.messageId]);

  if (!notice || dismissedMessageId === notice.messageId) {
    return null;
  }

  const handleDismiss = () => {
    safeLocalStorage.setItem(storageKey, notice.messageId);
    setDismissedMessageId(notice.messageId);
    setExpanded(false);
  };

  return (
    <BannerWrapper>
      <SummaryRow type="button" onClick={() => setExpanded((prev) => !prev)}>
        <NoticeBadge>공지</NoticeBadge>
        <NoticeText $expanded={expanded}>{notice.content}</NoticeText>
        <ChevronSlot>
          {expanded ? (
            <ChevronUp size={16} color="var(--text-tertiary)" />
          ) : (
            <ChevronDown size={16} color="var(--text-tertiary)" />
          )}
        </ChevronSlot>
      </SummaryRow>

      {expanded && (
        <ExpandedFooter>
          <MetaText>{notice.senderNickname}</MetaText>
          <ActionRow>
            <GhostButton type="button" onClick={handleDismiss}>
              다시 보지 않기
            </GhostButton>
            {canManageNotice && (
              <DangerButton type="button" onClick={onClearNotice}>
                공지 내리기
              </DangerButton>
            )}
          </ActionRow>
        </ExpandedFooter>
      )}
    </BannerWrapper>
  );
}

const BannerWrapper = styled.div`
  position: fixed;
  top: var(--header-height, 56px);
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: var(--mobile-max-width, 100%);
  z-index: 40;
  background: var(--bg-base);
  border-bottom: 1px solid var(--border-default);
  box-sizing: border-box;
`;

const SummaryRow = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 16px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  box-sizing: border-box;
`;

const NoticeBadge = styled.span`
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--interactive-primary);
  background: rgba(37, 99, 235, 0.1);
  padding: 3px 6px;
  border-radius: 6px;
`;

const NoticeText = styled.span<{ $expanded: boolean }>`
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--text-primary);
  ${({ $expanded }) =>
    $expanded
      ? "white-space: pre-wrap; word-break: break-word;"
      : "overflow: hidden; text-overflow: ellipsis; white-space: nowrap;"}
`;

const ChevronSlot = styled.span`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
`;

const ExpandedFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px 10px;
  font-size: 12px;
`;

const MetaText = styled.span`
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const GhostButton = styled.button`
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  padding: 4px 6px;
  cursor: pointer;
`;

const DangerButton = styled.button`
  border: none;
  background: transparent;
  color: var(--text-error);
  font-size: 12px;
  font-weight: 600;
  padding: 4px 6px;
  cursor: pointer;
`;
