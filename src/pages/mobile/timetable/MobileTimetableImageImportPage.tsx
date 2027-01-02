import { useState, useMemo, useEffect, useRef } from "react";
import { showAlert } from "@/stores/useDialogStore";
import { flushSync } from "react-dom";
import { isAxiosError } from "axios";
import styled from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { AnimatePresence, motion } from "framer-motion";
import {
  ImagePlus,
  Pencil,
  Search,
  Clock,
  User,
  BookOpen,
  Calendar,
  ChevronDown,
  Check,
  School,
} from "lucide-react";
import Icon from "@/components/common/Icon";
import { useNavigate, useSearchParams, useBlocker } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useHeader } from "@/context/HeaderContext";
import { backHandler } from "@/utils/backHandler";
import Modal from "@/components/common/Modal";
import CapsuleButton from "@/components/common/CapsuleButton";
import BottomSheet from "@/components/common/BottomSheet";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { TERM_LABELS, TERM_ORDER } from "@/utils/semester";
import { ROUTES } from "@/constants/routes";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  useCreateTimeTableCourseItem,
  useTimeTables,
  syncTimeTableDetail,
} from "@/hooks/useTimeTables";
import { recognizeTimeTableImage } from "@/apis/timetables";
import { useCourses } from "@/hooks/useCourses";
import { useCourseOfferings } from "@/hooks/useCourseOfferings";
import { mapCourseOfferingToCourseResult } from "@/utils/courseSearchResult";
import CourseResultList from "@/components/mobile/timetable/CourseResultList";
import type { CourseResult } from "@/components/mobile/timetable/CourseResultList";
import type { CourseOffering } from "@/types/courseOfferings";
import type { Term, TimeTableDay } from "@/types/timetables";
import {
  sugangAppLogo as sugangAppLogoSvg,
  sampleImagePicker as timetableSampleWebp,
} from "@/resources/assets/illustrations/timetable";
import {
  findUniqueTitleOffering,
  type DetectedCourseGroup,
} from "@/utils/timetableImageImport";

type Match = {
  group: DetectedCourseGroup;
  candidates: CourseOffering[];
  selectedId: number | null;
};

type ViewState = "intro" | "analyzing" | "result";

const DAY_LABEL: Record<string, string> = {
  MONDAY: "월",
  TUESDAY: "화",
  WEDNESDAY: "수",
  THURSDAY: "목",
  FRIDAY: "금",
  SATURDAY: "토",
};

const formatOfferingMeetings = (offering: CourseOffering) =>
  offering.meetings
    .map(
      (meeting) =>
        `${DAY_LABEL[meeting.day] ?? meeting.day} ${meeting.startTime.slice(0, 5)}~${meeting.endTime.slice(0, 5)}`,
    )
    .join(", ");

// 흐린/잘린/다른 학교 시간표 등 인식 실패 시 보여줄 기본 안내 문구.
// 서버가 구조화된 메시지를 내려주지 못하는 경우(네트워크 오류, 500 등)에도
// 사용자가 원인을 짐작하고 다시 시도할 수 있도록 안내한다.
const DEFAULT_IMAGE_ANALYZE_ERROR_MESSAGE =
  "이미지를 분석하지 못했어요. 흐리거나 잘린 이미지, 혹은 지원하지 않는 학교의 시간표일 수 있어요. 다른 이미지로 다시 시도해 주세요.";

