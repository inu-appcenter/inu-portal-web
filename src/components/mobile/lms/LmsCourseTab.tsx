import { useMemo, useState } from "react";
import styled from "styled-components";
import { ChevronRight, RefreshCw, Search, X } from "lucide-react";
import type { LmsCourse } from "@/apis/lms";
import EmptyState from "@/components/common/EmptyState";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";

interface LmsCourseTabProps {
  courses: LmsCourse[];
  errorMessage?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onSelectCourse: (course: LmsCourse) => void;
}

export default function LmsCourseTab({
  courses,
  errorMessage,
  isRefreshing,
  onRefresh,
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

  return (
    <SectionWrapper as="section" aria-label="수강 중인 강좌">
      <SectionTop>
        <SectionTitle>
          수강 중인 강좌 <CountText>{filteredCourses.length}</CountText>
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

      {courses.length > 0 && (
        <SearchBox>
          <Search size={16} color="var(--text-tertiary)" aria-hidden="true" />
          <SearchInput
            type="text"
            placeholder="강좌명 또는 학수번호 검색"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="강좌 검색"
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
      ) : courses.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">수강 중인 강좌가 없어요.</EmptyState>
        </StateCard>
      ) : filteredCourses.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">일치하는 강좌가 없어요.</EmptyState>
        </StateCard>
      ) : (
        <ListContainer>
          {filteredCourses.map((course) => (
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
              <CourseMetaRow>
                <MetaCount>
                  수강생 {course.enrolledusercount ?? 0}명
                </MetaCount>
                <OpenDetailText>주차별 진도</OpenDetailText>
              </CourseMetaRow>
            </CourseButton>
          ))}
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
  transition: background-color 0.15s ease, transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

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
