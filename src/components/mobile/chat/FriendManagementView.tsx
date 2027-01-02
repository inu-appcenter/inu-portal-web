import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { getApiErrorMessage } from "@/utils/apiError";
import { getDisplayName } from "@/utils/displayName";
import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  getFriends,
  getPendingFriends,
  acceptFriend,
  rejectFriendRequest,
} from "@/apis/friends";
import { FriendResponseDto } from "@/types/friends";
import { createPersonalChatRoom } from "@/apis/chat";
import { ROUTES } from "@/constants/routes";
import UserProfileModal from "@/components/mobile/social/UserProfileModal";
import SocialUserCard from "@/components/mobile/social/SocialUserCard";
import Divider from "@/components/common/Divider";
import Ripple from "@/components/common/Ripple";
import Icon from "@/components/common/Icon";
import { ArrowDownAZ, ArrowUpZA } from "lucide-react";
import useUserStore from "@/stores/useUserStore";
import {
  normalizeProfileImageId,
  DEFAULT_PROFILE_IMAGE_ID,
} from "@/utils/userInfo";
import Skeleton from "@/components/common/Skeleton";
import Modal from "@/components/common/Modal";
import {
  isFriendRequestAlreadyProcessed,
  tryLockFriendRequest,
  unlockFriendRequest,
} from "@/utils/friendRequestLock";
import type { ApiResponse } from "@/types/common";
import { mixpanelTrack } from "@/utils/mixpanel";

// --- SVG Icons ---

