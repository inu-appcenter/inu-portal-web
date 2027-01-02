import { Drawer } from "vaul";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { ClassItem } from "./TimetableGrid";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { buildCourseReviewListUrl } from "@/utils/courseReviewRoute";
import { buildSyllabusPath } from "@/utils/syllabus";
import Icon from "@/components/common/Icon";
import { useState, useEffect, useRef, useMemo } from "react";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { useCourses } from "@/hooks/useCourses";
import { useCourseOfferings } from "@/hooks/useCourseOfferings";
import { useUpdateTimeTableItemMemo } from "@/hooks/useTimeTables";
import { useCourseReviewSummary } from "@/hooks/useCourseReviews";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import useUserStore from "@/stores/useUserStore";
import { map as CampusMapIcon } from "@/resources/assets/illustrations/mobile-home/category-form";
import { trackEvent } from "@/utils/mixpanel";

const SYLLABUS_UNAVAILABLE_MESSAGE =
  "개설강의 정보가 없어 강의계획서를 열 수 없어요.";

interface ClassDetailBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedClass: ClassItem | null;
  allEvents: ClassItem[];
  colorMap: Map<string, string>;
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
  // 실제 내 시간표 요소가 아닌 읽기 전용 미리보기(예: 마법사 후보 강의)에서 사용.
  // 메모 표시/편집을 막아, 미리보기 항목의 memo 저장 시도가 activeTimetable의
  // 이름이 같은 실제 요소를 잘못 덮어쓰는 것을 방지한다.
  readOnly?: boolean;
}

