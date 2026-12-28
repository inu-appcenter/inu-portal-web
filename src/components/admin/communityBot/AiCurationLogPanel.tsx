import { useState } from "react";
import styled from "styled-components";
import { AiCurationLogItem } from "@/types/admin";
import { formatLogDetail, formatSeedTypeLabel } from "./botLabels";

interface AiCurationLogPanelProps {
  logs: AiCurationLogItem[];
  loading: boolean;
  errorMsg: string | null;
  onRefresh: () => void;
  onOpenPost: (postId: number) => void;
}

type LogFilter = "ALL" | "PUBLISHED" | "SKIPPED";

const AiCurationLogPanel = ({
  logs,
  loading,
  errorMsg,
  onRefresh,
  onOpenPost,
}: AiCurationLogPanelProps) => {
  const [filter, setFilter] = useState<LogFilter>("ALL");

  const filtered = logs.filter((item) => {
    if (filter === "PUBLISHED") return item.actionType === "ai_post";
    if (filter === "SKIPPED") return item.actionType !== "ai_post";
    return true;
  });

  return (
    <Wrapper>
      <Desc>
        횃불이 AI가 최근 공지를 왜 발행했는지, 또는 왜 건너뛰었는지 확인할 수 있어요.
      </Desc>
      <HeaderRow>
        <FilterRow>
          {(["ALL", "PUBLISHED", "SKIPPED"] as LogFilter[]).map((key) => (
            <FilterChip
              key={key}
              type="button"
              $active={filter === key}
              onClick={() => setFilter(key)}
            >
              {key === "ALL" ? "전체" : key === "PUBLISHED" ? "발행" : "스킵"}
            </FilterChip>
          ))}
        </FilterRow>
        <RefreshButton type="button" disabled={loading} onClick={onRefresh}>
          {loading ? "불러오는 중..." : "새로고침"}
        </RefreshButton>
      </HeaderRow>

      {errorMsg && <ErrorBox>{errorMsg}</ErrorBox>}

      {loading && logs.length === 0 ? (
        <EmptyBox>채점 로그를 불러오는 중입니다.</EmptyBox>
      ) : filtered.length === 0 ? (
        <EmptyBox>표시할 로그가 없습니다.</EmptyBox>
      ) : (
        <List>
          {filtered.map((item) => {
            const detail = formatLogDetail(item.actionType, item.content);
            return (
              <Row key={item.id}>
                <RowTop>
                  <Badge $published={item.actionType === "ai_post"}>
                    {formatSeedTypeLabel(item.seedType, item.actionType)}
                  </Badge>
                  <TimeText>{formatTime(item.createdAt)}</TimeText>
                </RowTop>
                <TitleText>{item.title || item.seedKey}</TitleText>
                {detail && <ReasonText>{detail}</ReasonText>}
                {item.createdPostId && (
                  <LinkButton
                    type="button"
                    onClick={() => onOpenPost(item.createdPostId as number)}
                  >
                    게시글 보기 (#{item.createdPostId})
                  </LinkButton>
                )}
              </Row>
            );
          })}
        </List>
      )}
    </Wrapper>
  );
};

function formatTime(raw: string): string {
  if (!raw) return "";
  return raw.replace("T", " ").slice(0, 16);
}

export default AiCurationLogPanel;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Desc = styled.p`
  margin: 0;
  font-size: 12px;
  color: #6b7684;
`;

const HeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const FilterRow = styled.div`
  display: flex;
  gap: 6px;
`;

const FilterChip = styled.button<{ $active: boolean }>`
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid ${({ $active }) => ($active ? "#191f28" : "#d1d6db")};
  background: ${({ $active }) => ($active ? "#191f28" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const RefreshButton = styled.button`
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #d1d6db;
  background: #ffffff;
  color: #191f28;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Row = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e5e8eb;
`;

const RowTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const Badge = styled.span<{ $published: boolean }>`
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: ${({ $published }) => ($published ? "#191f28" : "#f2f4f6")};
  color: ${({ $published }) => ($published ? "#ffffff" : "#4e5968")};
`;

const TimeText = styled.span`
  font-size: 12px;
  color: #6b7684;
`;

const TitleText = styled.div`
  font-size: 14px;
  font-weight: 500;
  color: #191f28;
  word-break: break-word;
`;

const ReasonText = styled.div`
  font-size: 12px;
  color: #4e5968;
  word-break: break-word;
`;

const LinkButton = styled.button`
  align-self: flex-start;
  padding: 4px 0;
  border: none;
  background: transparent;
  color: #191f28;
  font-size: 12px;
  font-weight: 500;
  text-decoration: underline;
  cursor: pointer;
`;

const EmptyBox = styled.div`
  padding: 28px 16px;
  text-align: center;
  font-size: 14px;
  color: #6b7684;
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #e5e8eb;
`;

const ErrorBox = styled.div`
  padding: 12px 14px;
  border-radius: 10px;
  background: #fef2f2;
  color: #d93025;
  font-size: 13px;
`;
