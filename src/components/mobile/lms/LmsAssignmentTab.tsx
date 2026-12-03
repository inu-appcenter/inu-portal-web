import { useMemo, useState } from "react";
import styled from "styled-components";
import {
  Bell,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { LmsAssignmentEvent } from "@/apis/lms";
import Box from "@/components/common/Box";
import EmptyState from "@/components/common/EmptyState";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import {
  buildLmsReminderTitle,
  getLmsDeadlineMeta,
  getLmsModuleTypeLabel,
} from "@/utils/lmsFormat";

export type AssignmentFilterType = "all" | "urgent" | "assign" | "vod" | "quiz";

interface LmsAssignmentTabProps {
  assignments: LmsAssignmentEvent[];
  registeredReminderKeys: Set<string>;
  registeringId: number | null;
  errorMessage?: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenUrl: (url?: string) => void;
  onRegisterReminder: (item: LmsAssignmentEvent) => void;
  onOpenWatchManager: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{
  key: AssignmentFilterType;
  label: string;
}> = [
  { key: "all", label: "전체" },
  { key: "urgent", label: "마감 임박 (D-3)" },
  { key: "assign", label: "과제" },
  { key: "vod", label: "온라인 강의" },
  { key: "quiz", label: "퀴즈/시험" },
];

export default function LmsAssignmentTab({
  assignments,
  registeredReminderKeys,
  registeringId,
  errorMessage,
  isRefreshing,
  onRefresh,
  onOpenUrl,
  onRegisterReminder,
  onOpenWatchManager,
}: LmsAssignmentTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<AssignmentFilterType>("all");

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments.filter((item) => {
      if (q) {
        const matchName = item.name.toLowerCase().includes(q);
        const matchCourse = item.course?.fullname
          ? item.course.fullname.toLowerCase().includes(q)
          : false;
        if (!matchName && !matchCourse) return false;
      }

      if (filterType === "urgent") {
        const meta = getLmsDeadlineMeta(item.timesort);
        if (!meta.isUrgent) return false;
      } else if (filterType !== "all") {
        if (item.modulename !== filterType) return false;
      }

      return true;
    });
  }, [assignments, searchQuery, filterType]);

  return (
    <SectionWrapper as="section" aria-label="마감 예정 과제 및 학습">
      <WatchRowButton type="button" onClick={onOpenWatchManager}>
        <WatchRowText>
          <WatchRowTitle>등록된 마감 알림 관리</WatchRowTitle>
          <WatchRowDesc>과제 리마인더와 빈자리 알림 확인</WatchRowDesc>
        </WatchRowText>
        <ChevronRight
          size={18}
          color="var(--text-tertiary)"
          aria-hidden="true"
        />
      </WatchRowButton>

      <SectionTop>
        <SectionTitle>
          마감 예정 일정 <CountText>{filteredAssignments.length}</CountText>
        </SectionTitle>
        <RefreshBtn type="button" disabled={isRefreshing} onClick={onRefresh}>
          <RefreshCw size={14} />
          <span>{isRefreshing ? "불러오는 중" : "새로고침"}</span>
        </RefreshBtn>
      </SectionTop>

      {assignments.length > 0 && (
        <FilterArea>
          <SearchBox>
            <Search size={16} color="var(--text-tertiary)" aria-hidden="true" />
            <SearchInput
              type="text"
              placeholder="과제명 또는 강좌명 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="과제 검색"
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

          <ChipRow role="tablist" aria-label="과제 필터">
            {FILTER_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={filterType === opt.key}
                $active={filterType === opt.key}
                onClick={() => setFilterType(opt.key)}
              >
                {opt.label}
              </FilterChip>
            ))}
          </ChipRow>
        </FilterArea>
      )}

      {errorMessage ? (
        <StateCard>
          <ErrorText>{errorMessage}</ErrorText>
          <RetryBtn type="button" onClick={onRefresh}>
            다시 시도
          </RetryBtn>
        </StateCard>
      ) : assignments.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">
            마감 예정인 과제나 학습 일정이 없어요.
          </EmptyState>
        </StateCard>
      ) : filteredAssignments.length === 0 ? (
        <StateCard>
          <EmptyState padding="24px 0">
            검색 조건과 일치하는 일정이 없어요.
          </EmptyState>
        </StateCard>
      ) : (
        <ListContainer>
          {filteredAssignments.map((item) => {
            const meta = getLmsDeadlineMeta(item.timesort);
            const reminderKey = buildLmsReminderTitle(
              item.course?.fullname,
              item.name,
            );
            const isRegistered = registeredReminderKeys.has(reminderKey);
            const isRegistering = registeringId === item.id;
            const typeLabel = getLmsModuleTypeLabel(item.modulename);

            return (
              <Box
                key={item.id}
                style={{
                  padding: "16px",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              >
                <AssignTop>
                  <MetaLeft>
                    <CourseNameBadge>
                      {item.course?.fullname || "강좌"}
                    </CourseNameBadge>
                    <TypeLabel>{typeLabel}</TypeLabel>
                  </MetaLeft>
                  <DueBadge
                    $isUrgent={meta.isUrgent}
                    $isOverdue={meta.isOverdue}
                  >
                    {meta.badgeText}
                  </DueBadge>
                </AssignTop>

                <AssignTitle>{item.name}</AssignTitle>

                <TimeRow>
                  <Clock size={13} aria-hidden="true" />
                  <TimeText>마감 {meta.formattedDue}</TimeText>
                </TimeRow>

                <ActionBtnRow>
                  {item.url && (
                    <SubActionBtn
                      type="button"
                      onClick={() => onOpenUrl(item.url)}
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>{item.actionName || "과제 열기"}</span>
                    </SubActionBtn>
                  )}
                  <PrimaryActionBtn
                    type="button"
                    disabled={isRegistered || isRegistering || meta.isOverdue}
                    $registered={isRegistered}
                    onClick={() => onRegisterReminder(item)}
                  >
                    {isRegistered ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Bell size={14} aria-hidden="true" />
                    )}
                    <span>
                      {isRegistering
                        ? "등록 중..."
                        : isRegistered
                          ? "알림 등록됨"
                          : meta.isOverdue
                            ? "마감됨"
                            : "마감 알림 받기"}
                    </span>
                  </PrimaryActionBtn>
                </ActionBtnRow>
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

const WatchRowButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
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

const WatchRowText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const WatchRowTitle = styled.span`
  ${typography.label2}
  font-weight: 600;
  color: var(--text-primary);
`;

const WatchRowDesc = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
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

const FilterArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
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

const ChipRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
  width: 100%;
  box-sizing: border-box;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FilterChip = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 14px;
  ${typography.label3}
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  background: ${({ $active }) =>
    $active ? "var(--bg-brand)" : "var(--bg-base)"};
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  border-radius: var(--radius-full);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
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

const AssignTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  width: 100%;
  box-sizing: border-box;
`;

const MetaLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
`;

const CourseNameBadge = styled.span`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 3px 8px;
  border-radius: 6px;
  max-width: 72%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const TypeLabel = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  white-space: nowrap;
`;

const DueBadge = styled.span<{ $isUrgent?: boolean; $isOverdue?: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 3px 8px;
  border-radius: 6px;
  white-space: nowrap;
  flex-shrink: 0;
  background: ${({ $isUrgent, $isOverdue }) =>
    $isUrgent
      ? "var(--bg-error)"
      : $isOverdue
        ? "var(--bg-muted)"
        : "var(--bg-subtle)"};
  color: ${({ $isUrgent, $isOverdue }) =>
    $isUrgent
      ? "var(--text-error)"
      : $isOverdue
        ? "var(--text-tertiary)"
        : "var(--text-secondary)"};
`;

const AssignTitle = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
  line-height: 1.45;
  width: 100%;
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const TimeRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  ${typography.caption1}
  color: var(--text-secondary);
  margin-top: 6px;
  width: 100%;
`;

const TimeText = styled.span`
  font-variant-numeric: tabular-nums;
`;

const ActionBtnRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border-default);
  width: 100%;
  box-sizing: border-box;
`;

const SubActionBtn = styled.button`
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 12px;
  ${typography.label3}
  color: var(--text-secondary);
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const PrimaryActionBtn = styled.button<{ $registered?: boolean }>`
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 12px;
  ${typography.label3}
  color: ${({ $registered }) =>
    $registered ? "var(--text-success)" : "var(--text-on-brand)"};
  background: ${({ $registered }) =>
    $registered ? "var(--bg-success)" : "var(--interactive-primary)"};
  border: 1px solid
    ${({ $registered }) =>
      $registered ? "var(--border-success)" : "transparent"};
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:disabled {
    opacity: ${({ $registered }) => ($registered ? 1 : 0.55)};
    cursor: default;
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