const formatHour = (hour: number) => {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export default function ClassDetailBottomSheet({
  open,
  onOpenChange,
  selectedClass,
  allEvents,
  colorMap,
  onEdit,
  onDelete,
  readOnly = false,
}: ClassDetailBottomSheetProps) {
  useSheetBackHandler(open, () => onOpenChange(false));
  const navigate = useNavigate();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);
  const { activeTimetableId, timetables } = useTimetableStore();
  const activeTimetable = timetables.find(
    (timetable) => timetable.id === activeTimetableId,
  );

  const isQueryEnabled =
    open && Boolean(selectedClass) && !selectedClass?.isCustom;
  const { courses } = useCourses(undefined, { enabled: isQueryEnabled });
  const { courseOfferings } = useCourseOfferings(
    activeTimetable?.year,
    activeTimetable?.term,
    undefined,
    { enabled: isQueryEnabled && Boolean(activeTimetable?.year && activeTimetable?.term) },
  );

  const courseById = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses],
  );

  const offeringById = useMemo(
    () => new Map(courseOfferings.map((o) => [o.id, o])),
    [courseOfferings],
  );

  // 동일 학수번호의 분반 중 첫 번째 개설강의 유지
  const offeringBySubNum = useMemo(() => {
    const map = new Map<string, (typeof courseOfferings)[0]>();
    for (const offering of courseOfferings) {
      if (offering.subjectNumber && !map.has(offering.subjectNumber)) {
        map.set(offering.subjectNumber, offering);
      }
    }
    return map;
  }, [courseOfferings]);

  const [isEditingMemo, setIsEditingMemo] = useState(false);
  const [memoInput, setMemoInput] = useState("");
  const memoInputRef = useRef<HTMLTextAreaElement>(null);

  const liveClass = selectedClass
    ? allEvents.find(
        (e) =>
          e.id === selectedClass.id &&
          Boolean(e.isFriendOwned) === Boolean(selectedClass.isFriendOwned) &&
          e.ownerName === selectedClass.ownerName,
      ) || selectedClass
    : null;

  // 메모는 시간표 "요소" 단위로 저장된다. 한 요소의 여러 수업 시간(meeting)은 같은
  // itemId를 공유하므로 itemId로 묶어 고친다. 0 이하는 서버 id가 없는 임시 값이다.
  const memoItemId =
    liveClass?.itemId != null && liveClass.itemId > 0 ? liveClass.itemId : null;
  // 저장 중에 편집기를 다시 열어 또 저장해도 막지 않는다. 같은 요소의 저장은
  // 뮤테이션 scope로 줄 세워져 서버에 순서대로 반영된다.
  const updateMemoMutation = useUpdateTimeTableItemMemo(memoItemId);

  const offering = liveClass
    ? (liveClass.courseOfferingId
        ? offeringById.get(liveClass.courseOfferingId)
        : null) ||
      (liveClass.courseId ? offeringBySubNum.get(liveClass.courseId) : null)
    : null;

  // offering이 존재하면 offering.courseId로 조회하고, 그렇지 않으면 liveClass.numericCourseId로 직접 조회
  const course = offering
    ? courseById.get(offering.courseId)
    : liveClass?.numericCourseId
      ? courseById.get(liveClass.numericCourseId)
      : null;

  const adjustHeight = (element: HTMLTextAreaElement) => {
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  };

  useEffect(() => {
    if (liveClass) {
      setMemoInput(liveClass.memo || "");
      setIsEditingMemo(false);
    }
  }, [selectedClass, allEvents, liveClass]);

  useEffect(() => {
    if (isEditingMemo && memoInputRef.current) {
      memoInputRef.current.focus();
      adjustHeight(memoInputRef.current);
      const len = memoInputRef.current.value.length;
      memoInputRef.current.setSelectionRange(len, len);
    }
  }, [isEditingMemo]);

  const professorName =
    liveClass?.professor?.trim() || offering?.professor?.trim() || "-";

  const creditsVal =
    liveClass?.credits ?? offering?.credit ?? course?.credit ?? 0;

  const evaluationVal =
    offering?.gradeEvaluationName || liveClass?.evaluation || "";

  const matchedCourseByName = useMemo(() => {
    if (!liveClass?.name) return null;
    const cleanName = liveClass.name.trim();
    return courses.find((c) => c.title?.trim() === cleanName);
  }, [courses, liveClass?.name]);

  const targetCourseId =
    course?.id ||
    liveClass?.numericCourseId ||
    offering?.courseId ||
    matchedCourseByName?.id;

  const { data: reviewSummary } = useCourseReviewSummary(
    targetCourseId,
    professorName && professorName !== "-" ? professorName : undefined,
    { enabled: isQueryEnabled && Boolean(targetCourseId) },
  );

  if (!liveClass) return null;

  const handleLectureReviewClick = async () => {
    trackEvent("[시간표] 수업 상세 강의평 클릭", {
      강의_id: targetCourseId,
      로그인_여부: isLoggedIn,
    });
    if (!isLoggedIn) {
      await showAlert("로그인 후 이용할 수 있어요.");
      navigate(ROUTES.LOGIN);
      return;
    }
    if (targetCourseId) {
      onOpenChange(false);
      navigate(
        buildCourseReviewListUrl(targetCourseId, {
          courseName: liveClass.name,
          professorName:
            professorName && professorName !== "-" ? professorName : undefined,
          year: offering?.year ?? activeTimetable?.year,
          term: offering?.term ?? activeTimetable?.term,
          courseOfferingId: offering?.id || liveClass.courseOfferingId,
        }),
      );
      return;
    }
    if (professorName && professorName !== "-") {
      const url = `https://everytime.kr/lecture/search?keyword=${encodeURIComponent(professorName)}&condition=professor`;
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    void showAlert("교수명 정보가 없어 강의평을 바로 찾을 수 없어요.");
  };

  const matchingClasses = allEvents
    .filter((e) => e.name === liveClass.name)
    .sort((a, b) => a.day - b.day || a.startTime - b.startTime);

  const dotColor = colorMap.get(liveClass.name) || "var(--text-brand)";

  const gradeStr = offering?.hyName
    ? offering.hyName === "0"
      ? "전학년"
      : `${offering.hyName}학년`
    : course?.targetGradeName
      ? `${course.targetGradeName}`
      : liveClass.grade
        ? typeof liveClass.grade === "number" || !isNaN(Number(liveClass.grade))
          ? `${liveClass.grade}학년`
          : liveClass.grade
        : "";

  const courseTypeStr =
    offering?.isuName ||
    offering?.isuFldName ||
    course?.completionDivisionName ||
    liveClass.courseType ||
    "";

  const courseIdStr = offering?.subjectNumber || liveClass.courseId || "";

  const scheduleText = matchingClasses
    .filter((item) => !item.isUntimed)
    .map((item) => {
      const dayChar =
        ["월", "화", "수", "목", "금", "토", "일"][item.day] || "";
      return `${dayChar} (${formatHour(item.startTime)}~${formatHour(item.endTime)})`;
    })
    .join(", ");

  const roomVal = liveClass.room || offering?.meetings[0]?.location || "-";
  // 일반 강의(학교 수업)는 수정 대상이 아니다. isCustom은 상세 응답의
  // type === "CUSTOM"으로 정확히 채워지므로(utils/timetable.ts) 이것만 본다.
  // courseId/courseOfferingId가 비었는지로 추정하면, 둘 다 없는 일반 강의가
  // 커스텀으로 오판돼 수정 버튼이 뜬다(눌러도 handleEdit 가드에 걸려 무반응).
  const isCustomCourse = Boolean(liveClass.isCustom);

  // 메모는 본인만 보는 개인 메모. 친구 소유 항목은 조회/편집 모두 불가하다.
  const hasMemo = Boolean(liveClass.memo && liveClass.memo.trim());
  const canEditMemo = !liveClass.isFriendOwned && !readOnly;

  // 빈 문자열/공백만 남은 입력은 메모 삭제(null)로 보낸다.
  const nextMemoValue = memoInput.trim() === "" ? null : memoInput;

  /**
   * 스토어의 최신 상태를 읽어 해당 요소의 메모만 바꾼다. 렌더 시점 timetables를
   * 쓰면 그 사이 바뀐 다른 이벤트(재조회 결과 등)를 옛 값으로 덮어쓴다.
   * expected를 주면 현재 메모가 그 값일 때만 바꾼다(더 새 저장을 되돌리지 않기 위해).
   */
  const setItemMemoInStore = (
    timetableId: number,
    itemId: number,
    memo: string | null,
    expected?: string | null,
  ) => {
    const store = useTimetableStore.getState();
    const target = store.timetables.find((t) => t.id === timetableId);
    if (!target) return;
    const itemEvents = target.events.filter((e) => e.itemId === itemId);
    if (itemEvents.length === 0) return;
    if (
      expected !== undefined &&
      itemEvents.some((e) => (e.memo ?? null) !== expected)
    ) {
      return;
    }
    store.updateTimetableEvents(
      timetableId,
      target.events.map((e) =>
        e.itemId === itemId ? { ...e, memo: memo ?? undefined } : e,
      ),
    );
  };

  const handleSaveMemo = async () => {
    if (activeTimetableId === null || !activeTimetable) return;
    if (memoItemId === null) {
      void showAlert("메모를 저장할 수 없는 항목이에요. 새로고침 후 다시 시도해 주세요.");
      return;
    }

    const timeTableId = activeTimetableId;
    const itemId = memoItemId;
    const previousMemo = liveClass.memo ?? null;
    const memo = nextMemoValue;

    // 낙관적 반영: 서버 응답을 기다리지 않고 먼저 화면에 보여준다.
    setItemMemoInStore(timeTableId, itemId, memo);
    setIsEditingMemo(false);

    try {
      await updateMemoMutation.mutateAsync({
        timeTableId,
        timeTableItemId: itemId,
        memo,
      });
      trackEvent("[시간표] 수업 메모 저장 완료", {
        삭제_여부: memo === null,
      });
    } catch {
      // 실패하면 되돌린다. 단, 그 사이 다른 값으로 바뀌었으면(재조회·다른 저장)
      // 그 값이 더 새 것이므로 건드리지 않는다.
      setItemMemoInStore(timeTableId, itemId, previousMemo, memo);
      void showAlert("메모 저장에 실패했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} modal={true}>
      <Drawer.Portal>
        <StyledOverlay />
        <StyledContent>
          <SheetInner>
            <DragHeader>
              <HandleBar />
            </DragHeader>

            <ContentArea>
              <ScrollableBody>
                <ClassInfoContainer>
                  <CourseHeaderRow>
                    <HeaderMain>
                      <TitleLine>
                        <ColorDot $color={dotColor} />
                        <ClassTitle>{liveClass.name}</ClassTitle>
                        {liveClass.ownerName && (
                          <OwnerBadge>{liveClass.ownerName}</OwnerBadge>
                        )}
                      </TitleLine>
                      {!isCustomCourse && (
                        <CourseBadges>
                          {professorName !== "-" && (
                            <CourseBadge>{professorName}</CourseBadge>
                          )}
                          {creditsVal > 0 && <CourseBadge>{creditsVal}학점</CourseBadge>}
                          {evaluationVal && <CourseBadge>{evaluationVal}</CourseBadge>}
                        </CourseBadges>
                      )}
                    </HeaderMain>

                    <HeaderActions>
                      {isCustomCourse && onEdit && (
                        <EditButton
                          type="button"
                          onClick={() => {
                            onEdit(liveClass.id);
                            onOpenChange(false);
                          }}
                        >
                          <Icon name="edit-pencil-01" size={18} />
                        </EditButton>
                      )}
                      {!readOnly && !liveClass.isFriendOwned && onDelete && (
                        <DeleteButton
                          type="button"
                          onClick={() => {
                            onDelete(liveClass.id);
                            onOpenChange(false);
                          }}
                        >
                          <Icon name="trash-full" size={18} />
                        </DeleteButton>
                      )}
                    </HeaderActions>
                  </CourseHeaderRow>

                  <DetailsSection>
                    {!isCustomCourse && (
                      <DetailRow>
                        <DetailLabel>학년</DetailLabel>
                        <DetailValue>{gradeStr || "-"}</DetailValue>
                      </DetailRow>
                    )}
                    {!isCustomCourse && (
                      <DetailRow>
                        <DetailLabel>이수구분</DetailLabel>
                        <DetailValue>{courseTypeStr || "-"}</DetailValue>
                      </DetailRow>
                    )}
                    <DetailRow>
                      <DetailLabel>시간</DetailLabel>
                      <DetailValue>{scheduleText || "-"}</DetailValue>
                    </DetailRow>
                    <DetailRow>
                      <DetailLabel>{isCustomCourse ? "장소" : "강의실"}</DetailLabel>
                      <DetailValueWithIcon>
                        {roomVal !== "-" && (
                          <CampusMapButton
                            type="button"
                            aria-label="캠퍼스 지도에서 강의실 보기"
                            onClick={() => {
                              navigate(
                                `${ROUTES.BOARD.CAMPUS}?search=${encodeURIComponent(roomVal)}`,
                              );
                              onOpenChange(false);
                            }}
                          >
                            <CampusMapIconImg src={CampusMapIcon} alt="" />
                          </CampusMapButton>
                        )}
                        <DetailValue>{roomVal}</DetailValue>
                      </DetailValueWithIcon>
                    </DetailRow>
                    {!isCustomCourse && courseIdStr && (
                      <DetailRow>
                        <DetailLabel>학수번호</DetailLabel>
                        <DetailValue>{courseIdStr}</DetailValue>
                      </DetailRow>
                    )}
                  </DetailsSection>
                </ClassInfoContainer>

                {/*
                  메모는 본인만 보는 개인 메모이므로 친구 소유 항목(isFriendOwned)인 경우
                  필드 자체를 노출하지 않는다.
                  내 항목이면서 메모가 아직 없는 경우에는 "메모 추가" 진입점만 축소해서 보여준다.
                */}
                {!liveClass.isFriendOwned && (hasMemo || canEditMemo) && (
                  <InfoField
                    onClick={() =>
                      canEditMemo && !isEditingMemo && setIsEditingMemo(true)
                    }
                  >
                    {isEditingMemo ? (
                      <>
                        <MemoHeaderRow>
                          <FieldLabel style={{ cursor: "pointer" }}>
                            메모
                          </FieldLabel>
                          {memoInput !== (liveClass.memo || "") && (
                            <MemoSaveLink
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveMemo();
                              }}
                            >
                              저장
                            </MemoSaveLink>
                          )}
                        </MemoHeaderRow>
                        <MemoEditContainer onClick={(e) => e.stopPropagation()}>
                          <SeamlessTextarea
                            ref={memoInputRef}
                            value={memoInput}
                            onChange={(e) => {
                              setMemoInput(e.target.value);
                              adjustHeight(e.target);
                            }}
                            placeholder="메모를 입력하세요."
                            rows={1}
                          />
                        </MemoEditContainer>
                      </>
                    ) : hasMemo ? (
                      <>
                        <DetailRow>
                          <DetailLabel>메모</DetailLabel>
                          <MemoEditButton
                            type="button"
                            aria-label="메모 수정"
                            disabled={!canEditMemo}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (canEditMemo) setIsEditingMemo(true);
                            }}
                          >
                            <Icon name="edit-pencil-01" size={24} />
                          </MemoEditButton>
                          <DetailValue>{liveClass.memo}</DetailValue>
                        </DetailRow>
                      </>
                    ) : (
                      <AddMemoButton
                        type="button"
                        onClick={() => setIsEditingMemo(true)}
                      >
                        + 메모 추가
                      </AddMemoButton>
                    )}
                  </InfoField>
                )}
              </ScrollableBody>

              {!isCustomCourse && (
              <FooterSection>
                <FooterButtonGroup>
                  <LectureReviewButton
                    type="button"
                    onClick={handleLectureReviewClick}
                  >
                    {reviewSummary && reviewSummary.totalReviews > 0
                      ? `강의평 ★${reviewSummary.averageRating.toFixed(1)}`
                      : "강의평"}
                  </LectureReviewButton>
                  <SyllabusButton
                    type="button"
                    onClick={() => {
                      // liveClass.courseOfferingId는 시간표 상세 응답에 이미 실려 오므로
                      // (utils/timetable.ts) 이걸 우선 쓴다. offering?.id는 로컬 개설강의
                      // 목록과의 조인 결과라 조회 조건(연도/학기)이 안 갖춰지면 비어 있을 수 있다.
                      const syllabusOfferingId =
                        liveClass.courseOfferingId ?? offering?.id;
                      if (syllabusOfferingId === undefined) {
                        void showAlert(SYLLABUS_UNAVAILABLE_MESSAGE);
                        return;
                      }
                      navigate(
                        buildSyllabusPath({
                          courseOfferingId: syllabusOfferingId,
                          courseName: liveClass.name,
                          professor: professorName,
                        }),
                        {
                          state: {
                            courseOfferingId: syllabusOfferingId,
                            courseName: liveClass.name,
                            professor: professorName,
                            courseId: targetCourseId,
                          },
                        },
                      );
                    }}
                  >
                    강의계획서
                  </SyllabusButton>
                </FooterButtonGroup>
              </FooterSection>
              )}
            </ContentArea>
          </SheetInner>
        </StyledContent>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

