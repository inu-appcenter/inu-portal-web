import { useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import { format, parseISO } from "date-fns";
import Icon from "@/components/common/Icon";
import { AnimatePresence, motion } from "framer-motion";
import styled from "styled-components";
import ActionButton from "@/components/common/ActionButton";
import useUserStore from "@/stores/useUserStore";
import { ScheduleEvent, ScheduleType } from "@/types/schedules";
import { TorchAiLogoIcon } from "@/resources/assets/illustrations/ai";
import { mixpanelTrack } from "@/utils/mixpanel";

type EventItemProps = ScheduleEvent & {
  isOpenMode?: boolean;
};
const EventItem = ({ isOpenMode, ...props }: EventItemProps) => {
  const { userInfo } = useUserStore();
  const [isOpen, setIsOpen] = useState(isOpenMode || false);

  const formatDateRange = (start: string, end: string) => {
    const startDate = format(parseISO(start), "yyyy.MM.dd");
    const endDate = format(parseISO(end), "yyyy.MM.dd");

    // 시작일과 종료일 동일 여부 확인
    if (startDate === endDate) {
      return startDate;
    }

    return `${startDate} ~ ${endDate}`;
  };

  const toggleOpen = () => {
    if (props.type === "dept") {
      const nextState = !isOpen;
      setIsOpen(nextState);

      if (nextState) {
        mixpanelTrack.scheduleInteraction(
          "Toggle Detail",
          props.title,
          props.type,
        );
      }
    }
  };

  return (
    <EventItemWrapper>
      <EventHeader onClick={toggleOpen} $isClickable={props.type === "dept"}>
        <EventMainInfo>
          <EventInfo>
            <EventDot $type={props.type} />
            <EventTypeText>
              {props.type === "school"
                ? "학교"
                : props.department || userInfo.department}
            </EventTypeText>
            <EventDate>{formatDateRange(props.start, props.end)}</EventDate>
          </EventInfo>
          <EventTitle>{props.title}</EventTitle>
        </EventMainInfo>

        {props.type === "dept" && (
          <ArrowIcon
            animate={{ rotate: isOpen ? 180 : 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <Icon name="chevron-down" size={20} />
          </ArrowIcon>
        )}
      </EventHeader>

      <AnimatePresence>
        {isOpen && props.type === "dept" && (
          <DetailWrapper
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
          >
            <DetailContainer>
              {props.description && (
                <Description>{props.description}</Description>
              )}
              {props.aiGenerated && (
                <AiBadge>
                  <TorchAiLogoIcon width={28} height={28} aria-hidden="true" />
                  <AiText>
                    <strong>횃불이 AI</strong>로 생성된 콘텐츠입니다.
                    <br />
                    중요한 내용은 직접 확인하세요.
                  </AiText>
                </AiBadge>
              )}
              <InfoGrid>
                {props.sourceNoticeTitle && (
                  <InfoRow>
                    <InfoLabel>공지 원문</InfoLabel>
                    <InfoValue>{props.sourceNoticeTitle}</InfoValue>
                  </InfoRow>
                )}
              </InfoGrid>
              <DetailFooter>
                <Spacer />
                {props.url && (
                  <ActionButton
                    as="a"
                    href={props.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      mixpanelTrack.scheduleInteraction(
                        "View Original Notice",
                        props.title,
                        props.type,
                      )
                    }
                  >
                    공지사항 보기
                    <span style={{ marginLeft: "8px", display: "inline-flex" }}>
                      <Icon name="link-external" size={14} />
                    </span>
                  </ActionButton>
                )}
                <SirenWrapper
                  onClick={() => {
                    void showAlert("신고 기능은 준비 중이에요.");
                  }}
                >
                  🚨
                </SirenWrapper>
              </DetailFooter>
            </DetailContainer>
          </DetailWrapper>
        )}
      </AnimatePresence>
    </EventItemWrapper>
  );
};

export default EventItem;

const EventItemWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 16px 20px;
  box-sizing: border-box;

  &:last-child {
    border-bottom: none;
  }
`;

const EventHeader = styled.div<{ $isClickable: boolean }>`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  cursor: ${({ $isClickable }) => ($isClickable ? "pointer" : "default")};
`;

const EventMainInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
`;

const EventInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const EventDot = styled.div<{ $type: ScheduleType }>`
  width: 8px;
  height: 8px;
  background-color: ${({ $type }) =>
    $type === "dept" ? "rgb(154, 225, 217)" : "rgb(164, 182, 230)"};
  border-radius: 50%;
`;

const EventTypeText = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
`;

const EventDate = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  font-weight: 500;
`;

const EventTitle = styled.strong`
  font-size: 15px;
  color: var(--text-primary);
  padding-left: 16px;
`;

const ArrowIcon = styled(motion.div)`
  color: var(--interactive-primary);
  display: flex;
  align-items: center;
  padding-top: 2px;
`;

const DetailWrapper = styled(motion.div)`
  overflow: hidden;
`;

const DetailContainer = styled.div`
  margin-top: 12px;
  margin-left: 16px;
  padding: 12px;
  background-color: var(--bg-subtle);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const AiBadge = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
  width: 100%;
  font-size: 10.5px;
  color: var(--text-tertiary);
  border-radius: 4px;

  svg {
    width: 28px;
    height: 28px;
    flex-shrink: 0;
  }
`;

const AiText = styled.span`
  display: block;
  line-height: 1.35;
  text-align: left;
  word-break: keep-all;

  strong {
    color: var(--text-secondary);
    font-weight: 600;
  }
`;

const Description = styled.p`
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-secondary);
  margin: 0;
  white-space: pre-wrap;
`;

const InfoGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-top: 1px solid var(--border-default);
  padding-top: 8px;
`;

const InfoRow = styled.div`
  display: flex;
  gap: 8px;
  font-size: 12px;
`;

const InfoLabel = styled.span`
  color: var(--text-tertiary);
  min-width: 50px;
`;

const InfoValue = styled.span`
  color: var(--text-secondary);
`;

const DetailFooter = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const Spacer = styled.div`
  width: 30px;
`;

const SirenWrapper = styled.div`
  width: 30px;
  font-size: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
`;
