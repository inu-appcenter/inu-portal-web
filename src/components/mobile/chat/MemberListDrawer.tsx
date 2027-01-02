import * as Dialog from "@radix-ui/react-dialog";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { getApiErrorMessage } from "@/utils/apiError";
import styled, { keyframes } from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Crown } from "lucide-react";
import Icon from "@/components/common/Icon";
import Modal from "@/components/common/Modal";
import ChatNotificationModeSheet from "@/components/mobile/chat/ChatNotificationModeSheet";
import {
  getChatNotificationModeMeta,
  resolveGlobalChatMode,
  resolveRoomChatMode,
  type ChatNotificationMode,
} from "@/utils/chatNotificationMode";
import { useNavigate } from "react-router-dom";
import {
  getChatRoomMembers,
  leaveChatRoom,
  closeChatRoom,
  patchRoomNotificationMode,
} from "@/apis/chat";
import useUserStore from "@/stores/useUserStore";
import UserProfileModal from "@/components/mobile/social/UserProfileModal";
import EditChatModal from "@/components/mobile/chat/EditChatModal";
import ChatRoomInfoModal from "@/components/mobile/chat/ChatRoomInfoModal";
import AdminChatRoomMessageModal from "@/components/mobile/admin/AdminChatRoomMessageModal";
import { isWithdrawnNickname } from "@/utils/withdrawnMember";
import { useState } from "react";
import { ChatRoom, ChatRoomMemberResponseDto } from "@/types/chat";
import {
  normalizeProfileImageId,
  DEFAULT_PROFILE_IMAGE_ID,
} from "@/utils/userInfo";
import { torchAiLogo as TorchAiLogo } from "@/resources/assets/illustrations/ai";
import { useFriendCompareExposure } from "@/hooks/useFriendCompareExposure";
import { trackEvent } from "@/utils/mixpanel";

