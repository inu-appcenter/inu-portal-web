import * as Dialog from "@radix-ui/react-dialog";
import styled, { keyframes } from "styled-components";
import Box from "@/components/common/Box";
import BottomButtonGroup from "@/components/common/BottomButtonGroup";
import { ChatIdentityMode, OpenChatRoomResponseDto } from "@/types/chat";
import { Calendar, Crown } from "lucide-react";
import Icon from "@/components/common/Icon";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import useUserStore from "@/stores/useUserStore";
import { trackEvent } from "@/utils/mixpanel";

const IDENTITY_MODE_LABEL: Record<ChatIdentityMode, string> = {
  ANONYMOUS: "익명",
  NICKNAME: "닉네임",
  REAL_NAME: "실명",
};

const contentShow = keyframes`
  from { opacity: 0; transform: translate(-50%, -48%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

interface OpenChatPreviewModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  room: OpenChatRoomResponseDto | null;
}

export default function OpenChatPreviewModal({
  isOpen,
  onOpenChange,
  room,
}: OpenChatPreviewModalProps) {
  useSheetBackHandler(isOpen, () => onOpenChange(false), Boolean(room));
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const isLoggedIn = userInfo.id !== 0;

  if (!room) return null;

  const identityMode: ChatIdentityMode =
    room.identityMode ?? (room.anonymous ? "ANONYMOUS" : "NICKNAME");

  const handleJoin = () => {
    trackEvent("[채팅] 오픈채팅 미리보기 참여 클릭", {
      채팅방_id: room.roomId,
      로그인_여부: isLoggedIn,
      기참여_여부: Boolean(room.joined),
      공식_여부: Boolean(room.official),
    });
    onOpenChange(false);
    const targetPath = `${ROUTES.CHAT.ROOT}/${room.roomId}`;
    if (!isLoggedIn) {
      navigate(`${ROUTES.LOGIN}?redirect=${encodeURIComponent(targetPath)}`);
      return;
    }
    navigate(targetPath);
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent>
          <Box
            style={{
              width: "100%",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: "0",
              alignItems: "stretch",
              overflow: "hidden",
            }}
          >
            <Header>
              <ThumbnailWrapper>
                {room.thumbnailUrl && (
                  <Thumbnail
                    src={`${import.meta.env.VITE_API_BASE_URL}${room.thumbnailUrl}`.replace(/(?<!:)\/\/+/g, '/')}
                    alt="Room Thumbnail"
                    onError={(e) => {
                      /* 이미지 로드 실패 시 숨김 처리 */
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                )}
                <DefaultIcon className="fallback">
                  <Icon name="users" size={32} color="var(--gray-300)" />
                </DefaultIcon>
                {room.official && <OfficialBadge>공식</OfficialBadge>}
              </ThumbnailWrapper>
              <TitleSection>
                <Title>{room.title}</Title>
                <ModeBadge>{IDENTITY_MODE_LABEL[identityMode]}</ModeBadge>
              </TitleSection>
            </Header>

            <ContentArea>
              <InfoGrid>
                <InfoItem>
                  <Crown size={16} color="var(--gray-500)" />
                  <span className="label">방장</span>
                  <span className="value">{room.ownerNickname}</span>
                </InfoItem>
                <InfoItem>
                  <Icon name="users" size={16} color="var(--gray-500)" />
                  <span className="label">참여 인원</span>
                  <span className="value">{room.currentParticipants} / {room.maxCapacity}</span>
                </InfoItem>
                <InfoItem>
                  <Calendar size={16} color="var(--gray-500)" />
                  <span className="label">생성일</span>
                  <span className="value">
                    {room.createDate
                      ? new Date(room.createDate).toLocaleDateString()
                      : "-"}
                  </span>
                </InfoItem>
              </InfoGrid>

              {room.description && (
                <DescriptionSection>
                  <div className="section-title">
                    <Icon name="info" size={14} />
                    채팅방 소개
                  </div>
                  <DescriptionText>{room.description}</DescriptionText>
                </DescriptionSection>
              )}
            </ContentArea>

            <BottomButtonGroup
              leftButton={{
                label: "닫기",
                onClick: () => onOpenChange(false),
                backgroundColor: "var(--bg-muted)",
                textColor: "var(--text-primary)",
              }}
              rightButton={{
                label: !isLoggedIn
                  ? "로그인하고 참여하기"
                  : room.joined
                    ? "참여 중"
                    : "참여하기",
                onClick: handleJoin,
                backgroundColor:
                  isLoggedIn && room.joined
                    ? "rgba(59, 130, 246, 0.12)"
                    : "var(--interactive-primary)",
                textColor:
                  isLoggedIn && room.joined
                    ? "var(--interactive-primary)"
                    : "var(--text-on-brand)",
              }}
              padding="16px 24px 24px"
              height="88px"
              position="static"
            />
          </Box>
        </StyledContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const StyledOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  animation: ${fadeIn} 200ms ease-out;
`;

const StyledContent = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90vw;
  max-width: 400px;
  z-index: 1001;
  display: flex;
  flex-direction: column;
  outline: none;
  background: var(--bg-base);
  border-radius: 24px;
  animation: ${contentShow} 200ms cubic-bezier(0.16, 1, 0.3, 1);
`;

const Header = styled.div`
  padding: 32px 24px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
`;

const ThumbnailWrapper = styled.div`
  position: relative;
  width: 80px;
  height: 80px;
`;

const Thumbnail = styled.img`
  width: 80px;
  height: 80px;
  border-radius: 24px;
  object-fit: cover;
  border: 1px solid var(--border-default);
  position: relative;
  z-index: 2;
  background-color: var(--bg-muted);
`;

const DefaultIcon = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 24px;
  background-color: var(--bg-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  border: 1px solid var(--border-default);
`;

const OfficialBadge = styled.div`
  position: absolute;
  top: -6px;
  right: -6px;
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
  border: 2px solid var(--bg-base);
  z-index: 3;
`;

const TitleSection = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
`;

const ModeBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
`;

const Title = styled.h2`
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  line-height: 1.4;
`;

const ContentArea = styled.div`
  padding: 8px 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

const InfoGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  background: var(--bg-subtle);
  padding: 16px;
  border-radius: 16px;
`;

const InfoItem = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  
  .label {
    color: var(--text-tertiary);
    font-weight: 500;
    min-width: 60px;
  }
  
  .value {
    color: var(--text-primary);
    font-weight: 600;
  }
`;

const DescriptionSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  
  .section-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 700;
    color: var(--text-tertiary);
  }
`;

const DescriptionText = styled.div`
  font-size: 15px;
  color: var(--text-secondary);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
`;
