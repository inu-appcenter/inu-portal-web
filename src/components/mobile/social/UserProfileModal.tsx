import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { getApiErrorMessage, getApiErrorStatus } from "@/utils/apiError";
import {
  getAlreadyProcessedFriendRequestNotice,
  isFriendRequestAlreadyProcessed,
  tryLockFriendRequest,
  unlockFriendRequest,
} from "@/utils/friendRequestLock";
import { Drawer } from "vaul";
import styled from "styled-components";
import { safeBottom } from "@/styles/safeArea";
import { useState, useEffect } from "react";
import EditFriendAliasModal from "./EditFriendAliasModal";
import Modal from "@/components/common/Modal";
import { UserCheck, Edit3, Ban, LogOut } from "lucide-react";
import Icon from "@/components/common/Icon";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  requestFriend,
  acceptFriend,
  deleteFriend,
  rejectFriendRequest,
  cancelFriendRequest,
  updateFriendAlias,
  getFriendProfile,
} from "@/apis/friends";
import {
  normalizeProfileImageId,
  DEFAULT_PROFILE_IMAGE_ID,
} from "@/utils/userInfo";
import findTitleOrCode from "@/utils/findTitleOrCode";
import { useNavigate } from "react-router-dom";
import useUserStore from "@/stores/useUserStore";
import { blockUser } from "@/apis/blocks";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import {
  kickMember,
  delegateOwner,
  createPersonalChatRoom,
  getChatRoomMemberProfile,
  createDirectPersonalChatRoom,
} from "@/apis/chat";
import { ROUTES } from "@/constants/routes";
import { mixpanelTrack } from "@/utils/mixpanel";
import { useFriendCompareExposure } from "@/hooks/useFriendCompareExposure";

