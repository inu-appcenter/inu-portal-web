import { useState, useMemo, useEffect, useRef } from "react";
import { getApiErrorMessage } from "@/utils/apiError";
import styled from "styled-components";
import { useHeader } from "@/context/HeaderContext";
import TimetableGrid from "@/components/mobile/timetable/TimetableGrid";
import MobileCourseSearchSheet, {
  CourseResult,
  COURSE_SEARCH_SNAP_POINTS,
} from "@/components/mobile/timetable/MobileCourseSearchSheet";
import TooltipMessage from "@/components/common/TooltipMessage";
import { usePromotion } from "@/hooks/usePromotion";
import { PROMOTIONS } from "@/utils/promotion/registry";
import {
  DESKTOP_MEDIA,
  MOBILE_PAGE_GUTTER,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { useCourses } from "@/hooks/useCourses";
import { useCourseOfferings } from "@/hooks/useCourseOfferings";
import type { CourseOfferingFilters } from "@/types/courseOfferings";
import {
  useCreateTimeTableCourseItem,
  useDeleteTimeTableItem,
  useTimeTableDetail,
  useTimeTables,
} from "@/hooks/useTimeTables";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { useEffectiveCourseFilters } from "@/stores/useCourseFilterStore";
import { useTimetableUrlSync } from "@/hooks/useTimetableUrlSync";
import {
  mapCourseOfferingToCourseResult,
  mapFilterToOfferingFilters,
} from "@/utils/courseSearchResult";
import { mixpanelTrack } from "@/utils/mixpanel";
import { showToast } from "@/utils/toast";
import {
  findConflictingCourseDetails,
} from "@/utils/timetable";

// --- SVG Icons from Figma ---
const IconsAddPlus = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <g transform="translate(3, 3)">
      <path
        d="M1 9H9M9 9H17M9 9V17M9 9V1"
        stroke="var(--text-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

const IconsMagicWand = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <g transform="translate(1.5, 1.5)">
      <path
        d="M13 3V1M13 15V13M6 8H8M18 8H20M15.8 10.8L17 12M15.8 5.2L17 4M1 20L9 12M12 9L13 8M10.2 5.2L9 4"
        stroke="var(--text-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

const IconsLock = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <g transform="translate(3, 2)">
      <rect
        x="1"
        y="7"
        width="16"
        height="12"
        rx="4"
        stroke="var(--text-primary)"
        strokeWidth="2"
      />
      <path
        d="M9 14L9 12"
        stroke="var(--text-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 7V5C13 2.79086 11.2091 1 9 1C6.79086 1 5 2.79086 5 5L5 7"
        stroke="var(--text-primary)"
        strokeWidth="2"
      />
    </g>
  </svg>
);