const CheckIcon = ({
  size = 16,
  color = "var(--text-inverse)",
}: {
  size?: number;
  color?: string;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M20 6L9 17L4 12"
      stroke={color}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const AlarmIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle
      cx="12"
      cy="13"
      r="7.5"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 9V13L14 15"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5 3L8 1.3"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19 3L16 1.3"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6 20L4.5 21.5"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M18 20L19.5 21.5"
      stroke="var(--text-warn)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChatBubbleIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      stroke="var(--interactive-primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const UserIcon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
      stroke="var(--interactive-primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="12"
      cy="7"
      r="4"
      stroke="var(--interactive-primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const EmptyFriendsIllust = () => (
  <svg
    width="120"
    height="120"
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <circle cx="60" cy="60" r="52" fill="rgb(248, 249, 251)" />
    <circle cx="60" cy="60" r="44" fill="rgb(242, 244, 246)" />
    <g filter="url(#shadow)">
      <circle cx="48" cy="52" r="12" fill="rgb(211, 229, 255)" />
      <circle cx="72" cy="54" r="10" fill="rgb(229, 232, 235)" />
      <path d="M48 68C38 68 34 76 34 84H62C62 76 58 68 48 68Z" fill="rgb(211, 229, 255)" />
      <path d="M72 68C64 68 60 74 60 81H84C84 74 80 68 72 68Z" fill="rgb(229, 232, 235)" />
    </g>
    <defs>
      <filter
        id="shadow"
        x="28"
        y="36"
        width="62"
        height="54"
        filterUnits="userSpaceOnUse"
      >
        <feDropShadow
          dx="0"
          dy="2"
          stdDeviation="2"
          floodColor="rgb(0, 0, 0)"
          floodOpacity="0.04"
        />
      </filter>
    </defs>
  </svg>
);

const getFriendStudentYear = (studentId?: string) => {
  if (!studentId) return "";
  if (studentId.length >= 4) {
    return `${studentId.slice(2, 4)}학번`;
  }
  return `${studentId}학번`;
};

export interface FriendManagementViewProps {
  searchTerm?: string;
  isSelectionMode?: boolean;
  selectedIds?: number[];
  onToggleSelect?: (friendId: number) => void;
  onLongPress?: (friendId: number) => void;
  onPressStart?: (friendId: number) => void;
  onPressCancel?: () => void;
  onProfileClick?: (friend: FriendResponseDto) => void;
  isShareMode?: boolean;
  sharePayload?: string;
  onFilteredFriendsChange?: (friends: FriendResponseDto[]) => void;
  onContentHeightChange?: () => void;
  customFriends?: FriendResponseDto[];
  showMyProfile?: boolean;
  showPendingRequests?: boolean;
}

export default function FriendManagementView({
  searchTerm = "",
  isSelectionMode = false,
  selectedIds = [],
  onToggleSelect,
  onLongPress,
  onPressStart,
  onPressCancel,
  onProfileClick,
  isShareMode = false,
  sharePayload,
  onFilteredFriendsChange,
  onContentHeightChange,
  customFriends,
  showMyProfile = true,
  showPendingRequests = true,
}: FriendManagementViewProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userInfo } = useUserStore();
  const isLoggedIn = userInfo && userInfo.id !== 0;

  // Local state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);
  const [selectedMyId, setSelectedMyId] = useState<number | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    type: "accept" | "reject";
    friendId: number;
    nickname: string;
  } | null>(null);

  // Swiper's auto-height does not observe CSS grid row transitions. Notify the
  // parent both when the transition begins and after it finishes so the expanded
  // row remains inside the swipe viewport.
  useEffect(() => {
    onContentHeightChange?.();
    const timer = window.setTimeout(() => onContentHeightChange?.(), 280);

    return () => window.clearTimeout(timer);
  }, [expandedId, onContentHeightChange]);

  // Sorting
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(
    () =>
      (localStorage.getItem("__intipFriendSortOrder") as "asc" | "desc") ||
      "asc",
  );

  useEffect(() => {
    localStorage.setItem("__intipFriendSortOrder", sortOrder);
  }, [sortOrder]);

  // Favorites
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem("__intipFriendFavorites");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("__intipFriendFavorites", JSON.stringify(favoriteIds));
  }, [favoriteIds]);

  const handleToggleFavorite = useCallback((friendId: number) => {
    setFavoriteIds((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId],
    );
  }, []);

  // Long press tracking for rows
  const internalLongPressTimer = useRef<NodeJS.Timeout | null>(null);
  const preventClickResetTimer = useRef<NodeJS.Timeout | null>(null);
  const preventClick = useRef(false);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (internalLongPressTimer.current) {
        clearTimeout(internalLongPressTimer.current);
      }
      if (preventClickResetTimer.current) {
        clearTimeout(preventClickResetTimer.current);
      }
    };
  }, []);

  // Queries
  const { data: friendsRes, isLoading: friendsLoading } = useQuery({
    queryKey: ["friends"],
    queryFn: getFriends,
    enabled: isLoggedIn && !customFriends,
  });

  const { data: pendingRes } = useQuery({
    queryKey: ["pendingFriends"],
    queryFn: getPendingFriends,
    enabled: isLoggedIn && !isShareMode && !isSelectionMode && showPendingRequests && !customFriends,
  });

  // Mutations
  // 받은 요청을 처리하면 목록에서 바로 뺀다. 무효화 재조회가 끝날 때까지 행이 남아
  // 있으면 그 사이 다시 눌러 같은 요청을 또 보낼 수 있다. 진행 중인 재조회가
  // 처리 전 목록으로 덮어쓰지 않도록 먼저 취소한다.
  const settleFriendRequest = async (friendId: number) => {
    await queryClient.cancelQueries({ queryKey: ["pendingFriends"] });
    queryClient.setQueryData<ApiResponse<FriendResponseDto[]>>(
      ["pendingFriends"],
      (prev) =>
        prev
          ? { ...prev, data: prev.data.filter((r) => r.friendId !== friendId) }
          : prev,
    );
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
  };

  // 잠금 해제와 목록 정리는 화면이 사라져도 실행되도록 useMutation 옵션에 둔다
  // (mutate()에 넘긴 콜백은 언마운트되면 호출되지 않는다).
  const friendRequestMutationOptions = {
    onSuccess: (_data: unknown, friendId: number) => settleFriendRequest(friendId),
    onError: (error: unknown, friendId: number) => {
      // 다른 화면·기기에서 먼저 처리된 요청: 실패가 아니라 목록만 맞춘다.
      if (isFriendRequestAlreadyProcessed(error)) {
        return settleFriendRequest(friendId);
      }
    },
    onSettled: (_data: unknown, _error: unknown, friendId: number) => {
      unlockFriendRequest(friendId);
    },
  };

  const acceptMutation = useMutation({
    mutationFn: acceptFriend,
    ...friendRequestMutationOptions,
    onSuccess: (_data: unknown, friendId: number) => {
      mixpanelTrack.friendAdded({
        method: "요청 수락",
        location: "친구 관리 목록",
        friendId,
      });
      return settleFriendRequest(friendId);
    },
  });

  // 거절은 DELETE가 아닌 전용 API를 쓴다. 서버가 PENDING일 때만 지우므로, 다른 기기에서
  // 먼저 수락된 요청에 거절이 늦게 도착해도 친구 관계가 지워지지 않는다(409).
  const rejectMutation = useMutation({
    mutationFn: rejectFriendRequest,
    ...friendRequestMutationOptions,
  });

  const [processingFriendId, setProcessingFriendId] = useState<number | null>(
    null,
  );
  const isFriendRequestActionPending = processingFriendId !== null;

  const handleFriendRequestAction = (
    type: "accept" | "reject",
    friendId: number,
  ) => {
    // 연타·다른 화면에서의 동시 처리를 동기 잠금으로 막는다.
    if (!tryLockFriendRequest(friendId)) return;
    setProcessingFriendId(friendId);
    const mutation = type === "accept" ? acceptMutation : rejectMutation;
    mutation.mutate(friendId, {
      onError: (error) => {
        if (isFriendRequestAlreadyProcessed(error)) return;
        const msg = (error as { response?: { data?: { msg?: string } } })
          .response?.data?.msg;
        void showAlert(
          msg ||
            (type === "accept"
              ? "친구 요청을 수락하지 못했어요."
              : "친구 요청을 거절하지 못했어요."),
        );
      },
      onSettled: () => {
        setProcessingFriendId(null);
        setConfirmModal(null);
      },
    });
  };

  const chatMutation = useMutation({
    mutationFn: async (targetFriendIds: number[]) =>
      createPersonalChatRoom(targetFriendIds),
    onSuccess: (res: { data?: { id?: string; roomId?: string }; id?: string; roomId?: string }) => {
      const roomData = res.data || res;
      const roomId = roomData.id || roomData.roomId;
      if (roomId) {
        if (isShareMode && sharePayload) {
          navigate(
            `${ROUTES.CHAT.ROOT}/${roomId}?sharePayload=${sharePayload}`,
          );
        } else {
          navigate(`${ROUTES.CHAT.ROOT}/${roomId}`);
        }
      }
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "채팅방 생성에 실패했어요."));
    },
  });

  const friends = useMemo(() => customFriends || friendsRes?.data || [], [customFriends, friendsRes]);
  const pendingRequests = useMemo(() => pendingRes?.data || [], [pendingRes]);

  // 알림(딥링크)으로 들어와 이 뷰가 스와이퍼 슬라이드로 마운트되면 받은 요청/친구
  // 목록은 마운트 뒤에 비동기로 도착한다. 부모의 autoHeight는 그 시점에 다시
  // 계산되지 않아 "받은 친구 요청"이 슬라이드 밖으로 잘린다. 도착할 때마다 알린다.
  useEffect(() => {
    onContentHeightChange?.();
  }, [pendingRequests.length, friends.length, onContentHeightChange]);

  // Filtering and sorting
  const filteredFriends = useMemo(() => {
    let result = friends;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (f) =>
          f.nickname.toLowerCase().includes(term) ||
          getDisplayName(f).toLowerCase().includes(term) ||
          (f.friendAlias && f.friendAlias.toLowerCase().includes(term)) ||
          (f.studentId && f.studentId.includes(term)),
      );
    }
    return [...result].sort((a, b) => {
      const nameA = a.friendAlias || getDisplayName(a);
      const nameB = b.friendAlias || getDisplayName(b);
      return sortOrder === "asc"
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });
  }, [friends, searchTerm, sortOrder]);

  useEffect(() => {
    onFilteredFriendsChange?.(filteredFriends);
  }, [filteredFriends, onFilteredFriendsChange]);

  const favoriteFriends = useMemo(() => {
    return filteredFriends.filter((f) => favoriteIds.includes(f.friendId));
  }, [filteredFriends, favoriteIds]);

  const regularFriends = useMemo(() => {
    return filteredFriends;
  }, [filteredFriends]);

  const handleRowClick = (friendId: number, rowId: string) => {
    if (preventClick.current) {
      preventClick.current = false;
      if (preventClickResetTimer.current) {
        clearTimeout(preventClickResetTimer.current);
        preventClickResetTimer.current = null;
      }
      return;
    }
    if (isSelectionMode) {
      onToggleSelect?.(friendId);
    } else {
      if (expandedId !== rowId) {
        // 펼친 행에 "시간표 비교" 버튼이 나타난다.
        mixpanelTrack.friendCompareExposed("친구 목록 펼침", { friend_id: friendId });
      }
      setExpandedId((prev) => (prev === rowId ? null : rowId));
    }
  };

  const handlePressCancelInternal = useCallback(() => {
    if (internalLongPressTimer.current) {
      clearTimeout(internalLongPressTimer.current);
      internalLongPressTimer.current = null;
    }
    touchStartPos.current = null;
    onPressCancel?.();
  }, [onPressCancel]);

  const handlePressStartInternal = useCallback(
    (friendId: number) => {
      if (isSelectionMode) {
        preventClick.current = false;
        return;
      }
      preventClick.current = false;
      if (preventClickResetTimer.current) {
        clearTimeout(preventClickResetTimer.current);
        preventClickResetTimer.current = null;
      }
      if (internalLongPressTimer.current) {
        clearTimeout(internalLongPressTimer.current);
      }
      internalLongPressTimer.current = setTimeout(() => {
        preventClick.current = true;
        setExpandedId(null);
        if (navigator.vibrate) {
          navigator.vibrate(50);
        }
        if (onLongPress) {
          onLongPress(friendId);
        } else if (onPressStart) {
          onPressStart(friendId);
        }
        if (preventClickResetTimer.current) {
          clearTimeout(preventClickResetTimer.current);
        }
        preventClickResetTimer.current = setTimeout(() => {
          preventClick.current = false;
          preventClickResetTimer.current = null;
        }, 300);
      }, 600);
    },
    [isSelectionMode, onLongPress, onPressStart],
  );

  const handleTouchStart = useCallback(
    (friendId: number, e: React.TouchEvent) => {
      const touch = e.touches[0];
      touchStartPos.current = { x: touch.clientX, y: touch.clientY };
      handlePressStartInternal(friendId);
    },
    [handlePressStartInternal],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!touchStartPos.current) return;
      const touch = e.touches[0];
      const diffX = Math.abs(touch.clientX - touchStartPos.current.x);
      const diffY = Math.abs(touch.clientY - touchStartPos.current.y);
      if (diffX > 10 || diffY > 10) {
        handlePressCancelInternal();
      }
    },
    [handlePressCancelInternal],
  );

  const renderFriendRows = (list: typeof filteredFriends, prefix: string) => {
    return list.map((friend) => {
      const rowId = `${prefix}-${friend.friendId}`;
      const isSelected = selectedIds.includes(friend.friendId);
      const isExpanded = expandedId === rowId;

      const year = getFriendStudentYear(friend.studentId);
      const safeFireId = normalizeProfileImageId(
        friend.fireId,
        DEFAULT_PROFILE_IMAGE_ID,
      );

      const showDetail = !isSelectionMode && isExpanded;

      return (
        <FriendRowWrapper
          key={friend.friendId}
          $expanded={isExpanded}
          $isSelected={isSelectionMode && isSelected}
        >
          <RowInner>
            <RowHeader
              onMouseDown={() => handlePressStartInternal(friend.friendId)}
              onMouseUp={handlePressCancelInternal}
              onMouseLeave={handlePressCancelInternal}
              onTouchStart={(e) => handleTouchStart(friend.friendId, e)}
              onTouchEnd={handlePressCancelInternal}
              onTouchMove={handleTouchMove}
              onClick={() => handleRowClick(friend.friendId, rowId)}
            >
              <Ripple />
              <ProfileArea
                onClick={(e) => {
                  if (isShareMode) return;
                  e.stopPropagation();
                  if (preventClick.current) {
                    preventClick.current = false;
                    return;
                  }
                  if (onProfileClick) {
                    onProfileClick(friend);
                  } else {
                    setSelectedFriendId(friend.friendId);
                    setSelectedMyId(null);
                    setIsProfileModalOpen(true);
                  }
                }}
              >
                <ProfileImage
                  src={`https://portal.inuappcenter.kr/images/profile/${safeFireId}`}
                  alt="Profile"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://portal.inuappcenter.kr/images/profile/default.png";
                  }}
                />
              </ProfileArea>
              {/* 별명 → 실명 → 닉네임 순 (표시명 규칙, FR-093) */}
              <NameRow>{friend.friendAlias || getDisplayName(friend)}</NameRow>
              {isSelectionMode && (
                <SelectionCheckbox $selected={isSelected}>
                  {isSelected && <CheckIcon size={16} color="var(--text-on-brand)" />}
                </SelectionCheckbox>
              )}
            </RowHeader>

            <ExpandedDetailWrapper $expanded={showDetail}>
              <ExpandedDetailInner>
                <DetailContent>
                  <StudentInfoRow>
                    {year ? `${year} · ` : ""}
                    {friend.department ?? "-"}
                  </StudentInfoRow>
                  <ActionButtonRow>
                    <CircleActionButton
                      className="warn"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(
                          `${ROUTES.TIMETABLE.COMPARE}?ids=${friend.friendId}`,
                        );
                      }}
                      title="시간표 비교"
                    >
                      <AlarmIcon />
                    </CircleActionButton>
                    <CircleActionButton
                      onClick={(e) => {
                        e.stopPropagation();
                        chatMutation.mutate([friend.friendId]);
                      }}
                      disabled={chatMutation.isPending}
                      title="1:1 채팅"
                    >
                      <ChatBubbleIcon />
                    </CircleActionButton>
                    <CircleActionButton
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFriendId(friend.friendId);
                        setSelectedMyId(null);
                        setIsProfileModalOpen(true);
                      }}
                      title="프로필 상세"
                    >
                      <UserIcon />
                    </CircleActionButton>
                  </ActionButtonRow>
                </DetailContent>
              </ExpandedDetailInner>
            </ExpandedDetailWrapper>
          </RowInner>
        </FriendRowWrapper>
      );
    });
  };

  const safeMyFireId = normalizeProfileImageId(
    userInfo?.fireId,
    DEFAULT_PROFILE_IMAGE_ID,
  );

  return (
    <ViewWrapper>
      <UserProfileModal
        memberId={selectedMyId}
        friendId={selectedFriendId}
        isOpen={isProfileModalOpen}
        onOpenChange={setIsProfileModalOpen}
        isFavorite={
          selectedFriendId !== null && favoriteIds.includes(selectedFriendId)
        }
        onToggleFavorite={handleToggleFavorite}
      />
      <Modal
        isOpen={confirmModal !== null}
        onClose={() => {
          // 처리 중에는 닫지 않는다. 결과를 못 본 채 다시 눌러 중복 요청을 만들기 쉽다.
          if (isFriendRequestActionPending) return;
          setConfirmModal(null);
        }}
        title={
          confirmModal?.type === "accept"
            ? "친구 요청 수락"
            : "친구 요청 거절"
        }
        description={
          confirmModal?.type === "accept"
            ? `${confirmModal.nickname}님의 친구 요청을 수락하시겠습니까?`
            : `${confirmModal?.nickname}님의 친구 요청을 거절하시겠습니까?`
        }
        primaryButton={{
          text: confirmModal?.type === "accept" ? "수락" : "거절",
          variant: confirmModal?.type === "accept" ? "brand" : "danger",
          disabled: isFriendRequestActionPending,
          loading: isFriendRequestActionPending,
          onClick: () => {
            if (!confirmModal) return;
            handleFriendRequestAction(confirmModal.type, confirmModal.friendId);
          },
        }}
        secondaryButton={{
          text: "취소",
          disabled: isFriendRequestActionPending,
          onClick: () => setConfirmModal(null),
        }}
      />

      {/* 1. 내 프로필 카드 */}
      {showMyProfile &&
        isLoggedIn &&
        !searchTerm.trim() &&
        !isShareMode &&
        !isSelectionMode && (
          <>
            <SectionHeader>내 프로필</SectionHeader>
            <FriendListContainer style={{ marginBottom: "16px" }}>
              <MyProfileRow
                onClick={() => {
                  setSelectedMyId(userInfo.id);
                  setSelectedFriendId(null);
                  setIsProfileModalOpen(true);
                }}
              >
                <Ripple />
                <ProfileArea>
                  <ProfileImage
                    src={`https://portal.inuappcenter.kr/images/profile/${safeMyFireId}`}
                    alt="Profile"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://portal.inuappcenter.kr/images/profile/default.png";
                    }}
                  />
                </ProfileArea>
                <MyProfileInfo>
                  <MyProfileName>{getDisplayName(userInfo)}</MyProfileName>
                  <MyProfileDepartment>
                    {userInfo.department || "학과 정보 없음"}
                  </MyProfileDepartment>
                </MyProfileInfo>
                <Icon
                  name="chevron-right"
                  size={20}
                  color="var(--text-tertiary)"
                />
              </MyProfileRow>
            </FriendListContainer>
          </>
        )}

      {/* 2. 받은 친구 요청 */}
      {showPendingRequests &&
        pendingRequests.length > 0 &&
        !searchTerm.trim() &&
        !isShareMode &&
        !isSelectionMode && (
          <>
            <SectionHeader>
              받은 친구 요청 ({pendingRequests.length})
            </SectionHeader>
            <FriendListContainer style={{ marginBottom: "16px" }}>
              {pendingRequests.map((req, index) => (
                <div key={req.friendId} style={{ width: "100%" }}>
                  <SocialUserCard
                    name={req.nickname}
                    subtitle={req.studentId}
                    fireId={req.fireId}
                    onActionClick={() =>
                      setConfirmModal({
                        type: "accept",
                        friendId: req.friendId,
                        nickname: req.nickname,
                      })
                    }
                    onSecondaryActionClick={() =>
                      setConfirmModal({
                        type: "reject",
                        friendId: req.friendId,
                        nickname: req.nickname,
                      })
                    }
                    actionLabel="수락"
                    secondaryActionLabel="거절"
                    actionsDisabled={isFriendRequestActionPending}
                  />
                  {index < pendingRequests.length - 1 && (
                    <Divider margin="0" />
                  )}
                </div>
              ))}
            </FriendListContainer>
          </>
        )}

      {/* 3. 내 친구 목록 헤더 및 정렬 */}
      <StatusSection>
        <TotalCountText>내 친구 ({filteredFriends.length})</TotalCountText>
        <SortIndicator
          onClick={() =>
            setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
          }
        >
          <span>{sortOrder === "asc" ? "오름차순" : "내림차순"}</span>
          {sortOrder === "asc" ? (
            <ArrowDownAZ size={18} color="var(--gray-500)" />
          ) : (
            <ArrowUpZA size={18} color="var(--gray-500)" />
          )}
        </SortIndicator>
      </StatusSection>

      {/* 4. 친구 리스트 렌더링 */}
      {friendsLoading ? (
        <FriendListContainer>
          {[1, 2, 3, 4, 5].map((i, idx) => (
            <div key={i} style={{ width: "100%" }}>
              <div
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  display: "flex",
                  gap: "12px",
                  alignItems: "center",
                  boxSizing: "border-box",
                }}
              >
                <Skeleton width="40px" height="40px" circle />
                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <Skeleton width="120px" height="18px" />
                  <Skeleton width="180px" height="14px" />
                </div>
              </div>
              {idx < 4 && <Divider margin="0" />}
            </div>
          ))}
        </FriendListContainer>
      ) : filteredFriends.length > 0 ? (
        <>
          {favoriteFriends.length > 0 && !searchTerm.trim() && (
            <>
              <SectionHeader>즐겨찾기 ({favoriteFriends.length})</SectionHeader>
              <FriendListContainer style={{ marginBottom: "16px" }}>
                {renderFriendRows(favoriteFriends, "fav")}
              </FriendListContainer>
            </>
          )}

          {regularFriends.length > 0 && (
            <>
              {favoriteFriends.length > 0 && !searchTerm.trim() && (
                <SectionHeader>친구 ({regularFriends.length})</SectionHeader>
              )}
              <FriendListContainer>
                {renderFriendRows(regularFriends, "reg")}
              </FriendListContainer>
            </>
          )}
        </>
      ) : (
        <FriendListContainer>
          <EmptyContainer>
            <EmptyFriendsIllust />
            <EmptyTitle>
              {searchTerm ? "검색 결과가 없어요" : "친구가 없어요"}
            </EmptyTitle>
            <EmptyDescription>
              {searchTerm
                ? "다른 닉네임이나 학번으로 검색해보세요."
                : "+ 버튼을 눌러 친구를 추가하고\n친구와 시간표를 비교해보세요."}
            </EmptyDescription>
          </EmptyContainer>
        </FriendListContainer>
      )}
    </ViewWrapper>
  );
}

const ViewWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
`;

const StatusSection = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding-left: 12px;
  padding-right: 2px;
  margin-bottom: 4px;
  box-sizing: border-box;
`;

const TotalCountText = styled.span`
  font-family: Pretendard;
  font-weight: 500;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-tertiary);
`;

const SortIndicator = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 2px;
  height: 32px;
  padding: 0 2px;
  font-family: Pretendard;
  font-weight: 500;
  font-size: 14px;
  line-height: 1.4;
  color: var(--text-tertiary);
  cursor: pointer;
`;

const SectionHeader = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-secondary);
  margin: 8px 0 8px 4px;
`;

const FriendListContainer = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
  overflow: hidden;
`;

const MyProfileRow = styled.div`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 14px 16px;
  width: 100%;
  box-sizing: border-box;
  cursor: pointer;
  background-color: transparent;
`;

const MyProfileInfo = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-left: 12px;
  overflow: hidden;
`;

const MyProfileName = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 22px;
  color: var(--text-primary);
`;

const MyProfileDepartment = styled.div`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-tertiary);
`;

const FriendRowWrapper = styled.div<{ $expanded: boolean; $isSelected?: boolean }>`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
  border-bottom: 1px solid var(--border-default);
  background-color: ${({ $isSelected }) =>
    $isSelected ? "var(--bg-brand)" : "transparent"};
  user-select: none;
  -webkit-user-select: none;
  transition: background-color 0.15s ease-in-out;

  &:last-child {
    border-bottom: none;
  }
