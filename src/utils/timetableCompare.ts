/** 시간표 비교 화면에서 "나"를 가리키는 가상 친구 ID */
export const ME_FRIEND_ID = 99999;

export type MyTimetableState =
  | "LOADING"
  | "READY"
  | "EMPTY_COURSES"
  | "NOT_FOUND";

export type FriendTimetableState =
  | "LOADING"
  | "PUBLIC"
  | "PROTECTED"
  | "EMPTY_COURSES"
  | "PRIVATE"
  | "NOT_FOUND"
  | "ERROR";

export type UnavailableFriendReason =
  | "NOT_FOUND"
  | "EMPTY_COURSES"
  | "PRIVATE"
  | "ERROR";

export type FreeSlotBlockReason =
  | "NO_SELECTION"
  | "LOADING"
  | "MY_TIMETABLE_MISSING"
  | "MY_TIMETABLE_EMPTY"
  | "SINGLE_FRIEND_UNAVAILABLE"
  | "NO_VALID_FRIENDS";

export interface TimetableParticipant {
  friendId: number;
  friendMemberId?: number;
  nickname: string;
  friendAlias?: string;
}

export interface FriendStateEntry {
  id: number;
  name: string;
  state: FriendTimetableState;
}

export interface ExcludedParticipant {
  id: number;
  name: string;
  reason: UnavailableFriendReason;
}

export interface FreeSlotComparisonEvaluation {
  canCalculate: boolean;
  blockReason: FreeSlotBlockReason | null;
  eligibleIds: number[];
  excludedParticipants: ExcludedParticipant[];
}

export type TimetableNoticeKind =
  | "loading"
  | "blocked"
  | "empty"
  | "error"
  | "protected";

export type TimetableNoticeAction = "CREATE_TIMETABLE" | "ADD_COURSE";

export interface TimetableNoticeItem {
  kind: TimetableNoticeKind;
  text: string;
  action?: TimetableNoticeAction;
}

/**
 * 선택한 친구 중 아직 시간표를 받는 중인 사람이 있는지.
 *
 * - 상태가 "LOADING"이면 로딩 중.
 * - 상태 맵에 없는 ID(링크의 ids에 있지만 더는 친구가 아니거나, 친구 목록을 못 받은 경우)는
 *   앞으로도 시간표 쿼리가 생기지 않는다. 친구 목록을 받는 중일 때만 로딩으로 보고, 그 외에는
 *   로딩이 아니다 — 그러지 않으면 화면이 "불러오고 있어요"에서 영원히 멈춘다.
 */
export const isAnySelectedFriendTimetableLoading = (
  selectedIds: readonly number[],
  statesByFriendId: ReadonlyMap<number, string>,
  isFriendListPending: boolean,
): boolean =>
  selectedIds.some((id) => {
    if (id === ME_FRIEND_ID) return false;
    const state = statesByFriendId.get(id);
    if (state === undefined) return isFriendListPending;
    return state === "LOADING";
  });

/** 내 시간표의 상태(로딩 / 미등록 / 수업 0개 / 정상)를 판별한다. */
export const resolveMyTimetableState = (params: {
  isListPending: boolean;
  hasCachedList: boolean;
  hasActiveTimetable: boolean;
  isDetailPending: boolean;
  courseCount: number;
}): MyTimetableState => {
  if (params.isListPending && !params.hasCachedList) {
    return "LOADING";
  }
  if (!params.hasActiveTimetable) {
    return "NOT_FOUND";
  }
  if (params.isDetailPending && params.courseCount === 0) {
    return "LOADING";
  }
  if (params.courseCount === 0) {
    return "EMPTY_COURSES";
  }
  return "READY";
};

/**
 * 친구 또는 단체톡 참여자의 대표 시간표 상태를 판별한다.
 *
 * `isChatRoomMode`일 때는 비활성화된 친구 개별 쿼리의 `isPending`을 절대 참조하지 않고,
 * 단체톡 일괄 조회 결과(`isChatRoomPending`, `chatMemberVisibility`, `hasDetail`)만 사용한다.
 */
export const resolveFriendTimetableState = (params: {
  isChatRoomMode: boolean;
  isChatRoomPending: boolean;
  chatMemberVisibility?: string | null;
  isQueryPending: boolean;
  hasDetail: boolean;
  itemCount: number;
  isSemesterMismatch: boolean;
  isProtected: boolean;
  errorStatus?: number;
}): FriendTimetableState => {
  if (params.isChatRoomMode) {
    if (params.isChatRoomPending) {
      return "LOADING";
    }
    if (params.chatMemberVisibility === "PRIVATE") {
      return "PRIVATE";
    }
    if (!params.hasDetail) {
      return "NOT_FOUND";
    }
    if (params.isSemesterMismatch) {
      return "ERROR";
    }
    if (params.itemCount === 0) {
      return "EMPTY_COURSES";
    }
    return params.isProtected ? "PROTECTED" : "PUBLIC";
  }

  if (params.isQueryPending) {
    return "LOADING";
  }
  if (params.hasDetail && params.isSemesterMismatch) {
    return "ERROR";
  }
  if (params.hasDetail) {
    if (params.itemCount === 0) {
      return "EMPTY_COURSES";
    }
    return params.isProtected ? "PROTECTED" : "PUBLIC";
  }
  if (params.errorStatus === 403) {
    return "PRIVATE";
  }
  if (params.errorStatus === 404) {
    return "NOT_FOUND";
  }
  return "ERROR";
};

