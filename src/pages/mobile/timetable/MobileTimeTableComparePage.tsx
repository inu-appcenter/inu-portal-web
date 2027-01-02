import { useState, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueries } from "@tanstack/react-query";
import { useHeader } from "@/context/HeaderContext";
import { MOBILE_PAGE_GUTTER, TABLET_MEDIA } from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";
import { ROUTES } from "@/constants/routes";
import { getFriends } from "@/apis/friends";
import {
  getChatRoomPrimaryTimeTables,
  getChatRoomTimetableSemesterIds,
  getFriendPrimaryTimeTableDetail,
  getFriendTimetableSemesterIds,
} from "@/apis/timetables";
import { createPersonalChatRoom } from "@/apis/chat";
import BottomSheet from "@/components/common/BottomSheet";
import Modal from "@/components/common/Modal";
import { TimetableShareExtraData } from "@/types/chat";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { useTimeTableDetail, useTimeTables } from "@/hooks/useTimeTables";
import {
  mapDetailItemsToClassItems,
  calculateCommonFreeSlots,
} from "@/utils/timetable";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  ME_FRIEND_ID,
  buildShareModalDescription,
  buildTimetableNotices,
  evaluateFreeSlotComparison,
  getUnavailableReasonLabel,
  isAnySelectedTimetableLoading,
  isUnavailableFriendState,
  resolveFriendTimetableState,
  resolveMyTimetableState,
  type FriendTimetableState,
} from "@/utils/timetableCompare";
import type { TimeTableDetail, Term } from "@/types/timetables";
import { useSemesters } from "@/hooks/useSemesters";
import {
  formatSemester,
  formatSemesterShortLines,
  pickCurrentSemester,
} from "@/utils/semester";
import useUserStore from "@/stores/useUserStore";

// 공용 컴포넌트 임포트
import TabUpper from "@/components/common/TabUpper";
import DayChip from "@/components/common/DayChip";
import TimetableGrid, {
  ClassItem,
} from "@/components/mobile/timetable/TimetableGrid";

// 아이콘
import Icon from "@/components/common/Icon";

const DAYS_KOREAN = ["월요일", "화요일", "수요일", "목요일", "금요일"];

const isProtectedTimetable = (detail: TimeTableDetail) =>
  detail.items.some((item) => {
    const source = item.course ?? item.customSchedule;
    return item.id == null || source?.title == null;
  });

// 응답 유효성 방어 로직(#267). 서버의 "대표 시간표 자동 승격"이 아직 미완성이라
// (server #328), /friends/{id}/primary가 요청한 학기와 다른 학기의 시간표를
// 잘못 대표로 내려줄 가능성을 프론트에서 감지한다. 그대로 표시하면 "이 사람이
// 신청한 이번 학기 시간표"처럼 보이지만 실제로는 다른 학기 데이터라 완전히
// 틀린 정보를 신뢰도 있게 보여주는 셈이 된다 - 차라리 에러로 처리해 숨긴다.
const isSemesterMismatch = (
  detail: TimeTableDetail,
  requested: { year?: number; term?: Term } | null | undefined,
) =>
  requested?.year != null &&
  requested?.term != null &&
  (detail.year !== requested.year || detail.term !== requested.term);

const getErrorStatus = (error: unknown) =>
  (error as { response?: { status?: number } })?.response?.status;

const formatTime = (time: number) => {
  const totalMinutes = Math.round(time * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const hStr = h < 10 ? `0${h}` : `${h}`;
  const mStr = m < 10 ? `0${m}` : `${m}`;
  return `${hStr}:${mStr}`;
};

const formatDuration = (hours: number) => {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h > 0 && m > 0) return `${h}시간 ${m}분`;
  if (h > 0) return `${h}시간`;
  return `${m}분`;
};

