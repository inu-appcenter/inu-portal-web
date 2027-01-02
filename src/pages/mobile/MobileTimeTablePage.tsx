import styled, { css } from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { getApiErrorMessage } from "@/utils/apiError";
import { useHeader } from "@/context/HeaderContext";
import TimetableGrid, {
  ClassItem,
} from "@/components/mobile/timetable/TimetableGrid";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import ComingSoonModal from "@/components/mobile/common/ComingSoonModal";
import {
  MAIN_HUB_MAX_WIDTH,
  MAIN_PAGE_GUTTER,
  MAIN_TABLET_MAX_WIDTH,
  MOBILE_PAGE_GUTTER,
  TABLET_MEDIA,
  TABLET_ONLY_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import {
  Pencil,
  Lock,
  Bell,
  Palette,
  Trash2,
  Download,
  MoreVertical,
  School,
} from "lucide-react";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { useCourses } from "@/hooks/useCourses";
import { useCourseOfferings } from "@/hooks/useCourseOfferings";
import { useSemesters } from "@/hooks/useSemesters";
import useUserStore from "@/stores/useUserStore";
import { getMemberIdFromToken } from "@/utils/token";
import {
  useTimeTables,
  useTimeTableDetail,
  useUpdateTimeTableName,
  useDeleteTimeTable,
  useDeleteTimeTableItem,
} from "@/hooks/useTimeTables";
import CapsuleButton from "@/components/common/CapsuleButton";
import Icon from "@/components/common/Icon";
import Modal from "@/components/common/Modal";
import InputField from "@/components/common/InputField";
import TimetableThemeBottomSheet from "@/components/mobile/timetable/TimetableThemeBottomSheet";
import TimetableMenuBottomSheet from "@/components/mobile/timetable/TimetableMenuBottomSheet";
import TimeTableCreateModal from "@/components/mobile/timetable/TimeTableCreateModal";

import { mixpanelTrack } from "@/utils/mixpanel";
import {
  formatSemester,
  pickCurrentSemester,
  pickLatestOpenSemester,
} from "@/utils/semester";
import TimetableAiEvaluationBubble from "@/components/mobile/timetable/TimetableAiEvaluationBubble";

import { noTimetable as NoTimetableGraphic } from "@/resources/assets/illustrations/timetable";

const LOGIN_REQUIRED_MESSAGE = "로그인 후 사용 가능합니다.";

// --- SVG Icons ---
const CaretDownIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0 }}
  >
    <path
      d="M6 9L12 15L18 9"
      stroke="var(--gray-800)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const UsersIcon = () => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M31.5 29.9999C31.5 27.3875 28.9956 25.165 25.5 24.3413M22.5 30C22.5 26.6863 18.4706 24 13.5 24C8.52944 24 4.5 26.6863 4.5 30M22.5 19.5C25.8137 19.5 28.5 16.8137 28.5 13.5C28.5 10.1863 25.8137 7.5 22.5 7.5M13.5 19.5C10.1863 19.5 7.5 16.8137 7.5 13.5C7.5 10.1863 10.1863 7.5 13.5 7.5C16.8137 7.5 19.5 10.1863 19.5 13.5C19.5 16.8137 16.8137 19.5 13.5 19.5Z"
      stroke="var(--interactive-primary)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CalculatorIcon = () => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M6.80128 29.8209L29.1989 7.42331M10.5342 16.1335V11.1562M10.5342 11.1562V6.179M10.5342 11.1562H5.55697M10.5342 11.1562H15.5115M20.4887 27.3323H30.4432"
      stroke="var(--interactive-primary)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CourseReviewIcon = () => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M18 4.5L22.17 12.95L31.5 14.31L24.75 20.89L26.34 30.18L18 25.8L9.66 30.18L11.25 20.89L4.5 14.31L13.83 12.95L18 4.5Z"
      stroke="var(--interactive-primary)"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SimulatorIcon = () => (
  <svg
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect
      x="5"
      y="6.5"
      width="26"
      height="18"
      rx="3"
      stroke="var(--interactive-primary)"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 28.5H24M18 24.5V28.5"
      stroke="var(--interactive-primary)"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15 12L23 15.5L15 19V12Z"
      fill="var(--interactive-primary)"
      stroke="var(--interactive-primary)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const EmptyTimetableIllustImg = styled.img<{ $compact?: boolean }>`
  width: 182px;
  height: auto;

  ${({ $compact }) =>
    $compact &&
    css`
      width: 120px;

      @media ${TABLET_MEDIA} {
        width: 182px;
      }
    `}
`;

const EmptyTimetableIllust = ({ compact = false }: { compact?: boolean }) => (
  <EmptyTimetableIllustImg src={NoTimetableGraphic} alt="" $compact={compact} />
);

const MobileTimeTablePage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);
  const [isModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameInputVal, setRenameInputVal] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteItemTarget, setDeleteItemTarget] = useState<ClassItem | null>(
    null,
  );
  const [isThemeSheetOpen, setIsThemeSheetOpen] = useState(false);
  const [isMenuSheetOpen, setIsMenuSheetOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createThenImport, setCreateThenImport] = useState(false);
  const [createModalInitialSemester, setCreateModalInitialSemester] =
    useState("");
  const [dismissedBannerKey, setDismissedBannerKey] = useState<string | null>(
    null,
  );

  // const {
  //   timetables: fdf,
  //   setSemester,
  //   setActiveTimetable,
  // } = useTimetableStore();
  const { timetables, activeTimetableId, setSemester, setActiveTimetable } =
    useTimetableStore();
  // const timetables = [] as Timetable[];

  useTimeTables(undefined, undefined, { enabled: isLoggedIn });
  const { semesters } = useSemesters();
  const updateNameMutation = useUpdateTimeTableName();
  const deleteMutation = useDeleteTimeTable();
  const deleteItemMutation = useDeleteTimeTableItem();

  const currentSemester = useMemo(
    () => pickCurrentSemester(semesters) ?? null,
    [semesters],
  );

  const latestOpenSemester = useMemo(
    () => pickLatestOpenSemester(semesters) ?? null,
    [semesters],
  );

  const currentSemesterLabel = useMemo(
    () =>
      currentSemester
        ? formatSemester(currentSemester.year, currentSemester.term)
        : "",
    [currentSemester],
  );

  const latestOpenSemesterLabel = useMemo(
    () =>
      latestOpenSemester
        ? formatSemester(latestOpenSemester.year, latestOpenSemester.term)
        : "",
    [latestOpenSemester],
  );

  const newSemesterDismissKey = latestOpenSemester
    ? `timetable:dismissed-open-semester:${latestOpenSemester.year}-${latestOpenSemester.term}`
    : null;

  const isNewSemesterBannerDismissed = useMemo(() => {
    if (!newSemesterDismissKey) return false;
    if (dismissedBannerKey === newSemesterDismissKey) return true;
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(newSemesterDismissKey) === "1";
    } catch {
      return false;
    }
  }, [newSemesterDismissKey, dismissedBannerKey]);

  const shouldShowNewSemesterBanner = useMemo(() => {
    if (!isLoggedIn || !latestOpenSemester || !currentSemester) return false;
    if (latestOpenSemester.status !== "OPEN") return false;
    if (latestOpenSemester.id === currentSemester.id) return false;
    if (isNewSemesterBannerDismissed) return false;
    return !timetables.some(
      (t) =>
        t.year === latestOpenSemester.year &&
        t.term === latestOpenSemester.term,
    );
  }, [
    isLoggedIn,
    latestOpenSemester,
    currentSemester,
    isNewSemesterBannerDismissed,
    timetables,
  ]);

  const handleDismissNewSemesterBanner = () => {
    if (!newSemesterDismissKey) return;
    try {
      window.localStorage.setItem(newSemesterDismissKey, "1");
    } catch {
      // localStorage 접근 불가 환경에서도 현재 세션에서는 닫힘 유지
    }
    setDismissedBannerKey(newSemesterDismissKey);
  };

  const idParam = searchParams.get("id");

  const currentMemberId = useMemo(
    () => getMemberIdFromToken(tokenInfo.accessToken),
    [tokenInfo.accessToken],
  );

  // URL의 ?id=는 "이 시간표로 띄워달라"는 **진입 시드**다 - 계정마다 최대 한 번만
  // 스토어에 반영하고, 그 뒤로는 스토어(activeTimetableId)가 유일한 진실의
  // 소스다. activeTimetable의 계산이 이 시도 여부를 전혀 참조하지 않으므로(아래),
  // "언제 반영을 시도했는지"는 렌더에 영향을 주지 않는 순수 부기라 ref로 충분하다
  // - 렌더 중 읽는 상태(state)로 만들면 그 상태가 다시 activeTimetable 우선순위
  // 계산에 들어가는 순환이 생기고, 그 순환을 effect에서 풀려다 보면
  // react-hooks/set-state-in-effect를 어기게 된다(실제로 겪음). ref로 완전히
  // 렌더 바깥에 두면 그 순환 자체가 생기지 않는다.
  //
  // 계정이 바뀌면(로그아웃 후 다른 계정 로그인) 다시 한 번 시도할 수 있도록
  // "이 계정으로 이미 시도했는지"를 저장한다 - 이전 계정의 시간표 id가 새 계정의
  // 목록에 우연히 존재해도 그걸로 오인하지 않기 위해서다.
  const seededMemberIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (seededMemberIdRef.current === currentMemberId) return; // 이 계정으로 이미 시도함

    if (!idParam) {
      seededMemberIdRef.current = currentMemberId;
      return;
    }
    const id = Number(idParam);
    if (!Number.isFinite(id)) {
      seededMemberIdRef.current = currentMemberId;
      return;
    }
    if (timetables.length === 0) return; // 목록이 아직 안 채워졌으면 다음 렌더에 재시도

    seededMemberIdRef.current = currentMemberId; // 목록이 채워졌으니 이번이 마지막 시도
    const seeded = timetables.find((t) => t.id === id);
    if (seeded && seeded.id !== activeTimetableId) {
      setSemester(seeded.semester);
      setActiveTimetable(seeded.id);
    }
  }, [
    currentMemberId,
    idParam,
    timetables,
    activeTimetableId,
    setSemester,
    setActiveTimetable,
  ]);

  // 위 시드 effect의 결과(또는 시드가 없어 스토어/대표 시간표로 정한 값)만으로
  // 계산한다 - URL을 참조하지 않으므로 다른 웹뷰의 broadcastSync로 activeTimetableId만
  // 바뀌고 이 웹뷰의 URL(?id=)은 옛 값 그대로 남아있어도(goHome이 경로만 넘겨
  // 쿼리스트링이 사라진다) 그 선택이 곧바로 낡은 URL 값으로 덮어써지지 않는다
  // (실제로 겪은 회귀).
  const activeTimetable = useMemo(() => {
    const stored = timetables.find((t) => t.id === activeTimetableId);
    if (stored) return stored;
    if (!currentSemester) return null;
    return (
      timetables.find(
        (t) =>
          t.year === currentSemester.year &&
          t.term === currentSemester.term &&
          t.isRepresentative,
      ) ?? null
    );
  }, [timetables, activeTimetableId, currentSemester]);

  const displayedSemesterLabel =
    activeTimetable?.semester || currentSemesterLabel;

  // 스토어 → URL 단방향 미러링(새로고침/딥링크 복원용) + 대표 시간표 폴백을 스토어에
  // 반영. 위 시드 effect와 달리 이건 매 렌더 activeTimetable이 바뀔 때마다 계속 돈다.
  useEffect(() => {
    if (!isLoggedIn || !activeTimetable) return;
    const nextId = String(activeTimetable.id);

    if (activeTimetable.id !== activeTimetableId) {
      setSemester(activeTimetable.semester);
      setActiveTimetable(activeTimetable.id);
    }

    if (idParam !== nextId) {
      const next = new URLSearchParams(searchParams);
      next.set("id", nextId);
      setSearchParams(next, { replace: true });
    }
  }, [
    activeTimetable,
    activeTimetableId,
    idParam,
    isLoggedIn,
    searchParams,
    setActiveTimetable,
    setSearchParams,
    setSemester,
  ]);

  useTimeTableDetail(activeTimetable?.id, { enabled: isLoggedIn });

  useEffect(() => {
    if (!activeTimetable || searchParams.get("imageImport") !== "1") return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("imageImport");
    setSearchParams(nextParams, { replace: true });
    navigate(`${ROUTES.TIMETABLE.IMAGE_IMPORT}?id=${activeTimetable.id}`);
  }, [activeTimetable, searchParams, setSearchParams, navigate]);

  const activeTitle = activeTimetable ? activeTimetable.name : "시간표";

  const headerRight = useMemo(() => {
    if (!isLoggedIn || !activeTimetable) return null;

    return (
      <HeaderRightArea>
        {/* 편집 대상 시간표 id를 반드시 URL로 넘긴다.
            멀티 웹뷰에서 이 이동은 네이티브 웹뷰 push라 편집 화면이 별도 JS
            런타임에서 뜬다. useTimetableStore는 persist를 쓰지 않으므로 그쪽
            스토어는 빈 상태로 시작하고, setTimetables가 "대표 시간표"로 폴백해
            (useTimetableStore.ts 참고) 보고 있던 시간표와 다른 학기가 열린다.
            ?id= 가 있어야 useTimetableUrlSync가 올바른 시간표로 복원한다. */}
        <IconButton
          onClick={() =>
            navigate(`${ROUTES.TIMETABLE.EDIT}?id=${activeTimetable.id}`)
          }
        >
          <Pencil size={22} color="var(--text-primary)" />
        </IconButton>
        <IconButton onClick={() => setIsMenuSheetOpen(true)}>
          <MoreVertical size={22} color="var(--text-primary)" />
        </IconButton>
      </HeaderRightArea>
    );
  }, [activeTimetable, isLoggedIn, navigate]);

  const headerTitle = useMemo(() => {
    const handleHeaderTitleClick = () => {
      if (!isLoggedIn) {
        void showAlert(LOGIN_REQUIRED_MESSAGE);
        return;
      }
      navigate(ROUTES.TIMETABLE.LIST);
    };

    return (
      <HeaderTitleContainer onClick={handleHeaderTitleClick}>
        <HeaderMainTitle>{activeTitle}</HeaderMainTitle>
        {isLoggedIn && (
          <HeaderTermWrapper>
            <HeaderTermText>{displayedSemesterLabel}</HeaderTermText>
            <CaretDownIcon />
          </HeaderTermWrapper>
        )}
      </HeaderTitleContainer>
    );
  }, [displayedSemesterLabel, activeTitle, isLoggedIn, navigate]);

  const timetableMenuItems = useMemo(() => {
    if (!isLoggedIn || !activeTimetable) return [];

    return [
      {
        label: "시간표 및 성적 가져오기",
        icon: <Download size={20} />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked(
            "시간표 및 성적 가져오기",
            "헤더 메뉴",
          );
          navigate(`${ROUTES.TIMETABLE.IMPORT_HUB}?id=${activeTimetable.id}`);
        },
      },
      {
        label: "시간표 이름 변경",
        icon: <Pencil size={20} />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked(
            "시간표 이름 변경",
            "헤더 메뉴",
          );
          setRenameInputVal(activeTimetable.name);
          setIsRenameModalOpen(true);
        },
      },
      {
        label: "시간표 공개 범위 선택",
        icon: <Lock size={20} />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked("공개 범위 설정", "헤더 메뉴");
          navigate(ROUTES.TIMETABLE.VISIBILITY);
        },
      },
      {
        label: "강의 알림 설정",
        icon: <Bell size={20} />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked("강의 알림 설정", "헤더 메뉴");
          navigate(ROUTES.LABS.ROUTINE);
        },
      },
      {
        label: "시간표 테마 설정",
        icon: <Palette size={20} />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked(
            "시간표 테마 설정",
            "헤더 메뉴",
          );
          setIsThemeSheetOpen(true);
        },
      },
      {
        label: "시간표 삭제",
        icon: <Trash2 size={20} color="var(--text-error)" />,
        onClick: () => {
          mixpanelTrack.timetableFeatureClicked("시간표 삭제", "헤더 메뉴");
          setIsDeleteModalOpen(true);
        },
      },
    ];
  }, [
    activeTimetable,
    isLoggedIn,
    navigate,
    setIsRenameModalOpen,
    setRenameInputVal,
    setIsDeleteModalOpen,
    setIsThemeSheetOpen,
  ]);

  useHeader({
    title: headerTitle,
    showAlarm: false,
    showSearch: true,
    searchPath: `${ROUTES.UNIFIED_SEARCH}?tab=COURSE`,
    hasback: false,
    rightArea: headerRight,
    rightAreaNotCircle: true,
  });

  // 학점계산기 버튼 클릭 처리 핸들러
  const handleGradeCalculatorClick = () => {
    mixpanelTrack.timetableFeatureClicked("학점계산기", "시간표 홈", {
      is_logged_in: isLoggedIn,
    });
    navigate(ROUTES.TIMETABLE.CALCULATOR);
  };

  // 모의 수강신청 버튼 클릭 처리 핸들러
  const handleSimulatorClick = async () => {
    mixpanelTrack.timetableFeatureClicked("모의 수강신청", "시간표 홈");
    await showAlert(
      "PC에서 접속하면 PC용으로, 모바일에서 접속하면 모바일 앱 모의 수강신청으로 이동해요.\nhttps://intip.inuappcenter.kr",
    );
    navigate(ROUTES.TIMETABLE.SIMULATOR);
  };

  const handleLoginRequiredClick = () => {
    void showAlert(LOGIN_REQUIRED_MESSAGE);
  };

  const timetableEvents = activeTimetable?.events || [];
  const isCreditCalcNeeded = isLoggedIn && timetableEvents.length > 0;

  const { courses } = useCourses(undefined, { enabled: isCreditCalcNeeded });
  const { courseOfferings } = useCourseOfferings(
    isCreditCalcNeeded ? activeTimetable?.year : undefined,
    isCreditCalcNeeded ? activeTimetable?.term : undefined,
    undefined,
    { enabled: isCreditCalcNeeded },
  );

  const courseById = useMemo(
    () => new Map(courses.map((c) => [c.id, c])),
    [courses],
  );

  const offeringById = useMemo(
    () => new Map(courseOfferings.map((o) => [o.id, o])),
    [courseOfferings],
  );

  const offeringBySubNum = useMemo(
    () => new Map(courseOfferings.map((o) => [o.subjectNumber, o])),
    [courseOfferings],
  );

  useEffect(() => {
    mixpanelTrack.timetableViewed("시간표 홈", {
      semester: displayedSemesterLabel,
      timetable_count: timetables.length,
      course_count: timetableEvents.length,
      is_logged_in: isLoggedIn,
    });
  }, [
    displayedSemesterLabel,
    isLoggedIn,
    timetableEvents.length,
    timetables.length,
  ]);

  const { majorCredits, generalCredits, otherCredits, totalCredits } =
    useMemo(() => {
      let major = 0;
      let general = 0;
      let other = 0;
      const seenItemIds = new Set<number>();

      timetableEvents.forEach((item) => {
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
          (item.numericCourseId
            ? courseById.get(item.numericCourseId)
            : null) || (offering ? courseById.get(offering.courseId) : null);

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
    }, [timetableEvents, offeringById, offeringBySubNum, courseById]);

  const handleDeleteItemClick = (id: number) => {
    if (!activeTimetable) return;
    const target = activeTimetable.events.find((e) => e.id === id);
    if (target) {
      setDeleteItemTarget(target);
    }
  };

  const handleDeleteItemConfirm = () => {
    if (
      !activeTimetable ||
      !deleteItemTarget ||
      deleteItemTarget.itemId === undefined ||
      deleteItemMutation.isPending
    )
      return;

    deleteItemMutation.mutate(
      {
        timeTableId: activeTimetable.id,
        timeTableItemId: deleteItemTarget.itemId,
      },
      {
        onSuccess: () => {
          mixpanelTrack.timetableItemActionCompleted(
            "항목 삭제",
            deleteItemTarget.isCustom ? "직접 일정" : "강의",
            {
              semester: activeTimetable.semester,
            },
          );
          setDeleteItemTarget(null);
        },
        onError: (error: unknown) => {
          void showAlert(getApiErrorMessage(error, "시간표 요소 삭제에 실패했어요."));
          setDeleteItemTarget(null);
        },
      },
    );
  };

  return (
    <MobileTimeTablePageWrapper>
      <ComingSoonModal
        isOpen={isModalOpen}
        onClose={() => navigate(ROUTES.HOME, { replace: true })}
      />

      <TimeTableCreateModal
        isOpen={isCreateModalOpen}
        initialSemester={createModalInitialSemester || currentSemesterLabel}
        onClose={() => {
          setIsCreateModalOpen(false);
          setCreateThenImport(false);
          setCreateModalInitialSemester("");
        }}
        onSuccess={(created) => {
          setIsCreateModalOpen(false);
          setCreateModalInitialSemester("");
          if (createThenImport) {
            setCreateThenImport(false);
            navigate(`${ROUTES.TIMETABLE.IMAGE_IMPORT}?id=${created.id}`);
            return;
          }
          navigate(`${ROUTES.TIMETABLE.EDIT}?id=${created.id}`);
        }}
      />

      {isLoggedIn && activeTimetable && (
        <>
          <Modal
            isOpen={isRenameModalOpen}
            onClose={() => setIsRenameModalOpen(false)}
            title="시간표 이름 변경"
            primaryButton={{
              text: "변경",
              variant: "brand",
              onClick: () => {
                if (!renameInputVal.trim()) return;
                updateNameMutation.mutate(
                  {
                    timeTableId: activeTimetable.id,
                    timeTableName: renameInputVal.trim(),
                  },
                  {
                    onSuccess: () => {
                      mixpanelTrack.timetableActionCompleted("이름 변경", {
                        semester: activeTimetable.semester,
                      });
                      setIsRenameModalOpen(false);
                    },
                    onError: (error: unknown) => {
                      void showAlert(getApiErrorMessage(error, "시간표 이름 변경에 실패했어요."));
                    },
                  },
                );
              },
              disabled: !renameInputVal.trim() || updateNameMutation.isPending,
            }}
            secondaryButton={{
              text: "취소",
              onClick: () => setIsRenameModalOpen(false),
            }}
          >
            <InputField
              label="시간표 이름"
              value={renameInputVal}
              onChange={setRenameInputVal}
              placeholder="시간표 이름을 입력하세요"
            />
          </Modal>

          <Modal
            isOpen={isDeleteModalOpen}
            onClose={() => setIsDeleteModalOpen(false)}
            title="시간표 삭제"
            description={`"${activeTimetable.name}" 시간표를 삭제하면\n복구할 수 없습니다. 삭제하시겠습니까?`}
            primaryButton={{
              text: "삭제",
              variant: "danger",
              onClick: () => {
                if (deleteMutation.isPending) return;
                deleteMutation.mutate(activeTimetable.id, {
                  onSuccess: () => {
                    mixpanelTrack.timetableActionCompleted("삭제", {
                      semester: activeTimetable.semester,
                      course_count: activeTimetable.events.length,
                    });
                    setIsDeleteModalOpen(false);
                  },
                  onError: (error: unknown) => {
                    void showAlert(getApiErrorMessage(error, "시간표 삭제에 실패했어요."));
                  },
                });
              },
            }}
            secondaryButton={{
              text: "취소",
              onClick: () => setIsDeleteModalOpen(false),
            }}
          />

          <Modal
            isOpen={deleteItemTarget !== null}
            onClose={() => setDeleteItemTarget(null)}
            title={deleteItemTarget?.isCustom ? "일정 삭제" : "강의 삭제"}
            description={`"${deleteItemTarget?.name ?? ""}" ${deleteItemTarget?.isCustom ? "일정을" : "강의를"} 시간표에서\n삭제하시겠습니까?`}
            primaryButton={{
              text: "삭제",
              variant: "danger",
              onClick: handleDeleteItemConfirm,
              disabled: deleteItemMutation.isPending,
            }}
            secondaryButton={{
              text: "취소",
              onClick: () => setDeleteItemTarget(null),
            }}
          />

          <TimetableThemeBottomSheet
            open={isThemeSheetOpen}
            onOpenChange={setIsThemeSheetOpen}
            timetableId={activeTimetable.id}
          />

          <TimetableMenuBottomSheet
            open={isMenuSheetOpen}
            onOpenChange={setIsMenuSheetOpen}
            items={timetableMenuItems}
          />
        </>
      )}

      <WorkspaceLayout>
        <TimetableMainColumn>
          {shouldShowNewSemesterBanner && latestOpenSemester && (
            <NewSemesterBanner role="region" aria-label="새 학기 안내">
              <NewSemesterBannerText>
                {latestOpenSemesterLabel} 시간표가 열렸어요
              </NewSemesterBannerText>
              <NewSemesterBannerActions>
                <NewSemesterCreateButton
                  type="button"
                  onClick={() => {
                    mixpanelTrack.timetableFeatureClicked(
                      "시간표 생성",
                      "신규 학기 안내 배너",
                    );
                    setCreateThenImport(false);
                    setCreateModalInitialSemester(latestOpenSemesterLabel);
                    setIsCreateModalOpen(true);
                  }}
                >
                  만들기
                </NewSemesterCreateButton>
                <NewSemesterDismissButton
                  type="button"
                  aria-label="새 학기 안내 닫기"
                  onClick={handleDismissNewSemesterBanner}
                >
                  ✕
                </NewSemesterDismissButton>
              </NewSemesterBannerActions>
            </NewSemesterBanner>
          )}

          {!isLoggedIn ? (
            <NoTimetableContainer $compact>
              <NoTimetableContent $compact>
                <EmptyTimetableIllust compact />
                <NoTimetableTextGroup>
                  <NoTimetableTitle>
                    로그인 후 시간표를 사용할 수 있어요
                  </NoTimetableTitle>
                  <NoTimetableDescription>
                    내 시간표 생성, 친구와 비교, 학점계산기는 로그인 후 이용할 수
                    있어요.
                  </NoTimetableDescription>
                </NoTimetableTextGroup>
              </NoTimetableContent>
              <CapsuleButton
                variant="primary"
                onClick={() => {
                  mixpanelTrack.timetableFeatureClicked("로그인 CTA", "시간표 홈");
                  navigate(ROUTES.LOGIN);
                }}
              >
                로그인하기
              </CapsuleButton>
            </NoTimetableContainer>
          ) : activeTimetable ? (
            <>
              {activeTimetable.events.length === 0 && (
                <ImageImportPrompt>
                  <ImageImportPromptText>
                    <strong>학교 포털에서 시간표를 가져올 수 있어요.</strong>
                    <span>수강신청 시간표와 성적 정보를 한 번에 등록해 보세요.</span>
                  </ImageImportPromptText>
                  <PortalImportButton
                    type="button"
                    onClick={() => {
                      mixpanelTrack.timetableFeatureClicked(
                        "포털에서 가져오기",
                        "빈 시간표 프롬프트",
                      );
                      navigate(
                        `${ROUTES.TIMETABLE.IMPORT_HUB}?id=${activeTimetable.id}`,
                      );
                    }}
                  >
                    <School size={16} />
                    포털에서 가져오기
                  </PortalImportButton>
                </ImageImportPrompt>
              )}
              <TimetableGrid
                events={activeTimetable.events}
                theme={activeTimetable.theme}
                onDelete={handleDeleteItemClick}
              />
            </>
          ) : (
            <NoTimetableContainer>
              <NoTimetableContent>
                <EmptyTimetableIllust />
                <NoTimetableTextGroup>
                  <NoTimetableTitle>등록된 시간표가 없어요</NoTimetableTitle>
                  <NoTimetableDescription>
                    {currentSemesterLabel} 시간표를 만들어볼까요?
                    <br />
                    포털에서 시간표와 성적을 한 번에 가져오거나, 캡처 이미지로 등록할 수 있어요.
                  </NoTimetableDescription>
                </NoTimetableTextGroup>
              </NoTimetableContent>
              <EmptyActionGroup>
                <PortalImportActionButton
                  variant="brand"
                  fullWidth
                  leftIcon={<School size={20} />}
                  onClick={() => {
                    mixpanelTrack.timetableFeatureClicked(
                      "시간표 및 성적 가져오기",
                      "등록된 시간표 없음",
                    );
                    navigate(ROUTES.TIMETABLE.IMPORT_HUB);
                  }}
                >
                  시간표 및 성적 가져오기
                </PortalImportActionButton>
                <EmptyActionButton
                  variant="primary"
                  fullWidth
                  onClick={() => {
                    mixpanelTrack.timetableFeatureClicked(
                      "시간표 생성",
                      "빈 시간표",
                    );
                    setCreateThenImport(false);
                    setIsCreateModalOpen(true);
                  }}
                >
                  직접 시간표 생성하기
                </EmptyActionButton>
                <ImageImportActionButton
                  variant="brand"
                  fullWidth
                  leftIcon={<Icon name="image-add" size={24} />}
                  onClick={() => {
                    mixpanelTrack.timetableFeatureClicked(
                      "이미지로 시간표 가져오기",
                      "빈 시간표",
                    );
                    setCreateThenImport(true);
                    setIsCreateModalOpen(true);
                  }}
                >
                  이미지로 시간표 가져오기
                </ImageImportActionButton>
              </EmptyActionGroup>
            </NoTimetableContainer>
          )}
        </TimetableMainColumn>

        <TimetableSideColumn>
          {(activeTimetable?.events.length ?? 0) > 0 && (
            <SemesterInfoLine>
              <ScoreArea>
                <div className="type1">
                  <span>전공 {majorCredits}</span>
                  <span>교양 {generalCredits}</span>
                  {otherCredits > 0 && <span>기타 {otherCredits}</span>}
                </div>
                <div className="type2">총 {totalCredits}학점</div>
              </ScoreArea>
            </SemesterInfoLine>
          )}

          <ButtonGroup>
            <ButtonRow>
              <MenuCard
                onClick={() => {
                  if (!isLoggedIn) {
                    handleLoginRequiredClick();
                    return;
                  }
                  mixpanelTrack.timetableFeatureClicked(
                    "친구 시간표 비교",
                    "시간표 홈",
                  );
                  navigate(ROUTES.FRIEND.LIST);
                }}
              >
                <MenuCardTitleRow>
                  <MenuCardTitle>친구</MenuCardTitle>
                  <IconSlot>
                    <UsersIcon />
                  </IconSlot>
                </MenuCardTitleRow>
                <MenuCardDescription>
                  친구와 공강 시간을 비교하고
                  <br />
                  일정을 맞춰 보세요.
                </MenuCardDescription>
              </MenuCard>

              <MenuCard onClick={handleGradeCalculatorClick}>
                <MenuCardTitleRow>
                  <MenuCardTitle>학점계산기</MenuCardTitle>
                  <IconSlot>
                    <CalculatorIcon />
                  </IconSlot>
                </MenuCardTitleRow>
                <MenuCardDescription>
                  예상 학점을 계산해 보고
                  <br />
                  졸업 요건도 확인해 보세요.
                </MenuCardDescription>
              </MenuCard>
            </ButtonRow>

            <ButtonRow>
              <MenuCard
                onClick={() => {
                  if (!isLoggedIn) {
                    handleLoginRequiredClick();
                    return;
                  }
                  mixpanelTrack.timetableFeatureClicked("강의평", "시간표 홈");
                  navigate(ROUTES.COURSE.HOME);
                }}
              >
                <MenuCardTitleRow>
                  <MenuCardTitle>강의평</MenuCardTitle>
                  <IconSlot>
                    <CourseReviewIcon />
                  </IconSlot>
                </MenuCardTitleRow>
                <MenuCardDescription>
                  과목별 평점과 선배들의
                  <br />
                  솔직한 후기를 찾아보세요.
                </MenuCardDescription>
              </MenuCard>

              <MenuCard onClick={handleSimulatorClick}>
                <MenuCardTitleRow>
                  <MenuCardTitle>모의 수강신청</MenuCardTitle>
                  <IconSlot>
                    <SimulatorIcon />
                  </IconSlot>
                </MenuCardTitleRow>
                <MenuCardDescription>
                  실전 수강신청 환경을
                  <br />
                  미리 체험해 보세요.
                </MenuCardDescription>
              </MenuCard>
            </ButtonRow>
          </ButtonGroup>

          {isLoggedIn && activeTimetable && (
            <TimetableAiEvaluationBubble
              timetableId={activeTimetable.id}
              timetableName={activeTimetable.name}
              hasEvents={timetableEvents.length > 0}
              eventsKey={timetableEvents}
            />
          )}
        </TimetableSideColumn>
      </WorkspaceLayout>

    </MobileTimeTablePageWrapper>
  );
};

export default MobileTimeTablePage;

const MobileTimeTablePageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  min-height: 100vh;
  padding: var(--header-height, 56px) ${MOBILE_PAGE_GUTTER}
    calc(var(--nav-height, 100px) + 40px);

  @media ${TABLET_MEDIA} {
    padding: calc(var(--header-height, 56px) + 8px) ${MAIN_PAGE_GUTTER} 48px;
  }
`;

const WorkspaceLayout = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  margin: 0 auto;

  @media ${TABLET_ONLY_MEDIA} {
    max-width: ${MAIN_TABLET_MAX_WIDTH};
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    max-width: ${MAIN_HUB_MAX_WIDTH};
    display: grid;
    grid-template-columns: minmax(0, 1fr) 336px;
    gap: 24px;
    align-items: start;
  }
`;

const TimetableMainColumn = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
`;

const TimetableSideColumn = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;

  @media ${WIDE_DESKTOP_MEDIA} {
    position: sticky;
    top: calc(var(--header-height, 56px) + 16px);
    gap: 16px;
  }
`;

const SemesterInfoLine = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: end;
  margin-top: 8px;
  padding: 0 8px;

  @media ${WIDE_DESKTOP_MEDIA} {
    margin-top: 0;
    justify-content: space-between;
    padding: 16px;
    border-radius: 20px;
    border: 1px solid var(--border-default);
    background: var(--bg-base);
  }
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

const HeaderTitleContainer = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
  cursor: pointer;
  height: 40px;
`;

const HeaderMainTitle = styled.span`
  font-family: Pretendard;
  font-weight: 700;
  font-size: 20px;
  line-height: 28px;
  letter-spacing: -0.2px;
  color: var(--text-secondary);
`;

const HeaderTermWrapper = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 2px;
  padding-bottom: 2px;
  margin-top: 6px;
`;

const HeaderTermText = styled.span`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-secondary);
  white-space: nowrap;