/** 이미지 분석 실패 시 사용자에게 보여줄 안내 메시지를 만든다. */
const getImageAnalyzeErrorMessage = (error: unknown): string => {
  if (isAxiosError(error)) {
    if (error.code === "ECONNABORTED" || /timeout/i.test(error.message)) {
      return "이미지 분석 시간이 너무 오래 걸려 중단됐어요. 잠시 후 다시 시도해 주세요.";
    }
    if (!error.response) {
      return "네트워크 연결을 확인한 후 다시 시도해 주세요.";
    }
    const serverMessage = error.response.data?.msg ?? error.response.data?.message;
    if (typeof serverMessage === "string" && serverMessage.trim()) {
      return serverMessage;
    }
    return DEFAULT_IMAGE_ANALYZE_ERROR_MESSAGE;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return DEFAULT_IMAGE_ANALYZE_ERROR_MESSAGE;
};

const getTimetableCredits = (events: any[]) => {
  const seenItemIds = new Set<number>();
  return events.reduce((total, item) => {
    if (item.itemId) {
      if (seenItemIds.has(item.itemId)) return total;
      seenItemIds.add(item.itemId);
    }
    const credits = item.credits || 0;
    return credits > 0 ? total + credits : total;
  }, 0);
};

export default function MobileTimetableImageImportPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useTimeTables();
  const { timetables, activeTimetableId, setActiveTimetable, setSemester } =
    useTimetableStore();

  const [isTimetableSheetOpen, setIsTimetableSheetOpen] = useState(false);

  const groupedTimetables = useMemo(() => {
    type SemesterGroup = {
      semester: string;
      year: number;
      term: Term;
      timetables: typeof timetables;
    };

    const groupMap = new Map<string, SemesterGroup>();

    timetables.forEach((t) => {
      const existing = groupMap.get(t.semester);
      if (existing) {
        existing.timetables.push(t);
      } else {
        groupMap.set(t.semester, {
          semester: t.semester,
          year: t.year,
          term: t.term,
          timetables: [t],
        });
      }
    });

    // 최신 연도, 최신 학기 순으로 정렬 (내림차순)
    const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
      if (b.year !== a.year) {
        return b.year - a.year;
      }
      return (TERM_ORDER[b.term] ?? 0) - (TERM_ORDER[a.term] ?? 0);
    });

    // 각 학기 내부 시간표 정렬: 대표 시간표 우선, 그 다음 id 순
    sortedGroups.forEach((group) => {
      group.timetables.sort((a, b) => {
        if (a.isRepresentative !== b.isRepresentative) {
          return a.isRepresentative ? -1 : 1;
        }
        return a.id - b.id;
      });
    });

    return sortedGroups;
  }, [timetables]);

  const targetTimetableId = useMemo(() => {
    const paramId = searchParams.get("id");
    if (paramId && !Number.isNaN(Number(paramId))) {
      return Number(paramId);
    }
    return activeTimetableId;
  }, [searchParams, activeTimetableId]);

  const activeTimetable = useMemo(() => {
    return timetables.find((t) => t.id === targetTimetableId) || null;
  }, [timetables, targetTimetableId]);

  const year = activeTimetable?.year ?? new Date().getFullYear();
  const term = activeTimetable?.term ?? "FIRST";
  const existingOfferingIds = useMemo(() => {
    return (
      activeTimetable?.events
        .map((event) => event.courseOfferingId)
        .filter((id): id is number => id !== undefined) ?? []
    );
  }, [activeTimetable]);
  const existingSubjectNumbers = useMemo(() => {
    return (
      activeTimetable?.events
        .map((event) => event.courseId)
        .filter((id): id is string => Boolean(id)) ?? []
    );
  }, [activeTimetable]);

  const inputRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<ViewState>("intro");
  const [status, setStatus] = useState("강의 블록을 찾고 있어요.");
  const [progress, setProgress] = useState(0);
  const [matches, setMatches] = useState<Match[]>([]);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [openCandidateGroupId, setOpenCandidateGroupId] = useState<
    string | null
  >(null);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);
  const [hasPushState, setHasPushState] = useState(false);
  const isSavingRef = useRef(false);

  const createMutation = useCreateTimeTableCourseItem();
  const queryClient = useQueryClient();

  const isOverlayOpen = openCandidateGroupId !== null;

  // 1. Candidate Popover 외부 클릭 닫기
  useEffect(() => {
    if (!openCandidateGroupId) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[data-candidate-popover="true"]')
      )
        return;
      setOpenCandidateGroupId(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [openCandidateGroupId]);

  // 2. Candidate Popover 팝업 시 1회성 pushState 관리
  useEffect(() => {
    if (isOverlayOpen) {
      if (!hasPushState) {
        window.history.pushState({ candidateOverlayOpen: true }, "");
        setHasPushState(true);
      }

      const handlePopState = () => {
        setHasPushState(false);
        setOpenCandidateGroupId(null);
      };

      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
      };
    } else {
      if (hasPushState) {
        window.history.back();
        setTimeout(() => {
          setHasPushState(false);
        }, 150);
      }
    }
  }, [isOverlayOpen, hasPushState]);

  // 3. 페이지 이탈 방지 (Unsaved Changes)
  const hasChanges = view === "result" && matches.length > 0;
  const shouldBlockNavigation =
    !hasPushState && !isSaving && !isSavingRef.current && hasChanges;
  const blocker = useBlocker(shouldBlockNavigation);

  useEffect(() => {
    if (blocker.state === "blocked" && !isSavingRef.current && !isSaving) {
      setShowUnsavedModal(true);
    }
  }, [blocker.state, isSaving]);

  useEffect(() => {
    const handlePageBack = () => {
      if (isSavingRef.current || isSaving) return false;
      if (view === "result" && hasChanges) {
        setShowUnsavedModal(true);
        return true;
      }
      return false;
    };

    if (view === "result" && hasChanges && !isSaving) {
      backHandler.setPageUnsavedChanges(true, handlePageBack);
    } else {
      backHandler.setPageUnsavedChanges(false);
    }

    return () => {
      backHandler.setPageUnsavedChanges(false);
    };
  }, [view, hasChanges, isSaving]);

  // 분석 요청은 수십 초 걸린다. 그 사이 뒤로가기로 취소하거나 다른 이미지를 고르면
  // 앞선 응답이 늦게 도착해 화면을 결과로 바꾸거나 새 분석 결과를 덮어쓸 수 있다.
  // 요청마다 번호를 매겨 마지막 요청의 응답만 반영하고, 이전 요청은 중단한다.
  const analyzeRequestRef = useRef<{ seq: number; controller: AbortController | null }>({
    seq: 0,
    controller: null,
  });

  const cancelAnalyze = () => {
    analyzeRequestRef.current.seq += 1;
    analyzeRequestRef.current.controller?.abort();
    analyzeRequestRef.current.controller = null;
  };

  useEffect(() => cancelAnalyze, []);

  const handleHeaderBack = () => {
    if (view === "result" && hasChanges) {
      setShowUnsavedModal(true);
    } else if (view === "analyzing") {
      cancelAnalyze();
      setView("intro");
    } else {
      navigate(-1);
    }
  };

  useHeader({
    title: "시간표 이미지로 등록",
    hasback: true,
    showAlarm: false,
    onBack: handleHeaderBack,
    pageBgColor: "var(--bg-subtle)",
  });

  const handleStayOnPage = () => {
    setShowUnsavedModal(false);
    if (blocker.state === "blocked") {
      blocker.reset();
    }
  };

  const handleLeaveWithoutSaving = () => {
    setShowUnsavedModal(false);
    backHandler.setPageUnsavedChanges(false);

    if (blocker.state === "blocked") {
      blocker.proceed();
      return;
    }

    isSavingRef.current = true;
    flushSync(() => {
      setIsSaving(true);
    });

    if (
      window.AndroidBridge &&
      typeof window.AndroidBridge.goBack === "function"
    ) {
      window.AndroidBridge.goBack();
    } else {
      navigate(-1);
    }
  };

  // Vision AI 분석 실행 로직
  const analyze = async (file: File) => {
    cancelAnalyze();
    const controller = new AbortController();
    analyzeRequestRef.current.controller = controller;
    const seq = analyzeRequestRef.current.seq;
    const isStale = () => analyzeRequestRef.current.seq !== seq;

    setView("analyzing");
    setMatches([]);
    setProgress(15);
    setStatus("횃불이가 열심히 분석하고 있어요.");

    let progressTimer: ReturnType<typeof setInterval> | null = null;
    try {
      progressTimer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 85) return prev;
          return prev + 5;
        });
      }, 400);

      const recognized = await recognizeTimeTableImage(
        file,
        year,
        term,
        controller.signal,
      );
      if (progressTimer) clearInterval(progressTimer);
      if (isStale()) return;

      setProgress(90);

      if (!recognized || recognized.length === 0) {
        throw new Error(DEFAULT_IMAGE_ANALYZE_ERROR_MESSAGE);
      }

      const dummyCanvas = document.createElement("canvas");
      const nextMatches: Match[] = recognized.map((item, index) => {
        const group: DetectedCourseGroup = {
          id: `vision-${index}`,
          title: item.title,
          professor: item.professor || "",
          rawText: [item.title, item.professor, item.classroom, item.subjectNumber]
            .filter(Boolean)
            .join(" "),
          blocks: (item.meetings || []).map((m, mIdx) => ({
            id: `vision-${index}-${mIdx}`,
            crop: dummyCanvas,
            day: m.day,
            startTime: m.startTime,
            endTime: m.endTime,
            rawText: m.classroom || item.classroom || "",
            confidence: 100,
          })),
        };

        const candidates = item.candidates || [];
        let selectedId = item.recommendedOfferingId;

        // 추천 ID가 없더라도 매칭된 후보가 단 1개뿐인 경우 자동 선택
        if (!selectedId && candidates.length === 1) {
          selectedId = candidates[0].id;
        }

        return {
          group,
          candidates,
          selectedId,
        };
      });

      setProgress(100);
      setMatches(nextMatches);
      setView("result");
    } catch (error) {
      if (progressTimer) clearInterval(progressTimer);
      // 취소했거나 더 새 요청이 있으면 이 실패는 사용자에게 의미가 없다.
      if (isStale()) return;
      void showAlert(getImageAnalyzeErrorMessage(error));
      setView("intro");
    } finally {
      if (analyzeRequestRef.current.controller === controller) {
        analyzeRequestRef.current.controller = null;
      }
    }
  };

  const handleSave = async () => {
    if (!targetTimetableId) {
      void showAlert("등록할 시간표를 찾을 수 없어요.");
      return;
    }
    if (!matches.length || matches.some((match) => match.selectedId === null)) {
      void showAlert("모든 항목의 분반을 선택하거나 불필요한 항목을 제외해 주세요.");
      return;
    }
    const selectedOfferings = matches
      .map((match) =>
        match.candidates.find((candidate) => candidate.id === match.selectedId),
      )
      .filter((offering): offering is CourseOffering => offering !== undefined);

    const uniqueOfferings = [
      ...new Map(
        selectedOfferings.map((offering) => [
          offering.subjectNumber || `id-${offering.id}`,
          offering,
        ]),
      ).values(),
    ].filter(
      (offering) =>
        !existingOfferingIds.includes(offering.id) &&
        !existingSubjectNumbers.includes(offering.subjectNumber),
    );

    if (!uniqueOfferings.length) {
      void showAlert("선택한 강의는 이미 시간표에 등록되어 있어요.");
      return;
    }

    setIsSaving(true);
    isSavingRef.current = true;
    let addedCount = 0;
    let skippedCount = selectedOfferings.length - uniqueOfferings.length;
    try {
      for (const offering of uniqueOfferings) {
        try {
          await createMutation.mutateAsync({
            timeTableId: targetTimetableId,
            body: { courseOfferingId: offering.id },
          });
          addedCount += 1;
        } catch (error: any) {
          const status = error.response?.status;
          const message = String(
            error.response?.data?.msg ??
              error.response?.data?.message ??
              error.message ??
              "",
          );
          if (
            status === 409 ||
            message.includes("중복") ||
            message.includes("동일") ||
            message.includes("이미") ||
            message.includes("존재") ||
            message.includes("충돌")
          ) {
            skippedCount += 1;
            continue;
          }
          throw error;
        }
      }

      backHandler.setPageUnsavedChanges(false);
      setShowUnsavedModal(false);
      isSavingRef.current = true;
      flushSync(() => {
        setIsSaving(true);
      });

      if (addedCount > 0) {
        // 이 화면은 상세 쿼리를 구독하지 않는(useTimeTables만 쓰는) 별도 웹뷰라
        // useCreateTimeTableCourseItem의 invalidateQueries만으로는 아무 refetch도
        // 못 일으킨다(캐시에 그 키 자체가 없다) - 강제로 한 번 fetch해야 원래
        // 편집 화면 웹뷰로 broadcastQueryClient가 방금 추가한 강의를 실어 나른다.
        // navigate(-1) 전에 반드시 await(useTimeTables.ts의 syncTimeTableDetail
        // 주석 참고 - 웹뷰가 닫히면 진행 중인 fetch가 끊긴다).
        await syncTimeTableDetail(queryClient, targetTimetableId);

        const skippedMessage =
          skippedCount > 0
            ? ` 이미 등록되었거나 시간이 겹치는 ${skippedCount}개는 제외했습니다.`
            : "";
        await showAlert(`${addedCount}개 강의를 시간표에 추가했어요.${skippedMessage}`);
        navigate(-1);
        return;
      }

      if (skippedCount > 0) {
        await showAlert(
          "선택한 강의가 이미 시간표에 등록되어 있거나 시간이 겹쳐 추가되지 않았어요.",
        );
        navigate(-1);
        return;
      }

      void showAlert("추가할 수 있는 강의가 없어요.");
      isSavingRef.current = false;
      setIsSaving(false);
    } catch (error: any) {
      void showAlert(
        error.response?.data?.msg ||
          error.message ||
          "일부 강의를 추가하지 못했습니다.",
      );
      if (addedCount > 0) {
        backHandler.setPageUnsavedChanges(false);
        setShowUnsavedModal(false);
        isSavingRef.current = true;
        flushSync(() => {
          setIsSaving(true);
        });
        // 일부는 실패했지만 일부는 이미 서버에 반영됐다 - 위와 같은 이유로 동기화.
        await syncTimeTableDetail(queryClient, targetTimetableId);
        navigate(-1);
        return;
      }
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSelectOffering = (matchId: string, offering: CourseOffering) => {
    setMatches((prev) =>
      prev.map((match) => {
        if (match.group.id !== matchId) return match;
        return {
          ...match,
          selectedId: offering.id,
          candidates: [
            offering,
            ...match.candidates.filter((c) => c.id !== offering.id),
          ],
          group: {
            ...match.group,
            title: offering.courseTitle,
            professor: offering.professor ?? match.group.professor,
          },
        };
      }),
    );
    setEditingMatch(null);
  };

  const handleSaveManual = (
    matchId: string,
    title: string,
    professor: string,
    day: TimeTableDay,
    startTime: string,
    endTime: string,
  ) => {
    setMatches((prev) =>
      prev.map((match) => {
        if (match.group.id !== matchId) return match;
        const updatedBlocks = match.group.blocks.map((b, i) =>
          i === 0 ? { ...b, day, startTime, endTime } : b,
        );
        return {
          ...match,
          group: {
            ...match.group,
            title: title || match.group.title,
            professor,
            blocks: updatedBlocks,
          },
        };
      }),
    );
    setEditingMatch(null);
  };

  const isSelectionComplete =
    matches.length > 0 && matches.every((match) => match.selectedId !== null);

  return (
    <PageWrapper>
      <HiddenFileInput
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            if (!file.type.startsWith("image/")) {
              void showAlert("이미지 파일만 업로드할 수 있어요. (PNG, JPG 등)");
            } else {
              void analyze(file);
            }
          }
          event.currentTarget.value = "";
        }}
      />

      <ScrollContent>
        {view === "intro" && (
          <IntroContainer>
            <HeadlineGroup>
              <Headline>
                {"사진 속 강의를 인식해\n현재 시간표에 등록할 수 있어요."}
              </Headline>
              <TargetTimetableBadge
                type="button"
                onClick={() => setIsTimetableSheetOpen(true)}
              >
                <Calendar className="calendar" size={15} />
                <span>
                  {year}년 {TERM_LABELS[term]} · {activeTimetable?.name ?? "기본 시간표"}
                </span>
                <ChevronDown className="chevron" size={14} />
              </TargetTimetableBadge>
            </HeadlineGroup>

            <DropzoneCard
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              <DropzoneHeader>
                <IconBox>
                  <ImagePlus size={22} color="var(--text-on-brand)" />
                </IconBox>
                <DropzoneTextGroup>
                  <DropzoneTitle>시간표 이미지 선택하기</DropzoneTitle>
                  <DropzoneSubtitle>
                    수강신청 앱·에브리타임 캡처, 포털의 수강신청확인원 모두 괜찮아요.
                  </DropzoneSubtitle>
                </DropzoneTextGroup>
              </DropzoneHeader>

              <SampleImageWrapper>
                <SampleImage
                  src={timetableSampleWebp}
                  alt="시간표 캡처 이미지 예시"
                />
              </SampleImageWrapper>
            </DropzoneCard>

            <GuideSection>
              <GuideSectionTitle>이런 화면이 잘 인식돼요</GuideSectionTitle>
              
              <GuideCard>
                <GuideItem>
                  <GuideItemLeft>
                    <GuideItemTitleRow>
                      <GuideItemTitle>인천대학교 수강신청 앱</GuideItemTitle>
                      <AccuracyBadge>가장 정확해요</AccuracyBadge>
                    </GuideItemTitleRow>
                    <GuideItemSubtitle>
                      수강신청 앱 내역 화면 (권장)
                    </GuideItemSubtitle>
                  </GuideItemLeft>
                  <AppIconImg src={sugangAppLogoSvg} alt="수강신청 앱 로고" />
                </GuideItem>

                <GuideDivider />

                <GuideItem>
                  <GuideItemLeft>
                    <GuideItemTitle>에브리타임</GuideItemTitle>
                    <GuideItemSubtitle>시간표 전체 화면 캡처 (다크모드는 인식율이 낮아요)</GuideItemSubtitle>
                  </GuideItemLeft>
                </GuideItem>

                <GuideDivider />

                <GuideItem>
                  <GuideItemLeft>
                    <GuideItemTitle>인천대학교 포털</GuideItemTitle>
                    <GuideItemSubtitle>
                      수강신청확인원 화면 캡처
                    </GuideItemSubtitle>
                  </GuideItemLeft>
                </GuideItem>
              </GuideCard>
              <GuideFootnote>
                수강신청확인원은 인천대학교 포털에 로그인한 뒤 내려받을 수 있어요.
              </GuideFootnote>
            </GuideSection>
          </IntroContainer>
        )}

        {view === "analyzing" && (
          <AnalyzingContainer>
            <AnalyzingCenterCard>
              <AnalyzingStatusText>{status}</AnalyzingStatusText>
              <ProgressTrack>
                <ProgressBar $progress={progress} />
              </ProgressTrack>
              <ProgressPercent>{progress}%</ProgressPercent>
            </AnalyzingCenterCard>
          </AnalyzingContainer>
        )}

        {view === "result" && (
          <ResultContainer $popoverOpen={openCandidateGroupId !== null}>
            <ResultHeaderRow>
              <ResultTitle>분석 결과 {matches.length}개</ResultTitle>
              <ResultStatusBadge $completed={isSelectionComplete}>
                {isSelectionComplete ? (
                  <Icon name="circle-check" size={14} />
                ) : (
                  <Icon name="circle-warning" size={14} />
                )}
                <span>
                  {isSelectionComplete ? "선택 완료" : "분반 확인 필요"}
                </span>
              </ResultStatusBadge>
            </ResultHeaderRow>

            <ResultDescription>
              {
                "과목명·요일·시간을 확인해 주세요.\n글자가 잘못 인식되었거나 분반 목록에 없는 경우, 연필(✏️) 버튼을 눌러 과목명을 수정하거나 분반을 검색해 보세요."
              }
            </ResultDescription>

            <ResultCardsList>
              {matches.map((match, matchIndex) => {
                const isCardCompleted = match.selectedId !== null;
                const selectedOffering = match.candidates.find(
                  (c) => c.id === match.selectedId,
                );
                const displayTitle =
                  selectedOffering?.courseTitle ??
                  findUniqueTitleOffering(match.group.title, match.candidates)
                    ?.courseTitle ??
                  match.group.title;
                const displayProfessor =
                  selectedOffering?.professor ??
                  (match.group.professor || "교수 미정");
                const displaySchedule = (() => {
                  if (selectedOffering) {
                    if (
                      selectedOffering.meetings &&
                      selectedOffering.meetings.length > 0
                    ) {
                      return formatOfferingMeetings(selectedOffering);
                    }
                    return "시간 미지정";
                  }
                  if (match.group.blocks && match.group.blocks.length > 0) {
                    const text = match.group.blocks
                      .filter((b) => b.startTime && b.endTime)
                      .map(
                        (block) =>
                          `${DAY_LABEL[block.day] ?? block.day} ${block.startTime}~${block.endTime}`,
                      )
                      .join(", ");
                    if (text) return text;
                  }
                  return "시간 미지정";
                })();

                return (
                  <ResultCard key={match.group.id} $completed={isCardCompleted}>
                    <CardHeaderRow>
                      <CardTitleGroup>
                        <CardCourseTitle>{displayTitle}</CardCourseTitle>
                        <CardDot>·</CardDot>
                        <CardProfessor>{displayProfessor}</CardProfessor>
                      </CardTitleGroup>

                      <CardActionGroup>
                        <CardStatusBadge $completed={isCardCompleted}>
                          {isCardCompleted ? "선택 완료" : "선택 필요"}
                        </CardStatusBadge>
                        <EditButton
                          type="button"
                          aria-label={`${match.group.title} 정보 수정 및 분반 검색`}
                          onClick={() => setEditingMatch(match)}
                        >
                          <Pencil size={14} />
                        </EditButton>
                        <RemoveButton
                          type="button"
                          aria-label={`${match.group.title} 제외`}
                          onClick={() => {
                            setMatches((prev) =>
                              prev.filter((m) => m.group.id !== match.group.id),
                            );
                          }}
                        >
                          <Icon name="close-md" size={18} />
                        </RemoveButton>
                      </CardActionGroup>
                    </CardHeaderRow>

                    <CardScheduleText>
                      {displaySchedule}
                    </CardScheduleText>

                    {match.candidates.length > 0 ? (
                      <CandidateField>
                        <CandidateLabel>등록할 분반</CandidateLabel>
                        <SelectWrapper
                          $selected={isCardCompleted}
                          $open={openCandidateGroupId === match.group.id}
                          data-candidate-popover="true"
                        >
                          <SelectTrigger
                            type="button"
                            aria-expanded={
                              openCandidateGroupId === match.group.id
                            }
                            onClick={() => {
                              setOpenCandidateGroupId((current) =>
                                current === match.group.id
                                  ? null
                                  : match.group.id,
                              );
                            }}
                          >
                            <TriggerText $placeholder={!isCardCompleted}>
                              {selectedOffering
                                ? `${selectedOffering.courseTitle} · ${selectedOffering.professor || "교수 미정"} · ${selectedOffering.subjectNumber}`
                                : "분반을 선택해 주세요"}
                            </TriggerText>
                            <Icon
                              name="chevron-down"
                              size={18}
                              color={isCardCompleted ? "var(--interactive-primary)" : "var(--text-error)"}
                            />
                          </SelectTrigger>

                          <AnimatePresence>
                            {openCandidateGroupId === match.group.id && (
                              <CandidatePopover
                                role="listbox"
                                $openUpward={matchIndex >= matches.length - 2}
                                initial={{
                                  opacity: 0,
                                  y: matchIndex >= matches.length - 2 ? 6 : -6,
                                  scale: 0.98,
                                }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{
                                  opacity: 0,
                                  y: matchIndex >= matches.length - 2 ? 4 : -4,
                                  scale: 0.985,
                                }}
                                transition={{
                                  duration: 0.16,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                              >
                                {match.candidates.map((candidate) => {
                                  const meetingLabel =
                                    formatOfferingMeetings(candidate);
                                  const isSelected =
                                    match.selectedId === candidate.id;
                                  return (
                                    <PopoverOption
                                      key={candidate.id}
                                      type="button"
                                      role="option"
                                      aria-selected={isSelected}
                                      $selected={isSelected}
                                      onClick={() => {
                                        setMatches((current) =>
                                          current.map((item) =>
                                            item.group.id === match.group.id
                                              ? {
                                                  ...item,
                                                  selectedId: candidate.id,
                                                }
                                              : item,
                                          ),
                                        );
                                        setOpenCandidateGroupId(null);
                                      }}
                                    >
                                      <PopoverOptionText>
                                        <strong>
                                          {candidate.courseTitle}
                                          <span>
                                            {candidate.professor || "교수 미정"}
                                          </span>
                                        </strong>
                                        <small>
                                          수강번호 {candidate.subjectNumber}
                                        </small>
                                        {meetingLabel && (
                                          <em>{meetingLabel}</em>
                                        )}
                                      </PopoverOptionText>
                                      <OptionCheck $selected={isSelected}>
                                        {isSelected && (
                                          <Icon name="circle-check" size={16} />
                                        )}
                                      </OptionCheck>
                                    </PopoverOption>
                                  );
                                })}
                              </CandidatePopover>
                            )}
                          </AnimatePresence>
                        </SelectWrapper>
                      </CandidateField>
                    ) : (
                      <WarningText>
                        일치하는 개설 강좌를 찾지 못했습니다.
                      </WarningText>
                    )}
                  </ResultCard>
                );
              })}
            </ResultCardsList>
          </ResultContainer>
        )}
      </ScrollContent>

      {/* 하단 고정 액션바 */}
      <FixedBottomArea>
        <FixedBottomContent>
          {view === "intro" && (
            <FloatingPortalCTA
              type="button"
              onClick={() => {
                mixpanelTrack.timetableFeatureClicked(
                  "포털에서 시간표 불러오기",
                  "이미지 등록 플로팅 버튼",
                );
                navigate(
                  `${ROUTES.TIMETABLE.PORTAL_IMPORT}${
                    targetTimetableId ? `?id=${targetTimetableId}` : ""
                  }`,
                );
              }}
            >
              <School size={15} color="var(--interactive-primary)" />
              <span>포털에서 시간표 불러오기</span>
            </FloatingPortalCTA>
          )}

          <FixedButtonRow>
            <CancelBottomButton
              variant="secondary"
              onClick={handleHeaderBack}
              disabled={isSaving}
            >
              취소
            </CancelBottomButton>

            {view === "intro" && (
              <PrimaryBottomButton
                variant="primary"
                onClick={() => inputRef.current?.click()}
              >
                이미지 선택
              </PrimaryBottomButton>
            )}

            {view === "analyzing" && (
              <PrimaryBottomButton variant="primary" disabled loading>
                분석 중...
              </PrimaryBottomButton>
            )}

            {view === "result" && (
              <PrimaryBottomButton
                variant="primary"
                onClick={handleSave}
                disabled={!isSelectionComplete || isSaving}
                loading={isSaving}
              >
                {isSaving
                  ? "등록 중..."
                  : isSelectionComplete
                    ? "선택 강의 등록"
                    : "모든 분반을 선택해 주세요"}
              </PrimaryBottomButton>
            )}
          </FixedButtonRow>
        </FixedBottomContent>
      </FixedBottomArea>

      {/* 미저장 이탈 확인 모달 */}
      <Modal
        isOpen={showUnsavedModal}
        onClose={handleStayOnPage}
        title="시간표 등록 취소"
        description="분석된 시간표 정보가 있습니다. 등록하지 않고 나갈까요?"
        closeOnBack={false}
        primaryButton={{
          text: "나가기",
          onClick: handleLeaveWithoutSaving,
          variant: "danger",
        }}
        secondaryButton={{
          text: "계속 진행",
          onClick: handleStayOnPage,
        }}
      />

      {/* 강의 정보 직접 수정 & 분반 실시간 검색 모달 */}
      {editingMatch && (
        <CourseEditModal
          key={editingMatch.group.id}
          match={editingMatch}
          year={year}
          term={term}
          onClose={() => setEditingMatch(null)}
          onSelectOffering={handleSelectOffering}
          onSaveManual={handleSaveManual}
        />
      )}

      {/* 등록 대상 시간표 선택 바텀시트 */}
      <BottomSheet
        open={isTimetableSheetOpen}
        onOpenChange={setIsTimetableSheetOpen}
        height="auto"
        maxHeight="75%"
      >
        <SheetContainer>
          <SheetHeader>
            <SheetTitle>등록할 시간표 선택</SheetTitle>
            <SheetSubtitle>
              인식된 강의를 추가할 시간표를 선택해 주세요.
            </SheetSubtitle>
          </SheetHeader>

          <SheetContent>
            {groupedTimetables.map((group) => (
              <SemesterSection key={group.semester}>
                <SemesterSectionTitle>{group.semester}</SemesterSectionTitle>
                <TimetableCardList>
                  {group.timetables.map((t) => {
                    const isSelected = t.id === targetTimetableId;
                    const credit = getTimetableCredits(t.events);
                    return (
                      <TimetableRowButton
                        key={t.id}
                        type="button"
                        $selected={isSelected}
                        onClick={() => {
                          setSearchParams({ id: String(t.id) });
                          setActiveTimetable(t.id);
                          setSemester(t.semester);
                          setIsTimetableSheetOpen(false);
                        }}
                      >
                        <TimetableRowLeft>
                          <TimetableRowName $selected={isSelected}>
                            {t.name}
                            {t.isRepresentative && (
                              <PrimaryBadge>대표</PrimaryBadge>
                            )}
                          </TimetableRowName>
                          <TimetableRowMeta>
                            {credit > 0 ? `${credit}학점` : "0학점"} · 과목{" "}
                            {t.events.length}개
                          </TimetableRowMeta>
                        </TimetableRowLeft>
                        {isSelected && (
                          <Check size={20} color="var(--interactive-primary)" strokeWidth={2.5} />
                        )}
                      </TimetableRowButton>
                    );
                  })}
                </TimetableCardList>
              </SemesterSection>
            ))}
          </SheetContent>
        </SheetContainer>
      </BottomSheet>
    </PageWrapper>
  );
}

