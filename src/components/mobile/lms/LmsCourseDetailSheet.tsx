import { useMemo, useState } from "react";
import styled from "styled-components";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import type { LmsCourse, LmsSection } from "@/apis/lms";
import BottomSheet from "@/components/common/BottomSheet";
import EmptyState from "@/components/common/EmptyState";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import { getLmsModuleTypeLabel, isTrackableLmsModule } from "@/utils/lmsFormat";

interface LmsCourseDetailSheetProps {
  course: LmsCourse | null;
  sections: LmsSection[];
  completionMap: Record<number, boolean>;
  isLoading: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onRetry: () => void;
  onOpenUrl: (url?: string) => void;
}

export default function LmsCourseDetailSheet({
  course,
  sections,
  completionMap,
  isLoading,
  errorMessage,
  onClose,
  onRetry,
  onOpenUrl,
}: LmsCourseDetailSheetProps) {
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [toggleState, setToggleState] = useState<{
    courseId: number | null;
    overrides: Record<number, boolean>;
  }>({ courseId: null, overrides: {} });

  const progressStats = useMemo(() => {
    let total = 0;
    let completed = 0;
    sections.forEach((sec) => {
      sec.modules.forEach((mod) => {
        if (isTrackableLmsModule(mod.modname)) {
          total += 1;
          if (completionMap[mod.id]) {
            completed += 1;
          }
        }
      });
    });
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, percent };
  }, [sections, completionMap]);

  const defaultExpandedIds = useMemo(() => {
    if (!course || sections.length === 0) {
      return new Set<number>();
    }

    const withIncomplete = new Set<number>();
    sections.forEach((sec) => {
      const hasIncomplete = sec.modules.some(
        (m) => isTrackableLmsModule(m.modname) && !completionMap[m.id],
      );
      if (hasIncomplete) {
        withIncomplete.add(sec.id);
      }
    });

    if (withIncomplete.size > 0) {
      return withIncomplete;
    }
    return new Set(sections.slice(0, 2).map((s) => s.id));
  }, [course, sections, completionMap]);

  const isSectionExpanded = (sectionId: number) => {
    if (toggleState.courseId === (course?.id ?? null) && sectionId in toggleState.overrides) {
      return toggleState.overrides[sectionId];
    }
    return defaultExpandedIds.has(sectionId);
  };

  const toggleSection = (sectionId: number) => {
    const currentCourseId = course?.id ?? null;
    const currentExpanded = isSectionExpanded(sectionId);
    setToggleState((prev) => ({
      courseId: currentCourseId,
      overrides: {
        ...(prev.courseId === currentCourseId ? prev.overrides : {}),
        [sectionId]: !currentExpanded,
      },
    }));
  };

  const getStatusLabel = (modname: string, isCompleted: boolean) => {
    if (modname === "vod") return isCompleted ? "출석 완료" : "미시청";
    if (modname === "assign") return isCompleted ? "제출 완료" : "미제출";
    if (modname === "quiz") return isCompleted ? "응시 완료" : "미응시";
    return null;
  };

  return (
    <BottomSheet
      open={Boolean(course)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      height="85%"
      maxHeight="92%"
      showCloseButton={true}
    >
      <SheetContainer>
        <SheetHeader>
          <SheetTitle>{course?.fullname}</SheetTitle>
          <SheetSubtitle>주차별 학습 콘텐츠 및 출석·제출 현황</SheetSubtitle>
        </SheetHeader>

        {!isLoading && !errorMessage && progressStats.total > 0 && (
          <ProgressSummaryBox>
            <ProgressTopRow>
              <ProgressLabel>
                학습 완료{" "}
                <ProgressCount>
                  {progressStats.completed} / {progressStats.total}
                </ProgressCount>
              </ProgressLabel>
              <FilterToggleBtn
                type="button"
                aria-pressed={onlyIncomplete}
                $active={onlyIncomplete}
                onClick={() => setOnlyIncomplete((prev) => !prev)}
              >
                미완료만 보기
              </FilterToggleBtn>
            </ProgressTopRow>
            <ProgressTrack
              role="progressbar"
              aria-valuenow={progressStats.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <ProgressFill style={{ width: `${progressStats.percent}%` }} />
            </ProgressTrack>
          </ProgressSummaryBox>
        )}

        {isLoading ? (
          <SectionListContainer>
            {[1, 2, 3].map((s) => (
              <SectionGroup key={s}>
                <Skeleton
                  width="120px"
                  height="18px"
                  style={{ marginBottom: "6px" }}
                />
                <ModuleList>
                  {[1, 2].map((m) => (
                    <ModuleSkeletonRow key={m}>
                      <Skeleton width="60%" height="16px" />
                      <Skeleton
                        width="56px"
                        height="20px"
                        style={{ borderRadius: "6px" }}
                      />
                    </ModuleSkeletonRow>
                  ))}
                </ModuleList>
              </SectionGroup>
            ))}
          </SectionListContainer>
        ) : errorMessage ? (
          <ErrorStateBox>
            <ErrorText>{errorMessage}</ErrorText>
            <RetryBtn type="button" onClick={onRetry}>
              다시 시도
            </RetryBtn>
          </ErrorStateBox>
        ) : sections.length === 0 ? (
          <EmptyState padding="32px 0">
            등록된 주차별 콘텐츠가 없어요.
          </EmptyState>
        ) : (
          <SectionListContainer>
            {sections.map((sec) => {
              const visibleModules = onlyIncomplete
                ? sec.modules.filter(
                    (m) =>
                      isTrackableLmsModule(m.modname) && !completionMap[m.id],
                  )
                : sec.modules;

              if (onlyIncomplete && visibleModules.length === 0) {
                return null;
              }

              const isExpanded = isSectionExpanded(sec.id);

              return (
                <SectionGroup key={sec.id}>
                  <SectionAccordionBtn
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleSection(sec.id)}
                  >
                    <SectionName>{sec.name}</SectionName>
                    <SectionRightMeta>
                      <SectionCount>{visibleModules.length}개</SectionCount>
                      {isExpanded ? (
                        <ChevronUp size={16} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={16} aria-hidden="true" />
                      )}
                    </SectionRightMeta>
                  </SectionAccordionBtn>

                  {isExpanded &&
                    (visibleModules.length > 0 ? (
                      <ModuleList>
                        {visibleModules.map((mod) => {
                          const isCompleted = Boolean(completionMap[mod.id]);
                          const statusLabel = getStatusLabel(
                            mod.modname,
                            isCompleted,
                          );
                          const typeLabel = getLmsModuleTypeLabel(mod.modname);

                          return (
                            <ModuleItem
                              key={mod.id}
                              type="button"
                              disabled={!mod.url}
                              onClick={() => {
                                if (mod.url) onOpenUrl(mod.url);
                              }}
                            >
                              <ModuleLeft>
                                <ModuleTypeTag>{typeLabel}</ModuleTypeTag>
                                <ModuleName>{mod.name}</ModuleName>
                              </ModuleLeft>

                              <ModuleRight>
                                {statusLabel && (
                                  <StatusBadge $done={isCompleted}>
                                    {statusLabel}
                                  </StatusBadge>
                                )}
                                {mod.url && (
                                  <ExternalLink
                                    size={13}
                                    color="var(--text-tertiary)"
                                    aria-hidden="true"
                                  />
                                )}
                              </ModuleRight>
                            </ModuleItem>
                          );
                        })}
                      </ModuleList>
                    ) : (
                      <EmptySectionText>
                        등록된 학습 요소가 없어요.
                      </EmptySectionText>
                    ))}
                </SectionGroup>
              );
            })}
          </SectionListContainer>
        )}
      </SheetContainer>
    </BottomSheet>
  );
}

const SheetContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
`;

const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 32px;
`;

const SheetTitle = styled.h2`
  margin: 0;
  ${typography.title2}
  color: var(--text-primary);
  word-break: break-word;
`;

const SheetSubtitle = styled.div`
  ${typography.body2}
  color: var(--text-secondary);
`;

const ProgressSummaryBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
`;

const ProgressTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const ProgressLabel = styled.span`
  ${typography.label2}
  color: var(--text-primary);
`;

const ProgressCount = styled.span`
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--text-brand);
`;

const FilterToggleBtn = styled.button<{ $active: boolean }>`
  min-height: 32px;
  padding: 0 10px;
  border-radius: var(--radius-full);
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background: ${({ $active }) =>
    $active ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  ${typography.label3}
  cursor: pointer;
`;

const ProgressTrack = styled.div`
  width: 100%;
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  overflow: hidden;
`;

const ProgressFill = styled.div`
  height: 100%;
  border-radius: var(--radius-full);
  background: var(--interactive-primary);
  transition: width 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SectionListContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const SectionGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const SectionAccordionBtn = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  padding: 6px 4px;
  background: none;
  border: none;
  border-bottom: 1px solid var(--border-default);
  text-align: left;
  cursor: pointer;
  color: var(--text-primary);

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    border-radius: 6px;
  }
`;

const SectionName = styled.span`
  ${typography.label2}
  font-weight: 700;
  color: var(--text-primary);
`;

const SectionRightMeta = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-tertiary);
  flex-shrink: 0;
`;

const SectionCount = styled.span`
  ${typography.caption1}
  font-variant-numeric: tabular-nums;
`;

const ModuleList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 2px;
`;

const ModuleSkeletonRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
`;

const ModuleItem = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 44px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 10px 12px;
  gap: 10px;
  text-align: left;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:active:not(:disabled) {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const ModuleLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
`;

const ModuleTypeTag = styled.span`
  ${typography.caption1}
  color: var(--text-secondary);
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  padding: 2px 6px;
  border-radius: 6px;
  white-space: nowrap;
  flex-shrink: 0;
`;

const ModuleName = styled.span`
  ${typography.body2}
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ModuleRight = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`;

const StatusBadge = styled.span<{ $done: boolean }>`
  ${typography.caption1}
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  background: ${({ $done }) => ($done ? "var(--bg-success)" : "var(--bg-base)")};
  color: ${({ $done }) =>
    $done ? "var(--text-success)" : "var(--text-secondary)"};
  border: 1px solid
    ${({ $done }) => ($done ? "var(--border-success)" : "var(--border-default)")};
`;

const EmptySectionText = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  padding: 6px 4px;
`;

const ErrorStateBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 28px 16px;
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