`;

const NoTimetableContainer = styled.div<{ $compact?: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-around;
  gap: 20px;
  width: 100%;
  height: 540px;
  border-radius: 20px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  box-sizing: border-box;
  padding: 24px 20px;

  ${({ $compact }) =>
    $compact &&
    css`
      height: auto;
      justify-content: center;
      padding: 28px 20px;

      @media ${TABLET_MEDIA} {
        height: 540px;
        justify-content: space-around;
        padding: 24px 20px;
      }
    `}
`;

const ImageImportPrompt = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 16px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-brand);
`;

const ImageImportPromptText = styled.div`
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
  color: var(--text-secondary);
  font-size: var(--body-2-font-size);
  line-height: var(--label-2-line-height);

  span {
    color: var(--text-tertiary);
    font-size: 13px;
    word-break: keep-all;
  }
`;

const PortalImportButton = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 0;
  border-radius: 10px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex: 0 0 auto;
  transition: all 0.15s ease;

  &:active {
    transform: scale(0.97);
  }
`;

const EmptyActionGroup = styled.div`
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: center;
  gap: 12px;
`;

/* 빈 시간표 CTA는 공용 CapsuleButton(20px)보다 작은 heading-2(16px SemiBold)를
   쓰고 좌우 패딩도 좁다. CapsuleButton의 기본값을 바꾸면 다른 화면까지 따라
   움직이므로 이 화면에서만 덮어쓴다. */
