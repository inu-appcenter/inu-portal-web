import { useMemo, useState } from "react";
import styled from "styled-components";
import { RefreshCw, Search, X } from "lucide-react";
import type { LmsCourse, LmsCourseGrade } from "@/apis/lms";
import Box from "@/components/common/Box";
import EmptyState from "@/components/common/EmptyState";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";

interface LmsGradeTabProps {
  grades: LmsCourseGrade[];
  courses: LmsCourse[];
  errorMessage?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export default function LmsGradeTab({
  grades,
  courses,
  errorMessage,
  isRefreshing,
  onRefresh,
}: LmsGradeTabProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredGrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return grades;
    return grades.filter((g) => {
      const matchCourse = courses.find((c) => c.id === g.courseid);
      const name = matchCourse?.fullname || `과목 ID ${g.courseid}`;
      return name.toLowerCase().includes(q);
    });
  }, [grades, courses, searchQuery]);

  return (
    <SectionWrapper as="section" aria-label="과목별 성적 현황">
      <SectionTop>
        <SectionTitle>
          과목별 성적 현황 <CountText>{filteredGrades.length}</CountText>
        </SectionTitle>
        <RefreshBtn
          type="button"
          disabled={isRefreshing}
          onClick={onRefresh}
        >
          <RefreshCw size={14} />
          <span>{isRefreshing ? "불러오는 중" : "새로고침"}</span>
        </RefreshBtn>
      </SectionTop>

      {grades.length > 0 && (
        <SearchBox>
          <Search size={16} color="var(--text-tertiary)" aria-hidden="true" />
          <SearchInput
            type="text"
            placeholder="과목명 검색"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="과목 검색"
          />
          {searchQuery && (
            <ClearBtn
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="검색어 지우기"
            >
              <X size={14} />
            </ClearBtn>
          )}
        </SearchBox>
      )}

      {errorMessage ? (
        <StateCard>
          <ErrorText>{errorMessage}</ErrorText>
          <RetryBtn type="button" onClick={onRefresh}>
            다시 시도
          </RetryBtn>
        </StateCard>
      ) : grades.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">
            조회된 성적이 없어요. 학기 말 성적 공개 기간에 다시 확인해 보세요.
          </EmptyState>
        </StateCard>
      ) : filteredGrades.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">일치하는 과목 성적이 없어요.</EmptyState>
        </StateCard>
      ) : (
        <ListContainer>
          {filteredGrades.map((g) => {
            const matchCourse = courses.find((c) => c.id === g.courseid);
            return (
              <Box
                key={g.courseid}
                style={{ padding: "16px", width: "100%", boxSizing: "border-box" }}
              >
                <GradeCardInner>
                  <GradeLeft>
                    <GradeCourseName>
                      {matchCourse?.fullname || `과목 ID ${g.courseid}`}
                    </GradeCourseName>
                    {g.rawgrade && <GradeRaw>원점수 {g.rawgrade}</GradeRaw>}
                  </GradeLeft>
                  <GradeBadge>{g.grade || "-"}</GradeBadge>
                </GradeCardInner>
              </Box>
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
  padding: 0 2px;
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

const RefreshBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 6px;
  background: none;
  border: none;
  ${typography.label3}
  color: var(--text-tertiary);
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
    border-radius: 8px;
  }
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 6px 12px;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.15s ease;

  &:focus-within {
    border-color: var(--interactive-primary);
  }
`;

const SearchInput = styled.input`
  flex: 1;
  border: none;
  background: transparent;
  ${typography.body2}
  color: var(--text-primary);
  outline: none;
  min-width: 0;

  &::placeholder {
    color: var(--text-tertiary);
  }
`;

const ClearBtn = styled.button`
  background: none;
  border: none;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  cursor: pointer;
  border-radius: var(--radius-full);
  flex-shrink: 0;

  &:hover {
    color: var(--text-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
  }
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

const GradeCardInner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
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