export default function MobileTimeTableComparePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const friendIdsParam = searchParams.get("ids") || "";
  const memberIdsParam = searchParams.get("memberIds") || "";
  // 채팅방 내부의 "공강 맞추기" 버튼(#264)에서 진입한 경우에만 채워진다. 있으면
  // "공유"가 새 채팅방을 만드는 대신 이 방으로 바로 공유한다.
  const originRoomId = searchParams.get("roomId") || "";
  const { userInfo } = useUserStore();
  const { activeTimetableId, timetables } = useTimetableStore();

  const chipScrollRef = useRef<HTMLDivElement | null>(null);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  const myTimeTablesQuery = useTimeTables();
  const { semesters } = useSemesters();
  const nonUpcomingSemesters = useMemo(
    () => semesters.filter((semester) => semester.status !== "UPCOMING"),
    [semesters],
  );
  const defaultSemester = useMemo(
    () => pickCurrentSemester(nonUpcomingSemesters) ?? null,
    [nonUpcomingSemesters],
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState<number | null>(
    () => {
      const param = searchParams.get("semesterId");
      if (!param) return null;
      const parsed = Number(param);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    },
  );

  // 2. 친구 목록 로드
  const { data: friendsRes, isPending: isFriendsPending } = useQuery({
    queryKey: ["friends"],
    queryFn: getFriends,
  });

  const friendsMap = useMemo(() => {
    const list = friendsRes?.data || [];
    return list;
  }, [friendsRes]);

  const selectedFriendIds = useMemo(() => {
    if (memberIdsParam) {
      const memberIds = memberIdsParam.split(",").map(Number).filter(Boolean);
      return friendsMap
        .filter((friend) => memberIds.includes(friend.friendMemberId))
        .map((friend) => friend.friendId);
    }
    return friendIdsParam.split(",").map(Number).filter(Boolean);
  }, [friendIdsParam, memberIdsParam, friendsMap]);

  const targetFriendMemberIds = useMemo(() => {
    const hasSelectionParam = Boolean(friendIdsParam || memberIdsParam);
    const baseList = hasSelectionParam
      ? friendsMap.filter((friend) => selectedFriendIds.includes(friend.friendId))
      : friendsMap;
    return Array.from(
      new Set(
        baseList
          .map((friend) => friend.friendMemberId)
          .filter((id): id is number => Boolean(id)),
      ),
    );
  }, [friendIdsParam, memberIdsParam, friendsMap, selectedFriendIds]);

  const friendSemesterIdsQuery = useQuery({
    queryKey: originRoomId
      ? ["timetables", "chat-room-semesters", originRoomId]
      : ["timetables", "friend-semesters", targetFriendMemberIds],
    queryFn: () =>
      originRoomId
        ? getChatRoomTimetableSemesterIds(originRoomId)
        : getFriendTimetableSemesterIds(targetFriendMemberIds),
    enabled: originRoomId
      ? Boolean(originRoomId)
      : targetFriendMemberIds.length > 0,
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const myTimetableSemesterIdSet = useMemo(
    () => new Set(timetables.map((t) => t.semesterId)),
    [timetables],
  );

  const selectableSemesters = useMemo(() => {
    const friendSemesterIdSet = new Set(friendSemesterIdsQuery.data ?? []);
    const isSingleFriendQuery = !originRoomId && targetFriendMemberIds.length === 1;

    return nonUpcomingSemesters.filter((semester) => {
      if (semester.status === "OPEN" || semester.id === defaultSemester?.id) {
        return true;
      }
      if (friendSemesterIdsQuery.isSuccess) {
        if (isSingleFriendQuery) {
          return friendSemesterIdSet.has(semester.id);
        }
        return (
          friendSemesterIdSet.has(semester.id) ||
          myTimetableSemesterIdSet.has(semester.id)
        );
      }
      return myTimetableSemesterIdSet.has(semester.id);
    });
  }, [
    nonUpcomingSemesters,
    defaultSemester?.id,
    friendSemesterIdsQuery.isSuccess,
    friendSemesterIdsQuery.data,
    originRoomId,
    targetFriendMemberIds.length,
    myTimetableSemesterIdSet,
  ]);

  const targetSemester = useMemo(
    () =>
      selectableSemesters.find((s) => s.id === selectedSemesterId) ??
      defaultSemester,
    [selectableSemesters, selectedSemesterId, defaultSemester],
  );

  const chatRoomTimetablesQuery = useQuery({
    queryKey: [
      "timetables",
      "chat-room-primary",
      originRoomId,
      targetSemester?.year,
      targetSemester?.term,
    ],
    queryFn: () =>
      getChatRoomPrimaryTimeTables(
        originRoomId,
        targetSemester!.year,
        targetSemester!.term,
      ),
    enabled:
      Boolean(originRoomId) &&
      targetSemester?.year != null &&
      targetSemester?.term != null,
    retry: false,
  });

  const activeTimetable = useMemo(() => {
    if (!targetSemester) return null;
    const targetSemesterLabel = formatSemester(
      targetSemester.year,
      targetSemester.term,
    );
    const list = timetables.filter((t) => t.semester === targetSemesterLabel);
    if (list.length === 0) return null;
    return (
      list.find((t) => t.id === activeTimetableId) ||
      list.find((t) => t.isRepresentative) ||
      list[0]
    );
  }, [timetables, activeTimetableId, targetSemester]);

  const myTimeTableDetailQuery = useTimeTableDetail(activeTimetable?.id);

  const myClasses = useMemo(
    () =>
      (activeTimetable?.events ?? []).map((item) => ({
        ...item,
        color: item.color,
      })),
    [activeTimetable?.events],
  );

  const myTimetableState = useMemo(
    () =>
      resolveMyTimetableState({
        isListPending: myTimeTablesQuery.isPending,
        hasCachedList: timetables.length > 0,
        hasActiveTimetable: activeTimetable != null,
        isDetailPending: activeTimetable != null && myTimeTableDetailQuery.isPending,
        courseCount: myClasses.length,
      }),
    [
      myTimeTablesQuery.isPending,
      timetables.length,
      activeTimetable,
      myTimeTableDetailQuery.isPending,
      myClasses.length,
    ],
  );

  const queriedFriends = useMemo(() => {
    if (originRoomId) {
      return (chatRoomTimetablesQuery.data ?? [])
        .filter((member) => member.memberId !== userInfo.id)
        .map((member) => ({
          friendId: member.memberId,
          friendMemberId: member.memberId,
          nickname: member.nickname,
          friendAlias: undefined,
        }));
    }
    if (!friendIdsParam && !memberIdsParam) return friendsMap;
    return friendsMap.filter((friend) =>
      selectedFriendIds.includes(friend.friendId),
    );
  }, [originRoomId, chatRoomTimetablesQuery.data, userInfo.id, friendsMap, friendIdsParam, memberIdsParam, selectedFriendIds]);

  const friendTimetableQueries = useQueries({
    queries: queriedFriends.map((friend) => {
      const friendMemberId = friend.friendMemberId ?? friend.friendId;
      return {
        queryKey: [
          "timetables",
          "friend-primary",
          friendMemberId,
          targetSemester?.year,
          targetSemester?.term,
        ],
        queryFn: () =>
          getFriendPrimaryTimeTableDetail(
            friendMemberId,
            targetSemester!.year,
            targetSemester!.term,
          ),
        enabled:
          !originRoomId &&
          Boolean(friendMemberId) &&
          targetSemester?.year != null &&
          targetSemester?.term != null,
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 30,
        retry: false,
      };
    }),
  });

  const friendTimetablesByFriendId = useMemo(() => {
    const entries = queriedFriends.map((friend, index) => {
      const detail = originRoomId
        ? chatRoomTimetablesQuery.data?.find((member) => member.memberId === friend.friendMemberId)?.timeTable
        : friendTimetableQueries[index]?.data;
      // 학기가 어긋나거나 수업이 0개인 응답은 그리드에도 올리지 않는다.
      const classes =
        detail &&
        !isSemesterMismatch(detail, targetSemester) &&
        detail.items.length > 0
          ? mapDetailItemsToClassItems(detail.items)
          : [];
      return [friend.friendId, classes] as const;
    });

    return new Map(entries);
  }, [queriedFriends, friendTimetableQueries, chatRoomTimetablesQuery.data, originRoomId, targetSemester]);

  const friendTimetableStatesByFriendId = useMemo(() => {
    const entries = queriedFriends.map((friend, index) => {
      const query = friendTimetableQueries[index];
      const chatMember = chatRoomTimetablesQuery.data?.find(
        (member) => member.memberId === friend.friendMemberId,
      );
      const detail = originRoomId ? chatMember?.timeTable : query?.data;
      const semesterMismatch = Boolean(
        detail && isSemesterMismatch(detail, targetSemester),
      );
      if (semesterMismatch && detail) {
        console.warn(
          "친구 대표 시간표 응답이 요청한 학기와 다릅니다(server #328 관련 방어 로직, #267):",
          {
            friendId: friend.friendId,
            requested: targetSemester,
            received: { year: detail.year, term: detail.term },
          },
        );
      }
      const state: FriendTimetableState = resolveFriendTimetableState({
        isChatRoomMode: Boolean(originRoomId),
        isChatRoomPending: chatRoomTimetablesQuery.isPending,
        chatMemberVisibility: chatMember?.visibility ?? null,
        isQueryPending: Boolean(query?.isPending),
        hasDetail: Boolean(detail),
        itemCount: detail?.items.length ?? 0,
        isSemesterMismatch: semesterMismatch,
        isProtected: detail ? isProtectedTimetable(detail) : false,
        errorStatus: getErrorStatus(query?.error),
      });

      return [friend.friendId, state] as const;
    });

    return new Map(entries);
  }, [queriedFriends, friendTimetableQueries, chatRoomTimetablesQuery.data, chatRoomTimetablesQuery.isPending, originRoomId, targetSemester]);

  const activeFriends = useMemo(() => {
    if (originRoomId) {
      return [
        { friendId: 99999, nickname: "나", friendAlias: "나" },
        ...queriedFriends,
      ];
    }
    // 쿼리로 들어온 ID에 매칭되는 친구 필터링
    const filtered = friendsMap.filter((f) =>
      selectedFriendIds.includes(f.friendId),
    );
    const hasSelectionParam = Boolean(friendIdsParam || memberIdsParam);
    const baseList = hasSelectionParam ? filtered : friendsMap;
    // 맨 앞에 "나" 객체 추가
    return [
      { friendId: 99999, nickname: "나", friendAlias: "나" },
      ...baseList,
    ];
  }, [originRoomId, queriedFriends, friendsMap, selectedFriendIds, friendIdsParam, memberIdsParam]);

  const comparisonIds = useMemo(
    () => originRoomId ? queriedFriends.map((friend) => friend.friendId) : selectedFriendIds,
    [originRoomId, queriedFriends, selectedFriendIds],
  );

  useLayoutEffect(() => {
    const element = chipScrollRef.current;
    if (!element) return;

    const updateOverflow = () => {
      const { scrollWidth, clientWidth } = element;
      const isOverflowing = scrollWidth > clientWidth + 1;
      setHasHorizontalOverflow(isOverflowing);
    };

    const handle = requestAnimationFrame(updateOverflow);

    const observer = new ResizeObserver(() => {
      updateOverflow();
    });

    observer.observe(element);
    window.addEventListener("resize", updateOverflow);

    return () => {
      cancelAnimationFrame(handle);
      observer.disconnect();
      window.removeEventListener("resize", updateOverflow);
    };
  }, [activeFriends]);

  // 3. 페이지 탭 상태 정의 (URL 쿼리 파라미터 연동)
  const activeTabUpper =
    (searchParams.get("tab") as "compare" | "free") || "compare";

  const isSingleFriendMode = useMemo(() => {
    return comparisonIds.length === 1;
  }, [comparisonIds]);

  // 다중 선택된 친구 ID 목록 상태 (초기값으로 비교 탭은 "나"만 지정, 공강 탭이면 전체 지정)
  const [selectedFriendIdsState, setSelectedFriendIdsState] = useState<
    number[]
  >(() => {
    const currentTab = searchParams.get("tab") || "compare";
    if (currentTab === "free") {
      return [ME_FRIEND_ID, ...comparisonIds];
    }
    if (isSingleFriendMode && comparisonIds[0] != null) {
      return [comparisonIds[0]];
    }
    return [ME_FRIEND_ID];
  });

  // 공강 시간 선택 상태 (시간표에 하이라이트 표시용)
  const [highlightedSlot, setHighlightedSlot] = useState<{
    day: number;
    startTime: number;
    endTime: number;
  } | null>(null);

  // subHeader 정의 (대분류 탭을 고정 헤더 영역으로 이동)
  const subHeader = useMemo(
    () => (
      <TabUpper
        tabs={[
          { id: "compare", label: "겹쳐보기" },
          { id: "free", label: "공강" },
        ]}
        activeTabId={activeTabUpper}
        onChange={(id) => {
          mixpanelTrack.timetableCompareAction("탭 전환", {
            to_tab: id,
            friend_count: comparisonIds.length,
          });
          const newParams = new URLSearchParams(searchParams);
          newParams.set("tab", id);
          setSearchParams(newParams, { replace: true });

          if (id === "free") {
            setSelectedFriendIdsState([ME_FRIEND_ID, ...comparisonIds]);
          } else if (id === "compare") {
            if (comparisonIds.length === 1) {
              setSelectedFriendIdsState([comparisonIds[0]]);
            } else {
              setSelectedFriendIdsState([ME_FRIEND_ID]);
            }
          }
        }}
      />
    ),
    [activeTabUpper, comparisonIds, searchParams, setSearchParams],
  );

  // 학기 선택은 네이티브 select를 투명하게 덮어 OS 기본 피커를 쓴다.
  // 겹쳐보기와 공강 두 탭 모두 우상단 헤더에 통일해 배치한다.
  const semesterSelect = useMemo(() => {
    if (selectableSemesters.length <= 1 || !targetSemester) return null;
    return (
      <SemesterSelect
        aria-label="비교할 학기 선택"
        value={targetSemester.id}
        onChange={(e) => {
          const nextId = Number(e.target.value);
          setSelectedSemesterId(Number.isFinite(nextId) ? nextId : null);
          setHighlightedSlot(null);
        }}
      >
        {selectableSemesters.map((semester) => (
          <option key={semester.id} value={semester.id}>
            {formatSemester(semester.year, semester.term)}
          </option>
        ))}
      </SemesterSelect>
    );
  }, [selectableSemesters, targetSemester]);

  const headerRight = useMemo(() => {
    if (!targetSemester) {
      return undefined;
    }
    const label = formatSemesterShortLines(
      targetSemester.year,
      targetSemester.term,
    ).join(" ");
    if (!semesterSelect) {
      return (
        <SemesterStaticWrap aria-label={`현재 학기 ${formatSemester(targetSemester.year, targetSemester.term)}`}>
          <SemesterLabel>{label}</SemesterLabel>
        </SemesterStaticWrap>
      );
    }
    return (
      <SemesterSelectWrap>
        <SemesterLabel aria-hidden="true">{label}</SemesterLabel>
        <Icon name="chevron-down" size={16} color="var(--text-secondary)" />
        {semesterSelect}
      </SemesterSelectWrap>
    );
  }, [semesterSelect, targetSemester]);

  // 1. 헤더 설정
  useHeader({
    title: isSingleFriendMode ? "친구 시간표" : "친구와 시간표 비교",
    hasback: true,
    rightArea: headerRight,
    rightAreaNotCircle: true,
    subHeader,
    floatingSubHeader: false,
  });

  // URL 또는 단체톡 참여자 목록이 변경되면 선택 상태를 동기화
  const syncKey = `${activeTabUpper}:${comparisonIds.join(",")}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    if (activeTabUpper === "free") {
      setSelectedFriendIdsState([ME_FRIEND_ID, ...comparisonIds]);
    } else if (comparisonIds.length === 1 && comparisonIds[0] != null) {
      setSelectedFriendIdsState([comparisonIds[0]]);
    } else {
      setSelectedFriendIdsState([ME_FRIEND_ID]); // 비교 탭에서는 "나"만 선택된 상태로 리셋
    }
  }

  const handleFriendChipClick = (friendId: number) => {
    mixpanelTrack.timetableCompareAction("친구 선택", {
      selection_type:
        friendId === -1 ? "전체" : friendId === 99999 ? "나" : "친구",
      tab_name: activeTabUpper,
    });
    if (friendId === -1) {
      // 모두 버튼 클릭
      const isAllSelected =
        selectedFriendIdsState.length === activeFriends.length;
      if (isAllSelected) {
        if (isSingleFriendMode && comparisonIds[0] != null) {
          setSelectedFriendIdsState([comparisonIds[0]]);
        } else {
          setSelectedFriendIdsState([ME_FRIEND_ID]); // 나만 선택
        }
      } else {
        setSelectedFriendIdsState(activeFriends.map((f) => f.friendId)); // 모두 선택
      }
      return;
    }

    if (
      !isSingleFriendMode &&
      activeTabUpper === "compare" &&
      friendId === 99999
    )
      return; // 비교 탭에서만 "나" 고정 (선택 해제 불가)
    setSelectedFriendIdsState((prev) => {
      if (prev.includes(friendId)) {
        return prev.filter((id) => id !== friendId);
      }
      return [...prev, friendId];
    });
  };

  // 친구의 시간표를 조회/할당하는 헬퍼 함수
  const getFriendTimetable = useMemo(() => {
    return (friend: {
      friendId: number;
      nickname: string;
      friendAlias?: string;
    }): ClassItem[] => {
      return friendTimetablesByFriendId.get(friend.friendId) ?? [];
    };
  }, [friendTimetablesByFriendId]);

  const handleSlotClick = (slot: {
    day: number;
    startTime: number;
    endTime: number;
  }) => {
    mixpanelTrack.timetableCompareAction("공강 선택", {
      day: slot.day,
      duration: slot.endTime - slot.startTime,
      selected_friend_count: selectedFriendIdsState.filter((id) => id !== 99999)
        .length,
    });
    setHighlightedSlot((prev) => {
      if (
        prev &&
        prev.day === slot.day &&
        prev.startTime === slot.startTime &&
        prev.endTime === slot.endTime
      ) {
        return null;
      }
      return slot;
    });
  };

  // 바텀시트 snap 높이 상태
  const [snap, setSnap] = useState<string | number | null>(0.45);

  // 선택된 시간(공강)이 바텀시트에 의해 가려지는 경우 스크롤 처리
  useEffect(() => {
    if (!highlightedSlot) return;

    const timer = setTimeout(() => {
      const element = document.getElementById("timetable-highlighted-block");
      if (!element) return;

      const rect = element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const headerHeight = 130; // 헤더 및 탭 영역 높이 추정치
      const bottomSheetHeight =
        typeof snap === "number"
          ? snap * viewportHeight
          : 0.45 * viewportHeight;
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
  }, [highlightedSlot, snap]);

  const touchGestureRef = useRef({
    startY: 0,
    lastY: 0,
    startAtTop: false,
    startAtBottom: false,
    isEdgeSwipe: false,
  });

  const snapPoints = [0.12, 0.45, 0.85] as const;

  const getSnapIndex = () => {
    const currentSnap = typeof snap === "number" ? snap : 0.45;
    const currentIndex = snapPoints.findIndex((point) => point === currentSnap);
    return currentIndex === -1 ? 1 : currentIndex;
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const listElement = event.currentTarget;
    const touchY = event.touches[0]?.clientY ?? 0;
    const maxScrollTop = Math.max(
      listElement.scrollHeight - listElement.clientHeight,
      0,
    );

    touchGestureRef.current = {
      startY: touchY,
      lastY: touchY,
      startAtTop: listElement.scrollTop <= 1,
      startAtBottom: listElement.scrollTop >= maxScrollTop - 1,
      isEdgeSwipe: false,
    };
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    const touchY = event.touches[0]?.clientY ?? touchGestureRef.current.lastY;
    const deltaY = touchY - touchGestureRef.current.startY;

    touchGestureRef.current.lastY = touchY;

    const isDraggingDown = deltaY > 0;
    const canResizeDrawer =
      (isDraggingDown && touchGestureRef.current.startAtTop) ||
      (!isDraggingDown && touchGestureRef.current.startAtBottom);

    if (!canResizeDrawer || deltaY === 0) {
      touchGestureRef.current.isEdgeSwipe = false;
      return;
    }

    if (event.cancelable) {
      event.preventDefault();
    }
    touchGestureRef.current.isEdgeSwipe = true;
  };

  const handleTouchEnd = () => {
    const { isEdgeSwipe, startY, lastY } = touchGestureRef.current;

    if (!isEdgeSwipe) {
      return;
    }

    const deltaY = lastY - startY;

    if (Math.abs(deltaY) < 48) {
      return;
    }

    const currentIndex = getSnapIndex();
    const nextIndex =
      deltaY < 0
        ? Math.min(currentIndex + 1, snapPoints.length - 1)
        : Math.max(currentIndex - 1, 0);

    if (nextIndex !== currentIndex) {
      setSnap(snapPoints[nextIndex]);
    }
  };

  // 선택한 인원(나 + 친구/채팅방 참여자) 중 아직 시간표를 받는 중인 사람이 있으면 계산을 보류한다.
  const isSelectedTimetableLoading = useMemo(
    () =>
      isAnySelectedTimetableLoading({
        selectedIds: selectedFriendIdsState,
        myState: myTimetableState,
        friendStates: friendTimetableStatesByFriendId,
        isFriendListPending: !originRoomId && isFriendsPending,
        isChatRoomPending: Boolean(originRoomId) && chatRoomTimetablesQuery.isPending,
      }),
    [
      selectedFriendIdsState,
      myTimetableState,
      friendTimetableStatesByFriendId,
      originRoomId,
      isFriendsPending,
      chatRoomTimetablesQuery.isPending,
    ],
  );

  const isFreeTab = activeTabUpper === "free";
  const selectedFriendStates = useMemo(
    () =>
      selectedFriendIdsState
        .filter((id) => id !== ME_FRIEND_ID)
        .map((id) => ({
          id,
          name:
            queriedFriends.find((friend) => friend.friendId === id)?.friendAlias ||
            queriedFriends.find((friend) => friend.friendId === id)?.nickname ||
            "친구",
          state: friendTimetableStatesByFriendId.get(id) ?? "LOADING",
        })),
    [selectedFriendIdsState, queriedFriends, friendTimetableStatesByFriendId],
  );

  const freeComparison = useMemo(
    () =>
      evaluateFreeSlotComparison({
        isSingleFriendMode,
        selectedIds: selectedFriendIdsState,
        myState: myTimetableState,
        selectedFriends: selectedFriendStates,
        isLoading: isSelectedTimetableLoading,
      }),
    [
      isSingleFriendMode,
      selectedFriendIdsState,
      myTimetableState,
      selectedFriendStates,
      isSelectedTimetableLoading,
    ],
  );

  // 공동 공강 목록 계산 (유효한 시간표를 가진 인원만 포함 — 없는/빈 시간표는 절대 []로 넣지 않음)
  const freeSlotsList = useMemo(() => {
    if (!freeComparison.canCalculate) {
      return [];
    }

    const busyByPerson: { day: number; startTime: number; endTime: number }[][] = [];

    if (freeComparison.eligibleIds.includes(ME_FRIEND_ID)) {
      busyByPerson.push(myClasses);
    }

    freeComparison.eligibleIds
      .filter((id) => id !== ME_FRIEND_ID)
      .forEach((friendId) => {
        const friend = queriedFriends.find((f) => f.friendId === friendId);
        if (friend) {
          busyByPerson.push(getFriendTimetable(friend));
        }
      });

    if (busyByPerson.length === 0) {
      return [];
    }

    return calculateCommonFreeSlots(busyByPerson);
  }, [
    freeComparison,
    queriedFriends,
    getFriendTimetable,
    myClasses,
  ]);

  // 만나기 좋은 시간: 1시간 초과인 경우 (긴 시간 순으로 정렬)
  const goodMeetingTimes = useMemo(() => {
    return freeSlotsList
      .filter((s) => s.duration > 1.0)
      .sort((a, b) => b.duration - a.duration);
  }, [freeSlotsList]);

  // 짧은 공강: 1시간 이하인 경우 (30분 이상)
  const shortFreeTimes = useMemo(() => {
    return freeSlotsList.filter((s) => s.duration <= 1.0);
  }, [freeSlotsList]);

  // "공강" 보기 시간표 생성 헬퍼
  const freeViewClasses = useMemo(() => {
    return freeSlotsList.map((slot, index) => ({
      id: 20000 + index,
      name: "",
      room: "",
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
      color: "var(--feature-timetable-available)",
    }));
  }, [freeSlotsList]);

  // 현재 탭 선택에 맞는 시간표 이벤트 결정
  const activeEvents = useMemo(() => {
    if (activeTabUpper === "free") {
      return freeViewClasses;
    }
    // activeTabUpper === "compare" 일 때: 내 시간표 + 선택된 친구들의 시간표를 겹쳐서 노출
    const isMultiCompare = selectedFriendIdsState.length >= 2;
    const fixedColor = "rgba(255, 212, 59, 0.20)";

    const result: ClassItem[] = [];
    if (selectedFriendIdsState.includes(99999)) {
      result.push(
        ...myClasses.map((c) => ({
          ...c,
          color: isMultiCompare ? fixedColor : c.color,
          ownerName: "내 시간표",
        })),
      );
    }
    selectedFriendIdsState.forEach((friendId) => {
      const friend = queriedFriends.find((f) => f.friendId === friendId);
      if (friend) {
        const classes = getFriendTimetable(friend);
        result.push(
          ...classes.map((c) => ({
            ...c,
            color: isMultiCompare ? fixedColor : c.color,
            ownerName: (friend.friendAlias || friend.nickname) + "의 시간표",
            isFriendOwned: true,
          })),
        );
      }
    });
    return result;
  }, [
    activeTabUpper,
    selectedFriendIdsState,
    queriedFriends,
    getFriendTimetable,
    freeViewClasses,
    myClasses,
  ]);

  const selectedMe = selectedFriendIdsState.includes(ME_FRIEND_ID);

  const timetableNotices = useMemo(
    () =>
      buildTimetableNotices({
        selectedMe,
        myState: myTimetableState,
        selectedFriends: selectedFriendStates,
        isFreeTab,
      }),
    [selectedMe, myTimetableState, selectedFriendStates, isFreeTab],
  );

  const isSingleCompareBlocked =
    !isFreeTab &&
    isSingleFriendMode &&
    ((selectedFriendStates.length > 0 &&
      selectedFriendStates.every(({ state }) =>
        ["LOADING", "PRIVATE", "NOT_FOUND", "EMPTY_COURSES", "ERROR"].includes(
          state,
        ),
      )) ||
      (selectedFriendStates.length === 0 &&
        selectedMe &&
        ["LOADING", "NOT_FOUND", "EMPTY_COURSES"].includes(myTimetableState)));

  const shouldHideGrid = isFreeTab
    ? !freeComparison.canCalculate
    : isSingleCompareBlocked;

  const isFreeSheetOpen = isFreeTab && freeComparison.canCalculate;

  const canShare =
    freeComparison.canCalculate &&
    freeSlotsList.length > 0 &&
    !isSelectedTimetableLoading;

  const semesterDisplayName = targetSemester
    ? formatSemester(targetSemester.year, targetSemester.term)
    : "해당 학기";

  const canSwitchSemester = selectableSemesters.length > 1;

  const freeBlockContent = useMemo(() => {
    if (!isFreeTab || freeComparison.canCalculate) return null;

    switch (freeComparison.blockReason) {
      case "LOADING":
        return {
          title: "시간표를 불러오고 있어요",
          description: "잠시만 기다려 주세요.",
          actionLabel: null,
          onAction: null,
        };
      case "NO_SELECTION":
        return {
          title: "비교할 대상을 선택해 주세요",
          description: "상단 칩에서 공강을 맞춰볼 사람을 고르면 겹치는 시간을 계산해요.",
          actionLabel: null,
          onAction: null,
        };
      case "MY_TIMETABLE_MISSING":
        return {
          title: `${semesterDisplayName} 내 시간표가 없어요`,
          description: canSwitchSemester
            ? "시간표를 만들거나 우상단에서 다른 학기를 선택해 주세요."
            : "내 시간표를 만들면 친구와 겹치는 공강을 바로 확인할 수 있어요.",
          actionLabel: "내 시간표 만들기",
          onAction: () => navigate(ROUTES.TIMETABLE.ROOT),
        };
      case "MY_TIMETABLE_EMPTY":
        return {
          title: "내 시간표에 등록된 수업이 없어요",
          description: "수업을 추가해야 정확한 공강 시간을 계산할 수 있어요.",
          actionLabel: "강의 추가하기",
          onAction: () => navigate(ROUTES.TIMETABLE.ROOT),
        };
      case "SINGLE_FRIEND_UNAVAILABLE": {
        const target = selectedFriendStates[0];
        const targetName = target?.name ?? "친구";
        let title = `${targetName}님의 시간표를 불러오지 못했어요`;
        if (target?.state === "PRIVATE") {
          title = `${targetName}님의 시간표는 비공개예요`;
        } else if (target?.state === "NOT_FOUND") {
          title = `${targetName}님의 ${semesterDisplayName} 대표 시간표가 없어요`;
        } else if (target?.state === "EMPTY_COURSES") {
          title = `${targetName}님의 시간표에 등록된 수업이 없어요`;
        }
        return {
          title,
          description: canSwitchSemester
            ? "우상단에서 다른 학기를 선택하거나 다른 친구와 비교해 보세요."
            : "다른 친구를 선택하면 겹치는 공강을 확인할 수 있어요.",
          actionLabel: originRoomId ? null : "다른 친구 선택하기",
          onAction: originRoomId
            ? null
            : () => navigate(ROUTES.FRIEND.LIST),
        };
      }
      case "NO_VALID_FRIENDS": {
        const excludedSummary = freeComparison.excludedParticipants
          .map((item) => `${item.name}(${getUnavailableReasonLabel(item.reason)})`)
          .join(", ");
        return {
          title: "비교할 수 있는 친구 시간표가 없어요",
          description: excludedSummary
            ? `${excludedSummary}. ${canSwitchSemester ? "우상단에서 다른 학기를 선택해 보세요." : "다른 친구를 선택해 보세요."}`
            : "시간표가 공개된 친구를 선택해 주세요.",
          actionLabel: originRoomId ? null : "다른 친구 선택하기",
          onAction: originRoomId
            ? null
            : () => navigate(ROUTES.FRIEND.LIST),
        };
      }
      default:
        return null;
    }
  }, [
    isFreeTab,
    freeComparison,
    semesterDisplayName,
    canSwitchSemester,
    selectedFriendStates,
    originRoomId,
    navigate,
  ]);

  const excludedSummaryText = useMemo(() => {
    if (!freeComparison.canCalculate || freeComparison.excludedParticipants.length === 0) {
      return null;
    }
    const excludedNames = freeComparison.excludedParticipants
      .map((item) => `${item.name}(${getUnavailableReasonLabel(item.reason)})`)
      .join(", ");
    return `${excludedNames} 제외 · ${freeComparison.eligibleIds.length}명 기준`;
  }, [freeComparison]);

  // --- Mixpanel: 비교 시작·완료, 친구 시간표 조회 ---
  const compareEntry = originRoomId ? "채팅방" : "친구";
  const isCompareTargetReady = originRoomId
    ? !chatRoomTimetablesQuery.isPending
    : memberIdsParam
      ? friendsRes != null
      : true;
  const compareStartedRef = useRef(false);
  useEffect(() => {
    if (compareStartedRef.current || !isCompareTargetReady) return;
    compareStartedRef.current = true;
    mixpanelTrack.timetableCompareStarted({
      tab: activeTabUpper,
      entry: compareEntry,
      friendCount: comparisonIds.length,
    });
  }, [isCompareTargetReady, activeTabUpper, compareEntry, comparisonIds.length]);

  // 결과가 실제로 그려진 시점(선택한 친구 시간표 로딩 종료) — 화면 방문당 탭별 1회
  const compareCompletedTabsRef = useRef(new Set<string>());
  useEffect(() => {
    if (selectedFriendStates.length === 0) return;
    if (selectedFriendStates.some(({ state }) => state === "LOADING")) return;
    if (compareCompletedTabsRef.current.has(activeTabUpper)) return;
    compareCompletedTabsRef.current.add(activeTabUpper);
    const visibleFriendCount = selectedFriendStates.filter(({ state }) =>
      state === "PUBLIC" || state === "PROTECTED",
    ).length;
    mixpanelTrack.timetableCompareCompleted({
      tab: activeTabUpper,
      entry: compareEntry,
      friendCount: selectedFriendStates.length,
      visibleFriendCount,
      unavailableFriendCount: selectedFriendStates.length - visibleFriendCount,
      freeSlotCount: activeTabUpper === "free" ? freeSlotsList.length : undefined,
    });
  }, [selectedFriendStates, activeTabUpper, compareEntry, freeSlotsList.length]);

  // 비교 탭 그리드에 친구 시간표가 올라간 시점 — 화면 방문당 친구별 1회
  const viewedFriendIdsRef = useRef(new Set<number>());
  useEffect(() => {
    if (isFreeTab || shouldHideGrid) return;
    selectedFriendStates.forEach(({ id, state }) => {
      if (state !== "PUBLIC" && state !== "PROTECTED") return;
      if (viewedFriendIdsRef.current.has(id)) return;
      viewedFriendIdsRef.current.add(id);
      mixpanelTrack.friendTimetableViewed({
        friendId: id,
        visibility: state,
        entry: compareEntry,
      });
    });
  }, [selectedFriendStates, isFreeTab, shouldHideGrid, compareEntry]);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const confirmModalDescription = useMemo(() => {
    let targetIds = selectedFriendIdsState.filter((id) => id !== ME_FRIEND_ID);
    if (targetIds.length === 0) {
      const param = originRoomId
        ? searchParams.get("memberIds")
        : searchParams.get("ids");
      if (param) {
        targetIds = param
          .split(",")
          .map(Number)
          .filter((id) => Boolean(id) && id !== ME_FRIEND_ID);
      }
    }

    return buildShareModalDescription({
      originRoomId,
      targetIds,
      queriedFriends,
      friendsMap,
    });
  }, [selectedFriendIdsState, searchParams, originRoomId, queriedFriends, friendsMap]);

  const buildTimetableSharePayload = (
    targetFriendIds: number[],
  ): TimetableShareExtraData => {
    const eligibleSet = new Set(freeComparison.eligibleIds);
    const eligibleFriendIds = targetFriendIds.filter((id) =>
      eligibleSet.has(id),
    );
    const includeMe = eligibleSet.has(ME_FRIEND_ID);
    const shareSlots = (
      goodMeetingTimes.length > 0 ? goodMeetingTimes : shortFreeTimes
    ).slice(0, 3);
    const participantCount = freeComparison.eligibleIds.length;

    return {
      title: "시간표 겹쳐보기 & 공강 공유",
      friendIds: originRoomId ? [] : eligibleFriendIds,
      memberIds: [
        ...(includeMe ? [userInfo.id] : []),
        ...eligibleFriendIds
          .map((friendId) =>
            originRoomId
              ? friendId
              : friendsMap.find((friend) => friend.friendId === friendId)
                  ?.friendMemberId,
          )
          .filter((memberId): memberId is number => memberId != null),
      ].filter(
        (memberId, index, ids) =>
          memberId > 0 && ids.indexOf(memberId) === index,
      ),
      semesterId: targetSemester?.id,
      topFreeTimes: shareSlots.map((slot) => ({
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        duration: slot.duration,
        count: participantCount,
      })),
    };
  };

  const shareMutation = useMutation({
    mutationFn: async (targetFriendIds: number[]) =>
      createPersonalChatRoom(targetFriendIds),
    onSuccess: (res, variables: number[]) => {
      setIsConfirmModalOpen(false);
      mixpanelTrack.timetableCompareAction("공유", {
        friend_count: variables.length,
        free_slot_count: goodMeetingTimes.length,
      });
      const responseRecord = res as {
        data?: { id?: number; roomId?: number };
        id?: number;
        roomId?: number;
      };
      const roomData = responseRecord.data ?? responseRecord;
      const roomId = roomData.id ?? roomData.roomId;
      if (roomId) {
        const payload = buildTimetableSharePayload(variables);
        const payloadStr = encodeURIComponent(JSON.stringify(payload));
        navigate(`${ROUTES.CHAT.ROOT}/${roomId}?sharePayload=${payloadStr}`);
      }
    },
    onError: (error: unknown) => {
      const msg = (
        error as { response?: { data?: { msg?: string } } }
      )?.response?.data?.msg;
      void showAlert(msg || "채팅방 생성/이동에 실패했어요.");
    },
  });

  const resolveShareTargetIds = () => {
    let targetIds = selectedFriendIdsState.filter((id) => id !== ME_FRIEND_ID);
    if (targetIds.length === 0) {
      const param = originRoomId
        ? searchParams.get("memberIds")
        : searchParams.get("ids");
      if (param) {
        targetIds = param
          .split(",")
          .map(Number)
          .filter((id) => Boolean(id) && id !== ME_FRIEND_ID);
      }
    }
    if (targetIds.length === 0 && originRoomId) {
      targetIds = queriedFriends.map((friend) => friend.friendId);
    }
    return targetIds;
  };

  const handleShareButtonClick = () => {
    if (!canShare) {
      return;
    }
    const targetIds = resolveShareTargetIds();

    if (targetIds.length === 0) {
      void showAlert("공유할 친구가 선택되지 않았어요.");
      return;
    }

    setIsConfirmModalOpen(true);
  };

  const handleExecuteShare = () => {
    const targetIds = resolveShareTargetIds();

    // 채팅방 "공강 맞추기" 버튼으로 들어온 경우, 새 채팅방을 만들지 않고 원래
    // 있던 그 방으로 바로 공유한다(#264 목표 상태의 마지막 항목).
    if (originRoomId) {
      setIsConfirmModalOpen(false);
      mixpanelTrack.timetableCompareAction("공유", {
        friend_count: targetIds.length,
        free_slot_count: goodMeetingTimes.length,
      });
      const payload = buildTimetableSharePayload(targetIds);
      const payloadStr = encodeURIComponent(JSON.stringify(payload));
      navigate(
        `${ROUTES.CHAT.ROOT}/${originRoomId}?sharePayload=${payloadStr}`,
      );
      return;
    }

    shareMutation.mutate(targetIds);
  };

  return (
    <PageWrapper
      $isFreeTab={isFreeSheetOpen}
      $snapHeight={typeof snap === "number" ? snap : 0.45}
    >
      <ContentArea>
        {/* 2. 친구 필터 칩 목록 노출 (겹쳐보기·공강 탭 모두 유지) */}
        <ChipSection data-vaul-no-drag="">
          <ChipScrollArea
            ref={chipScrollRef}
            $hasHorizontalOverflow={hasHorizontalOverflow}
            data-vaul-no-drag=""
          >
            <DayChip
              key="all"
              label="모두"
              isSelected={
                selectedFriendIdsState.length === activeFriends.length
              }
              onClick={() => handleFriendChipClick(-1)}
            />
            {activeFriends.map((friend) => {
              const name = friend.friendAlias || friend.nickname;
              const isMe = friend.friendId === ME_FRIEND_ID;
              const isSelected =
                !isSingleFriendMode && activeTabUpper === "compare" && isMe
                  ? true
                  : selectedFriendIdsState.includes(friend.friendId);
              const isUnavailable = isMe
                ? myTimetableState === "NOT_FOUND" ||
                  myTimetableState === "EMPTY_COURSES"
                : (() => {
                    const state = friendTimetableStatesByFriendId.get(
                      friend.friendId,
                    );
                    return state ? isUnavailableFriendState(state) : false;
                  })();
              return (
                <ChipItemWrap key={friend.friendId} $unavailable={isUnavailable}>
                  <DayChip
                    label={name}
                    isSelected={isSelected}
                    onClick={() => handleFriendChipClick(friend.friendId)}
                  />
                </ChipItemWrap>
              );
            })}
          </ChipScrollArea>
          {!originRoomId && (
            <RightActionGroup data-vaul-no-drag="">
              <AddFriendButton
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const allFriendIds = searchParams.get("ids") || "";
                  navigate(
                    allFriendIds
                      ? `${ROUTES.FRIEND.LIST}?ids=${allFriendIds}`
                      : ROUTES.FRIEND.LIST,
                  );
                }}
                aria-label="친구 추가/선택"
              >
                <Icon name="add-plus-sm" size={18} />
              </AddFriendButton>
            </RightActionGroup>
          )}
        </ChipSection>

        {/* 4. 시간표 영역 */}
        {!shouldHideGrid && (
          <GridSection>
            <TimetableGrid
              events={activeEvents}
              highlightedSlot={highlightedSlot}
              isCompareMode={
                activeTabUpper === "compare" &&
                selectedFriendIdsState.length >= 2
              }
              isFreeMode={activeTabUpper === "free"}
            />
          </GridSection>
        )}

        {freeBlockContent ? (
          <EmptyStateCard>
            <EmptyStateTitle>{freeBlockContent.title}</EmptyStateTitle>
            <EmptyStateDescription>
              {freeBlockContent.description}
            </EmptyStateDescription>
            {freeBlockContent.actionLabel && freeBlockContent.onAction && (
              <EmptyStateButton
                type="button"
                onClick={freeBlockContent.onAction}
              >
                {freeBlockContent.actionLabel}
              </EmptyStateButton>
            )}
          </EmptyStateCard>
        ) : (
          !isFreeTab &&
          timetableNotices.map((notice, idx) => (
            <TimetableNotice key={`${notice.kind}-${idx}`} $kind={notice.kind}>
              <span>{notice.text}</span>
              {notice.action && (
                <NoticeActionButton
                  type="button"
                  onClick={() => navigate(ROUTES.TIMETABLE.ROOT)}
                >
                  {notice.action === "CREATE_TIMETABLE"
                    ? "시간표 만들기"
                    : "강의 추가하기"}
                </NoticeActionButton>
              )}
            </TimetableNotice>
          ))
        )}
      </ContentArea>

      {/* 5. 겹치는 공강 바텀시트 (공강 탭 + 유효 비교 가능 상태일 때만 노출) */}
      <BottomSheet
        open={isFreeSheetOpen}
        modal={false}
        dismissible={false}
        snapPoints={[0.12, 0.45, 0.85]}
        activeSnapPoint={snap}
        setActiveSnapPoint={setSnap}
        disablePreventScroll={true}
        height="100%"
        zIndex={200}
      >
        <ScrollableBody
          $snapHeight={typeof snap === "number" ? snap : 0.45}
          data-vaul-no-drag=""
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          {excludedSummaryText && (
            <ExcludedSummaryBanner>{excludedSummaryText}</ExcludedSummaryBanner>
          )}

          {goodMeetingTimes.length > 0 && (
            <TimeGroup>
              <GroupTitle className="good">
                <span className="star">★ </span>만나기 좋은 시간
              </GroupTitle>
              <SlotList>
                {goodMeetingTimes.map((slot, index) => {
                  const isSelected =
                    highlightedSlot &&
                    highlightedSlot.day === slot.day &&
                    highlightedSlot.startTime === slot.startTime &&
                    highlightedSlot.endTime === slot.endTime;
                  return (
                    <SlotItem
                      key={`good-${index}`}
                      $isSelected={!!isSelected}
                      onClick={() => handleSlotClick(slot)}
                      className="good"
                    >
                      <SlotLeft>
                        <DayText className="good">
                          {DAYS_KOREAN[slot.day]}
                        </DayText>
                        <TimeText className="good">{`${formatTime(slot.startTime)}~${formatTime(slot.endTime)}`}</TimeText>
                      </SlotLeft>
                      <Badge className="good" $isSelected={!!isSelected}>
                        {formatDuration(slot.duration)}
                      </Badge>
                    </SlotItem>
                  );
                })}
              </SlotList>
            </TimeGroup>
          )}

          {shortFreeTimes.length > 0 && (
            <TimeGroup>
              <GroupTitle>짧은 공강</GroupTitle>
              <SlotList>
                {shortFreeTimes.map((slot, index) => {
                  const isSelected =
                    highlightedSlot &&
                    highlightedSlot.day === slot.day &&
                    highlightedSlot.startTime === slot.startTime &&
                    highlightedSlot.endTime === slot.endTime;
                  return (
                    <SlotItem
                      key={`short-${index}`}
                      $isSelected={!!isSelected}
                      onClick={() => handleSlotClick(slot)}
                    >
                      <SlotLeft>
                        <DayText>{DAYS_KOREAN[slot.day]}</DayText>
                        <TimeText>{`${formatTime(slot.startTime)}~${formatTime(slot.endTime)}`}</TimeText>
                      </SlotLeft>
                      <Badge $isSelected={!!isSelected}>
                        {formatDuration(slot.duration)}
                      </Badge>
                    </SlotItem>
                  );
                })}
              </SlotList>
            </TimeGroup>
          )}

          {freeSlotsList.length === 0 && (
            <EmptyStateText>겹치는 공강 시간이 없습니다.</EmptyStateText>
          )}
        </ScrollableBody>
      </BottomSheet>

      {/* 6. 결과 공유 플로팅 버튼 (유효한 공강 결과가 있을 때만 노출) */}
      {canShare && (
        <FloatingShareButton
          type="button"
          aria-label="결과 공유"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleShareButtonClick();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          data-vaul-no-drag=""
        >
          <Icon name="paper-plane" size={24} color="var(--text-on-brand)" />
        </FloatingShareButton>
      )}

      {/* 7. 공유 확인 모달 */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        title="공강 정보 공유"
        description={confirmModalDescription}
        primaryButton={{
          text: "공유하기",
          onClick: handleExecuteShare,
          loading: shareMutation.isPending,
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setIsConfirmModalOpen(false),
        }}
      />
    </PageWrapper>
  );
}

// ==========================================
// 스타일 정의
// ==========================================

const PageWrapper = styled.div<{ $isFreeTab?: boolean; $snapHeight?: number }>`
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  padding: 0 0
    ${({ $isFreeTab, $snapHeight }) =>
      $isFreeTab && typeof $snapHeight === "number"
        ? `calc(${$snapHeight * 100}dvh + 32px + ${SAFE_AREA.BOTTOM})`
        : `calc(24px + ${SAFE_AREA.BOTTOM})`};
`;

const ContentArea = styled.div`
  display: flex;
  flex-direction: column;
  padding: 0 ${MOBILE_PAGE_GUTTER};
  margin-top: 12px;
  gap: 12px;
`;

const ChipSection = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  width: 100%;
  position: relative;
  z-index: 10;
`;

const ChipScrollArea = styled.div<{ $hasHorizontalOverflow: boolean }>`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  flex: 1;
  position: relative;
  z-index: 11;
  -webkit-overflow-scrolling: touch;

  overflow-x: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow ? "auto" : "hidden"};

  padding-right: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow ? "24px" : "0px"};

  mask-image: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow
      ? `linear-gradient(to right, black 92%, transparent 100%)`
      : "none"};
  -webkit-mask-image: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow
      ? `linear-gradient(to right, black 92%, transparent 100%)`
      : "none"};

  /* 스크롤바 숨기기 */
  &::-webkit-scrollbar {
    display: none;
  }
  -ms-overflow-style: none;
  scrollbar-width: none;

  & > * {
    flex-shrink: 0;
    min-width: 52px;
    justify-content: center;
  }
`;

const RightActionGroup = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  z-index: 12;
`;

const AddFriendButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--border-default);
  background-color: var(--bg-subtle);
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s ease-in-out;

  position: relative;
  z-index: 12;
  pointer-events: auto !important;

  &:active {
    transform: scale(0.92);
  }

  svg {
    pointer-events: none;
  }
`;

const GridSection = styled.div`
  width: 100%;
  //margin-top: 8px;
`;

const ChipItemWrap = styled.div<{ $unavailable?: boolean }>`
  display: inline-flex;
  flex-shrink: 0;
  opacity: ${({ $unavailable }) => ($unavailable ? 0.55 : 1)};
`;

const TimetableNotice = styled.div<{ $kind: string }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  background: ${({ $kind }) =>
    $kind === "protected" ? "var(--bg-warn)" : "var(--bg-muted)"};
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  text-align: left;
`;

const NoticeActionButton = styled.button`
  flex-shrink: 0;
  border: none;
  background: transparent;
  padding: 4px 0;
  color: var(--text-brand);
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;

  &:active {
    opacity: 0.7;
  }
`;

const EmptyStateCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 20px;
  margin-top: 12px;
  border-radius: 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  text-align: center;
`;

const EmptyStateTitle = styled.p`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 22px;
  color: var(--text-primary);
`;

const EmptyStateDescription = styled.p`
  margin: 0;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--text-tertiary);
`;

const EmptyStateButton = styled.button`
  margin-top: 12px;
  padding: 10px 20px;
  border-radius: 12px;
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  cursor: pointer;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.97);
  }
`;

const ExcludedSummaryBanner = styled.div`
  width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  margin-bottom: 12px;
  border-radius: 10px;
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
`;

const TimeGroup = styled.div`
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const GroupTitle = styled.h3`
  font-size: 16px;
  font-weight: 700;
  color: var(--gray-600);
  margin: 0 0 12px 0;
  display: flex;
  align-items: center;
  gap: 4px;

  &.good {
    color: var(--text-warn);
    .star {
      color: var(--border-warn);
    }
  }
`;

const SlotList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
`;

const SlotItem = styled.div<{ $isSelected?: boolean }>`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 16px;
  border: 1px solid
    ${({ $isSelected }) =>
      $isSelected ? "var(--border-brand)" : "transparent"};
  background: ${({ $isSelected }) =>
    $isSelected
      ? "var(--feature-timetable-available)"
      : "transparent"};

  border-radius: 12px;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.2s ease-in-out;

  &:active {
    transform: scale(0.98);
  }

  &.good {
    background: ${({ $isSelected }) =>
      $isSelected
        ? "var(--feature-timetable-available)"
        : "var(--bg-warn)"};
  }
`;

const SlotLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 24px;
`;

const DayText = styled.span`
  color: var(--text-secondary);

  font-size: 14px;
  font-style: normal;
  font-weight: 700;
  line-height: 24px;
  letter-spacing: -0.2px;
`;

const TimeText = styled.span`
  color: var(--text-tertiary);

  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  line-height: 20px;
  &.good {
    color: var(--text-secondary);
  }
`;

const Badge = styled.div<{ $isSelected?: boolean }>`
  display: flex;
  min-width: 52px;
  padding: 4px 8px;
  justify-content: center;
  align-items: center;
  border-radius: 8px;
  background: ${({ $isSelected }) =>
    $isSelected
      ? "rgba(59, 130, 246, 0.50)"
      : "var(--bg-disabled)"};

  color: ${({ $isSelected }) =>
    $isSelected
      ? "var(--text-secondary)"
      : "var(--text-tertiary)"};
  font-size: 12px;
  font-style: normal;
  font-weight: 500;
  line-height: 16px;

  &.good {
    background: ${({ $isSelected }) =>
      $isSelected
        ? "rgba(59, 130, 246, 0.50)"
        : "rgba(255, 212, 59, 0.20)"};
    color: var(--text-secondary);
    font-size: 12px;
    font-style: normal;
    font-weight: 500;
    line-height: 16px;
  }
`;

const EmptyStateText = styled.div`
  padding: 32px 0;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 14px;
  font-weight: 500;
`;

// const SectionTitleBottomSheet = styled.h2`
//   font-size: 20px;
//   font-weight: 700;
//   color: var(--gray-900);
//   margin: 0;
//   margin-bottom: 16px;
// `;

const ScrollableBody = styled.div<{ $snapHeight?: number }>`
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding-bottom: calc(96px + ${SAFE_AREA.BOTTOM});

  /* 스크롤 영역의 높이를 snap 높이에 따라 동적으로 묶어줌 */
  max-height: ${({ $snapHeight }) =>
    typeof $snapHeight === "number" ? `calc(${$snapHeight * 100}dvh)` : "none"};

  /* 스크롤바 숨김 */
  &::-webkit-scrollbar {
    display: none;
  }
  -ms-overflow-style: none;
  scrollbar-width: none;
`;

const FloatingShareButton = styled.button`
  position: fixed;
  right: 20px;
  bottom: calc(24px + ${SAFE_AREA.BOTTOM});
  z-index: 10001;
  pointer-events: auto !important;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.15);
  transition: all 0.2s ease-in-out;
  user-select: none;
  -webkit-tap-highlight-color: transparent;

  &:active {
    transform: scale(0.92);
  }

  @media ${TABLET_MEDIA} {
    right: max(24px, calc(50% - 560px + 24px));
  }
`;

const SemesterSelectWrap = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  gap: 4px;
  background: transparent;
  border: none;
  padding: 6px 4px;
  flex-shrink: 0;

  &:active {
    opacity: 0.7;
  }
`;

const SemesterStaticWrap = styled.div`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 4px;
  flex-shrink: 0;
`;

const SemesterLabel = styled.span`
  font-family: Pretendard;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-primary);
  white-space: nowrap;
`;

const SemesterSelect = styled.select`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
`;