// --- Styled Components for Header Right Area ---
const HeaderRightArea = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const IconButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 4px;
`;

const MobileTimeTableEditPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const keyword = searchParams.get("courseQuery") || undefined;
  const wizardButtonRef = useRef<HTMLButtonElement | null>(null);
  const {
    isVisible: showWizardTooltip,
    dismiss: dismissWizardTooltip,
    accept: acceptWizardTooltip,
  } = usePromotion(PROMOTIONS.TIMETABLE_WIZARD);

  // 상태 및 스토어 관리
  const { timetables, activeTimetableId } = useTimetableStore();
  const activeTimetable = useMemo(() => {
    return timetables.find((t) => t.id === activeTimetableId) || null;
  }, [timetables, activeTimetableId]);
  const timetable = activeTimetable?.events || [];

  // 추가 요청을 보냈지만 아직 서버 재조회(invalidate)로 timetable 스토어에
  // 반영되지 않은 courseOfferingId. 이 창구가 비어있으면 같은 강의를 빠르게
  // 다시 눌렀을 때 addedCourseOfferingIds가 아직 갱신 전이라 중복 추가가
  // 통과해버릴 수 있어, 성공 시 즉시 채우고 재조회가 끝나면 비운다.
  const [pendingAddedOfferingIds, setPendingAddedOfferingIds] = useState<
    Set<number>
  >(new Set());

  // 활성 시간표가 바뀌면 이전 시간표의 pending 상태가 새 시간표에 누수되지 않도록 초기화
  useEffect(() => {
    setPendingAddedOfferingIds(new Set());
  }, [activeTimetableId]);
  const addedCourseOfferingIds = useMemo(() => {
    const set = new Set<number>();
    timetable.forEach((item) => {
      if (item.courseOfferingId) {
        set.add(item.courseOfferingId);
      }
    });
    pendingAddedOfferingIds.forEach((id) => set.add(id));
    return set;
  }, [timetable, pendingAddedOfferingIds]);

  const addedCourseIds = useMemo(() => {
    const set = new Set<string>();
    timetable.forEach((item) => {
      if (item.courseId) {
        set.add(item.courseId);
      }
    });
    return set;
  }, [timetable]);

  // 재조회가 끝나 timetable에 실제로 반영된 courseOfferingId는 임시 표시가
  // 필요 없으니 pending 목록에서 제거한다.
  useEffect(() => {
    setPendingAddedOfferingIds((prev) => {
      if (prev.size === 0) return prev;
      const realOfferingIds = new Set(
        timetable.map((item) => item.courseOfferingId).filter(Boolean),
      );
      const next = new Set(
        [...prev].filter((id) => !realOfferingIds.has(id)),
      );
      return next.size === prev.size ? prev : next;
    });
  }, [timetable]);

  // 전공/영역·학년·이수구분·학점 필터.
  //
  // 확정 필터는 useCourseFilterStore가 소유한다. 필터 화면(/timetable/filter)은 멀티
  // 웹뷰에서 별도 웹뷰로 push되므로 이 웹뷰에는 라우팅 이벤트가 오지 않는다 —
  // location.key도 변하지 않아 예전의 "복귀 시 localStorage 재동기화"는 애초에
  // 재실행되지 않았다. broadcastSync가 웹뷰를 건너 값을 실어온다.
  const activeFilters = useEffectiveCourseFilters();

  const offeringFilters = useMemo(
    () => mapFilterToOfferingFilters(activeFilters),
    [activeFilters],
  );

  const combinedFilters: CourseOfferingFilters = useMemo(
    () => ({
      ...offeringFilters,
      keyword: keyword?.trim(),
    }),
    [offeringFilters, keyword],
  );

  // 개설강의(학기별 시간/강의실) + 강의 목록(학점/학과 등) 조회 후 courseId로 조인
  const { courses } = useCourses();
  const {
    courseOfferings,
    isLoading: isOfferingsLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCourseOfferings(
    activeTimetable?.year,
    activeTimetable?.term,
    combinedFilters,
  );
  const isSheetLoading = isOfferingsLoading && courseOfferings.length === 0;
  const courseById = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses],
  );
  const searchResults = useMemo(
    () =>
      courseOfferings.map((offering) =>
        mapCourseOfferingToCourseResult(
          offering,
          courseById.get(offering.courseId),
        ),
      ),
    [courseOfferings, courseById],
  );

  const headerRight = useMemo(
    () => (
      <HeaderRightArea>
        <IconButton
          onClick={() => {
            mixpanelTrack.timetableFeatureClicked(
              "직접 일정 추가",
              "시간표 편집 헤더",
            );
            navigate(ROUTES.TIMETABLE.ADD);
          }}
        >
          <IconsAddPlus />
        </IconButton>
        <IconButton
          ref={wizardButtonRef}
          onClick={() => {
            mixpanelTrack.timetableWizardAction("시작", {
              location: "시간표 편집 헤더",
            });

            if (showWizardTooltip) {
              acceptWizardTooltip("Wizard Button");
            }

            navigate(ROUTES.TIMETABLE.WIZARD);
          }}
        >
          <IconsMagicWand />
        </IconButton>
        {showWizardTooltip && (
          <TooltipMessage
            message="시간표 마법사를\n사용해보세요!"
            onClose={dismissWizardTooltip}
            position="bottom"
            align="center"
            width="max-content"
            anchorRef={wizardButtonRef}
          />
        )}
        <IconButton
          onClick={() => {
            mixpanelTrack.timetableFeatureClicked(
              "공개 범위 설정",
              "시간표 편집 헤더",
            );
            navigate(ROUTES.TIMETABLE.VISIBILITY);
          }}
        >
          <IconsLock />
        </IconButton>
      </HeaderRightArea>
    ),
    [navigate, showWizardTooltip, dismissWizardTooltip, acceptWizardTooltip],
  );

  useHeader({
    title: "시간표 편집",
    showAlarm: false,
    hasback: true,
    rightArea: headerRight,
    rightAreaNotCircle: true,
  });

  // 새로고침으로 이 페이지에 바로 진입해도 활성 시간표를 복구할 수 있도록 목록을 조회
  useTimeTables();
  // URL의 ?id= 쿼리파라미터와 활성 시간표를 양방향 동기화 (새로고침해도 보던 시간표 유지)
  useTimetableUrlSync();
  // 상세 조회로 서버 요소를 스토어에 동기화 (뮤테이션 성공 시 invalidate로 재조회됨)
  useTimeTableDetail(activeTimetableId);

  useEffect(() => {
    mixpanelTrack.timetableViewed("시간표 편집", {
      semester: activeTimetable?.semester,
      course_count: timetable.length,
    });
  }, [activeTimetable?.semester, timetable.length]);

  const createCourseItemMutation = useCreateTimeTableCourseItem();
  const deleteItemMutation = useDeleteTimeTableItem();

  const [isWideDesktop, setIsWideDesktop] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia(WIDE_DESKTOP_MEDIA).matches
      : false,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(WIDE_DESKTOP_MEDIA);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsWideDesktop(event.matches);
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [snap, setSnap] = useState<string | number | null>(
    COURSE_SEARCH_SNAP_POINTS[1],
  );
  const [isSheetOpen, setIsSheetOpen] = useState(true);

  const handleAddCourse = (newCourse: CourseResult) => {
    if (activeTimetableId === null) {
      showToast("활성화된 시간표가 없습니다.");
      return;
    }
    if (createCourseItemMutation.isPending) return;

    // 같은 강의(같은 개설강의) 중복 추가 선제 차단. addedCourseOfferingIds에는
    // 아직 재조회가 끝나지 않은 pendingAddedOfferingIds도 합쳐져 있어, 추가
    // 직후 빠르게 다시 눌러도 여기서 걸러진다.
    const isExactDuplicate =
      addedCourseOfferingIds.has(newCourse.id) ||
      Boolean(newCourse.courseId && addedCourseIds.has(newCourse.courseId));
    if (isExactDuplicate) {
      showToast("이미 시간표에 추가된 강의입니다.");
      return;
    }

    // 1. 기존 강의와의 시간 충돌 검사 (과목명, 교수명, 분반, 요일, 시간)
    const conflicts = findConflictingCourseDetails(
      newCourse.schedules,
      timetable,
      offeringById,
    );

    if (conflicts.length > 0) {
      const conflictMsg = conflicts
        .map(
          (c) =>
            `${c.courseName} 수업과 충돌합니다. (${c.day} ${c.time})`,
        )
        .join("\n");
      showToast(conflictMsg, { duration: 3500 });
      return;
    }

    setPendingAddedOfferingIds((prev) => new Set(prev).add(newCourse.id));

    // 2. 충돌이 없을 시 강의 추가 API 호출
    createCourseItemMutation.mutate(
      {
        timeTableId: activeTimetableId,
        body: { courseOfferingId: newCourse.id },
      },
      {
        onSuccess: () => {
          mixpanelTrack.timetableItemActionCompleted("강의 추가", "강의", {
            semester: activeTimetable?.semester,
            result_count: searchResults.length,
          });
        },
        onError: (error: unknown) => {
          setPendingAddedOfferingIds((prev) => {
            const next = new Set(prev);
            next.delete(newCourse.id);
            return next;
          });
          showToast(getApiErrorMessage(error, "강의 추가에 실패했습니다."));
        },
      },
    );
  };

  useEffect(() => {
    if (typeof snap !== "number" || !COURSE_SEARCH_SNAP_POINTS.includes(snap)) {
      setSnap(COURSE_SEARCH_SNAP_POINTS[1]);
    }
  }, [snap]);

  // 프리뷰 연산 (이미 시간표에 추가된 강의인 경우 미리보기 레이어를 생성하지 않음)
  const previewSchedules = useMemo(() => {
    if (expandedId === null) return [];
    const targetCourse = searchResults.find((c) => c.id === expandedId);
    if (!targetCourse) return [];

    const isAdded =
      addedCourseOfferingIds.has(targetCourse.id) ||
      Boolean(
        targetCourse.courseId && addedCourseIds.has(targetCourse.courseId),
      );

    if (isAdded) return [];

    return targetCourse.schedules || [];
  }, [searchResults, expandedId, addedCourseOfferingIds, addedCourseIds]);

  // 선택된 강의(미리보기)가 바텀시트에 의해 가려지는 경우 스크롤 처리
  useEffect(() => {
    if (expandedId === null) return;

    const timer = setTimeout(() => {
      const element = document.getElementById("timetable-preview-block");
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const headerHeight = 130; // 헤더 영역 높이 추정치
      const bottomSheetHeight = isWideDesktop
        ? 0
        : typeof snap === "number"
          ? snap * viewportHeight
          : COURSE_SEARCH_SNAP_POINTS[1] * viewportHeight;
      const visibleAreaHeight =
        viewportHeight - headerHeight - bottomSheetHeight;

      const elementTop = rect.top + window.scrollY;
      const elementHeight = rect.height;

      const elementBottomInViewport = rect.bottom;
      const elementTopInViewport = rect.top;
      const bottomSheetTopInViewport = viewportHeight - bottomSheetHeight;

      const isCoveredByBottomSheet =
        elementBottomInViewport > bottomSheetTopInViewport;
      const isCoveredByHeader = elementTopInViewport < headerHeight;

      if (isCoveredByBottomSheet || isCoveredByHeader) {
        let targetScrollY = window.scrollY;

        if (elementHeight <= visibleAreaHeight) {
          // 화면에 충분히 노출 가능한 높이인 경우 중앙 정렬
          targetScrollY =
            elementTop +
            elementHeight / 2 -
            (headerHeight + visibleAreaHeight / 2);
        } else {
          // 너무 길어 안 들어가는 경우 위쪽 기준 정렬 (여백 16px)
          targetScrollY = elementTop - headerHeight - 16;
        }

        const maxScrollY =
          document.documentElement.scrollHeight - window.innerHeight;
        targetScrollY = Math.max(0, Math.min(targetScrollY, maxScrollY));

        window.scrollTo({ top: targetScrollY, behavior: "smooth" });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [expandedId, snap, isWideDesktop]);

  const toggleExpand = (id: number) => {
    const target = searchResults.find((course) => course.id === id);
    if (expandedId !== id) {
      mixpanelTrack.timetableCourseSearchAction("강의 펼치기", {
        has_schedule: Boolean(target?.schedules?.length),
        credits: target?.credits,
      });
    }
    setExpandedId((prev) => (prev === id ? null : id));
  };

  // 커스텀 일정 수정 (과목 직접 추가 페이지를 수정 모드로 재사용)
  const handleEdit = (id: number) => {
    const target = timetable.find((item) => item.id === id);
    if (!target?.isCustom || target.customScheduleId === undefined) return;

    // 라우터 state로 값을 넘기면 안 된다. 신 앱(멀티 웹뷰)에서는 router.tsx가
    // 이 이동을 가로채 appBridge.navigateTo(URL)로 새 웹뷰를 띄우는데, 그 과정에서
    // state는 전달 경로 자체가 없어 유실되고 빈 "일정 추가" 화면이 열린다.
    // 식별자만 URL로 넘기고, 실제 값은 수정 화면에서 상세 조회로 채운다.
    navigate(
      `${ROUTES.TIMETABLE.ADD}?customScheduleId=${target.customScheduleId}`,
    );
  };

  const handleDelete = (id: number) => {
    if (activeTimetableId === null || deleteItemMutation.isPending) return;
    const target = timetable.find((item) => item.id === id);
    if (!target || target.itemId === undefined) return;

    const targetItemId = target.itemId;
    const targetId = target.id;
    const targetName = target.name;
    const targetIsCustom = target.isCustom;

    deleteItemMutation.mutate(
      { timeTableId: activeTimetableId, timeTableItemId: targetItemId },
      {
        onSuccess: () => {
          mixpanelTrack.timetableItemActionCompleted(
            "항목 삭제",
            targetIsCustom ? "직접 일정" : "강의",
            {
              semester: activeTimetable?.semester,
            },
          );
        },
        onError: () => {
          // 서버 오류 발생 시 강의는 삭제되지 않고 토스트로 재시도 안내 표시
          showToast(
            `서버 오류로 인해 '${targetName}' ${targetIsCustom ? "일정" : "강의"} 삭제에 실패했습니다.`,
            {
              duration: 4000,
              action: {
                text: "다시 시도",
                onClick: () => {
                  handleDelete(targetId);
                },
              },
            },
          );
        },
      },
    );
  };

  const TERM_LABELS: Record<string, string> = {
    FIRST: "1학기",
    SECOND: "2학기",
    SUMMER: "여름학기",
    WINTER: "겨울학기",
  };

  const semesterText = useMemo(() => {
    if (!activeTimetable) return "2026년 1학기";
    const termStr = TERM_LABELS[activeTimetable.term] || "1학기";
    return `${activeTimetable.year}년 ${termStr}`;
  }, [activeTimetable]);

  const offeringById = useMemo(
    () => new Map(courseOfferings.map((o) => [o.id, o])),
    [courseOfferings],
  );

  const offeringBySubNum = useMemo(
    () => new Map(courseOfferings.map((o) => [o.subjectNumber, o])),
    [courseOfferings],
  );

  const { majorCredits, generalCredits, otherCredits, totalCredits } =
    useMemo(() => {
      let major = 0;
      let general = 0;
      let other = 0;
      const seenItemIds = new Set<number>();

      timetable.forEach((item) => {
        if (item.itemId) {
          if (seenItemIds.has(item.itemId)) return;
          seenItemIds.add(item.itemId);
        }

        const credits = item.credits || 0;
        if (credits <= 0) return;

        const offering =
          (item.courseOfferingId
            ? offeringById.get(item.courseOfferingId)
            : null) ||
          (item.courseId ? offeringBySubNum.get(item.courseId) : null);
        const course =
          (item.numericCourseId ? courseById.get(item.numericCourseId) : null) ||
          (offering ? courseById.get(offering.courseId) : null);

        const divisionName =
          offering?.isuName ||
          offering?.isuFldName ||
          course?.completionDivisionName ||
          "";

        if (divisionName.includes("전공")) {
          major += credits;
        } else if (divisionName.includes("교양")) {
          general += credits;
        } else {
          other += credits;
        }
      });

      const total = major + general + other;
      return {
        majorCredits: major,
        generalCredits: general,
        otherCredits: other,
        totalCredits: total,
      };
    }, [timetable, offeringById, offeringBySubNum, courseById]);

  const snapHeightValue = typeof snap === "number" ? snap : 0.6;

  return (
    <PageWrapper
      $snapHeight={snapHeightValue}
      $isSheetOpen={isSheetOpen}
      $isWideDesktop={isWideDesktop}
    >
      <TimetableColumn>
        <TimetableGrid
          events={timetable}
          previewEvents={previewSchedules}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
        <SemesterInfoLine>
          <Semester>{semesterText}</Semester>
          <ScoreArea>
            <div className="type1">
              <span>전공 {majorCredits}</span>
              <span>교양 {generalCredits}</span>
              {otherCredits > 0 && <span>기타 {otherCredits}</span>}
            </div>
            <div className="type2">총 {totalCredits}학점</div>
          </ScoreArea>
        </SemesterInfoLine>
      </TimetableColumn>

      {/* PC에서는 우측 고정 패널, 태블릿·모바일에서는 바텀시트 (단일 마운트) */}
      <MobileCourseSearchSheet
        mode={isWideDesktop ? "panel" : "sheet"}
        courses={searchResults}
        expandedId={expandedId}
        onToggleExpand={toggleExpand}
        snap={snap}
        onSnapChange={setSnap}
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        onAddCourse={handleAddCourse}
        addedCourseOfferingIds={addedCourseOfferingIds}
        addedCourseIds={addedCourseIds}
        isLoading={isSheetLoading}
        hasNextPage={hasNextPage}
        fetchNextPage={fetchNextPage}
        isFetchingNextPage={isFetchingNextPage}
        year={activeTimetable?.year}
        term={activeTimetable?.term}
      />
    </PageWrapper>
  );
};

export default MobileTimeTableEditPage;

const PageWrapper = styled.div<{
  $snapHeight: number;
  $isSheetOpen: boolean;
  $isWideDesktop: boolean;
}>`
  display: flex;
  flex-direction: column;
  padding: 0 ${MOBILE_PAGE_GUTTER}
    ${({ $snapHeight, $isSheetOpen, $isWideDesktop }) =>
      $isWideDesktop
        ? "40px"
        : $isSheetOpen
          ? `calc(${$snapHeight * 100}dvh + 24px)`
          : "40px"};
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    padding: 0 0
      ${({ $snapHeight, $isSheetOpen, $isWideDesktop }) =>
        $isWideDesktop
          ? "40px"
          : $isSheetOpen
            ? `calc(${$snapHeight * 100}dvh + 24px)`
            : "40px"};
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 388px;
    gap: 20px;
    align-items: start;
    padding: 8px 0 40px;
  }
`;

const TimetableColumn = styled.div`
  min-width: 0;
  width: 100%;
`;

const SemesterInfoLine = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-top: 8px;
  padding: 0 8px;
  width: 100%;
  box-sizing: border-box;
`;

const Semester = styled.div`
  color: var(--text-secondary);

  font-size: 16px;
  font-style: normal;
  font-weight: 600;
  line-height: 24px;
`;

const ScoreArea = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;

  gap: 12px;

  .type1 {
    color: var(--gray-600);

    font-size: 14px;
    font-style: normal;
    font-weight: 500;
    line-height: 20px;

    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }
  .type2 {
    color: var(--text-secondary);

    font-size: 16px;
    font-style: normal;
    font-weight: 500;
    line-height: 24px;
  }
`;