const StyledOverlay = styled(Drawer.Overlay)`
  position: fixed;
  inset: 0;
  background: var(--bg-dim);
  backdrop-filter: blur(4px);
  z-index: 10010;
`;

const StyledContent = styled(Drawer.Content)`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10020;
  outline: none;

  height: auto;
  min-height: 35dvh;
  max-height: 85dvh;
  display: flex;
  flex-direction: column;

  max-width: 768px;
  margin: 0 auto;
`;

const SheetInner = styled.div`
  background: var(--bg-base);
  width: 100%;
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  overflow: hidden;
  padding-bottom: ${SAFE_AREA.BOTTOM};

  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
`;

const DragHeader = styled.div`
  height: 28px;
  padding: 12px 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;
`;

const HandleBar = styled.div`
  width: 32px;
  height: 3px;
  border-radius: 2px;
  background: var(--border-default);
`;

const ContentArea = styled.div`
  padding: 8px 20px 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
`;

const ScrollableBody = styled.div`
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;

  &::-webkit-scrollbar {
    display: none;
  }
  -ms-overflow-style: none;
  scrollbar-width: none;
`;

const TitleLine = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const ColorDot = styled.div<{ $color: string }>`
  width: 3px;
  height: 20px;
  border-radius: 999px;
  background-color: ${({ $color }) => $color};
  flex-shrink: 0;
`;

