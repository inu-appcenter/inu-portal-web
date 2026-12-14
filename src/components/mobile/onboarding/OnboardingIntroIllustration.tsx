import styled from "styled-components";
import { torchAiLogo } from "@/resources/assets/illustrations/ai";

export type IntroIllustrationVariant = "timetable" | "notice" | "ai";

interface OnboardingIntroIllustrationProps {
  variant: IntroIllustrationVariant;
  label: string;
}

const TIMETABLE_DAYS = ["월", "화", "수", "목", "금"] as const;
const TIMETABLE_HOURS = ["9", "11", "13", "15"] as const;

export default function OnboardingIntroIllustration({
  variant,
  label,
}: OnboardingIntroIllustrationProps) {
  return (
    <Frame role="img" aria-label={label}>
      {variant === "timetable" && <TimetableIllustration />}
      {variant === "notice" && <NoticeIllustration />}
      {variant === "ai" && <AiIllustration />}
    </Frame>
  );
}

function TimetableIllustration() {
  return (
    <TimetableCard aria-hidden>
      <TimetableHeader>
        <SemesterLabel>2026-1학기</SemesterLabel>
        <CompareChips>
          <CompareChip $primary>나</CompareChip>
          <CompareChip>민지</CompareChip>
        </CompareChips>
      </TimetableHeader>

      <TimetableBody>
        <DayHeaderRow>
          <TimeSpacer />
          {TIMETABLE_DAYS.map((day) => (
            <DayCell key={day} $highlight={day === "화"}>
              {day}
            </DayCell>
          ))}
        </DayHeaderRow>

        <GridArea>
          <TimeColumn>
            {TIMETABLE_HOURS.map((hour) => (
              <TimeLabel key={hour}>{hour}</TimeLabel>
            ))}
          </TimeColumn>

          <Columns>
            {TIMETABLE_DAYS.map((day) => (
              <DayColumn key={day} />
            ))}

            {/* 월요일: 자료구조 */}
            <CourseBlock
              $col={1}
              $top={4}
              $height={52}
              $bg="var(--tt-color-5-bg)"
              $text="var(--tt-color-5-text)"
            >
              자료구조
            </CourseBlock>

            {/* 화요일: 함께 공강 */}
            <FreeSlotBlock $col={2} $top={56} $height={48}>
              <FreeTime>화 12:00</FreeTime>
              <FreeLabel>함께 공강</FreeLabel>
            </FreeSlotBlock>

            {/* 수요일: 글쓰기 + 운영체제 */}
            <CourseBlock
              $col={3}
              $top={4}
              $height={38}
              $bg="var(--tt-color-1-bg)"
              $text="var(--tt-color-1-text)"
            >
              글쓰기
            </CourseBlock>
            <CourseBlock
              $col={3}
              $top={96}
              $height={48}
              $bg="var(--tt-color-3-bg)"
              $text="var(--tt-color-3-text)"
            >
              운영체제
            </CourseBlock>

            {/* 목요일: 컴퓨터구조 */}
            <CourseBlock
              $col={4}
              $top={40}
              $height={52}
              $bg="var(--tt-color-2-bg)"
              $text="var(--tt-color-2-text)"
            >
              컴퓨터구조
            </CourseBlock>

            {/* 금요일: 자료구조 */}
            <CourseBlock
              $col={5}
              $top={16}
              $height={48}
              $bg="var(--tt-color-5-bg)"
              $text="var(--tt-color-5-text)"
            >
              자료구조
            </CourseBlock>
          </Columns>
        </GridArea>
      </TimetableBody>
    </TimetableCard>
  );
}