// --- styled-components ---

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--header-height, 56px));
  width: 100%;
  box-sizing: border-box;
  background-color: var(--bg-subtle);
  position: relative;
  overflow: hidden;
`;

const ScrollContent = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 24px 16px 140px;
  padding-top: 0;
  -webkit-overflow-scrolling: touch;
`;

const HiddenFileInput = styled.input`
  display: none !important;
`;

// --- Intro Styles ---

const IntroContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

const HeadlineGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const Headline = styled.h1`
  /* heading-1 */
  font-family: Pretendard;
  font-size: 20px;
  font-style: normal;
  font-weight: 600;
  line-height: 32px; /* 160% */
  white-space: pre-line;
  margin: 0;
`;

const TargetTimetableBadge = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 6px 12px;
  background: var(--bg-muted);
  border: 1px solid transparent;
  border-radius: 8px;
  font-family: Pretendard;
  font-size: 13px;
  font-weight: 600;
  color: var(--gray-700);
  line-height: 18px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    background: var(--gray-200);
  }

  &:active {
    background: var(--gray-300);
  }

  svg.calendar {
    color: var(--text-brand);
  }

  svg.chevron {
    color: var(--text-tertiary);
  }
`;

const SheetContainer = styled.div`
  display: flex;
  flex-direction: column;
  padding: 8px 16px 24px 16px;
  max-height: 70vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