const contentShow = keyframes`
  from { opacity: 0; transform: translateX(100%); }
  to { opacity: 1; transform: translateX(0); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

interface MemberListDrawerProps {
  roomId: string | number;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  roomInfo: ChatRoom | null;
  refreshRoom?: () => void;
  onEditTitle?: () => void;
  onFindFreeTime?: () => void;
  onFindMeetingTime?: () => void;
  onEnterChatbuli?: () => void;
  onReportRoom?: () => void;
}

const formatStudentInfo = (
  studentId: string | null | undefined,
  isOfficialAdmin: boolean,
  isAnonymousRoom: boolean,
) => {
  if (isOfficialAdmin) return "운영자";
  if (isAnonymousRoom) return "익명";
  if (studentId && /^(19|20)\d{2}/.test(studentId)) {
    return `${studentId.slice(2, 4)}학번`;
  }
  return "";
};

export default function MemberListDrawer({
  roomId,
  isOpen,
  onOpenChange,
  roomInfo,
  refreshRoom,
  onEditTitle,
  onFindFreeTime,
  onFindMeetingTime,
  onEnterChatbuli,
  onReportRoom,
}: MemberListDrawerProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const isAdmin = userInfo?.role?.toLowerCase() === "admin";
  const showFreeTimeCard = roomInfo?.type === "PERSONAL" && !!onFindFreeTime;
  const showMeetingTimeCard = !!onFindMeetingTime;
  useFriendCompareExposure("채팅방 서랍 공강 보기", {
    visible: isOpen && showFreeTimeCard,
    properties: { room_id: roomId },
  });
  const [selectedChatRoomMemberId, setSelectedChatRoomMemberId] = useState<
    number | null
  >(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRoomInfoModalOpen, setIsRoomInfoModalOpen] = useState(false);
  const [isAdminMessageModalOpen, setIsAdminMessageModalOpen] = useState(false);

  const { data: membersRes, isLoading } = useQuery({
    queryKey: ["chatMembers", roomId],
    queryFn: () => getChatRoomMembers(roomId),
    enabled: isOpen,
  });
  const members: ChatRoomMemberResponseDto[] = membersRes?.data || [];

  const leaveMutation = useMutation({
    mutationFn: () => leaveChatRoom(roomId),
    onSuccess: () => {
      trackEvent("[채팅] 채팅방 나가기 완료", {
        채팅방_id: roomId,
        채팅방_유형: roomInfo?.type === "OPEN" ? "오픈채팅" : "개인채팅",
      });
      void showAlert("채팅방에서 나갔어요.");
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
      queryClient.invalidateQueries({ queryKey: ["openChatRoomsDiscovery"] });
      queryClient.invalidateQueries({ queryKey: ["unreadTotalCount"] });
      onOpenChange(false);
      navigate("/chat/list", { replace: true });
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "채팅방 나가기에 실패했어요."));
    },
  });

  const closeMutation = useMutation({
    mutationFn: () => closeChatRoom(roomId),
    onSuccess: () => {
      void showAlert("채팅방이 폐쇄되었어요.");
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
      queryClient.invalidateQueries({ queryKey: ["openChatRoomsDiscovery"] });
      queryClient.invalidateQueries({ queryKey: ["unreadTotalCount"] });
      onOpenChange(false);
      navigate("/chat/list", { replace: true });
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "채팅방 폐쇄에 실패했어요."));
    },
  });

  const [isModeSheetOpen, setIsModeSheetOpen] = useState(false);

  const updateModeMutation = useMutation({
    mutationFn: (mode: ChatNotificationMode) =>
      patchRoomNotificationMode(roomId, mode),
    onSuccess: (_data, mode) => {
      trackEvent("[채팅] 채팅방 알림 모드 변경", {
        채팅방_id: roomId,
        알림_모드: getChatNotificationModeMeta(mode).shortLabel,
      });
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
      if (refreshRoom) {
        refreshRoom();
      }
      setIsModeSheetOpen(false);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "알림 설정 변경에 실패했어요."));
    },
  });

  const currentRoomMode = resolveRoomChatMode(roomInfo ?? undefined);
  const currentGlobalMode = resolveGlobalChatMode(userInfo);
  const currentRoomModeLabel =
    getChatNotificationModeMeta(currentRoomMode).shortLabel;

  const handleLeave = () => setIsLeaveModalOpen(true);

  const handleClose = async () => {
    const confirmed = await showConfirm(
      "채팅방을 폐쇄할까요?\n폐쇄하면 모든 참여자가 대화할 수 없게 돼요.",
      { confirmText: "폐쇄", confirmVariant: "danger" },
    );
    if (confirmed) {
      closeMutation.mutate();
    }
  };

  const roomTitle = roomInfo?.friendAlias || roomInfo?.title || "채팅방";
  const isOfficialRoom = Boolean(roomInfo?.official ?? roomInfo?.isOfficial);
  const isOfficialPersonalRoom =
    isOfficialRoom && roomInfo?.type === "PERSONAL";
  const isAnonymousRoom = Boolean(
    roomInfo?.anonymous || roomInfo?.identityMode === "ANONYMOUS",
  );

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent>
          <VisuallyHidden>
            <Dialog.Title>채팅방 사이드바 메뉴</Dialog.Title>
            <Dialog.Description>대화 상대 및 채팅방 설정</Dialog.Description>
          </VisuallyHidden>

          {/* Panel Header */}
          <PanelHeader>
            <TitleCol>
              {roomInfo?.type === "OPEN" ? (
                <RoomTitleButton
                  type="button"
                  onClick={() => setIsRoomInfoModalOpen(true)}
                  aria-label="채팅방 정보 보기"
                >
                  <RoomTitle>{roomTitle}</RoomTitle>
                  <ChevronRight
                    size={18}
                    color="var(--text-tertiary)"
                    style={{ flexShrink: 0 }}
                  />
                </RoomTitleButton>
              ) : (
                <>
                  <RoomTitle>{roomTitle}</RoomTitle>
                  {onEditTitle && (
                    <HeaderIconButton
                      onClick={onEditTitle}
                      title="채팅방 이름 변경"
                      aria-label="채팅방 이름 변경"
                    >
                      <Icon
                        name="edit-pencil-01"
                        size={20}
                        color="var(--gray-500)"
                      />
                    </HeaderIconButton>
                  )}
                </>
              )}
            </TitleCol>
            <HeaderIconButton
              onClick={() => onOpenChange(false)}
              title="닫기"
              aria-label="닫기"
            >
              <Icon name="close-md" size={22} color="var(--text-primary)" />
            </HeaderIconButton>
          </PanelHeader>

          {/* Panel Body */}
          <PanelBody>
            {/* 1. 참여자 카드 */}
            <MembersCard>
              <SectionHeader>
                <SectionTitle>대화 상대 {members.length}</SectionTitle>
                {roomInfo?.type === "PERSONAL" && (
                  <InvitationButton
                    onClick={() => {
                      onOpenChange(false);
                      navigate(`/chat/${roomId}/invite`);
                    }}
                    title="초대하기"
                  >
                    <Icon name="user-add" size={18} color="var(--interactive-primary)" />
                    <span>초대하기</span>
                  </InvitationButton>
                )}
              </SectionHeader>

              <MemberList>
                {isLoading ? (
                  <LoadingText>멤버를 불러오는 중...</LoadingText>
                ) : (
                  members.map((member, index) => {
                    const isMe = Boolean(member.me ?? member.isMe);
                    const isOwner = Boolean(member.owner ?? member.isOwner);
                    const isOfficialAdmin =
                      isOfficialPersonalRoom &&
                      Boolean(
                        member.admin ??
                          member.isAdmin ??
                          /^운영자\d+$/.test(member.nickname),
                      );
                    const safeFireId = isOfficialAdmin
                      ? DEFAULT_PROFILE_IMAGE_ID
                      : normalizeProfileImageId(
                          member.fireId,
                          DEFAULT_PROFILE_IMAGE_ID,
                        );
                    const profileUrl = `https://portal.inuappcenter.kr/images/profile/${safeFireId}`;
                    const displayName =
                      (member.friendAlias || member.nickname) +
                      (isMe ? " (나)" : "");
                    const subLabel = formatStudentInfo(
                      member.studentId,
                      isOfficialAdmin,
                      isAnonymousRoom,
                    );

                    return (
                      <MemberItem
                        key={`${member.nickname}-${index}`}
                        onClick={() => {
                          // 탈퇴한 사용자나 공식 채팅방 운영자는 프로필을 열지 않는다.
                          if (
                            isWithdrawnNickname(member.nickname) ||
                            isOfficialAdmin
                          )
                            return;
                          if (isMe) {
                            setSelectedChatRoomMemberId(null);
                            setIsProfileModalOpen(true);
                          } else if (member.chatRoomMemberId) {
                            setSelectedChatRoomMemberId(
                              member.chatRoomMemberId,
                            );
                            setIsProfileModalOpen(true);
                          }
                        }}
                      >
                        <AvatarWrapper>
                          {isOwner && !isOfficialAdmin && (
                            <CrownBadge>
                              <Crown size={14} color="rgb(255, 184, 0)" fill="rgb(255, 184, 0)" />
                            </CrownBadge>
                          )}
                          <AvatarImg
                            src={profileUrl}
                            alt={member.nickname}
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                `https://portal.inuappcenter.kr/images/profile/${DEFAULT_PROFILE_IMAGE_ID}`;
                            }}
                          />
                        </AvatarWrapper>
                        <MemberInfo>
                          <MemberName>{displayName}</MemberName>
                          {subLabel && (
                            <MemberDetails>{subLabel}</MemberDetails>
                          )}
                        </MemberInfo>
                      </MemberItem>
                    );
                  })
                )}
              </MemberList>
            </MembersCard>

            {/* 2. 챗불이 AI 카드 */}
            <ChatbotCard
              onClick={() => {
                onOpenChange(false);
                onEnterChatbuli?.();
              }}
            >
              <ChatbotIconImg src={TorchAiLogo} alt="챗불이" />
              <ChatbotTextCol>
                <ChatbotTitle>챗불이</ChatbotTitle>
                <ChatbotDesc>대학 생활에 대해 챗불이에게 질문하기</ChatbotDesc>
              </ChatbotTextCol>
            </ChatbotCard>

            {/* 3. 공강 & 회의 시간 맞추기 카드 */}
            {(showFreeTimeCard || showMeetingTimeCard) && (
              <FreeTimeContainer>
                {showFreeTimeCard && (
                  <SyncSubCard
                    $bgColor="rgb(239, 246, 255)"
                    onClick={() => {
                      onOpenChange(false);
                      onFindFreeTime?.();
                    }}
                  >
                    <SyncCardTitle>겹치는 공강 보기</SyncCardTitle>
                    <SyncCardAction $textColor="var(--interactive-primary)">
                      <span>채팅방에 공유하기</span>
                      <Icon name="chevron-right-md" size={18} color="var(--interactive-primary)" />
                    </SyncCardAction>
                  </SyncSubCard>
                )}

                {showMeetingTimeCard && (
                  <SyncSubCard
                    $bgColor="rgb(233, 255, 228)"
                    onClick={() => {
                      onOpenChange(false);
                      onFindMeetingTime?.();
                    }}
                  >
                    <SyncCardTitle>회의 시간 맞추기</SyncCardTitle>
                    <SyncCardAction $textColor="var(--text-success)">
                      <span>채팅방에 공유하기</span>
                      <Icon name="chevron-right-md" size={18} color="var(--text-success)" />
                    </SyncCardAction>
                  </SyncSubCard>
                )}
              </FreeTimeContainer>
            )}

            {/* 4. 알림 및 나가기/신고 카드 */}
            <Card>
              <ActionRow onClick={() => setIsModeSheetOpen(true)}>
                <span>채팅방 알림</span>
                <ActionTrailing>
                  <ActionStatusText $muted={currentRoomMode === "OFF"}>
                    {currentRoomModeLabel}
                  </ActionStatusText>
                  <ChevronRight size={16} color="var(--text-tertiary)" />
                </ActionTrailing>
              </ActionRow>

              <ActionRow
                onClick={() => {
                  onOpenChange(false);
                  onReportRoom?.();
                }}
              >
                <span>채팅방 신고하기</span>
              </ActionRow>

              <ActionRow $danger onClick={handleLeave}>
                <span>채팅방 나가기</span>
              </ActionRow>

              {(roomInfo?.owner || isAdmin) && roomInfo?.type === "OPEN" && (
                <>
                  {isAdmin &&
                    isOfficialRoom &&
                    roomInfo?.status !== "CLOSED" && (
                      <ActionRow
                        onClick={() => setIsAdminMessageModalOpen(true)}
                      >
                        <span>운영자 메시지 보내기</span>
                      </ActionRow>
                    )}
                  <ActionRow $danger onClick={handleClose}>
                    <span>채팅방 폐쇄하기</span>
                  </ActionRow>
                </>
              )}
            </Card>
          </PanelBody>

          {/* 프로필 상세 모달 */}
          <UserProfileModal
            chatRoomMemberId={selectedChatRoomMemberId}
            isOpen={isProfileModalOpen}
            onOpenChange={setIsProfileModalOpen}
            roomContext={{
              roomId: roomId,
              chatType: roomInfo?.type || "PERSONAL",
              participantCount: members.length,
              isOwner: roomInfo?.owner || isAdmin,
              isOfficial: isOfficialRoom,
              isAnonymous: isAnonymousRoom,
            }}
          />

          <AdminChatRoomMessageModal
            isOpen={isAdminMessageModalOpen}
            roomId={roomId}
            roomTitle={roomTitle}
            onClose={() => setIsAdminMessageModalOpen(false)}
            onSent={() => {
              refreshRoom?.();
              onOpenChange(false);
            }}
          />
          <ChatRoomInfoModal
            isOpen={isRoomInfoModalOpen}
            onOpenChange={setIsRoomInfoModalOpen}
            roomInfo={roomInfo}
            participantCount={members.length}
            canEdit={Boolean((roomInfo?.owner || isAdmin) && roomInfo?.type === "OPEN")}
            onEditClick={() => setIsEditModalOpen(true)}
          />
          <EditChatModal
            isOpen={isEditModalOpen}
            onOpenChange={setIsEditModalOpen}
            roomId={roomId}
            initialData={roomInfo}
            onUpdated={refreshRoom}
          />
          <ChatNotificationModeSheet
            open={isModeSheetOpen}
            onOpenChange={setIsModeSheetOpen}
            title="채팅방 알림 설정"
            value={currentRoomMode}
            globalMode={currentGlobalMode}
            disabled={updateModeMutation.isPending}
            onSelect={(mode) => {
              if (mode === currentRoomMode) {
                setIsModeSheetOpen(false);
                return;
              }
              updateModeMutation.mutate(mode);
            }}
          />
        </StyledContent>
        <Modal
          isOpen={isLeaveModalOpen}
          onClose={() => setIsLeaveModalOpen(false)}
          title="채팅방 나가기"
          description={
            <>
              채팅방에서 나가시겠습니까?
              <br />
              나간 후에는 이전 대화 내용을 볼 수 없습니다.
              {roomInfo?.type === "OPEN" &&
                ((roomInfo?.official ?? roomInfo?.isOfficial) ? (
                  <>
                    <br />
                    나가면 자동으로 다시 초대되지 않아요. 나중에 다시 들어오고
                    싶으면 오픈채팅방 둘러보기에서 언제든 들어올 수 있어요.
                  </>
                ) : members.length <= 1 ? (
                  <>
                    <br />
                    마지막 참여자가 나가면 채팅방이 자동으로 닫혀요.
                  </>
                ) : roomInfo?.owner ? (
                  <>
                    <br />
                    방장이 나가면 가장 먼저 참여한 사람에게 방장이 자동으로
                    넘어가요.
                  </>
                ) : null)}
            </>
          }
          secondaryButton={{
            text: "취소",
            onClick: () => setIsLeaveModalOpen(false),
          }}
          primaryButton={{
            text: "나가기",
            variant: "danger",
            loading: leaveMutation.isPending,
            onClick: () => leaveMutation.mutate(),
          }}
        />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const VisuallyHidden = styled.div`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const StyledOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: var(--bg-dim);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  animation: ${fadeIn} 200ms ease-out;
`;

