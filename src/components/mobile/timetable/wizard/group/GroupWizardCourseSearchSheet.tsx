import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { buildCourseReviewListUrl } from "@/utils/courseReviewRoute";
import { buildSyllabusPath } from "@/utils/syllabus";
import { showToast } from "@/stores/useToastStore";
import styled from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { Sheet, SheetRef } from "react-modal-sheet";
import { useTransform } from "motion/react";
import {
  MessagesSquare,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import Icon from "@/components/common/Icon";
import Skeleton from "@/components/common/Skeleton";
import CapsuleButton from "@/components/common/CapsuleButton";
import FloatingSearchBar, {
  FloatingSearchBarRef,
} from "@/components/mobile/common/FloatingSearchBar";
import CourseFilterPanel, {
  resetTimeFilter,
} from "@/components/mobile/timetable/filter/CourseFilterPanel";
import {
  FILTER_SUB_VIEW_TITLES,
  countActiveFilters,
} from "@/components/mobile/timetable/filter/courseFilterModel";
import { mapFilterToOfferingFilters } from "@/utils/courseSearchResult";
import { toWizardCourseOption } from "@/utils/timetableWizardPool";
import { DAY_INDEX } from "@/utils/timetable";
import { useCourses } from "@/hooks/useCourses";
import { useCourseOfferings } from "@/hooks/useCourseOfferings";
import useUserStore from "@/stores/useUserStore";
import {
  GROUP_WIZARD_SEARCH_SNAP_POINTS,
  useTimetableGroupWizardStore,
} from "@/stores/useTimetableGroupWizardStore";
import type { CourseOffering } from "@/types/courseOfferings";
import type { Course } from "@/types/courses";
import type { WizardCourseOption } from "@/types/timetableWizard";
import { trackEvent } from "@/utils/mixpanel";

/**
 * 그룹 마법사의 강의 선택 바텀시트.
 *
 * 겉모습·상태 소유 규칙은 기존 WizardCourseSearchSheet와 동일하다(상태를 소유하지 않고
 * useTimetableGroupWizardStore와 react-query에서 계산만 한다). 유일한 차이는 target이
 * "어느 그룹에 담는지"까지 담은 판별 유니온이라, 담기 버튼이 그룹/제외 중 어디로 넣을지
 * 명확하다는 점이다.
 */

const SHEET_CONTAINER_RATIO = 0.9;
const SHEET_SNAP_POINTS = [
  0,
  ...GROUP_WIZARD_SEARCH_SNAP_POINTS.map((ratio) => ratio / SHEET_CONTAINER_RATIO),
];

const DAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"];

const SYLLABUS_UNAVAILABLE_MESSAGE =
  "개설강의 정보가 없어 강의계획서를 열 수 없어요.";

const openLectureReview = (
  row: CourseRow,
  navigate: (path: string, options?: { replace?: boolean; state?: unknown }) => void,
  year?: number,
  term?: number | string,
) => {
  const token = useUserStore.getState().tokenInfo.accessToken;
  if (!token) {
    showToast("로그인 후 이용할 수 있어요");
    navigate(ROUTES.LOGIN);
    return;
  }

  if (row.courseId) {
    navigate(
      buildCourseReviewListUrl(row.courseId, {
        courseName: row.title,
        professorName: row.professor,
        year,
        term,
        courseOfferingId: row.offeringId,
      }),
    );
    return;
  }

  const professorName = row.professor?.trim() || "";
  if (professorName && professorName !== "-") {
    const url = `https://everytime.kr/lecture/search?keyword=${encodeURIComponent(professorName)}&condition=professor`;
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  showToast("교수명 정보가 없어 강의평을 바로 찾을 수 없어요");
};

interface CourseRow {
  offeringId: number;
  courseId: number;
  subjectNumber: string;
  title: string;
  professor: string;
  credit: number;
  gradeLabel: string;
  isMajor: boolean;
  timeStr: string;
  room: string;
  enrolledCount: number | null;
  capacity: number | null;
  note: string | null;
  gradeEvaluationMethod: string;
  option: WizardCourseOption;
}

const buildCourseRow = (
  offering: CourseOffering,
  course: Course | undefined,
): CourseRow | null => {
  const option = toWizardCourseOption(offering, course);
  if (!option) return null;

  const gradeName = offering.hyName ?? course?.targetGradeName ?? "";
  const grade = parseInt(gradeName, 10);
  const isuName = offering.isuName ?? course?.completionDivisionName ?? "";

  return {
    offeringId: offering.id,
    courseId: offering.courseId,
    subjectNumber: offering.subjectNumber,
    title: option.title,
    professor: offering.professor ?? "-",
    credit: option.credit,
    gradeLabel: Number.isFinite(grade) && grade > 0 ? `${grade}학년` : "전학년",
    isMajor: isuName.includes("전공"),
    timeStr: offering.meetings
      .map((m) => `${DAY_LABELS[DAY_INDEX[m.day]]} ${m.startTime}~${m.endTime}`)
      .join(", "),
    room: offering.meetings[0]?.location ?? "-",
    enrolledCount: offering.enrolledCount,
    capacity: offering.capacity,
    note: offering.note,
    gradeEvaluationMethod: option.gradeEvaluationMethod ?? "-",
    option,
  };
};

interface ScrollableContentProps {
  children: ReactNode;
  isAnimating: boolean;
}

const CourseSheetScrollableContent = ({
  children,
  isAnimating,
}: ScrollableContentProps) => {
  const { y } = Sheet.useContext();
  const scrollPaddingBottom = useTransform(y, (currentY) => currentY + 124);

  return (
    <CourseSheetContent
      scrollStyle={{ paddingBottom: scrollPaddingBottom }}
      disableDrag={({ scrollPosition }) =>
        scrollPosition !== undefined && scrollPosition !== "top"
      }
      disableScroll={({ currentSnap }) => isAnimating || currentSnap === 1}
    >
      {children}
    </CourseSheetContent>
  );
};

const GroupWizardCourseSearchSheet = () => {
  const navigate = useNavigate();
  const target = useTimetableGroupWizardStore((s) => s.search.target);
  const snapIndex = useTimetableGroupWizardStore((s) => s.search.snapIndex);
  const expandedOfferingId = useTimetableGroupWizardStore(
    (s) => s.search.expandedOfferingId,
  );
  const keyword = useTimetableGroupWizardStore((s) => s.search.keyword);
  const filters = useTimetableGroupWizardStore((s) => s.search.filters);
  const filterDraft = useTimetableGroupWizardStore((s) => s.search.filterDraft);
  const semester = useTimetableGroupWizardStore((s) => s.semester);
  const groups = useTimetableGroupWizardStore((s) => s.groups);
  const excludedCourses = useTimetableGroupWizardStore(
    (s) => s.exclusion.excludedCourses,
  );

  const closeCourseSearch = useTimetableGroupWizardStore((s) => s.closeCourseSearch);
  const setSearchSnapIndex = useTimetableGroupWizardStore((s) => s.setSearchSnapIndex);
  const toggleExpandedOffering = useTimetableGroupWizardStore(
    (s) => s.toggleExpandedOffering,
  );
  const setSearchKeyword = useTimetableGroupWizardStore((s) => s.setSearchKeyword);
  const openFilterOverlay = useTimetableGroupWizardStore((s) => s.openFilterOverlay);
  const updateFilterDraft = useTimetableGroupWizardStore((s) => s.updateFilterDraft);
  const resetFilterDraft = useTimetableGroupWizardStore((s) => s.resetFilterDraft);
  const applyFilterDraft = useTimetableGroupWizardStore((s) => s.applyFilterDraft);
  const closeTopLayer = useTimetableGroupWizardStore((s) => s.closeTopLayer);
  const addCourseToGroup = useTimetableGroupWizardStore((s) => s.addCourseToGroup);
  const addExcludedCourse = useTimetableGroupWizardStore((s) => s.addExcludedCourse);

  const userDepartment = useUserStore((state) => state.userInfo.department);

  const isOpen = target !== null;

  // 그룹 담기 시트일 때 대상 그룹의 표시 번호(1-base)와 현재 담긴 분반 목록
  const targetGroup = useMemo(
    () =>
      target?.kind === "group"
        ? groups.find((g) => g.id === target.groupId) ?? null
        : null,
    [target, groups],
  );
  const targetGroupNumber = useMemo(
    () =>
      target?.kind === "group"
        ? groups.findIndex((g) => g.id === target.groupId) + 1
        : 0,
    [target, groups],
  );

  const sheetTitle =
    target?.kind === "exclusion"
      ? "빼고 싶은 강의 선택"
      : targetGroupNumber > 0
        ? `그룹 ${targetGroupNumber} 강의 담기`
        : "강의 담기";

  const [isAnimating, setIsAnimating] = useState(false);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const searchBarRef = useRef<FloatingSearchBarRef>(null);

  const offeringFilters = useMemo(
    () => ({
      ...mapFilterToOfferingFilters(filters),
      keyword: keyword.trim() || undefined,
    }),
    [filters, keyword],
  );

  const { courses } = useCourses();
  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const {
    courseOfferings,
    isLoading,
    isError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useCourseOfferings(semester?.year, semester?.term, offeringFilters, {
    enabled: isOpen,
  });

  const rows = useMemo(() => {
    const list = courseOfferings
      .map((offering) => buildCourseRow(offering, courseById.get(offering.courseId)))
      .filter((row): row is CourseRow => row !== null);

    if (filters.sort === "담은인원많은순") {
      return [...list].sort((a, b) => (b.enrolledCount ?? 0) - (a.enrolledCount ?? 0));
    }
    return list;
  }, [courseOfferings, courseById, filters.sort]);

  // 이미 담은 강의 표시: 그룹 담기는 그 그룹의 분반, 제외는 제외 목록 기준
  const pickedSubjectNumbers = useMemo(
    () =>
      new Set(
        target?.kind === "exclusion"
          ? excludedCourses.map((c) => c.subjectNumber)
          : (targetGroup?.options ?? []).map((o) => o.subjectNumber),
      ),
    [target, targetGroup, excludedCourses],
  );

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);

  const sheetRef = useRef<SheetRef | null>(null);
  const reportedSnapIndexRef = useRef(snapIndex);

  useEffect(() => {
    if (!isOpen) return;
    if (snapIndex === reportedSnapIndexRef.current) return;
    reportedSnapIndexRef.current = snapIndex;
    sheetRef.current?.snapTo(snapIndex + 1);
  }, [snapIndex, isOpen]);

  useEffect(() => {
    if (isSearchActive) return;
    const timer = window.setTimeout(() => {
      window.dispatchEvent(new Event("resize"));
      window.scrollTo(0, window.scrollY);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [isSearchActive]);

  const observerRef = useRef<IntersectionObserver | null>(null);
  // 옵저버 콜백이 항상 최신 페이징 상태를 읽도록 ref에 담아두되, 갱신은 렌더가 아니라
  // 이펙트에서 한다(react-hooks/refs: 렌더 중 ref.current 수정 금지).
  const fetchMoreRef = useRef<() => void>(() => {});
  useEffect(() => {
    fetchMoreRef.current = () => {
      if (hasNextPage && !isFetchingNextPage && !isLoading) fetchNextPage();
    };
  }, [hasNextPage, isFetchingNextPage, isLoading, fetchNextPage]);

  const loadMoreRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    if (!node) return;
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) fetchMoreRef.current();
      },
      { threshold: 0.1 },
    );
    observerRef.current.observe(node);
  }, []);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  // 목록을 손가락으로 끌면 키보드를 내린다. scroll 이 아니라 touchmove 를 보는
  // 이유: 웹뷰에서 인풋에 포커스가 가면 소프트 키보드가 올라오며 뷰포트가 줄고
  // (안드로이드는 셸이 웹뷰를 키보드 높이만큼 줄이고, iOS 는 WKWebView 가
  // 스크롤뷰에 인셋을 넣는다) 그 레이아웃 변화가 목록의 scroll 이벤트로 나타난다.
  // 사용자가 스크롤한 적이 없는데 blur() 가 불려 포커스가 잡히자마자 키보드가
  // 닫히고 검색바까지 접혔다. 손가락 드래그는 그런 오인이 없다.
  const dismissKeyboardOnDrag = () => {
    searchBarRef.current?.blur();
  };

  const handlePick = (row: CourseRow) => {
    trackEvent("[시간표 그룹 마법사] 강의 선택", {
      대상_목록: target?.kind === "exclusion" ? "제외" : "그룹",
      개설강의_id: row.offeringId,
    });
    if (target?.kind === "exclusion") addExcludedCourse(row.option);
    else if (target?.kind === "group") addCourseToGroup(target.groupId, row.option);
    // 시트는 계속 열어둔다 - 한 번 열어 여러 과목을 담는 게 정상 흐름이다.
  };

  const draftFilterCount = filterDraft ? countActiveFilters(filterDraft.filters) : 0;

  return (
    <>
      <CourseSheet
        ref={sheetRef}
        isOpen={isOpen}
        onClose={closeCourseSearch}
        snapPoints={SHEET_SNAP_POINTS}
        initialSnap={snapIndex + 1}
        disableScrollLocking
        onSnap={(index) => {
          if (index < 1) return;
          reportedSnapIndexRef.current = index - 1;
          setSearchSnapIndex(index - 1);
        }}
      >
        <CourseSheetContainer
          onAnimationStart={() => setIsAnimating(true)}
          onAnimationComplete={() => setIsAnimating(false)}
        >
          <CourseSheetHeader />

          <TitleBar>
            <SheetTitle>{sheetTitle}</SheetTitle>
            <CloseButton type="button" onClick={closeCourseSearch} aria-label="닫기">
              <Icon name="close-md" size={18} />
            </CloseButton>
          </TitleBar>

          <CourseSheetScrollableContent isAnimating={isAnimating}>
            <SheetContentWrapper onTouchMove={dismissKeyboardOnDrag}>
              <CourseList>
                {isError ? (
                  <EmptyContainer>
                    <EmptyTitle>강의를 불러오지 못했어요</EmptyTitle>
                    <EmptyDescription>
                      잠시 후 다시 시도하거나 필터 조건을 바꿔 보세요
                    </EmptyDescription>
                  </EmptyContainer>
                ) : isLoading ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <SkeletonCard key={`course-skeleton-${index}`}>
                      <div className="skeleton-row-top">
                        <Skeleton width="45%" height="20px" />
                        <Skeleton
                          width="70px"
                          height="20px"
                          style={{ borderRadius: "999px" }}
                        />
                      </div>
                      <div className="skeleton-row-mid">
                        <Skeleton width="50px" height="16px" />
                        <Skeleton width="40px" height="16px" />
                        <Skeleton width="50px" height="16px" />
                      </div>
                      <div className="skeleton-row-bottom">
                        <Skeleton width="30%" height="14px" />
                        <Skeleton width="50%" height="14px" />
                      </div>
                    </SkeletonCard>
                  ))
                ) : rows.length === 0 ? (
                  <EmptyContainer>
                    <SearchIconBox>
                      <SearchX size={32} color="var(--gray-400)" />
                    </SearchIconBox>
                    <EmptyTitle>조회된 강의가 없습니다</EmptyTitle>
                    <EmptyDescription>검색어나 필터 조건을 변경해 보세요</EmptyDescription>
                  </EmptyContainer>
                ) : (
                  rows.map((row) => {
                    const isExpanded = expandedOfferingId === row.offeringId;
                    const isPicked = pickedSubjectNumbers.has(row.subjectNumber);

                    return (
                      <CourseItem
                        key={row.offeringId}
                        onClick={() => toggleExpandedOffering(row.offeringId)}
                      >
                        <InfoRow>
                          <MainInfo>
                            <CourseName>{row.title}</CourseName>
                          </MainInfo>
                          <RightInfo>
                            {row.enrolledCount != null && row.capacity != null && (
                              <EnrolledBadge>
                                {row.enrolledCount}명 / {row.capacity}명
                              </EnrolledBadge>
                            )}
                          </RightInfo>
                        </InfoRow>

                        <CourseAttributes>
                          <AttributeItem $primary>{row.professor}</AttributeItem>
                          <AttributeItem>{row.credit}학점</AttributeItem>
                          <AttributeItem>
                            {row.gradeEvaluationMethod}
                          </AttributeItem>
                        </CourseAttributes>

                        <CourseAdditionalInfo>
                          <InfoLine>
                            <span>{row.gradeLabel}</span>
                            <span>{row.isMajor ? "전공심화" : "교양"}</span>
                            <span>{row.subjectNumber}</span>
                          </InfoLine>
                          <div>{row.timeStr}</div>
                          <div>{row.room}</div>
                        </CourseAdditionalInfo>

                        {isExpanded && (
                          <ExpandedArea>
                            {row.note && <RemarkText>비고 : {row.note}</RemarkText>}
                            <ButtonRow>
                              <PrimaryActionButton
                                disabled={isPicked}
                                $isAdded={isPicked}
                                $exclusion={target?.kind === "exclusion"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isPicked) handlePick(row);
                                }}
                              >
                                {isPicked ? <Icon name="check" size={20} /> : <Icon name="add-plus-sm" size={20} />}
                                {isPicked
                                  ? "담음"
                                  : target?.kind === "exclusion"
                                    ? "제외 목록에 추가"
                                    : "이 그룹에 담기"}
                              </PrimaryActionButton>
                              <SecondaryActionButton
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openLectureReview(
                                    row,
                                    navigate,
                                    semester?.year,
                                    semester?.term,
                                  );
                                }}
                              >
                                <MessagesSquare size={20} />
                                강의평
                              </SecondaryActionButton>
                              <SecondaryActionButton
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (row.offeringId === undefined) {
                                    void showAlert(SYLLABUS_UNAVAILABLE_MESSAGE);
                                    return;
                                  }
                                  navigate(
                                    buildSyllabusPath({
                                      courseOfferingId: row.offeringId,
                                      courseName: row.title,
                                      professor: row.professor,
                                    }),
                                    {
                                      state: {
                                        courseOfferingId: row.offeringId,
                                        courseName: row.title,
                                        professor: row.professor,
                                      },
                                    },
                                  );
                                }}
                              >
                                <Icon name="file-document" size={20} />
                                강의계획서
                              </SecondaryActionButton>
                            </ButtonRow>
                          </ExpandedArea>
                        )}
                      </CourseItem>
                    );
                  })
                )}

                {isFetchingNextPage && (
                  <SkeletonCard key="next-page-skeleton">
                    <div className="skeleton-row-top">
                      <Skeleton width="45%" height="20px" />
                      <Skeleton
                        width="70px"
                        height="20px"
                        style={{ borderRadius: "999px" }}
                      />
                    </div>
                    <div className="skeleton-row-mid">
                      <Skeleton width="50px" height="16px" />
                      <Skeleton width="40px" height="16px" />
                      <Skeleton width="50px" height="16px" />
                    </div>
                  </SkeletonCard>
                )}
                {hasNextPage && !isLoading && (
                  <div ref={loadMoreRef} style={{ height: "20px", width: "100%" }} />
                )}
              </CourseList>
            </SheetContentWrapper>
          </CourseSheetScrollableContent>

          {filterDraft && (
            <FilterOverlay>
              <OverlayHeader>
                <OverlayBackButton
                  type="button"
                  onClick={() => closeTopLayer()}
                  aria-label="뒤로"
                >
                  <Icon name="chevron-left" size={22} />
                </OverlayBackButton>
                <OverlayTitle>{FILTER_SUB_VIEW_TITLES[filterDraft.view]}</OverlayTitle>
                <OverlayHeaderSpacer />
              </OverlayHeader>

              <CourseFilterPanel
                filters={filterDraft.filters}
                onFiltersChange={(next) => updateFilterDraft({ filters: next })}
                view={filterDraft.view}
                onViewChange={(view) =>
                  updateFilterDraft({ view, majorLevel1: null, majorLevel2: null })
                }
                majorLevel1={filterDraft.majorLevel1}
                majorLevel2={filterDraft.majorLevel2}
                onMajorLevelChange={(majorLevel1, majorLevel2) =>
                  updateFilterDraft({ majorLevel1, majorLevel2 })
                }
                userDepartment={userDepartment}
              />

              <OverlayActions>
                {filterDraft.view === "main" ? (
                  <>
                    <ResetButton
                      variant="secondary"
                      leftIcon={<RotateCcw size={16} />}
                      onClick={resetFilterDraft}
                    >
                      초기화
                    </ResetButton>
                    <ApplyButton variant="primary" onClick={applyFilterDraft}>
                      {draftFilterCount > 0
                        ? `필터 ${draftFilterCount}개 적용`
                        : "적용하기"}
                    </ApplyButton>
                  </>
                ) : filterDraft.view === "time" ? (
                  <>
                    <ResetButton
                      variant="secondary"
                      leftIcon={<RotateCcw size={16} />}
                      onClick={() =>
                        updateFilterDraft({
                          filters: resetTimeFilter(filterDraft.filters),
                        })
                      }
                    >
                      초기화
                    </ResetButton>
                    <ApplyButton
                      variant="primary"
                      onClick={() => updateFilterDraft({ view: "main" })}
                    >
                      선택 완료
                    </ApplyButton>
                  </>
                ) : (
                  <ApplyButton
                    variant="primary"
                    onClick={() => updateFilterDraft({ view: "main" })}
                  >
                    선택 완료
                  </ApplyButton>
                )}
              </OverlayActions>
            </FilterOverlay>
          )}
        </CourseSheetContainer>
      </CourseSheet>

      {isOpen &&
        !filterDraft &&
        createPortal(
          <FloatingActionsContainer>
            <FilterButton
              $isHidden={isSearchActive}
              $isZeroCount={activeFilterCount === 0}
              onClick={openFilterOverlay}
            >
              <SlidersHorizontal size={20} />
              {activeFilterCount > 0 && <span>필터 {activeFilterCount}</span>}
            </FilterButton>

            <FloatingSearchBar
              key={
                target
                  ? target.kind === "group"
                    ? target.groupId
                    : "exclusion"
                  : "closed"
              }
              ref={searchBarRef}
              placeholder="교과목명, 교수명 검색"
              onSearch={setSearchKeyword}
              onActiveChange={setIsSearchActive}
            />
          </FloatingActionsContainer>,
          document.body,
        )}
    </>
  );
};

