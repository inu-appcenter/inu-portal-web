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
      <HeaderGroup>
        <SectionTitle>운영 상태</SectionTitle>
        <SectionDesc>
          자동 발행을 켜고 끄거나, 수동으로 바로 테스트해 볼 수 있어요.
        </SectionDesc>
      </HeaderGroup>

      <FlagGrid>
        <FlagCard>
          <FlagMeta>
            <FlagName>익명 봇 자동 글</FlagName>
            <FlagStat>
              오늘 {todayBotPosts} / {dailyBotLimit}건 · 학생처럼 일상·질문 글 작성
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
            <FlagStat>새 게시글에 짧은 공감·정보 댓글 작성</FlagStat>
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
              오늘 {todayAiPosts} / {dailyAiLimit}건 · 학교 공지·이슈 요약 정리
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

      <ActionPanel>
        <ActionDesc>
          미리보기는 실제 게시판에 올라가지 않고 결과만 먼저 확인해요.
        </ActionDesc>
        <ActionGroups>
          <ActionGroup>
            <GroupLabel>익명 학생 봇</GroupLabel>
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
            </ActionRow>
          </ActionGroup>

          <ActionGroup>
            <GroupLabel>횃불이 AI</GroupLabel>
            <ActionRow>
              <ActionButton type="button" disabled={busy} onClick={onTriggerAiPreview}>
                {triggering === "ai_preview" ? "스캔 중..." : "AI 미리보기"}
              </ActionButton>
              <ActionButton type="button" $primary disabled={busy} onClick={onTriggerAi}>
                {triggering === "ai" ? "스캔 중..." : "공지 스캔 및 발행"}
              </ActionButton>
            </ActionRow>
          </ActionGroup>
        </ActionGroups>
      </ActionPanel>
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

const HeaderGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #191f28;
`;

const SectionDesc = styled.p`
  margin: 0;
  font-size: 12px;
  color: #6b7684;
`;

const ActionPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #f2f4f6;
`;

const ActionDesc = styled.p`
  margin: 0;
  font-size: 12px;
  color: #6b7684;
`;

const ActionGroups = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
`;

const ActionGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const GroupLabel = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: #4e5968;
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
