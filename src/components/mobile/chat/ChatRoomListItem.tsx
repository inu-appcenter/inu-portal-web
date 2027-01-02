import { useMemo } from "react";
import styled from "styled-components";
import { BellOff } from "lucide-react";
import { ChatIdentityMode, MyChatRoomResponseDto } from "@/types/chat";
import {
  normalizeProfileImageId,
  DEFAULT_PROFILE_IMAGE_ID,
} from "@/utils/userInfo";
import { formatTimeAgo } from "@/utils/date";
import Ripple from "@/components/common/Ripple";
import OpenChatThumbnail from "@/components/mobile/chat/OpenChatThumbnail";
import { resolveRoomChatMode } from "@/utils/chatNotificationMode";

const IDENTITY_MODE_LABEL: Record<ChatIdentityMode, string> = {
  ANONYMOUS: "익명",
  NICKNAME: "닉네임",
  REAL_NAME: "실명",
};

interface ChatRoomListItemProps {
  room: MyChatRoomResponseDto;
  onClick: (roomId: number) => void;
}

export default function ChatRoomListItem({
  room,
  onClick,
}: ChatRoomListItemProps) {
  const safeFireId = normalizeProfileImageId(
    room.senderProfileImageNumber,
    DEFAULT_PROFILE_IMAGE_ID,
  );

  const isGroupChat = room.type === "PERSONAL" && room.currentParticipants >= 3;
  const isThreeParticipants = isGroupChat && room.currentParticipants === 3;
  const defaultProfileUrl = `https://portal.inuappcenter.kr/images/profile/${DEFAULT_PROFILE_IMAGE_ID}`;
  const singleProfileUrl = room.thumbnailUrl
    ? room.thumbnailUrl
    : `https://portal.inuappcenter.kr/images/profile/${safeFireId}`;

  const participantImageUrls = useMemo(() => {
    if (!room.participantProfileImageNumbers || room.participantProfileImageNumbers.length === 0) {
      return [];
    }
    return room.participantProfileImageNumbers.map((num) => {
      const safeId = normalizeProfileImageId(num, DEFAULT_PROFILE_IMAGE_ID);
      return `https://portal.inuappcenter.kr/images/profile/${safeId}`;
    });
  }, [room.participantProfileImageNumbers]);

  return (
    <ItemWrapper onClick={() => onClick(room.roomId)}>
      <Ripple />
      <InnerContent>
        <ProfileContainer>
          {room.type === "OPEN" ? (
            <OpenChatThumbnail
              roomId={room.roomId}
              thumbnailUrl={room.thumbnailUrl}
              size={48}
              borderRadius={14}
            />
          ) : isGroupChat ? (
            <AvatarStackArea>
              {isThreeParticipants
                ? [0, 1, 2].map((idx) => {
                    const avatarUrl = participantImageUrls[idx] || (idx === 0 ? singleProfileUrl : defaultProfileUrl);
                    return (
                      <StackAvatarItem
                        key={idx}
                        $isThreeLayout={true}
                        className={`three-pos-${idx}`}
                      >
                        <img
                          src={avatarUrl}
                          alt=""
                          onError={(e) => {
                            const img = e.target as HTMLImageElement;
                            if (img.src !== defaultProfileUrl) {
                              img.src = defaultProfileUrl;
                            }
                          }}
                        />
                      </StackAvatarItem>
                    );
                  })
                : [0, 1, 2, 3].map((idx) => {
                    const avatarUrl = participantImageUrls[idx] || (idx === 0 ? singleProfileUrl : defaultProfileUrl);
                    return (
                      <StackAvatarItem
                        key={idx}
                        $isThreeLayout={false}
                        className={`grid-pos-${idx}`}
                      >
                        <img
                          src={avatarUrl}
                          alt=""
                          onError={(e) => {
                            const img = e.target as HTMLImageElement;
                            if (img.src !== defaultProfileUrl) {
                              img.src = defaultProfileUrl;
                            }
                          }}
                        />
                      </StackAvatarItem>
                    );
                  })}
            </AvatarStackArea>
          ) : (
            <SingleAvatarArea>
              <ProfileImage
                src={singleProfileUrl}
                alt="Profile"
                $visible={true}
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  if (img.src !== defaultProfileUrl) {
                    img.src = defaultProfileUrl;
                  }
                }}
              />
              <DefaultProfileIcon className="fallback">
                <img
                  src={defaultProfileUrl}
                  alt="Default Profile"
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                />
              </DefaultProfileIcon>
            </SingleAvatarArea>
          )}
        </ProfileContainer>
        <ContentArea>
          <TopRow>
            <TitleArea>
              {room.type === "OPEN" && (
                <OpenChatIndicator role="img" aria-label="오픈채팅" title="오픈채팅">
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 3C6.48 3 2 6.82 2 11.5c0 2.02.84 3.87 2.24 5.32-.16 1.46-.75 2.75-1.58 3.74a.5.5 0 0 0 .39.82c2.17 0 4.02-.67 5.36-1.45 1.12.37 2.33.57 3.59.57 5.52 0 10-3.82 10-8.5S17.52 3 12 3z" />
                  </svg>
                </OpenChatIndicator>
              )}
              <div className="title">
                {room.friendAlias ? `${room.friendAlias} (${room.title})` : room.title}
              </div>
              {room.official && <OfficialTag>공식</OfficialTag>}
              {room.type === "OPEN" &&
                !room.official &&
                room.identityMode === "ANONYMOUS" && (
                  <IdentityTag>{IDENTITY_MODE_LABEL[room.identityMode]}</IdentityTag>
                )}
              {room.type === "OPEN" && room.joinClosed && (
                <ClosedTag>마감</ClosedTag>
              )}
              {room.currentParticipants > 1 && (
                <ParticipantCountBadge>
                  <span className="count">{room.currentParticipants}</span>
                </ParticipantCountBadge>
              )}
              {resolveRoomChatMode(room) !== "NORMAL" && (
                <BellOff
                  size={14}
                  color="var(--gray-500)"
                  style={{ flexShrink: 0 }}
                  aria-label={
                    resolveRoomChatMode(room) === "OFF"
                      ? "알림 받지 않기"
                      : "무음 알림"
                  }
                />
              )}
            </TitleArea>
            <div className="time">{formatTimeAgo(room.lastMessageTime)}</div>
          </TopRow>
          <BottomRow>
            <div className="last-message">
              {room.lastMessage === ""
                ? "사진을 보냈습니다."
                : room.lastMessage || "메시지가 없습니다."}
            </div>
            {room.unreadCount > 0 && (
              <UnreadBadge>
                {room.unreadCount > 99 ? "99+" : room.unreadCount}
              </UnreadBadge>
            )}
          </BottomRow>
        </ContentArea>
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

