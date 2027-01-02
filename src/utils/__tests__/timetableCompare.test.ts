import { describe, expect, it } from "vitest";
import {
  ME_FRIEND_ID,
  buildShareModalDescription,
  buildTimetableNotices,
  evaluateFreeSlotComparison,
  isAnySelectedFriendTimetableLoading,
  isAnySelectedTimetableLoading,
  resolveFriendTimetableState,
  resolveMyTimetableState,
  type FriendTimetableState,
} from "../timetableCompare";

describe("isAnySelectedFriendTimetableLoading", () => {
  const states = new Map<number, string>([
    [1, "PUBLIC"],
    [2, "LOADING"],
    [3, "PRIVATE"],
  ]);

  it("선택한 친구 중 LOADING이 있으면 로딩 중이다", () => {
    expect(isAnySelectedFriendTimetableLoading([ME_FRIEND_ID, 1, 2], states, false)).toBe(true);
  });

  it("모두 로드됐으면(비공개 등 포함) 로딩이 아니다", () => {
    expect(isAnySelectedFriendTimetableLoading([ME_FRIEND_ID, 1, 3], states, false)).toBe(false);
  });

  it("'나'만 선택했으면 로딩이 아니다", () => {
    expect(isAnySelectedFriendTimetableLoading([ME_FRIEND_ID], new Map(), true)).toBe(false);
  });

  it("더는 친구가 아닌 ID(상태 맵에 없음)는 친구 목록을 받은 뒤에는 로딩으로 보지 않는다", () => {
    expect(isAnySelectedFriendTimetableLoading([ME_FRIEND_ID, 1, 404], states, false)).toBe(false);
  });

  it("친구 목록을 받는 중이면 상태 맵에 없는 ID는 로딩으로 본다", () => {
    expect(isAnySelectedFriendTimetableLoading([ME_FRIEND_ID, 404], new Map(), true)).toBe(true);
  });
});

describe("resolveMyTimetableState", () => {
  it("목록이 아직 없고 로딩 중이면 LOADING이다", () => {
    expect(
      resolveMyTimetableState({
        isListPending: true,
        hasCachedList: false,
        hasActiveTimetable: false,
        isDetailPending: false,
        courseCount: 0,
      }),
    ).toBe("LOADING");
  });

  it("해당 학기 활성 시간표가 없으면 NOT_FOUND다", () => {
    expect(
      resolveMyTimetableState({
        isListPending: false,
        hasCachedList: true,
        hasActiveTimetable: false,
        isDetailPending: false,
        courseCount: 0,
      }),
    ).toBe("NOT_FOUND");
  });

  it("활성 시간표는 있으나 상세를 받는 중이고 수업이 0개면 LOADING이다", () => {
    expect(
      resolveMyTimetableState({
        isListPending: false,
        hasCachedList: true,
        hasActiveTimetable: true,
        isDetailPending: true,
        courseCount: 0,
      }),
    ).toBe("LOADING");
  });

  it("활성 시간표가 있고 상세 로드가 끝났는데 수업이 0개면 EMPTY_COURSES다", () => {
    expect(
      resolveMyTimetableState({
        isListPending: false,
        hasCachedList: true,
        hasActiveTimetable: true,
        isDetailPending: false,
        courseCount: 0,
      }),
    ).toBe("EMPTY_COURSES");
  });

  it("수업이 1개 이상이면 READY다", () => {
    expect(
      resolveMyTimetableState({
        isListPending: false,
        hasCachedList: true,
        hasActiveTimetable: true,
        isDetailPending: false,
        courseCount: 3,
      }),
    ).toBe("READY");
  });
});

