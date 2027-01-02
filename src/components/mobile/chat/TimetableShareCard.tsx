import React, { useRef } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import Icon from "@/components/common/Icon";
import { TimetableShareExtraData, TimetableShareTimeSlot } from "@/types/chat";
import { ROUTES } from "@/constants/routes";
import { useFriendCompareExposure } from "@/hooks/useFriendCompareExposure";
import { trackEvent } from "@/utils/mixpanel";

interface TimetableShareCardProps {
  extraData?: string | null;
  content?: string;
  isMe?: boolean;
  roomId?: string | number;
}

const DAYS_SHORT_KOREAN = ["월", "화", "수", "목", "금", "토", "일"];

const formatTime = (time: number) => {
  const h = Math.floor(time);
  const m = Math.round((time - h) * 60);
  const hStr = h < 10 ? `0${h}` : `${h}`;
  const mStr = m < 10 ? `0${m}` : `${m}`;
  return `${hStr}:${mStr}`;
};

const formatDuration = (hours: number) => {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  return `${m}분`;
};

export default function TimetableShareCard({
  extraData,
  isMe,
  roomId,
}: TimetableShareCardProps) {
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  useFriendCompareExposure("채팅 공강 공유 카드", { ref: cardRef, properties: { is_me: !!isMe } });

  let parsedData: TimetableShareExtraData | null = null;
  if (extraData) {
    try {
      parsedData = JSON.parse(extraData);
    } catch (e) {
      console.error("Failed to parse TimetableShareExtraData", e);
    }
  }

  const friendIds = parsedData?.friendIds || [];
  const memberIds = parsedData?.memberIds || [];
  const topTimes = parsedData?.topFreeTimes || [];

  const handleNavigate = (e: React.MouseEvent) => {
    e.stopPropagation();
    trackEvent("[채팅] 공강 공유 카드 클릭", {
      채팅방_id: roomId,
      본인_메시지_여부: Boolean(isMe),
      추천_슬롯_수: topTimes.length,
    });
    const queryParams = new URLSearchParams();
    if (roomId != null && String(roomId).trim() !== "") {
      queryParams.set("roomId", String(roomId));
    }
    if (parsedData?.semesterId != null) {
      queryParams.set("semesterId", String(parsedData.semesterId));
    }
    if (memberIds.length > 0) {
      queryParams.set("memberIds", memberIds.join(","));
    } else if (friendIds.length > 0) {
      queryParams.set("ids", friendIds.join(","));
    }
    queryParams.set("tab", "free");
    navigate(`${ROUTES.TIMETABLE.COMPARE}?${queryParams.toString()}`);
  };

  const getSlotCountLabel = (slot: TimetableShareTimeSlot) => {
    if (typeof slot.count === "number") {
      return `${slot.count}명`;
    }
    if (typeof slot.peopleCount === "number") {
      return `${slot.peopleCount}명`;
    }
    return formatDuration(slot.duration);
  };

  return (
    <CardContainer ref={cardRef} $isMe={isMe} onClick={handleNavigate}>
      <CardHeader>
        <Icon name="calendar-add" size={24} color="var(--interactive-primary)" />
        <HeaderTitle>만나기 좋은 시간 추천</HeaderTitle>
      </CardHeader>

      {topTimes.length > 0 ? (
        <TimeList>
          {topTimes.slice(0, 3).map((slot, index) => (
            <TimeItem key={index}>
              <TimeInfoGroup>
                <DayText>{DAYS_SHORT_KOREAN[slot.day] || "요일"}</DayText>
                <TimeText>{`${formatTime(slot.startTime)} ~ ${formatTime(slot.endTime)}`}</TimeText>
              </TimeInfoGroup>
              <CountBadge $isTop={index === 0}>
                {getSlotCountLabel(slot)}
              </CountBadge>
            </TimeItem>
          ))}
        </TimeList>
      ) : (
        <EmptyText>겹치는 공강 시간을 확인해보세요!</EmptyText>
      )}

      <FooterButton>
        <span>공강 시간 확인하러 가기</span>
        <Icon name="chevron-right" size={16} color="var(--text-on-brand)" />
      </FooterButton>
    </CardContainer>
  );
}

const CardContainer = styled.div<{ $isMe?: boolean }>`
  width: 248px;
  max-width: 100%;
  box-sizing: border-box;
  background: var(--bg-base);
  border-radius: 20px;
  border: 1px solid var(--border-brand-subtle);
  box-shadow: 0px 2px 8px 0px rgba(0, 97, 255, 0.07);
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
  margin-top: 4px;

  &:active {
    transform: scale(0.98);
  }
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const HeaderTitle = styled.span`
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-brand);
`;

const TimeList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TimeItem = styled.div`
  background: var(--bg-subtle);
  border: 0.667px solid var(--border-default);
  border-radius: 12px;
  padding: 4px 4px 4px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
`;

const TimeInfoGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;
  min-width: 0;
`;

const DayText = styled.span`
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-secondary);
  flex-shrink: 0;
`;

const TimeText = styled.span`
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-secondary);
  white-space: nowrap;
`;

const CountBadge = styled.div<{ $isTop?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  border-radius: 999px;
  background: ${({ $isTop }) => ($isTop ? "var(--interactive-primary)" : "var(--bg-brand)")};
  border: ${({ $isTop }) => ($isTop ? "none" : "1px solid var(--border-brand-subtle)")};
  color: ${({ $isTop }) => ($isTop ? "var(--text-on-brand)" : "var(--text-brand)")};
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  white-space: nowrap;
  flex-shrink: 0;
`;

const EmptyText = styled.div`
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
  padding: 8px 0;
`;

const FooterButton = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 8px 16px;
  background: var(--interactive-primary);
  border-radius: 12px;
  box-sizing: border-box;
  cursor: pointer;

  span {
    font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--text-on-brand);
    user-select: none;
  }
`;