export default GroupWizardCourseSearchSheet;

// --- styled-components (기존 WizardCourseSearchSheet와 동일한 시각 규격) ---

const CourseSheet = styled(Sheet)`
  z-index: 10000;
`;

const CourseSheetContainer = styled(Sheet.Container)`
  left: 0;
  right: 0;
  width: min(100%, 768px);
  height: 90dvh !important;
  max-height: 90dvh !important;
  margin: 0 auto;
  overflow: hidden;
  border-top: 1px solid var(--border-default);
  border-top-left-radius: 32px !important;
  border-top-right-radius: 32px !important;
  border-bottom-right-radius: 0 !important;
  border-bottom-left-radius: 0 !important;
  background: var(--bg-base);
  box-shadow: var(--bottom-sheet-shadow) !important;
`;

const CourseSheetHeader = styled(Sheet.Header)`
  flex: 0 0 20px;

  .react-modal-sheet-header {
    height: 20px !important;
    padding: 16px 0;
    box-sizing: border-box;
  }

  .react-modal-sheet-drag-indicator-container {
    width: 40px !important;
    height: 4px !important;
    border-radius: 2px !important;
    background: var(--border-default) !important;
  }

  .react-modal-sheet-drag-indicator {
    display: none !important;
  }
`;

const TitleBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  padding: 2px 20px 10px;
`;

const SheetTitle = styled.h2`
  margin: 0;
  color: var(--gray-900);
  font-size: 17px;
  font-weight: 700;
  line-height: 24px;