/** 선택된 인원(나 + 친구/단체톡 참여자) 중 아직 로딩 중인 대상이 있는지 판별한다. */
export const isAnySelectedTimetableLoading = (params: {
  selectedIds: readonly number[];
  myState: MyTimetableState;
  friendStates: ReadonlyMap<number, FriendTimetableState>;
  isFriendListPending: boolean;
  isChatRoomPending: boolean;
}): boolean => {
  if (params.isChatRoomPending) {
    return true;
  }
  if (
    params.selectedIds.includes(ME_FRIEND_ID) &&
    params.myState === "LOADING"
  ) {
    return true;
  }
  return isAnySelectedFriendTimetableLoading(
    params.selectedIds,
    params.friendStates,
    params.isFriendListPending,
  );
};

export const isUnavailableFriendState = (
  state: FriendTimetableState,
): state is UnavailableFriendReason =>
  state === "NOT_FOUND" ||
  state === "EMPTY_COURSES" ||
  state === "PRIVATE" ||
  state === "ERROR";

export const getUnavailableReasonLabel = (
  reason: UnavailableFriendReason,
): string => {
  switch (reason) {
    case "NOT_FOUND":
      return "미등록";
    case "EMPTY_COURSES":
      return "수업 없음";
    case "PRIVATE":
      return "비공개";
    case "ERROR":
      return "오류";
  }
};

/**
 * 공강 계산 가능 여부를 판별하고, 계산에 포함할 유효 참여자와 제외된 인원을 분리한다.
 * 시간표가 없거나(`NOT_FOUND`) 수업이 0개인(`EMPTY_COURSES`) 인원은 `eligibleIds`에서 제외한다.
 */
export const evaluateFreeSlotComparison = (params: {
  isSingleFriendMode: boolean;
  selectedIds: readonly number[];
  myState: MyTimetableState;
  selectedFriends: readonly FriendStateEntry[];
  isLoading: boolean;
}): FreeSlotComparisonEvaluation => {
  if (params.isLoading) {
    return {
      canCalculate: false,
      blockReason: "LOADING",
      eligibleIds: [],
      excludedParticipants: [],
    };
  }

  if (params.selectedIds.length === 0) {
    return {
      canCalculate: false,
      blockReason: "NO_SELECTION",
      eligibleIds: [],
      excludedParticipants: [],
    };
  }

  const selectedMe = params.selectedIds.includes(ME_FRIEND_ID);
  if (selectedMe && params.myState === "NOT_FOUND") {
    return {
      canCalculate: false,
      blockReason: "MY_TIMETABLE_MISSING",
      eligibleIds: [],
      excludedParticipants: [],
    };
  }
  if (selectedMe && params.myState === "EMPTY_COURSES") {
    return {
      canCalculate: false,
      blockReason: "MY_TIMETABLE_EMPTY",
      eligibleIds: [],
      excludedParticipants: [],
    };
  }

  const validFriends = params.selectedFriends.filter(
    ({ state }) => state === "PUBLIC" || state === "PROTECTED",
  );
  const excludedParticipants: ExcludedParticipant[] = params.selectedFriends
    .filter((entry): entry is FriendStateEntry & { state: UnavailableFriendReason } =>
      isUnavailableFriendState(entry.state),
    )
    .map(({ id, name, state }) => ({ id, name, reason: state }));

  if (
    params.isSingleFriendMode &&
    params.selectedFriends.length > 0 &&
    validFriends.length === 0
  ) {
    return {
      canCalculate: false,
      blockReason: "SINGLE_FRIEND_UNAVAILABLE",
      eligibleIds: [],
      excludedParticipants,
    };
  }

  if (params.selectedFriends.length > 0 && validFriends.length === 0) {
    return {
      canCalculate: false,
      blockReason: "NO_VALID_FRIENDS",
      eligibleIds: [],
      excludedParticipants,
    };
  }

  const eligibleIds = [
    ...(selectedMe ? [ME_FRIEND_ID] : []),
    ...validFriends.map((friend) => friend.id),
  ];

  return {
    canCalculate: true,
    blockReason: null,
    eligibleIds,
    excludedParticipants,
  };
};

/**
 * 선택된 인원(나 + 친구)의 상태를 조기 반환으로 덮어쓰지 않고 사유별 안내 목록으로 모은다.
 */