const ProfileContainer = styled.div`
  width: 74px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const SingleAvatarArea = styled.div`
  width: 48px;
  height: 48px;
  border-radius: 999px;
  background-color: var(--border-brand-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
`;

const ProfileImage = styled.img<{ $visible?: boolean }>`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  position: relative;
  z-index: 2;
  display: ${(props) => (props.$visible ? "block" : "none")};
`;

const DefaultProfileIcon = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background-color: var(--border-brand-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
`;

const AvatarStackArea = styled.div`
  width: 56px;
  height: 56px;
  position: relative;
  flex-shrink: 0;
`;

const StackAvatarItem = styled.div<{ $isThreeLayout?: boolean }>`
  position: absolute;
  width: ${({ $isThreeLayout }) => ($isThreeLayout ? "28px" : "26px")};
  height: ${({ $isThreeLayout }) => ($isThreeLayout ? "28px" : "26px")};
  border-radius: 999px;
  border: 2px solid var(--bg-base);
  background-color: var(--border-brand-subtle);
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  /* 3명일 때: 피라미드 형태 (상단 중앙 1개, 하단 좌/우 2개) */
  &.three-pos-0 {
    top: 2px;
    left: 50%;
    transform: translateX(-50%);
  }
  &.three-pos-1 {
    bottom: 2px;
    left: 2px;
  }
  &.three-pos-2 {
    bottom: 2px;
    right: 2px;
  }

  /* 4명 이상일 때: 2x2 그리드 */
  &.grid-pos-0 {
    top: 3px;
    left: 3px;
  }
  &.grid-pos-1 {
    top: 3px;
    right: 3px;
  }
  &.grid-pos-2 {
    bottom: 4px;
    left: 3px;
  }
  &.grid-pos-3 {
    bottom: 4px;
    right: 3px;
  }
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

const TopRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;

  .time {
    font-family: Pretendard;
    color: var(--text-disabled);
    font-size: 12px;
    font-weight: 400;
    line-height: 16px;
    flex-shrink: 0;
    text-align: right;
  }
`;

const TitleArea = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  overflow: hidden;
  min-width: 0;
  flex: 1;

  .title {
    font-family: Pretendard;
    font-weight: 600;
    font-size: 16px;
    line-height: 1.4;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const ParticipantCountBadge = styled.div`
  background-color: var(--bg-disabled);
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  .count {
    font-family: Pretendard;
    font-weight: 500;
    font-size: 12px;
    line-height: 1.4;
    color: var(--text-tertiary);
  }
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

const ClosedTag = styled(IdentityTag)`
  color: var(--text-tertiary);
  background: var(--bg-disabled);
`;

const OpenChatIndicator = styled.span`
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--text-tertiary);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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

const BottomRow = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;

  .last-message {
    font-family: Pretendard;
    font-size: 14px;
    font-weight: 400;
    line-height: 1.6;
    color: var(--text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
    min-width: 0;

    .sender {
      color: var(--text-tertiary);
      font-weight: 500;
    }
  }
`;

const UnreadBadge = styled.div`
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-family: Pretendard;
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  padding: 2px 4px;
  border-radius: 999px;
  min-width: 20px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;
