import React from "react";
import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";
import { getPublicChatMessages } from "@/apis/chat";
import { PublicChatMessage, GetPublicChatMessagesResponse } from "@/types/chat";
import { mixpanelTrack } from "@/utils/mixpanel";

interface ChatPreviewWidgetProps {
  roomId: number;
}

const PASTEL_COLORS = [
  "var(--tt-color-2-bg)",
  "var(--tt-color-3-bg)",
  "var(--tt-color-0-bg)",
  "var(--tt-color-5-bg)",
  "var(--tt-color-8-bg)",
  "var(--tt-color-1-bg)",
];

const ChatPreviewWrapper = styled.div`
  border-radius: var(--radius-md);
  padding: 16px;
  width: 100%;
  min-height: 100px;
`;

// 인덱스에 따라 좌우 정렬을 결정하는 컨테이너
const MessageContainer = styled.div<{ isRight: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: ${(props) => (props.isRight ? "flex-end" : "flex-start")};
  margin-bottom: 12px;
  &:last-child {
    margin-bottom: 0;
  }
`;

const MessageContent = styled.div<{ isRight: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: ${(props) => (props.isRight ? "flex-end" : "flex-start")};
`;

const SenderName = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 4px;
`;

const MessageBubble = styled.div<{ isRight: boolean }>`
  display: flex;
  flex-direction: ${(props) => (props.isRight ? "row-reverse" : "row")};
  align-items: flex-end;
  gap: 6px;
`;

const Bubble = styled.div<{ backgroundColor: string; isRight: boolean }>`
  padding: 10px 14px;
  border-radius: ${(props) =>
    props.isRight ? "18px 2px 18px 18px" : "2px 18px 18px 18px"};
  font-size: 15px;
  line-height: 1.4;
  max-width: 240px;

  /* 줄바꿈 처리 */
  white-space: pre-wrap;
  word-break: break-word;

  /* 2줄 제한 및 말줄임표 처리 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;

  background-color: ${(props) => props.backgroundColor};
  color: var(--text-primary);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
`;

const TimeText = styled.span`
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
`;

const InfoText = styled.div`
  font-size: 14px;
  color: var(--text-tertiary);
  text-align: center;
  padding: 20px 0;
`;

const ChatPreviewWidget: React.FC<ChatPreviewWidgetProps> = ({ roomId }) => {
  const {
    data: response,
    isLoading,
    error,
  } = useQuery<GetPublicChatMessagesResponse, Error>({
    queryKey: ["publicChatMessages", roomId],
    queryFn: () => getPublicChatMessages(roomId),
    staleTime: 0,
    gcTime: 10 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <ChatPreviewWrapper>
        <InfoText>로딩 중...</InfoText>
      </ChatPreviewWrapper>
    );
  }

  if (error) {
    mixpanelTrack.nativeUtilFailed("채팅 미리보기 조회 실패", {
      bridgeAction: "getPublicChatMessages",
      stage: "서버_동기화",
      errorMessage: error,
      extra: { 채팅방_id: roomId },
    });
    return (
      <ChatPreviewWrapper>
        <InfoText>오류 발생: {error.message}</InfoText>
      </ChatPreviewWrapper>
    );
  }

  const messages = response?.data || [];

  if (messages.length === 0) {
    return (
      <ChatPreviewWrapper>
        <InfoText>메시지가 없습니다.</InfoText>
      </ChatPreviewWrapper>
    );
  }

  const latestMessages = messages.slice(0, 2).reverse();

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // messageId는 Number로 담을 수 없는 크기라 문자열이다. 색을 고를 뿐이니
  // 정밀도는 필요 없고, 마지막 자릿수만으로 고르게 흩어놓는다.
  const getPastelColor = (id: string) => {
    const lastDigit = Number(String(id).slice(-3)) || 0;
    return PASTEL_COLORS[lastDigit % PASTEL_COLORS.length];
  };

  return (
    <ChatPreviewWrapper>
      {latestMessages.map((message: PublicChatMessage, index: number) => {
        // index가 0이면 좌측, 1이면 우측 배치
        const isRight = index % 2 !== 0;

        return (
          <MessageContainer key={message.messageId} isRight={isRight}>
            <MessageContent isRight={isRight}>
              <SenderName>{message.senderNickname}</SenderName>
              <MessageBubble isRight={isRight}>
                <Bubble
                  backgroundColor={getPastelColor(message.messageId)}
                  isRight={isRight}
                >
                  {message.content === ""
                    ? "사진을 보냈습니다."
                    : message.content}
                </Bubble>
                <TimeText>{formatTime(message.createDate)}</TimeText>
              </MessageBubble>
            </MessageContent>
          </MessageContainer>
        );
      })}
    </ChatPreviewWrapper>
  );
};

export default ChatPreviewWidget;