`;

const CloseButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border: none;
  border-radius: 999px;
  background: var(--bg-muted);
  color: var(--text-tertiary);
  cursor: pointer;
  padding: 0;
`;

const CourseSheetContent = styled(Sheet.Content)`
  min-height: 0;

  .react-modal-sheet-content-scroller {
    overscroll-behavior-y: none;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
`;

const SheetContentWrapper = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  width: 100%;
  padding: 0 20px;
  box-sizing: border-box;
`;

const FloatingActionsContainer = styled.div`
  position: fixed;
  bottom: calc(24px + ${SAFE_AREA.BOTTOM});
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 40px);
  max-width: calc(768px - 40px);
  z-index: 10005;
  display: flex;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
  box-sizing: border-box;
`;

const FilterButton = styled.button<{
  $isHidden: boolean;
  $isZeroCount?: boolean;
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 48px;
  border-radius: 999px;
  cursor: pointer;
  pointer-events: auto;
  box-sizing: border-box;
  white-space: nowrap;

  border: ${({ $isZeroCount }) =>
    $isZeroCount
      ? "1px solid var(--border-default)"
      : "1px solid var(--border-brand)"};
  background: ${({ $isZeroCount }) =>
    $isZeroCount ? "rgba(255, 255, 255, 0.50)" : "var(--interactive-primary)"};
  box-shadow: ${({ $isZeroCount }) =>
    $isZeroCount
      ? "var(--elevation-1-shadow)"
      : "0 4px 12px rgba(59, 130, 246, 0.3)"};
  backdrop-filter: ${({ $isZeroCount }) => ($isZeroCount ? "blur(8px)" : "none")};

  color: ${({ $isZeroCount }) =>
    $isZeroCount ? "var(--text-secondary)" : "var(--text-on-brand)"};
  font-size: 14px;
  font-style: normal;
  font-weight: 500;
  line-height: 20px;

  width: fit-content;

  transition:
    max-width 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    margin-right 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  will-change: max-width, padding, margin-right, opacity, transform;

  ${(props) =>
    props.$isHidden
      ? `
    max-width: 0px;
    padding: 0;
    margin-right: 0px;
    opacity: 0;
    pointer-events: none;
    transform: scale(0.8);
    border: 0px solid transparent;
  `
      : props.$isZeroCount
        ? `
    max-width: 48px;
    padding: 12px;
    margin-right: 12px;
    opacity: 1;
    pointer-events: auto;
    transform: scale(1);
  `
        : `
    max-width: 200px;
    padding: 12px 16px;
    margin-right: 12px;
    opacity: 1;
    pointer-events: auto;
    transform: scale(1);
  `}

  &:active {
    transform: scale(0.95);
  }
`;