`;

const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 16px;
`;

const SheetTitle = styled.h2`
  font-family: Pretendard;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
`;

const SheetSubtitle = styled.p`
  font-family: Pretendard;
  font-size: 13px;
  font-weight: 400;
  color: var(--text-tertiary);
  margin: 0;
`;

const SheetContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SemesterSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SemesterSectionTitle = styled.div`
  font-family: Pretendard;
  font-size: 13px;
  font-weight: 600;
  color: var(--gray-600);
  padding: 0 4px;
`;

const TimetableCardList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const TimetableRowButton = styled.button<{ $selected: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1.5px solid ${({ $selected }) => ($selected ? "var(--border-brand)" : "var(--border-default)")};
  background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "var(--bg-base)")};
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;

  &:hover {
    background: ${({ $selected }) => ($selected ? "var(--blue-100)" : "var(--bg-subtle)")};
  }
`;

const TimetableRowLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const TimetableRowName = styled.div<{ $selected: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: Pretendard;
  font-size: 15px;
  font-weight: 600;
  color: ${({ $selected }) => ($selected ? "var(--text-brand)" : "var(--text-primary)")};
`;

const TimetableRowMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: Pretendard;
  font-size: 12px;
  color: var(--text-tertiary);
`;

const PrimaryBadge = styled.span`
  display: inline-flex;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--blue-100);
  color: var(--text-brand);
  font-size: 11px;
  font-weight: 600;