function NoticeIllustration() {
  return (
    <NoticeScene aria-hidden>
      <KeywordRow>
        <KeywordChip $active>장학금</KeywordChip>
        <KeywordChip>수강신청</KeywordChip>
        <KeywordChip>근로장학</KeywordChip>
      </KeywordRow>

      <NoticeStack>
        <NoticeCard $featured>
          <NoticeTopRow>
            <NoticeTagGroup>
              <UnreadDot />
              <NoticeTag $active>장학금</NoticeTag>
            </NoticeTagGroup>
            <NoticeTime>방금 전</NoticeTime>
          </NoticeTopRow>
          <NoticeTitle>2026-1학기 국가장학금 2차 신청 안내</NoticeTitle>
          <NoticeMeta>학사공지 · 학생지원과</NoticeMeta>
        </NoticeCard>

        <NoticeCard>
          <NoticeTopRow>
            <NoticeTagGroup>
              <NoticeTag>수강신청</NoticeTag>
            </NoticeTagGroup>
            <NoticeTime>12분 전</NoticeTime>
          </NoticeTopRow>
          <NoticeTitle>수강신청 변경 기간 및 유의사항</NoticeTitle>
          <NoticeMeta>컴퓨터공학부 공지</NoticeMeta>
        </NoticeCard>
      </NoticeStack>
    </NoticeScene>
  );
}

function AiIllustration() {
  return (
    <AiScene aria-hidden>
      <MedallionArea>
        <OuterRing />
        <InnerRing />
        <Medallion>
          <img src={torchAiLogo} alt="" width={44} height={44} />
        </Medallion>
      </MedallionArea>

      <ChatStack>
        <UserBubble>오늘 학식이랑 열람실 빈자리 알려줘</UserBubble>

        <AnswerCard>
          <AnswerHeader>
            <img src={torchAiLogo} alt="" width={18} height={18} />
            <AnswerSender>횃불이 AI</AnswerSender>
          </AnswerHeader>
          <AnswerRows>
            <AnswerRow>
              <AnswerPlace>제1학생식당</AnswerPlace>
              <AnswerValue>치즈돈까스 · 5,500원</AnswerValue>
            </AnswerRow>
            <AnswerRow>
              <AnswerPlace>이룸관 열람실</AnswerPlace>
              <AnswerHighlight>잔여 48석</AnswerHighlight>
            </AnswerRow>
          </AnswerRows>
        </AnswerCard>
      </ChatStack>
    </AiScene>
  );
}

/* ───────────── styles ───────────── */

const Frame = styled.div`
  width: 280px;
  height: 280px;
  padding: 16px;
  box-sizing: border-box;
  border-radius: 24px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  user-select: none;
`;

/* ── Timetable ── */

const TimetableCard = styled.div`
  width: 100%;
  height: 100%;
  padding: 12px;
  box-sizing: border-box;
  border-radius: 16px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: var(--elevation-1-shadow);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TimetableHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SemesterLabel = styled.span`
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
`;

const CompareChips = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const CompareChip = styled.span<{ $primary?: boolean }>`
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  background: ${({ $primary }) => ($primary ? "var(--bg-brand)" : "var(--bg-muted)")};
  color: ${({ $primary }) => ($primary ? "var(--text-brand)" : "var(--text-secondary)")};
  border: 1px solid
    ${({ $primary }) => ($primary ? "var(--border-brand-subtle)" : "var(--border-default)")};
`;

const TimetableBody = styled.div`
  flex: 1 0 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const DayHeaderRow = styled.div`
  display: grid;
  grid-template-columns: 16px repeat(5, minmax(0, 1fr));
  gap: 4px;
  align-items: center;
`;

const TimeSpacer = styled.span`
  width: 16px;
`;

const DayCell = styled.span<{ $highlight?: boolean }>`
  text-align: center;
  font-size: 10px;
  font-weight: ${({ $highlight }) => ($highlight ? 700 : 500)};
  line-height: 14px;
  color: ${({ $highlight }) => ($highlight ? "var(--text-brand)" : "var(--text-tertiary)")};
`;

const GridArea = styled.div`
  flex: 1 0 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 4px;
`;

const TimeColumn = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 4px 0 12px;
`;

const TimeLabel = styled.span`
  font-size: 9px;
  line-height: 12px;
  color: var(--text-tertiary);
  text-align: right;
  font-variant-numeric: tabular-nums;
`;

const Columns = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
  border-top: 1px solid var(--border-default);
`;

const DayColumn = styled.div`
  border-right: 1px dashed var(--border-default);
  height: 100%;

  &:last-of-type {
    border-right: none;
  }
`;