const ClassTitle = styled.h2`
  overflow: hidden;
  color: var(--text-secondary);
  text-overflow: ellipsis;
  margin: 0;
  font-family: Pretendard, sans-serif;
  font-size: 20px;
  font-style: normal;
  font-weight: 600;
  line-height: 28px;
`;

const OwnerBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px 7px;
  border-radius: 999px;
  background-color: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
  margin-left: 4px;
`;

const InfoField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 0 4px 12px;
`;

const FieldLabel = styled.span`
  overflow: hidden;
  color: var(--text-tertiary);
  text-overflow: ellipsis;
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  line-height: 22.4px;
  white-space: nowrap;
`;

const FooterSection = styled.div`
  padding-top: 28px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const BaseFooterButton = styled.button`
  width: 100%;
  padding: 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-family: Pretendard, sans-serif;
  font-size: 16px;
  font-style: normal;
  font-weight: 600;
  line-height: 24px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const LectureReviewButton = styled(BaseFooterButton)`
  border: 1px solid var(--border-warn-subtle);
  background: var(--bg-warn);
  color: var(--text-warn);

  &:active:not(:disabled) {
    transform: scale(0.98);
    background: var(--yellow-100);
  }
`;

const SyllabusButton = styled(BaseFooterButton)`
  border: 1px solid var(--border-brand-subtle);
  background: var(--bg-brand);
  color: var(--text-brand);

  &:active:not(:disabled) {
    transform: scale(0.98);
    background: var(--blue-100);
  }
`;

const ClassInfoContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const CourseHeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  width: 100%;
  padding-right: 0;
`;

const HeaderMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0;
`;

const CourseBadges = styled.div`
  display: flex;
  gap: 6px;
  padding-left: 0;
  align-items: center;
`;

const CourseBadge = styled.span`
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  line-height: 19.6px;
`;

const DeleteButton = styled.button`
  background: var(--bg-error);
  border: none;
  border-radius: 999px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-error);
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  margin-top: 0;

  &:active {
    transform: scale(0.95);
  }
`;

const EditButton = styled(DeleteButton)`
  background: var(--bg-brand);
  border: 1px solid var(--border-brand-subtle);
  color: var(--text-brand);
  margin-right: 8px;
`;

const HeaderActions = styled.div`
  display: flex;
  align-items: center;
`;

const DetailsSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-left: 12px;
  width: 100%;
`;

const DetailRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 22.4px;
  width: 100%;
`;

const DetailLabel = styled.span`
  width: 56px;
  flex-shrink: 0;
  color: var(--text-tertiary);
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 22.4px;
  white-space: nowrap;
`;

const DetailValue = styled.span`
  flex: 1;
  min-width: 0;
  color: var(--text-secondary);
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 22.4px;
  white-space: pre-wrap;
  word-break: break-word;
`;