`;

const DropzoneCard = styled.button`
  width: 100%;
  border: 1.5px dashed var(--border-brand);
  border-radius: 20px;
  background: var(--bg-brand);
  padding: 20px 16px 0 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  cursor: pointer;
  box-sizing: border-box;
  text-align: left;
  overflow: hidden;
  transition:
    background 0.2s,
    border-color 0.2s;

  &:hover {
    background: var(--blue-100);
  }
`;

const DropzoneHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const IconBox = styled.div`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 12px;
  background: var(--interactive-primary);
  display: flex;
  align-items: center;
  justify-content: center;
`;

const DropzoneTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const DropzoneTitle = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-brand);
`;

const DropzoneSubtitle = styled.div`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-tertiary);
`;

const SampleImageWrapper = styled.div`
  width: 100%;
  background: transparent;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  box-sizing: border-box;
`;

const SampleImage = styled.img`
  width: 100%;
  height: auto;
  max-height: 220px;
  object-fit: contain;
  object-position: bottom center;
  display: block;
  vertical-align: bottom;
`;

const GuideSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const GuideFootnote = styled.p`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-tertiary);
  margin: 0;
`;
const GuideSectionTitle = styled.h2`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-secondary);
  margin: 0;
`;

const GuideCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const GuideItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const GuideItemLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const GuideItemTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const GuideItemTitle = styled.span`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-secondary);
`;