const CourseBlock = styled.div<{
  $col: number;
  $top: number;
  $height: number;
  $bg: string;
  $text: string;
}>`
  position: absolute;
  left: calc((${({ $col }) => $col - 1}) * (100% + 4px) / 5);
  width: calc((100% - 16px) / 5);
  top: ${({ $top }) => $top}px;
  height: ${({ $height }) => $height}px;
  padding: 4px 2px;
  box-sizing: border-box;
  border-radius: 6px;
  background: ${({ $bg }) => $bg};
  color: ${({ $text }) => $text};
  font-size: 9px;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  word-break: keep-all;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const FreeSlotBlock = styled.div<{ $col: number; $top: number; $height: number }>`
  position: absolute;
  left: calc((${({ $col }) => $col - 1}) * (100% + 4px) / 5);
  width: calc((100% - 16px) / 5);
  top: ${({ $top }) => $top}px;
  height: ${({ $height }) => $height}px;
  padding: 4px 2px;
  box-sizing: border-box;
  border-radius: 6px;
  background: var(--bg-brand);
  border: 1.5px dashed var(--interactive-primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  text-align: center;
`;

const FreeTime = styled.span`
  font-size: 8px;
  font-weight: 500;
  line-height: 10px;
  color: var(--text-brand);
  font-variant-numeric: tabular-nums;
`;

const FreeLabel = styled.span`
  font-size: 9px;
  font-weight: 700;
  line-height: 11px;
  color: var(--text-brand);
  word-break: keep-all;
`;

/* ── Notice ── */

const NoticeScene = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const KeywordRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const KeywordChip = styled.span<{ $active?: boolean }>`
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 16px;
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
  border: 1px solid
    ${({ $active }) => ($active ? "var(--border-brand-subtle)" : "var(--border-default)")};
`;

const NoticeStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const NoticeCard = styled.div<{ $featured?: boolean }>`
  padding: 12px;
  border-radius: 14px;
  background: var(--bg-base);
  border: 1px solid
    ${({ $featured }) => ($featured ? "var(--border-brand-subtle)" : "var(--border-default)")};
  box-shadow: ${({ $featured }) => ($featured ? "var(--elevation-1-shadow)" : "none")};
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const NoticeTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const NoticeTagGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const UnreadDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--interactive-primary);
  flex-shrink: 0;
`;

const NoticeTag = styled.span<{ $active?: boolean }>`
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-muted)")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
`;

const NoticeTime = styled.span`
  font-size: 10px;
  line-height: 14px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const NoticeTitle = styled.p`
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
  color: var(--text-primary);
  word-break: keep-all;
`;

const NoticeMeta = styled.p`
  margin: 0;
  font-size: 10px;
  line-height: 14px;
  color: var(--text-tertiary);
`;

/* ── AI ── */

const AiScene = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const MedallionArea = styled.div`
  position: relative;
  width: 104px;
  height: 104px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const OuterRing = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba(0, 97, 255, 0.08);
`;

const InnerRing = styled.div`
  position: absolute;
  inset: 10px;
  border-radius: 50%;
  border: 1px solid rgba(251, 179, 47, 0.18);
`;

const Medallion = styled.div`
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--bg-base);
  border: 1px solid var(--border-brand-subtle);
  box-shadow: var(--elevation-1-shadow);
  display: flex;
  align-items: center;
  justify-content: center;

  img {
    display: block;
    object-fit: contain;
  }
`;

const ChatStack = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const UserBubble = styled.div`
  align-self: flex-end;
  max-width: 88%;
  padding: 8px 12px;
  border-radius: 14px 14px 4px 14px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 11px;
  font-weight: 500;
  line-height: 15px;
  word-break: keep-all;
`;

const AnswerCard = styled.div`
  align-self: stretch;
  padding: 10px 12px;
  border-radius: 14px 14px 14px 4px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const AnswerHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;

  img {
    display: block;
    object-fit: contain;
  }
`;

const AnswerSender = styled.span`
  font-size: 11px;
  font-weight: 700;
  line-height: 14px;
  color: var(--text-primary);
`;

const AnswerRows = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const AnswerRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  line-height: 15px;
`;

const AnswerPlace = styled.span`
  color: var(--text-secondary);
`;

const AnswerValue = styled.span`
  color: var(--text-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`;

const AnswerHighlight = styled.span`
  color: var(--text-brand);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;