const CourseList = styled.div`
  padding: 0;
`;

const EmptyContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 20px;
  text-align: center;
`;

const SearchIconBox = styled.div`
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--bg-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
`;

const EmptyTitle = styled.h3`
  font-size: 16px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0 0 6px 0;
`;

const EmptyDescription = styled.p`
  font-size: 14px;
  font-weight: 400;
  color: var(--text-tertiary);
  margin: 0;
`;

const SkeletonCard = styled.div`
  padding: 12px 0;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  gap: 8px;

  .skeleton-row-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .skeleton-row-mid {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .skeleton-row-bottom {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
`;

const CourseItem = styled.div`
  padding: 12px 0;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  background-color: var(--bg-base);
  transition: background-color 0.2s;

  content-visibility: auto;
  contain-intrinsic-size: auto 140px;
`;

const InfoRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const MainInfo = styled.div`
  display: flex;
  flex-direction: column;
`;

const CourseName = styled.h3`
  color: var(--text-secondary);
  font-size: 16px;
  font-style: normal;
  font-weight: 600;
  line-height: 24px;
  margin: 0;
`;

const RightInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const EnrolledBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-brand-subtle);
  background: var(--bg-brand);
  color: var(--text-brand);
  font-size: 12px;
  font-style: normal;
  font-weight: 500;
  line-height: 16px;
`;

const CourseAttributes = styled.div`
  display: flex;
  flex-direction: row;
  gap: 12px;
  align-items: center;
`;

const AttributeItem = styled.span<{ $primary?: boolean }>`
  color: ${({ $primary }) =>
    $primary ? "var(--text-secondary)" : "var(--text-tertiary)"};
  font-size: 14px;
  font-style: normal;
  font-weight: 500;
  line-height: 20px;
`;

const CourseAdditionalInfo = styled.div`
  display: flex;
  flex-direction: column;
  color: var(--text-tertiary);
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  line-height: 20px;
  margin-top: 4px;
`;

const InfoLine = styled.div`
  display: flex;
  gap: 12px;
`;

const ExpandedArea = styled.div`
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  animation: fadeIn 0.2s ease-in-out;

  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(-5px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const RemarkText = styled.div`
  color: var(--text-tertiary);
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  line-height: 20px;
`;

const ButtonRow = styled.div`
  display: flex;
  gap: 8px;
  margin-top: 8px;
`;

const ActionButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 12px;
  border-radius: 999px;
  cursor: pointer;
  border: none;
  outline: none;
  transition: all 0.2s ease-in-out;
  box-sizing: border-box;

  font-size: 12px;
  font-style: normal;
  font-weight: 500;
  line-height: 20px;

  &:active {
    transform: scale(0.96);
  }
`;

const PrimaryActionButton = styled(ActionButton)<{
  $isAdded?: boolean;
  $exclusion?: boolean;
}>`
  border-radius: 999px;
  background: ${({ $exclusion }) =>
    $exclusion ? "var(--text-error)" : "var(--interactive-primary)"};
  color: var(--text-inverse);

  ${({ $isAdded }) =>
    $isAdded &&
    `
    background-color: var(--bg-muted) !important;
    color: var(--text-tertiary) !important;
    border: 1px solid var(--border-default);
    cursor: not-allowed;
    opacity: 0.8;
  `}
`;

const SecondaryActionButton = styled(ActionButton)`
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
`;

const FilterOverlay = styled.div`
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  background: var(--bg-subtle);
  border-top-left-radius: 32px;
  border-top-right-radius: 32px;
  overflow: hidden;
`;

const OverlayHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: 0 12px;
  flex-shrink: 0;
  background: var(--bg-base);
  border-bottom: 1px solid var(--border-default);
`;

const OverlayBackButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
`;

const OverlayTitle = styled.span`
  flex: 1;
  text-align: center;
  color: var(--gray-900);
  font-size: 17px;
  font-weight: 600;
`;

const OverlayHeaderSpacer = styled.div`
  width: 36px;
  flex-shrink: 0;
`;

const OverlayActions = styled.div`
  display: flex;
  gap: 12px;
  padding: 12px 20px calc(20px + ${SAFE_AREA.BOTTOM});
  flex-shrink: 0;
  background: var(--bg-base);
  border-top: 1px solid var(--border-default);
`;

const ApplyButton = styled(CapsuleButton)`
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  height: 52px;
  min-height: 52px;
`;

const ResetButton = styled(ApplyButton)`
  flex: 0 0 auto;
  width: auto;
  padding: 12px 16px;

  span {
    gap: 6px;
    white-space: nowrap;
  }
`;