describe("resolveFriendTimetableState", () => {
  it("채팅방 모드에서는 비활성화된 개별 쿼리 isQueryPending: true를 무시한다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: true,
        isChatRoomPending: false,
        chatMemberVisibility: "PUBLIC",
        isQueryPending: true,
        hasDetail: true,
        itemCount: 2,
        isSemesterMismatch: false,
        isProtected: false,
      }),
    ).toBe("PUBLIC");
  });

  it("채팅방 모드에서 timeTable이 없으면 NOT_FOUND다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: true,
        isChatRoomPending: false,
        chatMemberVisibility: null,
        isQueryPending: true,
        hasDetail: false,
        itemCount: 0,
        isSemesterMismatch: false,
        isProtected: false,
      }),
    ).toBe("NOT_FOUND");
  });

  it("채팅방 모드에서 비공개면 PRIVATE다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: true,
        isChatRoomPending: false,
        chatMemberVisibility: "PRIVATE",
        isQueryPending: true,
        hasDetail: false,
        itemCount: 0,
        isSemesterMismatch: false,
        isProtected: false,
      }),
    ).toBe("PRIVATE");
  });

  it("시간표는 있지만 수업이 0개면 EMPTY_COURSES다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: false,
        isChatRoomPending: false,
        isQueryPending: false,
        hasDetail: true,
        itemCount: 0,
        isSemesterMismatch: false,
        isProtected: false,
      }),
    ).toBe("EMPTY_COURSES");
  });

  it("시간만 공개면 PROTECTED다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: true,
        isChatRoomPending: false,
        chatMemberVisibility: "TIME_ONLY",
        isQueryPending: true,
        hasDetail: true,
        itemCount: 4,
        isSemesterMismatch: false,
        isProtected: true,
      }),
    ).toBe("PROTECTED");
  });

  it("요청 학기와 다르면 ERROR다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: true,
        isChatRoomPending: false,
        chatMemberVisibility: "PUBLIC",
        isQueryPending: true,
        hasDetail: true,
        itemCount: 4,
        isSemesterMismatch: true,
        isProtected: false,
      }),
    ).toBe("ERROR");
  });

  it("일반 친구 모드에서 403은 PRIVATE, 404는 NOT_FOUND다", () => {
    expect(
      resolveFriendTimetableState({
        isChatRoomMode: false,
        isChatRoomPending: false,
        isQueryPending: false,
        hasDetail: false,
        itemCount: 0,
        isSemesterMismatch: false,
        isProtected: false,
        errorStatus: 403,
      }),
    ).toBe("PRIVATE");

    expect(
      resolveFriendTimetableState({
        isChatRoomMode: false,
        isChatRoomPending: false,
        isQueryPending: false,
        hasDetail: false,
        itemCount: 0,
        isSemesterMismatch: false,
        isProtected: false,
        errorStatus: 404,
      }),
    ).toBe("NOT_FOUND");
  });
});

describe("isAnySelectedTimetableLoading", () => {
  const states = new Map<number, FriendTimetableState>([[1, "PUBLIC"]]);

  it("내가 선택됐고 내 시간표가 LOADING이면 로딩 중이다", () => {
    expect(
      isAnySelectedTimetableLoading({
        selectedIds: [ME_FRIEND_ID, 1],
        myState: "LOADING",
        friendStates: states,
        isFriendListPending: false,
        isChatRoomPending: false,
      }),
    ).toBe(true);
  });

  it("채팅방 일괄 조회가 진행 중이면 로딩 중이다", () => {
    expect(
      isAnySelectedTimetableLoading({
        selectedIds: [ME_FRIEND_ID],
        myState: "READY",
        friendStates: states,
        isFriendListPending: false,
        isChatRoomPending: true,
      }),
    ).toBe(true);
  });
});