const AccuracyBadge = styled.span`
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--bg-brand);
  color: var(--text-brand);
  font-size: 10px;
  font-weight: 700;
  line-height: 14px;
`;

const GuideItemSubtitle = styled.span`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-tertiary);
`;

const GuideDivider = styled.div`
  height: 1px;
  background: var(--border-default);
  width: 100%;
`;

const AppIconImg = styled.img`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 10px;
  display: block;
`;

// --- Analyzing Styles ---

const AnalyzingContainer = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
  height: 100%;
`;

const AnalyzingCenterCard = styled.div`
  width: 100%;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 32px 16px;
`;

const AnalyzingStatusText = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-secondary);
  text-align: center;
`;

const ProgressTrack = styled.div`
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: var(--gray-200);
  overflow: hidden;
`;

const ProgressBar = styled.div<{ $progress: number }>`
  width: ${({ $progress }) => `${Math.max(4, $progress)}%`};
  height: 100%;
  border-radius: inherit;
  background: var(--interactive-primary);
  transition: width 0.2s ease;
`;

const ProgressPercent = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-brand);
  text-align: center;
`;

// --- Result Styles ---

const ResultContainer = styled.div<{ $popoverOpen: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: ${({ $popoverOpen }) => ($popoverOpen ? "200px" : "0")};
  transition: padding-bottom 0.2s ease;
`;

const ResultHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const ResultTitle = styled.h2`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 20px;
  line-height: 32px;
  color: var(--text-primary);
  margin: 0;
`;

const ResultStatusBadge = styled.div<{ $completed: boolean }>`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: ${({ $completed }) => ($completed ? "var(--bg-brand)" : "var(--bg-error)")};
  border: 1px solid ${({ $completed }) => ($completed ? "var(--border-brand-subtle)" : "var(--border-error-subtle)")};
  color: ${({ $completed }) => ($completed ? "var(--text-brand)" : "var(--text-error)")};
`;

const ResultDescription = styled.p`
  margin: 0;
  font-family: Pretendard;
  font-weight: 400;
  font-size: 13px;
  line-height: 20px;
  color: var(--gray-600);
  white-space: pre-line;
  word-break: keep-all;
`;

const ResultCardsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
`;

const ResultCard = styled.div<{ $completed: boolean }>`
  padding: 16px;
  border-radius: 16px;
  background: ${({ $completed }) => ($completed ? "var(--bg-base)" : "var(--bg-base)")};
  border: 1px solid ${({ $completed }) => ($completed ? "var(--border-brand-subtle)" : "var(--border-error-subtle)")};
  box-sizing: border-box;
  transition:
    background 0.2s,
    border-color 0.2s;
`;

const CardHeaderRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
`;

const CardTitleGroup = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px;
  min-width: 0;
`;

const CardCourseTitle = styled.span`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-primary);
`;

const CardDot = styled.span`
  color: var(--gray-600);
  font-size: 14px;
`;

const CardProfessor = styled.span`
  font-family: Pretendard;
  font-weight: 500;
  font-size: 14px;
  line-height: 20px;
  color: var(--gray-600);
`;

const CardActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`;

const CardStatusBadge = styled.span<{ $completed: boolean }>`
  padding: 3px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: ${({ $completed }) => ($completed ? "var(--bg-brand)" : "var(--bg-error)")};
  color: ${({ $completed }) => ($completed ? "var(--text-brand)" : "var(--text-error)")};
  white-space: nowrap;
`;

const RemoveButton = styled.button`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--bg-muted);
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: 0;
  transition: background 0.15s;

  &:hover {
    background: var(--gray-200);
    color: var(--gray-700);
  }
`;

