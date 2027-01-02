import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useMemo, useState } from "react";
import styled, { keyframes } from "styled-components";
import { getChatMessageReactions } from "@/apis/chat";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import { ChatMessageReactionDetail } from "@/types/chat";
import {
  DEFAULT_PROFILE_IMAGE_ID,
  normalizeProfileImageId,
} from "@/utils/userInfo";
import { sanitizeErrorMessage, trackEvent } from "@/utils/mixpanel";

interface ChatReactionUsersSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomId: number | string;
  messageId: string | null;
  initialEmoji?: string | null;
}

const ALL_TAB = "ALL";

export default function ChatReactionUsersSheet({
  open,
  onOpenChange,
  roomId,
  messageId,
  initialEmoji,
}: ChatReactionUsersSheetProps) {
  useSheetBackHandler(open, () => onOpenChange(false), true);

  const [items, setItems] = useState<ChatMessageReactionDetail[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(ALL_TAB);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!open || !messageId) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    getChatMessageReactions(roomId, messageId)
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setItems(rows);
        if (initialEmoji && rows.some((row) => row.emoji === initialEmoji)) {
          setActiveTab(initialEmoji);
        } else {
          setActiveTab(ALL_TAB);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        trackEvent("[채팅] 공감 목록 조회 실패", {
          오류_메시지: sanitizeErrorMessage(err),
        });
        setError("공감 목록을 불러오지 못했어요.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, roomId, messageId, initialEmoji, reloadTick]);

  const tabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.emoji, (counts.get(item.emoji) ?? 0) + 1);
    }
    return [
      { key: ALL_TAB, label: "전체", count: items.length },
      ...Array.from(counts.entries()).map(([emoji, count]) => ({
        key: emoji,
        label: emoji,
        count,
      })),
    ];
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeTab === ALL_TAB) {
      return items;
    }
    return items.filter((item) => item.emoji === activeTab);
  }, [items, activeTab]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Overlay />
        <SheetContent>
          <SheetHeader>
            <SheetTitle>공감한 사람</SheetTitle>
            <CloseButton
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="닫기"
            >
              ✕
            </CloseButton>
          </SheetHeader>

          {!loading && !error && items.length > 0 && (
            <TabsRow role="tablist" aria-label="공감 이모지 필터">
              {tabs.map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <TabButton
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    $active={selected}
                    onClick={() => {
                      trackEvent("[채팅] 공감 목록 탭 전환", {
                        필터_유형: tab.key === ALL_TAB ? "전체" : "이모지",
                      });
                      setActiveTab(tab.key);
                    }}
                  >
                    <span>{tab.label}</span>
                    <TabCount>{tab.count}</TabCount>
                  </TabButton>
                );
              })}
            </TabsRow>
          )}

          <ListArea>
            {loading && <StateText>불러오는 중...</StateText>}

            {!loading && error && (
              <StateBox>
                <StateText>{error}</StateText>
                <RetryButton
                  type="button"
                  onClick={() => setReloadTick((prev) => prev + 1)}
                >
                  다시 시도
                </RetryButton>
              </StateBox>
            )}

            {!loading && !error && filteredItems.length === 0 && (
              <StateText>아직 남긴 공감이 없어요</StateText>
            )}

            {!loading &&
              !error &&
              filteredItems.map((item, idx) => {
                const safeFireId = normalizeProfileImageId(
                  item.fireId,
                  DEFAULT_PROFILE_IMAGE_ID,
                );
                const avatarUrl = `https://portal.inuappcenter.kr/images/profile/${safeFireId}`;
                return (
                  <UserRow
                    key={`${item.emoji}-${item.chatRoomMemberId ?? "x"}-${idx}`}
                  >
                    <Avatar src={avatarUrl} alt="" />
                    <UserInfo>
                      <DisplayName>{item.displayName}</DisplayName>
                      {item.isMe && <MeBadge>나</MeBadge>}
                    </UserInfo>
                    {activeTab === ALL_TAB && (
                      <RowEmoji aria-label={`공감 ${item.emoji}`}>
                        {item.emoji}
                      </RowEmoji>
                    )}
                  </UserRow>
                );
              })}
          </ListArea>
        </SheetContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const slideUp = keyframes`
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
`;

const Overlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  background-color: var(--bg-dim);
  z-index: 19999;
  animation: ${fadeIn} 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
`;

const SheetContent = styled(Dialog.Content)`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  margin: 0 auto;
  width: 100%;
  max-width: 480px;
  max-height: 70dvh;
  background-color: var(--bg-base);
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  z-index: 20000;
  outline: none;
  overflow: hidden;
  animation: ${slideUp} 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
`;

const SheetHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
  flex-shrink: 0;
`;

const SheetTitle = styled(Dialog.Title)`
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.4;
`;

const CloseButton = styled.button`
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 16px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:active {
    background-color: var(--bg-subtle);
  }
`;

const TabsRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 20px 12px;
  border-bottom: 1px solid var(--border-default);
  overflow-x: auto;
  flex-shrink: 0;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const TabButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border-radius: 16px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background-color: ${({ $active }) =>
    $active ? "rgba(37, 99, 235, 0.08)" : "var(--bg-base)"};
  color: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--text-secondary)"};
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 600 : 500)};
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
`;

const TabCount = styled.span`
  font-variant-numeric: tabular-nums;
`;

const ListArea = styled.div`
  flex: 1;
  min-height: 120px;
  max-height: 55dvh;
  overflow-y: auto;
  padding: 8px 20px calc(16px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const UserRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 8px 0;
`;

const Avatar = styled.img`
  width: 36px;
  height: 36px;
  border-radius: 50%;
  object-fit: cover;
  background-color: var(--bg-subtle);
  flex-shrink: 0;
`;

const UserInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const DisplayName = styled.span`
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const MeBadge = styled.span`
  flex-shrink: 0;
  padding: 2px 6px;
  border-radius: 6px;
  background-color: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
`;

const RowEmoji = styled.span`
  flex-shrink: 0;
  font-size: 16px;
  line-height: 1;
`;

const StateBox = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 0;
`;

const StateText = styled.p`
  margin: 0;
  padding: 32px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
`;

const RetryButton = styled.button`
  height: 36px;
  padding: 0 16px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background-color: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &:active {
    background-color: var(--bg-subtle);
  }
`;