const StyledContent = styled(Dialog.Content)`
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 85vw;
  max-width: 380px;
  background-color: var(--bg-subtle);
  border-top-left-radius: 32px;
  border-bottom-left-radius: 32px;
  z-index: 1001;
  display: flex;
  flex-direction: column;
  outline: none;
  padding: calc(
      12px + ${SAFE_AREA.TOP}
    )
    12px calc(16px + ${SAFE_AREA.BOTTOM});
  box-sizing: border-box;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
  animation: ${contentShow} 250ms cubic-bezier(0.16, 1, 0.3, 1);
  overflow: hidden;
  word-break: normal;
  overflow-wrap: break-word;
`;

const PanelHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding-left: 8px;
  padding-right: 4px;
  margin-bottom: 8px;
  flex-shrink: 0;
`;

const TitleCol = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  flex: 1;
`;

const RoomTitleButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;

  &:active {
    opacity: 0.7;
  }
`;

const RoomTitle = styled.h2`
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui,
    Roboto, sans-serif;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-secondary);
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const HeaderIconButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  background: none;
  border-radius: 50%;
  cursor: pointer;
  color: var(--text-secondary);
  flex-shrink: 0;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.6;
  }
`;

const PanelBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;

  /* 스크롤바 숨김 */
  &::-webkit-scrollbar {
    display: none;
  }
  -ms-overflow-style: none;
  scrollbar-width: none;
`;