const EditButton = styled.button`
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--bg-muted);
  color: var(--gray-700);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: 0;
  transition: background 0.15s;

  &:hover {
    background: var(--gray-200);
    color: var(--text-primary);
  }
`;

const CardScheduleText = styled.div`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 13px;
  line-height: 19px;
  color: var(--gray-600);
  margin: 6px 0 12px;
`;

const CandidateField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const CandidateLabel = styled.div`
  font-family: Pretendard;
  font-weight: 500;
  font-size: 12px;
  line-height: 18px;
  color: var(--gray-600);
`;

const SelectWrapper = styled.div<{ $selected: boolean; $open: boolean }>`
  position: relative;
  z-index: ${({ $open }) => ($open ? 30 : 1)};
  border: 1px solid ${({ $selected }) => ($selected ? "var(--border-brand)" : "rgb(252, 165, 165)")};
  border-radius: 12px;
  background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "var(--bg-base)")};
`;

const SelectTrigger = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border: 0;
  background: transparent;
  cursor: pointer;
`;

const TriggerText = styled.span<{ $placeholder: boolean }>`
  font-family: Pretendard;
  font-weight: 500;
  font-size: 14px;
  line-height: 20px;
  color: ${({ $placeholder }) => ($placeholder ? "var(--text-tertiary)" : "var(--text-primary)")};
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const CandidatePopover = styled(motion.div)<{ $openUpward: boolean }>`
  position: absolute;
  left: 0;
  right: 0;
  ${({ $openUpward }) => ($openUpward ? "bottom: calc(100% + 4px);" : "top: calc(100% + 4px);")}
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  max-height: 200px;
  overflow-y: auto;
  z-index: 50;
  padding: 4px;
`;

const PopoverOption = styled.button<{ $selected: boolean }>`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "transparent")};
  cursor: pointer;

  &:hover {
    background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "var(--bg-subtle)")};
  }
`;

const PopoverOptionText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  text-align: left;

  strong {
    display: flex;
    align-items: baseline;
    gap: 6px;
    font-size: 13px;
    color: var(--text-primary);

    span {
      font-size: 11px;
      color: var(--gray-600);
      font-weight: 500;
    }
  }

  small {
    font-size: 11px;
    color: var(--text-tertiary);
  }

  em {
    font-style: normal;
    font-size: 11px;
    color: var(--gray-700);
  }
`;

const OptionCheck = styled.div<{ $selected: boolean }>`
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${({ $selected }) => ($selected ? "var(--text-brand)" : "transparent")};
`;

const WarningText = styled.div`
  font-size: 13px;
  color: var(--text-error);
`;

// --- Fixed Bottom Area ---

const FixedBottomArea = styled.div`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  width: 100%;
  z-index: 100;
  pointer-events: none;
`;

const FixedBottomContent = styled.div`
  width: 100%;
  max-width: 768px;
  margin: 0 auto;
  padding: 12px 16px calc(16px + ${SAFE_AREA.BOTTOM});
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: auto;
`;

const FixedButtonRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
`;

const FloatingPortalCTA = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  align-self: center;
  padding: 8px 16px;
  border-radius: 9999px;
  background-color: var(--bg-base);
  color: var(--interactive-primary);
  border: 1px solid var(--border-brand);
  box-shadow:
    0 4px 12px rgba(0, 97, 255, 0.12),
    0 2px 4px rgba(0, 0, 0, 0.04);
  font-family: Pretendard;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  outline: none;
  margin-bottom: 2px;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);

  &:hover {
    background-color: var(--bg-brand);
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(0, 97, 255, 0.18);
  }

  &:active {
    transform: scale(0.96);
  }
`;

const CancelBottomButton = styled(CapsuleButton)`
  width: 120px;
  height: 56px;
  min-height: 56px;
  padding: 12px 20px;
  font-size: 16px;
  font-weight: 600;
`;

const PrimaryBottomButton = styled(CapsuleButton)`
  flex: 1;
  height: 56px;
  min-height: 56px;
  padding: 12px 24px;
  font-size: 16px;
  font-weight: 600;