`;

const RowInner = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
`;

const RowHeader = styled.div`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 12px 16px;
  width: 100%;
  box-sizing: border-box;
  cursor: pointer;
`;

const ProfileArea = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  position: relative;
  cursor: pointer;
  border-radius: 999px;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.92);
  }
`;

const ProfileImage = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 999px;
  object-fit: cover;
  background-color: var(--border-brand-subtle);
`;

const SelectionCheckbox = styled.div<{ $selected: boolean }>`
  width: 24px;
  height: 24px;
  border-radius: 8px;
  background-color: ${({ $selected }) =>
    $selected ? "var(--interactive-primary)" : "var(--bg-subtle)"};
  border: 1px solid
    ${({ $selected }) =>
      $selected ? "var(--interactive-primary)" : "var(--border-strong)"};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-left: 12px;
  box-sizing: border-box;
  transition: all 0.15s ease-in-out;
`;

const NameRow = styled.div`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  line-height: 24px;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  min-height: 40px;
  margin-left: 12px;
  box-sizing: border-box;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ExpandedDetailWrapper = styled.div<{ $expanded: boolean }>`
  display: grid;
  grid-template-rows: ${({ $expanded }) => ($expanded ? "1fr" : "0fr")};
  transition:
    grid-template-rows 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    visibility 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  width: 100%;
  overflow: hidden;
  visibility: ${({ $expanded }) => ($expanded ? "visible" : "hidden")};