const DetailValueWithIcon = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
`;

const CampusMapButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 0;
  background: none;
  cursor: pointer;
  flex-shrink: 0;

  &:active {
    transform: scale(0.95);
  }
`;

const CampusMapIconImg = styled.img`
  width: 24px;
  height: 24px;
  object-fit: contain;
`;

const MemoEditButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-tertiary);
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:active:not(:disabled) {
    transform: scale(0.95);
  }
`;

const FooterButtonGroup = styled.div`
  display: flex;
  gap: 12px;
  width: 100%;
`;

const MemoEditContainer = styled.div`
  width: 100%;
  position: relative;
`;

const MemoHeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const MemoSaveLink = styled.button`
  background: none;
  border: none;
  font-family: Pretendard, sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-brand);
  cursor: pointer;
  padding: 0;
  margin: 0;

  &:active {
    opacity: 0.7;
  }
`;

const AddMemoButton = styled.button`
  background: none;
  border: none;
  font-family: Pretendard, sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary);
  cursor: pointer;
  padding: 0;
  margin: 0;
  align-self: flex-start;

  &:active {
    opacity: 0.7;
  }
`;

const SeamlessTextarea = styled.textarea`
  border: none;
  background: transparent;
  outline: none;
  padding: 0;
  margin: 0;
  width: 100%;
  resize: none;
  font-family: inherit;
  font-size: 12px;
  font-style: normal;
  font-weight: 400;
  line-height: 18px;
  color: var(--text-secondary);
  box-sizing: border-box;
  display: block;
  overflow: hidden;
`;