export const buildTimetableNotices = (params: {
  selectedMe: boolean;
  myState: MyTimetableState;
  selectedFriends: readonly FriendStateEntry[];
  isFreeTab: boolean;
}): TimetableNoticeItem[] => {
  const notices: TimetableNoticeItem[] = [];

  const isLoading =
    (params.selectedMe && params.myState === "LOADING") ||
    params.selectedFriends.some(({ state }) => state === "LOADING");
  if (isLoading) {
    return [{ kind: "loading", text: "시간표를 불러오고 있어요." }];
  }

  if (params.selectedMe && params.myState === "NOT_FOUND") {
    notices.push({
      kind: "empty",
      text: "해당 학기 내 시간표가 없어요.",
      action: "CREATE_TIMETABLE",
    });
  } else if (params.selectedMe && params.myState === "EMPTY_COURSES") {
    notices.push({
      kind: "empty",
      text: "내 시간표에 등록된 수업이 없어요.",
      action: "ADD_COURSE",
    });
  }

  const privateNames = params.selectedFriends
    .filter(({ state }) => state === "PRIVATE")
    .map(({ name }) => name);
  if (privateNames.length > 0) {
    notices.push({
      kind: "blocked",
      text: `${privateNames.join(", ")}님의 시간표는 비공개예요.`,
    });
  }

  const missingNames = params.selectedFriends
    .filter(({ state }) => state === "NOT_FOUND")
    .map(({ name }) => name);
  if (missingNames.length > 0) {
    notices.push({
      kind: "empty",
      text: `${missingNames.join(", ")}님의 해당 학기 대표 시간표가 없어요.`,
    });
  }

  const emptyCourseNames = params.selectedFriends
    .filter(({ state }) => state === "EMPTY_COURSES")
    .map(({ name }) => name);
  if (emptyCourseNames.length > 0) {
    notices.push({
      kind: "empty",
      text: `${emptyCourseNames.join(", ")}님의 시간표에 등록된 수업이 없어요.`,
    });
  }

  const errorNames = params.selectedFriends
    .filter(({ state }) => state === "ERROR")
    .map(({ name }) => name);
  if (errorNames.length > 0) {
    notices.push({
      kind: "error",
      text: `${errorNames.join(", ")}님의 시간표를 불러오지 못했어요.`,
    });
  }

  if (
    !params.isFreeTab &&
    params.selectedFriends.some(({ state }) => state === "PROTECTED")
  ) {
    notices.push({
      kind: "protected",
      text: "상대방이 강의 시간만 공개하여 강의 정보는 볼 수 없어요.",
    });
  }

  return notices;
};

/**
 * 공유 확인 모달 문구를 생성한다.
 *
 * 단체톡(`originRoomId`) 진입 시 `targetIds`는 친구 관계 PK(`friendId`)가 아니라
 * 회원 ID(`memberId`)이므로 `friendsMap.find(f => f.friendId === id)`로 조회하면
 * 다른 친구의 이름이 잘못 노출된다. `queriedFriends`에서 우선 조회하고, 친구 목록에
 * 같은 `friendMemberId`가 있으면 별명(`friendAlias`)만 보조로 가져온다.
 */
export const buildShareModalDescription = (params: {
  originRoomId?: string;
  targetIds: readonly number[];
  queriedFriends: readonly TimetableParticipant[];
  friendsMap: readonly TimetableParticipant[];
}): string => {
  const { originRoomId, targetIds, queriedFriends, friendsMap } = params;

  if (originRoomId) {
    const names = targetIds
      .map((memberId) => {
        const alias = friendsMap.find(
          (friend) => friend.friendMemberId === memberId,
        )?.friendAlias;
        if (alias) return alias;
        const participant = queriedFriends.find(
          (friend) => friend.friendId === memberId || friend.friendMemberId === memberId,
        );
        return participant ? participant.friendAlias || participant.nickname : "";
      })
      .filter(Boolean);

    if (names.length === 0) {
      return "현재 채팅방에 공유할까요?";
    }
    if (names.length === 1) {
      return `${names[0]} 님과의 현재 채팅방에 공유할까요?`;
    }
    if (names.length <= 3) {
      return `${names.join(", ")} 님이 있는 현재 채팅방에 공유할까요?`;
    }
    const topNames = names.slice(0, 3).join(", ");
    return `${topNames} 님 외 ${names.length - 3}명이 있는 현재 채팅방에 공유할까요?`;
  }

  const names = targetIds
    .map((id) => {
      const friend = friendsMap.find((f) => f.friendId === id);
      return friend ? friend.friendAlias || friend.nickname : "";
    })
    .filter(Boolean);

  if (names.length === 0) {
    return "선택한 인원의 단체톡방에 공유할까요?";
  }
  if (names.length === 1) {
    return `선택한 ${names[0]} 님과의 채팅방에 공유할까요?`;
  }
  if (names.length <= 3) {
    return `선택한 ${names.join(", ")} 님 단체톡방에 공유할까요?`;
  }
  const topNames = names.slice(0, 3).join(", ");
  const extraCount = names.length - 3;
  return `선택한 ${topNames} 님 외 ${extraCount}명 단체톡방에 공유할까요?`;
};