`;

// --- Course Edit Modal Component ---

interface CourseEditModalProps {
  match: Match;
  year: number;
  term: Term;
  onClose: () => void;
  onSelectOffering: (matchId: string, offering: CourseOffering) => void;
  onSaveManual: (
    matchId: string,
    title: string,
    professor: string,
    day: TimeTableDay,
    startTime: string,
    endTime: string,
  ) => void;
}

function CourseEditModal({
  match,
  year,
  term,
  onClose,
  onSelectOffering,
  onSaveManual,
}: CourseEditModalProps) {
  const [title, setTitle] = useState(
    match.group.title === "인식 실패" ? "" : match.group.title,
  );
  const [professor, setProfessor] = useState(match.group.professor);
  const [day, setDay] = useState<TimeTableDay>(
    match.group.blocks[0]?.day ?? "MONDAY",
  );
  const [startTime, setStartTime] = useState(
    match.group.blocks[0]?.startTime ?? "09:00",
  );
  const [endTime, setEndTime] = useState(
    match.group.blocks[0]?.endTime ?? "10:30",
  );

  const [debouncedKeyword, setDebouncedKeyword] = useState(() => title.trim());
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(title.trim()), 250);
    return () => clearTimeout(timer);
  }, [title]);

  // 검색은 시간표 편집 화면과 똑같이 서버 keyword 조회 + 무한 스크롤에 맡긴다.
  // 예전에는 여기서 "그 학기 첫 50개"를 함께 받아 scoreOffering(OCR 매칭 점수)으로
  // 재정렬했는데, 그 점수는 입력한 키워드를 모르고 강의명 유사도만 보기 때문에
  // 학수번호·교수명으로 찾은 분반이 상위 15개 밖으로 밀려나 검색이 먹통처럼 보였다.
  const hasKeyword = debouncedKeyword.length > 0;
  const filters = useMemo(
    () => ({ keyword: hasKeyword ? debouncedKeyword : undefined }),
    [debouncedKeyword, hasKeyword],
  );
  const {
    courseOfferings,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCourseOfferings(year, term, filters, { enabled: hasKeyword });

  const { courses } = useCourses();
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
  const offeringById = useMemo(
    () => new Map(courseOfferings.map((offering) => [offering.id, offering])),
    [courseOfferings],
  );

  // 순서는 서버가 준 그대로 두되, 인식된 요일/시간과 맞는 분반만 배지로 짚어 준다.
  // (정렬로 끌어올리면 페이지가 추가될 때마다 목록이 뒤섞여 고르기가 더 어렵다.)
  const highlightedIds = useMemo(() => {
    const ids = new Set<number>();
    courseOfferings.forEach((offering) => {
      const matched = offering.meetings.some(
        (meeting) =>
          meeting.day === day &&
          meeting.startTime.slice(0, 5) === startTime.slice(0, 5) &&
          meeting.endTime.slice(0, 5) === endTime.slice(0, 5),
      );
      if (matched) ids.add(offering.id);
    });
    return ids;
  }, [courseOfferings, day, startTime, endTime]);

  const selectedIds = useMemo(
    () => (match.selectedId != null ? new Set([match.selectedId]) : undefined),
    [match.selectedId],
  );

  const isSearching = hasKeyword && isFetching && courseOfferings.length === 0;

  const handleSelect = (course: CourseResult) => {
    const offering = offeringById.get(course.id);
    if (offering) onSelectOffering(match.group.id, offering);
  };

  const handleManualSave = () => {
    onSaveManual(
      match.group.id,
      title.trim() || match.group.title,
      professor.trim(),
      day,
      startTime,
      endTime,
    );
  };

  return (
    <ModalBackdrop onClick={onClose}>
      <ModalContentSheet onClick={(e) => e.stopPropagation()}>
        <ModalSheetHeader>
          <div>
            <ModalSheetTitle>강의 정보 수정 & 분반 검색</ModalSheetTitle>
            <ModalSheetSubtitle>
              과목명(또는 학수번호)을 수정하면 개설 분반이 검색됩니다.
            </ModalSheetSubtitle>
          </div>
          <ModalCloseButton type="button" onClick={onClose}>
            <Icon name="close-md" size={20} />
          </ModalCloseButton>
        </ModalSheetHeader>

        <ModalSheetBody>
          <FormGroup>
            <FormLabel>
              <BookOpen size={14} /> 과목명
            </FormLabel>
            <FormInput
              type="text"
              placeholder="과목명 또는 학수번호"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </FormGroup>

          <FormGroup>
            <FormLabel>
              <User size={14} /> 교수명
            </FormLabel>
            <FormInput
              type="text"
              placeholder="교수명을 입력해 주세요 (선택사항)"
              value={professor}
              onChange={(e) => setProfessor(e.target.value)}
            />
          </FormGroup>

          <FormRow>
            <FormGroup style={{ flex: 1 }}>
              <FormLabel>
                <Clock size={14} /> 요일
              </FormLabel>
              <DayChipGroup>
                {(
                  [
                    "MONDAY",
                    "TUESDAY",
                    "WEDNESDAY",
                    "THURSDAY",
                    "FRIDAY",
                    "SATURDAY",
                  ] as TimeTableDay[]
                ).map((d) => (
                  <DayChip
                    key={d}
                    type="button"
                    $active={day === d}
                    onClick={() => setDay(d)}
                  >
                    {DAY_LABEL[d]}
                  </DayChip>
                ))}
              </DayChipGroup>
            </FormGroup>
          </FormRow>

          <FormRow>
            <FormGroup style={{ flex: 1 }}>
              <FormLabel>시작 시간</FormLabel>
              <FormInput
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </FormGroup>
            <FormGroup style={{ flex: 1 }}>
              <FormLabel>종료 시간</FormLabel>
              <FormInput
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </FormGroup>
          </FormRow>

          <ResultsSection>
            <ResultsSectionTitle>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Search size={14} color="var(--interactive-primary)" />
                <span>검색된 개설 분반 ({searchResults.length}개)</span>
              </div>
              {isFetching && <SearchLoadingBadge>검색 중...</SearchLoadingBadge>}
            </ResultsSectionTitle>

            <OfferingsScrollList>
              <CourseResultList
                courses={searchResults}
                expandedId={expandedId}
                onToggleExpand={(id) =>
                  setExpandedId((prev) => (prev === id ? null : id))
                }
                onAddCourse={handleSelect}
                addedCourseOfferingIds={selectedIds}
                addLabel="이 분반 선택"
                addedLabel="선택됨"
                showSecondaryActions={false}
                highlightedIds={highlightedIds}
                scrollExpandedIntoView
                isLoading={isSearching}
                hasNextPage={hasNextPage}
                fetchNextPage={fetchNextPage}
                isFetchingNextPage={isFetchingNextPage}
                emptyTitle={
                  hasKeyword ? "조회된 분반이 없습니다" : "과목명을 입력해 주세요"
                }
                emptyDescription={
                  hasKeyword
                    ? "과목명 일부만 입력하거나 학수번호로 검색해 보세요"
                    : "강의명·영문명·학수번호로 검색할 수 있어요"
                }
              />
            </OfferingsScrollList>
          </ResultsSection>
        </ModalSheetBody>

        <ModalSheetFooter>
          <CapsuleButton
            variant="secondary"
            onClick={onClose}
            style={{ flex: 1 }}
          >
            취소
          </CapsuleButton>
          <CapsuleButton
            variant="primary"
            onClick={handleManualSave}
            style={{ flex: 2 }}
          >
            직접 입력으로 적용
          </CapsuleButton>
        </ModalSheetFooter>
      </ModalContentSheet>
    </ModalBackdrop>
  );
}

// --- Edit Modal Styled Components ---

const ModalBackdrop = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.48);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  backdrop-filter: blur(2px);
`;

const ModalContentSheet = styled.div`
  width: 100%;
  max-width: 600px;
  max-height: 85dvh;
  background: var(--bg-base);
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  box-shadow: 0 -8px 32px rgba(0, 0, 0, 0.12);
  animation: slideUpModal 0.25s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes slideUpModal {
    from {
      transform: translateY(100%);
    }
    to {
      transform: translateY(0);
    }
  }
`;

const ModalSheetHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 20px 14px;
  border-bottom: 1px solid var(--bg-base);
`;

const ModalSheetTitle = styled.h3`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
`;

const ModalSheetSubtitle = styled.p`
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-tertiary);
`;

const ModalCloseButton = styled.button`
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--bg-muted);
  border: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--gray-600);
  cursor: pointer;
  flex-shrink: 0;

  &:hover {
    background: var(--gray-200);
  }
`;

// 시트 안의 유일한 스크롤 영역. 결과 목록에 따로 max-height를 주면 스크롤러가
// 두 겹이 되어 마지막 행의 펼침 영역(선택 버튼)이 안쪽 박스에 잘린다.
const ModalSheetBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 16px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const FormGroup = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FormRow = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
`;

const FormLabel = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--gray-700);
  display: flex;
  align-items: center;
  gap: 4px;
`;

const FormInput = styled.input`
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  font-size: 14px;
  color: var(--text-primary);
  background: var(--bg-base);
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s;

  &:focus {
    border-color: var(--border-brand);
    background: var(--bg-base);
  }
`;

const DayChipGroup = styled.div`
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
`;

const DayChip = styled.button<{ $active: boolean }>`
  flex: 1;
  min-width: 40px;
  height: 38px;
  border-radius: 8px;
  border: 1px solid ${({ $active }) => ($active ? "var(--border-brand)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-on-brand)" : "var(--gray-700)")};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
`;

const ResultsSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
  flex-shrink: 0;
`;

const ResultsSectionTitle = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
`;

const SearchLoadingBadge = styled.span`
  font-size: 11px;
  color: var(--text-brand);
  font-weight: 600;
`;

const OfferingsScrollList = styled.div`
  padding-right: 2px;
`;

const ModalSheetFooter = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 20px calc(14px + ${SAFE_AREA.BOTTOM});
  border-top: 1px solid var(--bg-base);
  background: var(--bg-base);
`;