const Card = styled.div`
  background: var(--bg-base);
  border-radius: 16px;
  box-sizing: border-box;
  overflow: hidden;
  flex-shrink: 0;
`;

const MembersCard = styled(Card)`
  flex: 0 1 auto;
  min-height: 160px;
  display: flex;
  flex-direction: column;
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 12px 16px 4px;
  flex-shrink: 0;
`;

const SectionTitle = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
  line-height: 1.4;
`;

const InvitationButton = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 6px;
  color: var(--text-brand);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;

  &:active {
    opacity: 0.7;
  }
`;

const MemberList = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  padding: 4px 0 8px;
`;

const MemberItem = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:active {
    background-color: var(--bg-muted);
  }
`;

const AvatarWrapper = styled.div`
  position: relative;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
`;

const AvatarImg = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  background-color: var(--gray-200);
`;

const CrownBadge = styled.div`
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.15));
`;

const MemberInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const MemberName = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const MemberDetails = styled.span`
  font-size: 12px;
  font-weight: 400;
  color: var(--text-tertiary);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const LoadingText = styled.div`
  padding: 24px 0;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
`;

const ChatbotCard = styled(Card)`
  padding: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    background-color 0.15s ease;

  &:active {
    background-color: var(--bg-muted);
    transform: scale(0.98);
  }
`;