describe("evaluateFreeSlotComparison", () => {
  it("내 시간표가 없으면 계산을 차단한다", () => {
    expect(
      evaluateFreeSlotComparison({
        isSingleFriendMode: true,
        selectedIds: [ME_FRIEND_ID, 10],
        myState: "NOT_FOUND",
        selectedFriends: [{ id: 10, name: "홍길동", state: "PUBLIC" }],
        isLoading: false,
      }),
    ).toEqual({
      canCalculate: false,
      blockReason: "MY_TIMETABLE_MISSING",
      eligibleIds: [],
      excludedParticipants: [],
    });
  });

  it("내 시간표에 수업이 0개면 계산을 차단한다", () => {
    expect(
      evaluateFreeSlotComparison({
        isSingleFriendMode: false,
        selectedIds: [ME_FRIEND_ID, 10],
        myState: "EMPTY_COURSES",
        selectedFriends: [{ id: 10, name: "홍길동", state: "PUBLIC" }],
        isLoading: false,
      }).blockReason,
    ).toBe("MY_TIMETABLE_EMPTY");
  });

  it("1:1 상대 시간표가 없거나 비공개면 계산을 차단한다", () => {
    const result = evaluateFreeSlotComparison({
      isSingleFriendMode: true,
      selectedIds: [ME_FRIEND_ID, 10],
      myState: "READY",
      selectedFriends: [{ id: 10, name: "홍길동", state: "NOT_FOUND" }],
      isLoading: false,
    });
    expect(result.canCalculate).toBe(false);
    expect(result.blockReason).toBe("SINGLE_FRIEND_UNAVAILABLE");
    expect(result.excludedParticipants).toEqual([
      { id: 10, name: "홍길동", reason: "NOT_FOUND" },
    ]);
  });

  it("다인 비교에서 일부만 불가하면 유효 인원만 eligibleIds에 포함한다", () => {
    const result = evaluateFreeSlotComparison({
      isSingleFriendMode: false,
      selectedIds: [ME_FRIEND_ID, 10, 20, 30],
      myState: "READY",
      selectedFriends: [
        { id: 10, name: "홍길동", state: "PUBLIC" },
        { id: 20, name: "김철수", state: "PRIVATE" },
        { id: 30, name: "박영희", state: "EMPTY_COURSES" },
      ],
      isLoading: false,
    });
    expect(result).toEqual({
      canCalculate: true,
      blockReason: null,
      eligibleIds: [ME_FRIEND_ID, 10],
      excludedParticipants: [
        { id: 20, name: "김철수", reason: "PRIVATE" },
        { id: 30, name: "박영희", reason: "EMPTY_COURSES" },
      ],
    });
  });

  it("다인 비교에서 유효 친구가 0명이면 계산을 차단한다", () => {
    const result = evaluateFreeSlotComparison({
      isSingleFriendMode: false,
      selectedIds: [ME_FRIEND_ID, 10, 20],
      myState: "READY",
      selectedFriends: [
        { id: 10, name: "홍길동", state: "PRIVATE" },
        { id: 20, name: "김철수", state: "NOT_FOUND" },
      ],
      isLoading: false,
    });
    expect(result.canCalculate).toBe(false);
    expect(result.blockReason).toBe("NO_VALID_FRIENDS");
  });
});

describe("buildTimetableNotices", () => {
  it("내 시간표 미등록과 친구 비공개/미등록이 동시에 있으면 모두 반환한다", () => {
    const notices = buildTimetableNotices({
      selectedMe: true,
      myState: "NOT_FOUND",
      selectedFriends: [
        { id: 1, name: "홍길동", state: "PRIVATE" },
        { id: 2, name: "김철수", state: "NOT_FOUND" },
      ],
      isFreeTab: false,
    });

    expect(notices).toEqual([
      {
        kind: "empty",
        text: "해당 학기 내 시간표가 없어요.",
        action: "CREATE_TIMETABLE",
      },
      { kind: "blocked", text: "홍길동님의 시간표는 비공개예요." },
      { kind: "empty", text: "김철수님의 해당 학기 대표 시간표가 없어요." },
    ]);
  });
});

describe("buildShareModalDescription", () => {
  const friendsMap = [
    { friendId: 100, friendMemberId: 500, nickname: "이정현" },
    { friendId: 200, friendMemberId: 100, nickname: "김민수", friendAlias: "민수" },
  ];

  it("채팅방 모드에서 memberId가 friendsMap의 다른 friendId와 겹쳐도 실제 참여자 이름을 쓴다", () => {
    const queriedFriends = [
      { friendId: 100, friendMemberId: 100, nickname: "김민수" },
    ];

    expect(
      buildShareModalDescription({
        originRoomId: "42",
        targetIds: [100],
        queriedFriends,
        friendsMap,
      }),
    ).toBe("민수 님과의 현재 채팅방에 공유할까요?");
  });

  it("친구 목록이 없는 비친구 채팅방 참여자도 닉네임으로 정확히 표시한다", () => {
    const queriedFriends = [
      { friendId: 100, friendMemberId: 100, nickname: "박서준" },
    ];

    expect(
      buildShareModalDescription({
        originRoomId: "42",
        targetIds: [100],
        queriedFriends,
        friendsMap: [{ friendId: 100, friendMemberId: 500, nickname: "이정현" }],
      }),
    ).toBe("박서준 님과의 현재 채팅방에 공유할까요?");
  });

  it("친구 목록 진입 시 기존과 동일하게 friendId로 조회한다", () => {
    expect(
      buildShareModalDescription({
        originRoomId: "",
        targetIds: [100],
        queriedFriends: [],
        friendsMap,
      }),
    ).toBe("선택한 이정현 님과의 채팅방에 공유할까요?");
  });
});
