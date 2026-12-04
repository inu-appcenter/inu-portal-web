import { useMemo, useState } from "react";
import styled from "styled-components";
import { ChevronRight } from "lucide-react";
import type { LmsCourse } from "@/apis/lms";
import EmptyState from "@/components/common/EmptyState";
import SearchFilterBar from "@/components/common/SearchFilterBar";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import { formatSyncClock } from "@/utils/syncTime";

export interface CourseSummaryMeta {
  upcomingCount: number;
  hasUrgent: boolean;
  grade?: string;
}

interface LmsCourseTabProps {
  courses: LmsCourse[];
  courseSummaryMap: Map<number, CourseSummaryMeta>;
  errorMessage?: string | null;
  isAuthError?: boolean;
  lastUpdatedAt?: number | null;
  isRetrying: boolean;
  onRetry: () => void;
  onRelinkPortal?: () => void;
  onSelectCourse: (course: LmsCourse) => void;
}

export default function LmsCourseTab({
  courses,
  courseSummaryMap,
  errorMessage,
  isAuthError = false,
  lastUpdatedAt = null,
  isRetrying,
  onRetry,
  onRelinkPortal,
  onSelectCourse,
}: LmsCourseTabProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.fullname.toLowerCase().includes(q) ||
        (c.shortname ? c.shortname.toLowerCase().includes(q) : false),
    );
  }, [courses, searchQuery]);

  const syncClock = formatSyncClock(lastUpdatedAt);
  const emptyText = syncClock
    ? `${syncClock} 기준 수강 중인 강좌가 없어요.`
    : "수강 중인 강좌가 없어요.";

  return (
    <SectionWrapper as="section" aria-label="수강 중인 강좌">
      <SectionTop>
        <SectionTitle>
          수강 중인 강좌 <CountText>{filteredCourses.length}</CountText>
        </SectionTitle>
      </SectionTop>

      {courses.length > 0 && (
        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="강좌명 또는 학수번호 검색"
          searchAriaLabel="강좌 검색"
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
      ) : courses.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">{emptyText}</EmptyState>
        </StateCard>
      ) : filteredCourses.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">일치하는 강좌가 없어요.</EmptyState>
        </StateCard>
      ) : (
        <ListContainer>
          {filteredCourses.map((course) => {
            const summary = courseSummaryMap.get(course.id);
            return (
              <CourseButton
                key={course.id}
                type="button"
                onClick={() => onSelectCourse(course)}
              >
                <CourseHeader>
                  <CourseTitleWrap>
                    <CourseTitle>{course.fullname}</CourseTitle>
                    {course.shortname && (
                      <CourseCode>{course.shortname}</CourseCode>
                    )}
                  </CourseTitleWrap>
                  <ChevronRight
                    size={18}
                    color="var(--text-tertiary)"
                    aria-hidden="true"
                  />
                </CourseHeader>

                {(summary && (summary.upcomingCount > 0 || summary.grade)) && (
                  <SummaryBadgeRow>
                    {summary.upcomingCount > 0 && (
                      <UpcomingBadge $urgent={summary.hasUrgent}>
                        마감 예정 {summary.upcomingCount}건
                      </UpcomingBadge>
                    )}
                    {summary.grade && (
                      <GradePill>성적 {summary.grade}</GradePill>
                    )}
                  </SummaryBadgeRow>
                )}

                <CourseMetaRow>
                  <MetaCount>
                    수강생 {course.enrolledusercount ?? 0}명
                  </MetaCount>
                  <OpenDetailText>주차별 진도</OpenDetailText>
                </CourseMetaRow>
              </CourseButton>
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

const CourseButton = styled.button`
  display: flex;
  flex-direction: column;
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

const CourseHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
`;

const CourseTitleWrap = styled.div`
  min-width: 0;
  flex: 1;
`;

const CourseTitle = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
  word-break: break-word;
`;

const CourseCode = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
`;

const SummaryBadgeRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
`;

const UpcomingBadge = styled.span<{ $urgent: boolean }>`
  ${typography.caption1}
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 6px;
  background: ${({ $urgent }) =>
    $urgent ? "var(--bg-error)" : "var(--bg-brand)"};
  color: ${({ $urgent }) =>
    $urgent ? "var(--text-error)" : "var(--text-brand)"};
`;

const GradePill = styled.span`
  ${typography.caption1}
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  border: 1px solid var(--border-default);
`;

const CourseMetaRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--border-default);
  ${typography.caption1}
  color: var(--text-secondary);
  width: 100%;
`;

const MetaCount = styled.span`
  font-variant-numeric: tabular-nums;
`;

const OpenDetailText = styled.span`
  color: var(--text-brand);
  font-weight: 600;
`;