const ChatbotIconImg = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: contain;
  flex-shrink: 0;
`;

const ChatbotTextCol = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const ChatbotTitle = styled.span`
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  line-height: 1.4;
`;

const ChatbotDesc = styled.span`
  font-size: 12px;
  font-weight: 400;
  color: var(--text-tertiary);
  line-height: 1.35;
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const FreeTimeContainer = styled(Card)`
  padding: 12px;
  display: flex;
  gap: 8px;
`;

const SyncSubCard = styled.div<{ $bgColor: string }>`
  flex: 1;
  min-width: 0;
  background-color: ${({ $bgColor }) => $bgColor};
  border-radius: 16px;
  padding: 10px 12px 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    opacity 0.15s ease;

  &:active {
    transform: scale(0.97);
    opacity: 0.9;
  }
`;

const SyncCardTitle = styled.div`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.4;
  word-break: keep-all;
  overflow-wrap: break-word;
  margin-bottom: 12px;
`;

const SyncCardAction = styled.div<{ $textColor: string }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 500;
  color: ${({ $textColor }) => $textColor};
  line-height: 1.4;
  word-break: keep-all;
`;

const ActionRow = styled.div<{ $danger?: boolean }>`
  height: 48px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 400;
  color: ${({ $danger }) => ($danger ? "var(--text-error)" : "var(--text-secondary)")};
  cursor: pointer;
  transition: background-color 0.15s ease;
  word-break: keep-all;
  overflow-wrap: break-word;

  &:active {
    background-color: var(--bg-muted);
  }

  &:not(:last-child) {
    border-bottom: 1px solid var(--bg-base);
  }
`;

const ActionTrailing = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
`;

const ActionStatusText = styled.span<{ $muted?: boolean }>`
  font-size: 13px;
  font-weight: 500;
  color: ${({ $muted }) =>
    $muted ? "var(--text-tertiary)" : "var(--text-brand)"};
  white-space: nowrap;
`;

