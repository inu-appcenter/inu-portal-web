import styled from "styled-components";
import Icon from "@/components/common/Icon";
import { ChatIdentityMode, OpenChatRoomResponseDto } from "@/types/chat";
import Ripple from "@/components/common/Ripple";
import OpenChatThumbnail from "@/components/mobile/chat/OpenChatThumbnail";

const IDENTITY_MODE_LABEL: Record<ChatIdentityMode, string> = {
  ANONYMOUS: "익명",
  NICKNAME: "닉네임",
  REAL_NAME: "실명",
};

interface OpenChatRoomListItemProps {
  room: OpenChatRoomResponseDto;
  onClick: (roomId: number) => void;
}

export default function OpenChatRoomListItem({
  room,
  onClick,
}: OpenChatRoomListItemProps) {
  const identityMode: ChatIdentityMode =
    room.identityMode ?? (room.anonymous ? "ANONYMOUS" : "NICKNAME");
  return (
    <ItemWrapper onClick={() => onClick(room.roomId)}>
      <Ripple />
      <InnerContent>
        <AvatarSlot>
          <OpenChatThumbnail
            roomId={room.roomId}
            thumbnailUrl={room.thumbnailUrl}
            size={48}
            borderRadius={14}
          />
        </AvatarSlot>
        <ContentArea>
          <TitleArea>
            <Title>{room.title}</Title>
            <IdentityTag>{IDENTITY_MODE_LABEL[identityMode]}</IdentityTag>
            {room.official && <OfficialTag>공식</OfficialTag>}
          </TitleArea>
          <MetaRow>
            <ParticipantCount>
              <Icon name="users" size={14} color="var(--text-tertiary)" />
              <span>{room.currentParticipants}명</span>
            </ParticipantCount>
            {room.description && <DescriptionText>{room.description}</DescriptionText>}
          </MetaRow>
        </ContentArea>
        <JoinButton $joined={room.joined}>
          {room.joined ? "참여중" : "참여하기"}
        </JoinButton>
      </InnerContent>
    </ItemWrapper>
  );
}

const InnerContent = styled.div`
  display: flex;
  flex-direction: row;
  gap: 4px;
  align-items: center;
  width: 100%;
  transition: transform 0.12s ease-in-out;
`;

const ItemWrapper = styled.div`
  display: flex;
  box-sizing: border-box;
  padding: 0 16px 0 0;
  min-height: 72px;
  cursor: pointer;
  width: 100%;
  position: relative;
  overflow: hidden;

  &.active-touch {
    ${InnerContent} {
      transform: scale(0.97);
    }
  }
`;

const AvatarSlot = styled.div`
  width: 74px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const ContentArea = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 4px;
  min-width: 0;
  padding: 12px 0;
  justify-content: center;
`;

const TitleArea = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
  min-width: 0;
`;

const Title = styled.div`
  font-family: Pretendard;
  color: var(--text-secondary);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const IdentityTag = styled.span`
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-secondary);
  background: var(--bg-muted);
  padding: 2px 6px;
  border-radius: 6px;
  flex-shrink: 0;
`;

const OfficialTag = styled.span`
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--text-inverse);
  background: var(--gray-900);
  padding: 2px 6px;
  border-radius: 6px;
  flex-shrink: 0;
`;

const MetaRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-family: Pretendard;
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-tertiary);
`;

const ParticipantCount = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
`;

const DescriptionText = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;

  &::before {
    content: "·";
    margin-right: 6px;
    color: var(--text-disabled);
  }
`;

const JoinButton = styled.div<{ $joined?: boolean }>`
  height: 30px;
  padding: 0 12px;
  margin-left: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: ${(props) => (props.$joined ? "var(--bg-base)" : "var(--bg-muted)")};
  color: ${(props) => (props.$joined ? "var(--text-primary)" : "var(--interactive-primary)")};
  border: ${(props) => (props.$joined ? "1px solid var(--border-default)" : "none")};
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;

  &:active {
    background-color: ${(props) => (props.$joined ? "var(--bg-muted)" : "var(--gray-200)")};
  }
`;