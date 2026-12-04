import { useMemo, useState } from "react";
import styled from "styled-components";
import type { LmsCourseGrade } from "@/apis/lms";
import EmptyState from "@/components/common/EmptyState";
import SearchFilterBar from "@/components/common/SearchFilterBar";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import { formatSyncClock } from "@/utils/syncTime";

interface LmsGradeTabProps {
  grades: LmsCourseGrade[];
  courseNameMap: Map<number, string>;
  errorMessage?: string | null;
  isAuthError?: boolean;
  lastUpdatedAt?: number | null;
  isRetrying: boolean;
  onRetry: () => void;
  onRelinkPortal?: () => void;
  onSelectCourseById?: (courseId: number, courseName?: string) => void;
}

export default function LmsGradeTab({
  grades,
  courseNameMap,
  errorMessage,
  isAuthError = false,
  lastUpdatedAt = null,
  isRetrying,
  onRetry,
  onRelinkPortal,
  onSelectCourseById,
}: LmsGradeTabProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredGrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return grades;
    return grades.filter((g) => {
      const name = courseNameMap.get(g.courseid) || `과목 ID ${g.courseid}`;
      return name.toLowerCase().includes(q);
    });
  }, [grades, courseNameMap, searchQuery]);

  const syncClock = formatSyncClock(lastUpdatedAt);
  const emptyText = syncClock
    ? `${syncClock} 기준 조회된 성적이 없어요. 학기 말 성적 공개 기간에 다시 확인해 보세요.`
    : "조회된 성적이 없어요. 학기 말 성적 공개 기간에 다시 확인해 보세요.";

  return (
    <SectionWrapper as="section" aria-label="과목별 성적 현황">
      <SectionTop>
        <SectionTitle>
          과목별 성적 현황 <CountText>{filteredGrades.length}</CountText>
        </SectionTitle>
      </SectionTop>

      {grades.length > 0 && (
        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="과목명 검색"
          searchAriaLabel="과목 검색"
        />
      )}

      {errorMessage ? (
        <StateCard>
          <ErrorText>{errorMessage}</ErrorText>
          {isAuthError && onRelinkPortal ? (
            <RetryBtn type="button" onClick={onRelinkPortal}>
              포털 계정 다시 연동하기
            </RetryBtn>
          ) : (
            <RetryBtn type="button" disabled={isRetrying} onClick={onRetry}>
              {isRetrying ? "불러오는 중..." : "다시 시도"}
            </RetryBtn>
          )}
        </StateCard>
      ) : grades.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">{emptyText}</EmptyState>
        </StateCard>
      ) : filteredGrades.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">일치하는 과목 성적이 없어요.</EmptyState>
        </StateCard>
      ) : (
        <ListContainer>
          {filteredGrades.map((g) => {
            const courseName =
              courseNameMap.get(g.courseid) || `과목 ID ${g.courseid}`;
            return (
              <GradeCardButton
                key={g.courseid}
                type="button"
                onClick={() => onSelectCourseById?.(g.courseid, courseName)}
              >
                <GradeLeft>
                  <GradeCourseName>{courseName}</GradeCourseName>
                  {g.rawgrade && <GradeRaw>원점수 {g.rawgrade}</GradeRaw>}
                </GradeLeft>
                <GradeBadge>{g.grade || "-"}</GradeBadge>
              </GradeCardButton>
            );
          })}
        </ListContainer>
      )}
    </SectionWrapper>
  );
}

const SectionWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
`;

const SectionTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 2px 0;
  width: 100%;
  box-sizing: border-box;
`;

const SectionTitle = styled.h2`
  ${typography.title4}
  color: var(--text-primary);
  margin: 0;
`;

const CountText = styled.span`
  font-variant-numeric: tabular-nums;
  color: var(--text-brand);
  margin-left: 4px;
`;

const StateCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 28px 16px;
  box-sizing: border-box;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  text-align: center;
`;

const ErrorText = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-secondary);
`;

const RetryBtn = styled.button`
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  ${typography.label2}
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const ListContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 16px;
  }
`;

const GradeCardButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 16px;
  box-sizing: border-box;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease,
    transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:active {
    transform: scale(0.985);
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const GradeLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
`;

const GradeCourseName = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
  word-break: break-word;
`;

const GradeRaw = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const GradeBadge = styled.div`
  ${typography.title3}
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
`;
