import * as Dialog from "@radix-ui/react-dialog";
import styled, { keyframes } from "styled-components";
import { ChatIdentityMode, ChatRoom } from "@/types/chat";
import OpenChatThumbnail from "@/components/mobile/chat/OpenChatThumbnail";

const IDENTITY_MODE_LABEL: Record<ChatIdentityMode, string> = {
  ANONYMOUS: "익명",
  NICKNAME: "닉네임",
  REAL_NAME: "실명",
};

interface ChatRoomInfoModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  roomInfo: ChatRoom | null | undefined;
  participantCount: number;
  canEdit: boolean;
  onEditClick: () => void;
}

function formatCreatedDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}

export default function ChatRoomInfoModal({
  isOpen,
  onOpenChange,
  roomInfo,
  participantCount,
  canEdit,
  onEditClick,
}: ChatRoomInfoModalProps) {
  if (!roomInfo) return null;

  const identityMode: ChatIdentityMode =
    roomInfo.identityMode ?? (roomInfo.anonymous ? "ANONYMOUS" : "NICKNAME");
  const isOfficial = Boolean(roomInfo.official ?? roomInfo.isOfficial);
  const createdDate = formatCreatedDate(roomInfo.createDate);
  const description = roomInfo.description?.trim();

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent aria-describedby={undefined}>
          <Header>
            <OpenChatThumbnail
              roomId={roomInfo.id}
              thumbnailUrl={roomInfo.thumbnailUrl}
              size={56}
              borderRadius={16}
            />
            <HeaderText>
              <RoomTitle>{roomInfo.title}</RoomTitle>
              <TagRow>
                <Tag>{IDENTITY_MODE_LABEL[identityMode]}</Tag>
                <StatusTag $closed={Boolean(roomInfo.joinClosed)}>
                  {roomInfo.joinClosed ? "마감" : "모집 중"}
                </StatusTag>
                {isOfficial && <OfficialTag>공식</OfficialTag>}
              </TagRow>
            </HeaderText>
          </Header>

          <Body>
            <DescriptionBox $empty={!description}>
              {description || "등록된 방 소개가 없어요."}
            </DescriptionBox>

            <MetaList>
              <MetaRow>
                <MetaLabel>참여 인원</MetaLabel>
                <MetaValue>{participantCount}명</MetaValue>
              </MetaRow>
              {createdDate && (
                <MetaRow>
                  <MetaLabel>개설일</MetaLabel>
                  <MetaValue>{createdDate}</MetaValue>
                </MetaRow>
              )}
            </MetaList>
          </Body>

          <Footer>
            <SecondaryButton
              type="button"
              onClick={() => onOpenChange(false)}
            >
              닫기
            </SecondaryButton>
            {canEdit && (
              <PrimaryButton
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onEditClick();
                }}
              >
                정보 수정하기
              </PrimaryButton>
            )}
          </Footer>
        </StyledContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const contentShow = keyframes`
  from { opacity: 0; transform: translate(-50%, -48%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const StyledOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 2000;
  background-color: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  animation: ${fadeIn} 180ms ease-out;
`;

const StyledContent = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90vw;
  max-width: 360px;
  z-index: 2001;
  background-color: var(--bg-base);
  border-radius: 20px;
  padding: 24px 20px 20px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  outline: none;
  animation: ${contentShow} 200ms cubic-bezier(0.16, 1, 0.3, 1);
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const HeaderText = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const RoomTitle = styled(Dialog.Title)`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--text-primary);
  word-break: break-word;
`;

const TagRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const Tag = styled.span`
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  padding: 3px 7px;
  border-radius: 6px;
  color: var(--text-secondary);
  background: var(--bg-muted);
`;

const StatusTag = styled(Tag)<{ $closed: boolean }>`
  color: ${(props) =>
    props.$closed ? "var(--text-tertiary)" : "var(--interactive-primary)"};
  background: ${(props) =>
    props.$closed ? "var(--bg-disabled)" : "rgba(37, 99, 235, 0.1)"};
`;

const OfficialTag = styled(Tag)`
  color: var(--text-inverse);
  background: var(--gray-900);
`;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const DescriptionBox = styled.div<{ $empty: boolean }>`
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--bg-muted);
  font-size: 14px;
  line-height: 1.5;
  color: ${(props) =>
    props.$empty ? "var(--text-tertiary)" : "var(--text-secondary)"};
  white-space: pre-wrap;
  word-break: break-word;
`;

const MetaList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 2px 0;
`;

const MetaRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
`;

const MetaLabel = styled.span`
  color: var(--text-tertiary);
`;

const MetaValue = styled.span`
  color: var(--text-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`;

const Footer = styled.div`
  display: flex;
  gap: 8px;
  padding-top: 4px;
`;

const SecondaryButton = styled.button`
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 12px;
  background: var(--bg-muted);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

const PrimaryButton = styled.button`
  flex: 1;
  height: 44px;
  border: none;
  border-radius: 12px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;
