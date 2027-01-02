import React from "react";
import styled, { keyframes } from "styled-components";
import { useQuery } from "@tanstack/react-query";
import { getPublicOpenChatRooms } from "@/apis/chat";
import { OpenChatRoomResponseDto } from "@/types/chat";
import Box from "@/components/common/Box";
import Divider from "@/components/common/Divider";
import Skeleton from "@/components/common/Skeleton";
import OpenChatRoomListItem from "@/components/mobile/chat/OpenChatRoomListItem";
import {
  MAIN_LIST_MAX_WIDTH,
  MOBILE_PAGE_GUTTER,
  TABLET_MEDIA,
} from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { trackEvent } from "@/utils/mixpanel";

interface ChatLoggedOutViewProps {
  onLoginClick: () => void;
  onRoomClick: (room: OpenChatRoomResponseDto) => void;
}

export default function ChatLoggedOutView({
  onLoginClick,
  onRoomClick,
}: ChatLoggedOutViewProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["publicOpenChatRooms"],
    queryFn: () => getPublicOpenChatRooms(0, 5),
    retry: false,
    staleTime: 1000 * 60 * 2,
  });

  const rooms = data?.data?.content ?? [];
  const showPreviewSection = isLoading || rooms.length > 0;

  return (
    <Container>
      <GateSection>
        <Title>로그인하고 대화를 시작해보세요</Title>
        <Description>
          친구와 시간표를 비교하고, 학과·관심사 오픈채팅에 참여할 수 있어요.
        </Description>
        <LoginButton
          type="button"
          onClick={() => {
            trackEvent("[채팅] 비로그인 로그인 버튼 클릭");
            onLoginClick();
          }}
        >
          포털 계정으로 로그인하기
        </LoginButton>
      </GateSection>

      {showPreviewSection && (
        <PreviewSection>
          <SectionTitle>지금 열린 오픈채팅</SectionTitle>
          <Box>
            <ListWrapper>
              {isLoading ? (
                [1, 2, 3].map((item, idx) => (
                  <React.Fragment key={item}>
                    <SkeletonRow>
                      <SkeletonAvatarSlot>
                        <Skeleton width="48px" height="48px" circle={false} />
                      </SkeletonAvatarSlot>
                      <SkeletonText>
                        <Skeleton width="45%" height="18px" />
                        <Skeleton width="35%" height="14px" />
                      </SkeletonText>
                    </SkeletonRow>
                    {idx < 2 && <Divider margin="0" />}
                  </React.Fragment>
                ))
              ) : (
                rooms.map((room, index) => (
                  <React.Fragment key={room.roomId}>
                    <OpenChatRoomListItem
                      room={room}
                      onClick={() => {
                        trackEvent("[채팅] 비로그인 오픈채팅 미리보기 클릭", {
                          채팅방_id: room.roomId,
                        });
                        onRoomClick(room);
                      }}
                    />
                    {index < rooms.length - 1 && <Divider margin="0" />}
                  </React.Fragment>
                ))
              )}
            </ListWrapper>
          </Box>
        </PreviewSection>
      )}
    </Container>
  );
}

const fadeUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 32px;
  padding: calc(var(--header-height, 56px) + 24px) ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};
  box-sizing: border-box;
  width: 100%;

  @media ${TABLET_MEDIA} {
    max-width: ${MAIN_LIST_MAX_WIDTH};
    margin: 0 auto;
    padding: calc(var(--header-height, 56px) + 32px) 20px 48px;
  }
`;

const GateSection = styled.section`
  display: flex;
  flex-direction: column;
  padding-top: 12px;
  animation: ${fadeUp} 320ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.02em;
  color: var(--text-primary);
`;

const Description = styled.p`
  margin: 8px 0 24px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-secondary);
`;

const LoginButton = styled.button`
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 14px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 120ms ease, background-color 150ms ease;

  &:active {
    transform: scale(0.98);
    background-color: var(--interactive-primary-pressed);
  }
`;

const PreviewSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  animation: ${fadeUp} 380ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
`;

const SectionTitle = styled.h3`
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const ListWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const SkeletonRow = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 0 16px 0 0;
  box-sizing: border-box;
`;

const SkeletonAvatarSlot = styled.div`
  width: 74px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const SkeletonText = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
`;