`;

const ExpandedDetailInner = styled.div`
  min-height: 0;
  width: 100%;
`;

const DetailContent = styled.div`
  padding: 4px 16px 12px 68px;
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
`;

const StudentInfoRow = styled.div`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-tertiary);
  margin-bottom: 12px;
`;

const ActionButtonRow = styled.div`
  display: flex;
  flex-direction: row;
  gap: 12px;
  align-items: center;
`;

const CircleActionButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 999px;
  border: 1px solid var(--border-brand-subtle);
  background-color: var(--bg-brand);
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
  transition: all 0.2s ease-in-out;

  &:active {
    transform: scale(0.95);
    background-color: var(--border-brand-subtle);
  }

  &.warn,
  &.fav {
    border: 1px solid var(--border-warn);
    background-color: var(--bg-warn);

    &:active {
      background-color: var(--border-warn);
    }
  }
`;

const EmptyContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  box-sizing: border-box;
  width: 100%;
`;

const EmptyTitle = styled.h3`
  font-family: Pretendard;
  font-weight: 600;
  font-size: 18px;
  line-height: 28px;
  color: var(--text-primary);
  margin: 16px 0 6px 0;
  text-align: center;
`;

const EmptyDescription = styled.p`
  font-family: Pretendard;
  font-weight: 400;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-secondary);
  margin: 0;
  text-align: center;
  white-space: pre-line;
`;