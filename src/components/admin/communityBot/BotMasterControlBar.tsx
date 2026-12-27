import styled from "styled-components";
import { CommunityBotFlags } from "@/types/admin";

interface BotMasterControlBarProps {
  flags: CommunityBotFlags | null;
  todayBotPosts: number;
  dailyBotLimit: number;
  todayAiPosts: number;
  dailyAiLimit: number;
  flagUpdating: keyof CommunityBotFlags | null;
  triggering: "post" | "post_preview" | "reply" | "ai" | "ai_preview" | null;
  onToggleFlag: (key: keyof CommunityBotFlags, next: boolean) => void;
  onTriggerPost: () => void;
  onTriggerPostPreview: () => void;
  onTriggerReply: () => void;
  onTriggerAi: () => void;
  onTriggerAiPreview: () => void;
}

const BotMasterControlBar = ({
  flags,
  todayBotPosts,
  dailyBotLimit,
  todayAiPosts,
  dailyAiLimit,
  flagUpdating,
  triggering,
  onToggleFlag,
  onTriggerPost,
  onTriggerPostPreview,
  onTriggerReply,
  onTriggerAi,
  onTriggerAiPreview,
}: BotMasterControlBarProps) => {
  const busy = triggering !== null;

  return (
    <Wrapper>
      <SectionTitle>운영 상태</SectionTitle>
      <FlagGrid>
        <FlagCard>
          <FlagMeta>
            <FlagName>익명 봇 자동 글</FlagName>
            <FlagStat>
              오늘 {todayBotPosts} / {dailyBotLimit}건
            </FlagStat>
          </FlagMeta>
          <ToggleButton
            type="button"
            $active={Boolean(flags?.postEnabled)}
            disabled={!flags || flagUpdating === "postEnabled"}
            onClick={() => flags && onToggleFlag("postEnabled", !flags.postEnabled)}
          >
            {flags?.postEnabled ? "켜짐" : "꺼짐"}
          </ToggleButton>
        </FlagCard>

        <FlagCard>
          <FlagMeta>
            <FlagName>익명 봇 자동 댓글</FlagName>
            <FlagStat>트랙 1 댓글</FlagStat>
          </FlagMeta>
          <ToggleButton
            type="button"
            $active={Boolean(flags?.replyEnabled)}
            disabled={!flags || flagUpdating === "replyEnabled"}
            onClick={() => flags && onToggleFlag("replyEnabled", !flags.replyEnabled)}
          >
            {flags?.replyEnabled ? "켜짐" : "꺼짐"}
          </ToggleButton>
        </FlagCard>

        <FlagCard>
          <FlagMeta>
            <FlagName>횃불이 AI 자동 발행</FlagName>
            <FlagStat>
              오늘 {todayAiPosts} / {dailyAiLimit}건
            </FlagStat>
          </FlagMeta>
          <ToggleButton
            type="button"
            $active={Boolean(flags?.aiPostEnabled)}
            disabled={!flags || flagUpdating === "aiPostEnabled"}
            onClick={() => flags && onToggleFlag("aiPostEnabled", !flags.aiPostEnabled)}
          >
            {flags?.aiPostEnabled ? "켜짐" : "꺼짐"}
          </ToggleButton>
        </FlagCard>
      </FlagGrid>

      <ActionRow>
        <ActionButton type="button" disabled={busy} onClick={onTriggerPostPreview}>
          {triggering === "post_preview" ? "생성 중..." : "글 미리보기"}
        </ActionButton>
        <ActionButton type="button" $primary disabled={busy} onClick={onTriggerPost}>
          {triggering === "post" ? "발행 중..." : "글 1건 생성"}
        </ActionButton>
        <ActionButton type="button" disabled={busy} onClick={onTriggerReply}>
          {triggering === "reply" ? "생성 중..." : "댓글 1건 생성"}
        </ActionButton>
        <ActionButton type="button" disabled={busy} onClick={onTriggerAiPreview}>
          {triggering === "ai_preview" ? "스캔 중..." : "AI 미리보기"}
        </ActionButton>
        <ActionButton type="button" $primary disabled={busy} onClick={onTriggerAi}>
          {triggering === "ai" ? "스캔 중..." : "횃불이 AI 스캔"}
        </ActionButton>
      </ActionRow>
    </Wrapper>
  );
};

export default BotMasterControlBar;

const Wrapper = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e5e8eb;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #191f28;
`;

const FlagGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 8px;
`;

const FlagCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  border-radius: 12px;
  background: #f9fafb;
`;

const FlagMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const FlagName = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: #191f28;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const FlagStat = styled.span`
  font-size: 12px;
  color: #6b7684;
`;

const ToggleButton = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  min-width: 52px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid ${({ $active }) => ($active ? "#191f28" : "#d1d6db")};
  background: ${({ $active }) => ($active ? "#191f28" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const ActionButton = styled.button<{ $primary?: boolean }>`
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid ${({ $primary }) => ($primary ? "#191f28" : "#d1d6db")};
  background: ${({ $primary }) => ($primary ? "#191f28" : "#ffffff")};
  color: ${({ $primary }) => ($primary ? "#ffffff" : "#191f28")};
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