const EmptyActionButton = styled(CapsuleButton)`
  padding: 12px 20px;
  font-size: var(--heading-2-font-size);
  line-height: 1.4;
`;

const PortalImportActionButton = styled(EmptyActionButton)`
  background: var(--interactive-primary);
  color: var(--text-on-brand);
`;

/* 보조 CTA는 brand 팔레트(연한 파랑 배경 + 파란 글자)에 테두리를 더한 형태다.
   CapsuleButton의 brand variant에는 테두리가 없어 여기서만 얹는다. */
const ImageImportActionButton = styled(EmptyActionButton)`
  border-color: var(--border-brand-subtle);
`;

const NoTimetableContent = styled.div<{ $compact?: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;

  ${({ $compact }) =>
    $compact &&
    css`
      gap: 12px;

      @media ${TABLET_MEDIA} {
        gap: 16px;
      }
    `}

  > svg {
    width: 100px;
    height: 100px;
  }
`;

const NoTimetableTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
`;

const NoTimetableTitle = styled.h3`
  font-family: inherit;
  font-weight: var(--heading-1-font-weight);
  font-size: var(--heading-1-font-size);
  line-height: var(--heading-1-line-height);
  color: var(--text-secondary);
  margin: 0;
  text-align: center;
`;

const NoTimetableDescription = styled.p`
  font-family: inherit;
  font-weight: var(--body-2-font-weight);
  font-size: var(--body-2-font-size);
  line-height: var(--label-2-line-height);
  color: var(--text-secondary);
  margin: 0;
  text-align: center;
  word-break: keep-all;
`;

const ButtonGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  margin-top: 24px;

  @media ${TABLET_ONLY_MEDIA} {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    margin-top: 0;
  }
`;

const ButtonRow = styled.div`
  display: flex;
  flex-direction: row;
  gap: 8px;
  width: 100%;

  @media ${TABLET_ONLY_MEDIA} {
    display: contents;
  }
`;

const MenuCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1 0 0;
  min-width: 0;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
  box-sizing: border-box;

  &:hover {
    background-color: var(--bg-muted);
  }

  &:active {
    transform: scale(0.98);
  }
`;

const MenuCardTitleRow = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: flex-start;
  width: 100%;
`;

const MenuCardTitle = styled.span`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media ${TABLET_MEDIA} {
    font-size: 15px;
    line-height: 22px;
  }
`;

const IconSlot = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
`;

const MenuCardDescription = styled.p`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 12px;
  line-height: 16px;
  color: var(--text-secondary);
  margin: 0;
  width: 100%;
  word-break: keep-all;
`;

const NewSemesterBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
  padding: 12px 14px;
  margin-bottom: 12px;
  border-radius: 14px;
  background-color: var(--bg-base);
  border: 1px solid var(--border-default);
`;

const NewSemesterBannerText = styled.span`
  font-family: Pretendard;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-primary);
  min-width: 0;
  word-break: keep-all;
`;

const NewSemesterBannerActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const NewSemesterCreateButton = styled.button`
  border: none;
  border-radius: 10px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-family: Pretendard;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  padding: 6px 12px;
  cursor: pointer;

  &:active {
    transform: scale(0.97);
  }
`;

const NewSemesterDismissButton = styled.button`
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 14px;
  line-height: 1;
  padding: 4px;
  cursor: pointer;
`;