const StyledOverlay = styled(Drawer.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 6000;
  background-color: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(2px);
`;

const StyledContent = styled(Drawer.Content)`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  margin: 0 auto;
  width: 100%;
  max-width: 500px;
  background-color: var(--bg-base);
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  z-index: 6001;
  display: flex;
  flex-direction: column;
  outline: none;
  padding-bottom: ${safeBottom(20)};
`;

const Header = styled.div`
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  width: 100%;
  box-sizing: border-box;
`;

const HeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
`;

const SheetHandle = styled.div`
  position: absolute;
  left: 50%;
  top: 10px;
  transform: translateX(-50%);
  width: 40px;
  height: 5px;
  background-color: var(--gray-200);
  border-radius: 3px;
  cursor: grab;
  &:active {
    cursor: grabbing;
  }
`;



const IconButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  &:active {
    background-color: var(--bg-muted);
  }
`;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 24px 24px 24px;
`;

const LoadingArea = styled.div`
  padding: 40px 0;
  color: var(--text-tertiary);
  font-size: 15px;
`;

const ProfileImageWrapper = styled.div`
  width: 80px;
  height: 80px;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 16px;
  background-color: var(--bg-muted);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
`;

const ProfileImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const UserInfoArea = styled.div`
  text-align: center;
  margin-bottom: 32px;
`;

const NicknameArea = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: 4px;
`;

const Nickname = styled.h2`
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
`;

const EditAliasButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  &:active {
    background-color: var(--bg-muted);
  }
`;

const Alias = styled.span`
  font-size: 16px;
  font-weight: 500;
  color: var(--interactive-primary);
`;

const SubInfo = styled.p`
  font-size: 15px;
  color: var(--text-tertiary);
  margin: 0;
`;

const ActionArea = styled.div`
  width: 100%;
`;

const VerticalButtonGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const ButtonGroup = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 100%;
`;

const ActionButton = styled.button<{ $variant: "primary" | "secondary" | "danger" }>`
  width: 100%;
  padding: 16px;
  border-radius: 16px;
  font-size: 16px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s;

  background-color: ${({ $variant }) => {
    if ($variant === "primary") return "var(--interactive-primary)";
    if ($variant === "danger") return "var(--bg-error)";
    return "var(--bg-muted)";
  }};
  color: ${({ $variant }) => {
    if ($variant === "primary") return "var(--text-on-brand)";
    if ($variant === "danger") return "var(--text-error)";
    return "var(--text-secondary)";
  }};

  &:active:not(:disabled) {
    transform: scale(0.97);
    opacity: 0.8;
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const HorizontalButtonGroup = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;
  gap: 20px;
  width: 100%;
`;

const CircleActionButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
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

  &.warn {
    border: 1px solid var(--border-warn);
    background-color: var(--bg-warn);
    
    &:active {
      background-color: var(--border-warn);
    }
  }

  &.fav {
    border: 1px solid var(--border-warn);
    background-color: var(--bg-warn);
    
    &:active {
      background-color: var(--border-warn);
    }
  }
`;

const AlarmIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="13" r="7.5" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M12 9V13L14 15" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M5 3L8 1.3" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19 3L16 1.3" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M6 20L4.5 21.5" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M18 20L19.5 21.5" stroke="var(--text-warn)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const ChatBubbleIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="var(--interactive-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

interface UserProfileModalProps {
  memberId?: number | null;
  chatRoomMemberId?: number | null;
  friendId?: number | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  roomContext?: {
    roomId: number | string;
    chatType: string;
    participantCount: number;
    isOwner: boolean;
    isOfficial?: boolean;
    isAnonymous?: boolean;
  };
  isFavorite?: boolean;
  onToggleFavorite?: (friendId: number) => void;
}

export default function UserProfileModal({
  memberId,
  chatRoomMemberId,
  friendId,
  isOpen,
  onOpenChange,
  roomContext,
  isFavorite,
  onToggleFavorite,
}: UserProfileModalProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const [isAliasModalOpen, setIsAliasModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);
  const isAdmin = userInfo?.role?.toLowerCase() === "admin";

  const isChatContext = !!roomContext && !!chatRoomMemberId;
  const isFriendContext = !isChatContext && !!friendId;
  // memberId만 있고 chat/friend context가 없을 때 = 내 프로필
  const isSelfProfile = !!memberId && !isChatContext && !isFriendContext;
  const isConfirmModalOpen = deleteConfirmOpen || blockConfirmOpen || isAliasModalOpen;
  useSheetBackHandler(isOpen, () => onOpenChange(false));

  const deleteMutation = useMutation({
    mutationFn: (targetFriendId: number) => deleteFriend(targetFriendId),
    onSuccess: () => {
      void showAlert("친구를 삭제했어요.");
      onOpenChange(false);
      queryClient.removeQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
      queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
    },
    onError: (err: unknown) => {
      void showAlert(getApiErrorMessage(err, "친구 삭제에 실패했어요."));
    },
  });

  const blockMutation = useMutation({
    mutationFn: (targetId: number) => blockUser(targetId),
    onSuccess: () => {
      void showAlert("사용자를 차단했어요.");
      onOpenChange(false);
      queryClient.removeQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
      queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
      queryClient.invalidateQueries({ queryKey: ["blockedUsers"] });
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "차단에 실패했어요."));
    },
  });

  // 받은 요청 거절·보낸 요청 취소는 친구 삭제(DELETE)와 달리 PENDING일 때만 지우는 전용 API를 쓴다.
  // 늦게 도착한 거절·취소가 다른 기기에서 먼저 맺어진 친구 관계를 지우지 않게 하려는 것.
  // 성공·404(요청이 이미 없음)면 친구 관계 ID로 연 프로필은 다시 불러올 수 없으니 닫고,
  // 409(이미 수락됨)면 프로필을 새로 불러와 친구 상태로 보여 준다.
  const closeAfterRequestRemoved = () => {
    onOpenChange(false);
    queryClient.removeQueries({ queryKey: ["userProfile"] });
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
    queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
  };

  const refreshAfterAlreadyAccepted = (err: unknown) => {
    queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    queryClient.invalidateQueries({ queryKey: ["friends"] });
    queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
    queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
    const notice = getAlreadyProcessedFriendRequestNotice(err);
    if (notice) void showAlert(notice);
  };

  const handleRequestRemovalError = (err: unknown, fallback: string) => {
    if (isFriendRequestAlreadyProcessed(err)) {
      if (getAlreadyProcessedFriendRequestNotice(err)) {
        refreshAfterAlreadyAccepted(err);
      } else {
        closeAfterRequestRemoved();
      }
      return;
    }
    const msg = (err as { response?: { data?: { msg?: string } } }).response
      ?.data?.msg;
    void showAlert(msg || fallback);
  };

  // 잠금 해제는 모달이 닫혀도 실행되도록 useMutation 옵션에 둔다.
  const cancelRequestMutation = useMutation({
    mutationFn: (targetFriendId: number) => cancelFriendRequest(targetFriendId),
    onSuccess: () => {
      void showAlert("친구 요청을 취소했어요.");
      closeAfterRequestRemoved();
    },
    onError: (err: unknown) =>
      handleRequestRemovalError(err, "친구 요청을 취소하지 못했어요."),
    onSettled: (_data, _err, targetFriendId) =>
      unlockFriendRequest(targetFriendId),
  });

  const rejectRequestMutation = useMutation({
    mutationFn: (targetFriendId: number) => rejectFriendRequest(targetFriendId),
    onSuccess: () => {
      void showAlert("친구 요청을 거절했어요.");
      closeAfterRequestRemoved();
    },
    onError: (err: unknown) =>
      handleRequestRemovalError(err, "친구 요청을 거절하지 못했어요."),
    onSettled: (_data, _err, targetFriendId) =>
      unlockFriendRequest(targetFriendId),
  });

  const isDeletingOrBlocking =
    deleteMutation.isPending ||
    blockMutation.isPending ||
    cancelRequestMutation.isPending ||
    rejectRequestMutation.isPending;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["userProfile", { roomId: roomContext?.roomId, chatRoomMemberId, friendId, memberId }],
    queryFn: async () => {
      if (isChatContext) {
        return getChatRoomMemberProfile(roomContext.roomId, chatRoomMemberId!);
      }
      if (isFriendContext) {
        return getFriendProfile(friendId!);
      }
      throw new Error("No context provided for profile query");
    },
    enabled:
      (isChatContext || isFriendContext) &&
      isOpen &&
      !isDeletingOrBlocking &&
      !deleteConfirmOpen &&
      !blockConfirmOpen,
    retry: false,
  });

  // 내 프로필인 경우 userInfo를 profile 형태로 변환해 직접 사용
  const selfProfile = isSelfProfile && userInfo && userInfo.id > 0
    ? {
      memberId: userInfo.id,
      nickname: userInfo.nickname,
      department: userInfo.department,
      maskedStudentId: undefined as string | undefined,
      fireId: userInfo.fireId,
      friendStatus: "SELF" as const,
      friendAlias: undefined as string | undefined,
      friendId: undefined as number | undefined,
    }
    : null;

  const profile = selfProfile ?? data?.data;

  // 에러 처리 (차단된 유저 등 404 에러 시 안전하게 닫기)
  useEffect(() => {
    if (isError && isOpen && !isDeletingOrBlocking) {
      if (getApiErrorStatus(error) === 404) {
        void showAlert("존재하지 않거나 차단된 사용자예요.");
      } else {
        void showAlert(getApiErrorMessage(error, "친구 정보를 확인할 수 없어요."));
      }
      onOpenChange(false);
    }
  }, [isError, isOpen, isDeletingOrBlocking, error, onOpenChange]);

  const requestMutation = useMutation({
    mutationFn: (
      target:
        | string
        | { chatRoomMemberId?: number; targetMemberId?: number; nickname?: string },
    ) => requestFriend(target),
    onSuccess: () => {
      void showAlert("친구 요청을 보냈어요.");
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
    },
    onError: (err: unknown) => {
      void showAlert(getApiErrorMessage(err, "친구 요청에 실패했어요."));
    },
  });

  const refreshAfterAccept = () => {
    queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    queryClient.invalidateQueries({ queryKey: ["pendingFriends"] });
    queryClient.invalidateQueries({ queryKey: ["friends"] });
  };

  // 같은 요청을 친구 목록 모달에서도 처리할 수 있어 friendRequestLock으로 함께 잠근다.
  const acceptMutation = useMutation({
    mutationFn: (friendId: number) => acceptFriend(friendId),
    onSuccess: (_res, friendId) => {
      mixpanelTrack.friendAdded({
        method: "요청 수락",
        location: "프로필 모달",
        friendId,
      });
      void showAlert("친구 요청을 수락했어요.");
      refreshAfterAccept();
    },
    onError: (err: unknown) => {
      if (isFriendRequestAlreadyProcessed(err)) {
        refreshAfterAccept();
        return;
      }
      const msg = (err as { response?: { data?: { msg?: string } } }).response
        ?.data?.msg;
      void showAlert(msg || "친구 요청을 수락하지 못했어요.");
    },
    onSettled: (_data, _err, friendId) => unlockFriendRequest(friendId),
  });

  const updateAliasMutation = useMutation({
    mutationFn: ({ friendId, alias }: { friendId: number; alias: string }) =>
      updateFriendAlias(friendId, alias),
    onSuccess: () => {
      void showAlert("별명이 수정되었어요.");
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      queryClient.invalidateQueries({ queryKey: ["friends"] });
    },
    onError: (err: unknown) => {
      void showAlert(getApiErrorMessage(err, "별명 수정에 실패했어요."));
    },
  });

  const handleEditAlias = () => {
    if (!profile?.friendId) return;
    setIsAliasModalOpen(true);
  };

  const handleConfirmAliasUpdate = async (newAlias: string) => {
    if (!profile?.friendId) return;
    await updateAliasMutation.mutateAsync({
      friendId: profile.friendId,
      alias: newAlias,
    });
  };

  const handleAction = () => {
    if (!profile) return;

    switch (profile.friendStatus) {
      case "NONE":
        if (isChatContext && chatRoomMemberId) {
          requestMutation.mutate({
            chatRoomMemberId,
            nickname: profile.nickname,
          });
        } else {
          requestMutation.mutate(profile.nickname);
        }
        break;
      case "PENDING":
        void (async () => {
          const confirmed = await showConfirm("친구 요청을 취소할까요?", {
            confirmText: "취소하기",
            confirmVariant: "danger",
          });
          if (confirmed) {
            const targetId = profile.friendId;
            if (targetId && tryLockFriendRequest(targetId)) {
              cancelRequestMutation.mutate(targetId);
            }
          }
        })();
        break;
      case "RECEIVED":
        void (async () => {
          const confirmed = await showConfirm("친구 요청을 수락할까요?");
          if (confirmed) {
            const targetId = profile.friendId;
            if (targetId && tryLockFriendRequest(targetId)) {
              acceptMutation.mutate(targetId);
            }
          }
        })();
        break;
      case "ACCEPTED":
        setDeleteConfirmOpen(true);
        break;
    }
  };

  const handleReject = async () => {
    const targetId = profile?.friendId;
    if (!targetId) return;
    const confirmed = await showConfirm("친구 요청을 거절할까요?", {
      confirmText: "거절",
      confirmVariant: "danger",
    });
    if (confirmed) {
      if (tryLockFriendRequest(targetId)) rejectRequestMutation.mutate(targetId);
    }
  };

  const chatMutation = useMutation({
    mutationFn: async () => {
      if (isChatContext) {
        return createDirectPersonalChatRoom(roomContext.roomId, chatRoomMemberId!);
      } else {
        return createPersonalChatRoom([friendId!]);
      }
    },
    onSuccess: (res) => {
      const roomId = res.data.id;
      navigate(`/chat/${roomId}`);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "1대1 채팅방 생성에 실패했어요."));
    },
  });

  const handleStartChat = () => {
    if (isChatContext && !chatRoomMemberId) return;
    if (isFriendContext && !friendId) return;
    chatMutation.mutate();
  };

  const kickMutation = useMutation({
    mutationFn: (targetChatRoomMemberId: number) =>
      kickMember(roomContext!.roomId, targetChatRoomMemberId),
    onSuccess: () => {
      void showAlert("멤버를 강퇴했어요.");
      queryClient.invalidateQueries({
        queryKey: ["chatMembers", roomContext?.roomId],
      });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "강퇴에 실패했어요."));
    },
  });

  const delegateMutation = useMutation({
    mutationFn: (newOwnerChatRoomMemberId: number) =>
      delegateOwner(roomContext!.roomId, newOwnerChatRoomMemberId),
    onSuccess: () => {
      void showAlert("방장을 위임했어요.");
      queryClient.invalidateQueries({
        queryKey: ["chatMembers", roomContext?.roomId],
      });
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "위임에 실패했어요."));
    },
  });

  const handleBlock = () => {
    if (!profile) return;
    setBlockConfirmOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!profile?.friendId) return;
    deleteMutation.mutate(profile.friendId);
    setDeleteConfirmOpen(false);
  };

  const handleConfirmBlock = () => {
    if (!profile) return;
    const blockTargetId = profile.memberId || friendId || chatRoomMemberId;
    if (!blockTargetId) {
      void showAlert("차단 대상을 찾을 수 없어요.");
      return;
    }
    blockMutation.mutate(blockTargetId);
    setBlockConfirmOpen(false);
  };

  const handleKick = async () => {
    if (!profile || !roomContext || !chatRoomMemberId) return;
    const confirmed = await showConfirm(`'${profile.nickname}'님을 강퇴할까요?`, {
      confirmText: "강퇴",
      confirmVariant: "danger",
    });
    if (confirmed) {
      kickMutation.mutate(chatRoomMemberId);
    }
  };

  const handleDelegate = async () => {
    if (!profile || !roomContext || !chatRoomMemberId) return;
    const confirmed = await showConfirm(
      `'${profile.nickname}'님에게 방장을 위임할까요?\n위임하면 방장 권한이 넘어가요.`,
      { confirmText: "위임" },
    );
    if (confirmed) {
      delegateMutation.mutate(chatRoomMemberId);
    }
  };

  const isMe = isSelfProfile || userInfo?.nickname === profile?.nickname;
  const isAnonymousChat = Boolean(roomContext?.isAnonymous);
  const isTargetAdmin = Boolean(
    (profile as { admin?: boolean; isAdmin?: boolean } | undefined)?.admin ??
      (profile as { isAdmin?: boolean } | undefined)?.isAdmin,
  );

  useFriendCompareExposure("프로필 모달", {
    visible: isOpen && !!profile && !isMe && !isTargetAdmin && profile.friendStatus === "ACCEPTED",
  });

  const canManage =
    !isMe &&
    !isTargetAdmin &&
    (roomContext?.isOwner || isAdmin) &&
    roomContext?.chatType === "OPEN";

  const safeFireId = normalizeProfileImageId(profile?.fireId, DEFAULT_PROFILE_IMAGE_ID);

  return (
    <>
      <Drawer.Root
        open={isOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && isConfirmModalOpen) return;
          onOpenChange(nextOpen);
        }}
        dismissible={!isConfirmModalOpen}
        modal={true}
      >
        <Drawer.Portal>
          <StyledOverlay />
          <StyledContent>
            <Header>
              <SheetHandle />
              <HeaderLeft>
                {!isMe && !isTargetAdmin && profile && (
                  <>
                    {profile.friendStatus === "ACCEPTED" && (
                      <IconButton
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAction();
                        }}
                        title="친구 삭제"
                      >
                        <Icon name="user-remove" size={22} color="var(--text-tertiary)" />
                      </IconButton>
                    )}
                    <IconButton
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBlock();
                      }}
                      title="차단"
                    >
                      <Ban size={22} color="var(--text-tertiary)" />
                    </IconButton>
                  </>
                )}
              </HeaderLeft>
              <HeaderRight>
                <IconButton
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onOpenChange(false)}
                  title="닫기"
                >
                  <Icon name="close-md" size={22} color="var(--text-tertiary)" />
                </IconButton>
              </HeaderRight>
            </Header>

            <Body>
              {isLoading ? (
                <LoadingArea>프로필 로딩 중...</LoadingArea>
              ) : profile ? (
                <>
                  <ProfileImageWrapper>
                    <ProfileImage
                      src={`https://portal.inuappcenter.kr/images/profile/${safeFireId}`}
                      alt="Profile"
                    />
                  </ProfileImageWrapper>

                  <UserInfoArea>
                    <NicknameArea>
                      <Nickname>{profile.friendAlias || profile.nickname}</Nickname>
                      {profile.friendAlias && (
                        <Alias>({profile.nickname})</Alias>
                      )}
                      {profile.friendStatus === "ACCEPTED" && (
                        <EditAliasButton onClick={handleEditAlias}>
                          <Edit3 size={16} color="var(--text-tertiary)" />
                        </EditAliasButton>
                      )}
                    </NicknameArea>
                    <SubInfo>
                      {isTargetAdmin
                        ? "INTIP 운영자"
                        : [
                            profile.maskedStudentId &&
                            /^(19|20)\d{2}/.test(profile.maskedStudentId)
                              ? `${profile.maskedStudentId.slice(2, 4)}학번`
                              : "",
                            isMe
                              ? profile.department
                              : findTitleOrCode(profile.department),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </SubInfo>
                  </UserInfoArea>

                  {!isTargetAdmin && (
                  <ActionArea>
                    {isMe ? (
                      <ActionButton
                        onClick={() => navigate(ROUTES.MYPAGE.PROFILE)}
                        $variant="primary"
                      >
                        <Edit3 size={20} />
                        프로필 수정
                      </ActionButton>
                    ) : profile.friendStatus === "ACCEPTED" ? (
                      <HorizontalButtonGroup>
                        <CircleActionButton
                          className="warn"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`${ROUTES.TIMETABLE.COMPARE}?ids=${profile.friendId || friendId}`);
                          }}
                          title="친구 시간표 보기"
                        >
                          <AlarmIcon />
                        </CircleActionButton>
                        
                        <CircleActionButton
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartChat();
                          }}
                          disabled={chatMutation.isPending}
                          title="채팅하기"
                        >
                          <ChatBubbleIcon />
                        </CircleActionButton>

                        {onToggleFavorite && (
                          <CircleActionButton
                            className={isFavorite ? "fav" : ""}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (profile.friendId) {
                                onToggleFavorite(profile.friendId);
                              }
                            }}
                            title="즐겨찾기"
                          >
                            <Icon
                              name="star"
                              size={24}
                              color={isFavorite ? "rgb(255, 193, 7)" : "var(--interactive-primary)"}
                            />
                          </CircleActionButton>
                        )}
                      </HorizontalButtonGroup>
                    ) : (
                      <VerticalButtonGroup>
                        {/* 1층: 친구 수락/거절 또는 친구 요청/대기중 버튼 (익명방에서는 숨김) */}
                        {!isAnonymousChat && profile.friendStatus === "RECEIVED" && (
                          <ButtonGroup>
                            <ActionButton
                              onClick={handleReject}
                              $variant="secondary"
                            >
                              <Icon name="user-remove" size={20} />
                              거절
                            </ActionButton>
                            <ActionButton
                              onClick={handleAction}
                              $variant="primary"
                            >
                              <UserCheck size={20} />
                              수락
                            </ActionButton>
                          </ButtonGroup>
                        )}

                        {!isAnonymousChat && profile.friendStatus === "NONE" && (
                          <ActionButton
                            onClick={handleAction}
                            $variant="primary"
                            disabled={requestMutation.isPending}
                          >
                            <Icon name="user-add" size={20} />
                            친구 요청
                          </ActionButton>
                        )}

                        {!isAnonymousChat && profile.friendStatus === "PENDING" && (
                          <ActionButton
                            onClick={handleAction}
                            $variant="secondary"
                            disabled={cancelRequestMutation.isPending}
                          >
                            <UserCheck size={20} color="var(--text-tertiary)" />
                            요청 대기 중
                          </ActionButton>
                        )}

                        {/* 2층: 강퇴 버튼 (차단은 상단 헤더로 올라갔으므로 강퇴만 조건부 렌더링) */}
                        {canManage && (
                          <ActionButton
                            onClick={handleKick}
                            $variant="danger"
                          >
                            <LogOut size={20} color="var(--text-error)" />
                            강퇴
                          </ActionButton>
                        )}

                        {/* 3층: 방장 위임 */}
                        {canManage && roomContext?.isOwner && !roomContext?.isOfficial && (
                          <ActionButton
                            onClick={handleDelegate}
                            $variant="secondary"
                          >
                            <UserCheck size={20} />
                            방장 위임
                          </ActionButton>
                        )}

                        {/* 4층: 1대1 채팅 버튼 */}
                        <ActionButton
                          onClick={handleStartChat}
                          $variant="primary"
                          disabled={chatMutation.isPending}
                        >
                          <Icon name="chat" size={20} />
                          1대1 채팅
                        </ActionButton>
                      </VerticalButtonGroup>
                    )}
                  </ActionArea>
                  )}
                </>
              ) : (
                <LoadingArea>정보를 불러올 수 없습니다.</LoadingArea>
              )}
            </Body>
          </StyledContent>
        </Drawer.Portal>
      </Drawer.Root>
      <EditFriendAliasModal
        isOpen={isAliasModalOpen}
        onOpenChange={setIsAliasModalOpen}
        currentAlias={profile?.friendAlias || ""}
        onConfirm={handleConfirmAliasUpdate}
      />
      <Modal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="친구 삭제"
        description="친구를 삭제하면 서로의 시간표를 볼 수 없어요"
        primaryButton={{
          text: "삭제",
          onClick: handleConfirmDelete,
          variant: "danger",
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setDeleteConfirmOpen(false),
          variant: "secondary",
        }}
      />
      <Modal
        isOpen={blockConfirmOpen}
        onClose={() => setBlockConfirmOpen(false)}
        title="친구 차단"
        description={"차단하면 서로의 시간표를 볼 수 없고,\n친구 요청도 주고받을 수 없어요"}
        primaryButton={{
          text: "차단",
          onClick: handleConfirmBlock,
          variant: "danger",
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setBlockConfirmOpen(false),
          variant: "secondary",
        }}
      />
    </>
  );
}
