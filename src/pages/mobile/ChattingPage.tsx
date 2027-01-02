import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { getApiErrorMessage } from "@/utils/apiError";
import { SAFE_AREA } from "@/styles/safeArea";
import {
  MAIN_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
} from "@/styles/responsive";
import { useParams, useNavigate, useSearchParams } from "react-router-dom"; // useNavigate import 추가
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { useChat } from "@/hooks/useChat";
import { compareMessageIds } from "@/hooks/chat/messageSync";
import { Loader2, ArrowDown, X } from "lucide-react";
import Icon from "@/components/common/Icon";
import { useHeader } from "@/context/HeaderContext";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import ImageModal from "@/components/mobile/chat/ImageModal";
import ImageUploadModal from "@/components/mobile/chat/ImageUploadModal";
import MemberListDrawer from "@/components/mobile/chat/MemberListDrawer";
import TimetableShareCard from "@/components/mobile/chat/TimetableShareCard";
import SchedulePollCard from "@/components/mobile/chat/SchedulePollCard";
import { isSchedulePollMessage } from "@/utils/schedulePollMessage";
import { usePollEntryEnabled } from "@/hooks/usePollAuth";
import ChatItemBot from "@/components/mobile/chat/ChatItemBot";
import ChatSlashCommandPopup from "@/components/mobile/chat/ChatSlashCommandPopup";
import ChatPlusMenu from "@/components/mobile/chat/ChatPlusMenu";
import ChatNoticeBanner from "@/components/mobile/chat/ChatNoticeBanner";
import ChatReactionUsersSheet from "@/components/mobile/chat/ChatReactionUsersSheet";
import { torchAiLogo as TorchAiLogo } from "@/resources/assets/illustrations/ai";
import { ChatMessage, ChatReactionSummary } from "@/types/chat";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  buildProfanityAlertMessage,
  checkProfanity,
} from "@/utils/profanityFilter";
import { isChatbuliCommand } from "@/utils/hangul";
import {
  normalizeProfileImageId,
  DEFAULT_PROFILE_IMAGE_ID,
} from "@/utils/userInfo";
import Skeleton from "@/components/common/Skeleton";
import UserProfileModal from "@/components/mobile/social/UserProfileModal";
import { isWithdrawnNickname } from "@/utils/withdrawnMember";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

import {
  updateChatRoomTitle,
  getChatRoomMembers,
  pinChatRoomNotice,
  clearChatRoomNotice,
  toggleChatMessageReaction,
} from "@/apis/chat";
import useUserStore from "@/stores/useUserStore";
import { ROUTES } from "@/constants/routes";
import Modal from "@/components/common/Modal";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChatRoomMemberResponseDto } from "@/types/chat";
import useChatModeration from "@/hooks/useChatModeration";

interface UploadingMessage {
  tempId: string;
  previewUrl: string;
  progress: number;
}

const LONG_PRESS_MS = 450;

/**
 * 메시지 길게 누르기 제스처.
 *
 * 채팅 메시지의 신고/차단/숨기기 시트를 여는 진입점이다 — 말풍선에 버튼을
 * 붙이면 대화 화면이 지저분해지므로, 메신저 앱의 관례대로 롱프레스로 연다.
 * (App Store 가이드라인 1.2 대응)
 */
function useLongPress(onLongPress: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firedRef = useRef(false);

  const clear = React.useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clear, [clear]);

  return {
    onPointerDown: () => {
      firedRef.current = false;
      clear();
      timerRef.current = setTimeout(() => {
        firedRef.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    // 롱프레스로 시트를 연 뒤 따라오는 click(이미지 확대 등)은 삼킨다.
    onClickCapture: (event: React.MouseEvent) => {
      if (firedRef.current) {
        event.preventDefault();
        event.stopPropagation();
        firedRef.current = false;
      }
    },
    // iOS WebView의 기본 길게누르기 메뉴(복사/공유)가 시트를 가리지 않게 한다.
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  };
}

export default function ChattingPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const isAdmin = userInfo?.role?.toLowerCase() === "admin";

  const [inputValue, setInputValue] = useState<string>("");
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isMemberListOpen, setIsMemberListOpen] = useState(false);
  const [isTitleModalOpen, setIsTitleModalOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [activeImageMeta, setActiveImageMeta] = useState<{
    senderName: string;
    createDate: string;
    senderChatRoomMemberId?: number | null;
  } | null>(null);
  const [selectedChatRoomMemberId, setSelectedChatRoomMemberId] = useState<
    number | null
  >(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [showNewMessageBanner, setShowNewMessageBanner] = useState(false);
  const lastSeenNewestMessageIdRef = useRef<string | null>(null);
  const hasInitializedNewestMessageRef = useRef(false);
  const isAtBottomRef = useRef(true);
  const [uploadingImages, setUploadingImages] = useState<UploadingMessage[]>(
    [],
  );
  const [isChatbuliMode, setIsChatbuliMode] = useState<boolean>(false);
  const [isSlashPopupOpen, setIsSlashPopupOpen] = useState<boolean>(false);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (roomId) {
      mixpanelTrack.chatRoomEntered(roomId);
    }
  }, [roomId]);

  useEffect(() => {
    lastSeenNewestMessageIdRef.current = null;
    hasInitializedNewestMessageRef.current = false;
    isAtBottomRef.current = true;
    setShowNewMessageBanner(false);
  }, [roomId]);

  const {
    messages,
    setMessages,
    sendMessage,
    isLoading,
    isFetchingPrevious,
    hasMore,
    error,
    myHash,
    roomInfo,
    isStompConnected,
    fetchPreviousMessages,
    refreshRoom,
  } = useChat(roomId ?? "");

  const [replyTarget, setReplyTarget] = useState<{
    messageId: string;
    senderNickname: string;
    content: string;
  } | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(
    null,
  );
  const [reactionDetailTarget, setReactionDetailTarget] = useState<{
    messageId: string;
    initialEmoji: string;
  } | null>(null);

  const isAdminUser = Boolean(
    userInfo?.role?.includes("ADMIN") || userInfo?.role?.includes("ROLE_ADMIN"),
  );
  const canManageNotice = Boolean(
    roomInfo &&
      (roomInfo.type === "PERSONAL" || roomInfo.owner || isAdminUser),
  );

  const handleToggleReaction = React.useCallback(
    async (messageId: string, emoji: string) => {
      if (!roomId || !messageId) return;
      // 낙관적 업데이트: 1인당 여러 이모지 중복 선택 허용 (해당 이모지만 토글)
      setMessages((prev) =>
        prev.map((m) => {
          if (m.messageId !== messageId) return m;
          const current = m.reactions ? [...m.reactions] : [];
          const idx = current.findIndex((r) => r.emoji === emoji);
          let next: ChatReactionSummary[];
          if (idx === -1) {
            next = [...current, { emoji, count: 1, reactedByMe: true }];
          } else if (current[idx].reactedByMe) {
            const newCount = current[idx].count - 1;
            next =
              newCount <= 0
                ? current.filter((_, i) => i !== idx)
                : current.map((r, i) =>
                    i === idx ? { ...r, count: newCount, reactedByMe: false } : r,
                  );
          } else {
            next = current.map((r, i) =>
              i === idx ? { ...r, count: r.count + 1, reactedByMe: true } : r,
            );
          }
          return { ...m, reactions: next };
        }),
      );
      try {
        const res = await toggleChatMessageReaction(roomId, messageId, emoji);
        const serverReactions = res?.data;
        if (Array.isArray(serverReactions)) {
          setMessages((prev) =>
            prev.map((m) =>
              m.messageId === messageId ? { ...m, reactions: serverReactions } : m,
            ),
          );
        }
      } catch (err) {
        console.error("리액션 처리 실패:", err);
        refreshRoom();
      }
    },
    [roomId, setMessages, refreshRoom],
  );

  const handlePinNotice = React.useCallback(
    async (messageId: string) => {
      if (!roomId || !messageId) return;
      try {
        await pinChatRoomNotice(roomId, messageId);
        refreshRoom();
      } catch (err: unknown) {
        void showAlert(getApiErrorMessage(err, "공지 등록에 실패했어요."));
      }
    },
    [roomId, refreshRoom],
  );

  const handleClearNotice = React.useCallback(async () => {
    if (!roomId) return;
    try {
      await clearChatRoomNotice(roomId);
      refreshRoom();
    } catch (err: unknown) {
      void showAlert(getApiErrorMessage(err, "공지 해제에 실패했어요."));
    }
  }, [roomId, refreshRoom]);

  const handleScrollToMessage = React.useCallback((targetMessageId: string) => {
    const el = document.querySelector<HTMLElement>(
      `[data-message-id="${targetMessageId}"]`,
    );
    if (!el) {
      void showAlert("이전 대화에 있어 바로 이동할 수 없어요.");
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(targetMessageId);
    setTimeout(() => {
      setHighlightedMessageId((cur) => (cur === targetMessageId ? null : cur));
    }, 1200);
  }, []);

  // 채팅 메시지 신고/차단/숨기기 + 답장/공지/이모지 리액션
  const chatModeration = useChatModeration({
    canNotice: canManageNotice,
    onReaction: (target, emoji) => {
      void handleToggleReaction(target.messageId, emoji);
    },
    onReply: (target) => {
      setReplyTarget({
        messageId: target.messageId,
        senderNickname: target.senderNickname,
        content: target.content?.trim() || "사진",
      });
      setTimeout(() => inputRef.current?.focus(), 50);
    },
    onNotice: (target) => {
      void handlePinNotice(target.messageId);
    },
  });

  const handleMessageLongPress = React.useCallback(
    (message: ChatMessage, isMine: boolean) => {
      if (!roomId || !message.messageId) return;
      chatModeration.openFor({
        roomId,
        messageId: message.messageId,
        senderNickname:
          message.senderAlias || message.senderNickname || "알 수 없음",
        senderChatRoomMemberId: message.senderChatRoomMemberId,
        content: message.content,
        isMine,
      });
    },
    [roomId, chatModeration.openFor],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const sharePayloadParam = searchParams.get("sharePayload");
  const hasAutoSentShare = useRef(false);

  useEffect(() => {
    if (
      sharePayloadParam &&
      roomInfo &&
      isStompConnected &&
      !hasAutoSentShare.current
    ) {
      try {
        const decodedPayload = decodeURIComponent(sharePayloadParam);
        const isSent = sendMessage(
          "시간표 겹쳐보기 & 공강 공유",
          roomInfo.anonymous,
          [],
          undefined,
          "TIMETABLE_SHARE",
          decodedPayload,
        );
        if (isSent) {
          hasAutoSentShare.current = true;
          const newParams = new URLSearchParams(searchParams);
          newParams.delete("sharePayload");
          setSearchParams(newParams, { replace: true });
        }
      } catch (e) {
        console.error("공유 메시지 자동 발송 실패:", e);
      }
    }
  }, [
    sharePayloadParam,
    roomInfo,
    isStompConnected,
    sendMessage,
    searchParams,
    setSearchParams,
  ]);

  // 실시간 메시지 연동으로 이미지 업로드 완료 시 프리뷰 클린업 및 Blob URL 자원 회수
  useEffect(() => {
    if (messages.length > 0 && uploadingImages.length > 0) {
      uploadingImages.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
      });
      setUploadingImages([]);
    }
  }, [messages]);

  const queryClient = useQueryClient();

  // 컴포넌트 언마운트 시 메모리 누수 방지를 위한 일괄 해제 및 채팅 목록 쿼리 무효화 (최신 메시지 갱신)
  useEffect(() => {
    return () => {
      uploadingImages.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
      });
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
    };
  }, [uploadingImages, queryClient]);

  const { data: membersRes } = useQuery({
    queryKey: ["chatMembers", roomId],
    queryFn: () => getChatRoomMembers(roomId ?? ""),
    enabled: !!roomId,
  });
  const members = membersRes?.data || [];

  const isSchedulePollEnabled = usePollEntryEnabled();

  const handleFindFreeTime = () => {
    mixpanelTrack.chatRoomMenuClicked("공강 맞추기", roomId ?? "");
    const params = new URLSearchParams();
    params.set("tab", "free");
    if (roomId) params.set("roomId", roomId);
    navigate(`${ROUTES.TIMETABLE.COMPARE}?${params.toString()}`);
  };

  const handleFindMeetingTime = () => {
    mixpanelTrack.chatRoomMenuClicked("회의 시간 맞추기", roomId ?? "");
    // 시간 맞추기(일정 조율)가 열려 있으면 이 방을 시작한 채팅방으로 넘겨 조율을 만든다(FR-002).
    if (isSchedulePollEnabled) {
      navigate(
        roomId
          ? `${ROUTES.SCHEDULE_POLL.NEW}?roomId=${roomId}`
          : ROUTES.SCHEDULE_POLL.NEW,
      );
      return;
    }
    const params = new URLSearchParams();
    params.set("tab", "meeting");
    if (roomId) params.set("roomId", roomId);
    navigate(`${ROUTES.TIMETABLE.COMPARE}?${params.toString()}`);
  };

  useVisualViewport();

  const handleUpdateTitle = () => {
    if (roomInfo?.isOfficial) {
      void showAlert("공식 채팅방의 이름은 변경할 수 없어요.");
      return;
    }

    // 오픈채팅인 경우 방장 또는 어드민만 가능
    if (roomInfo?.type === "OPEN" && !roomInfo.owner && !isAdmin) {
      void showAlert("오픈채팅방 이름은 방장 또는 관리자만 변경할 수 있어요.");
      return;
    }

    setEditTitle(roomInfo?.title || "");
    setIsTitleModalOpen(true);
  };

  const handleConfirmTitleUpdate = async (newTitle: string) => {
    try {
      mixpanelTrack.chatRoomMenuClicked("채팅방 이름 변경", roomId ?? "");
      await updateChatRoomTitle(Number(roomId), newTitle);
      refreshRoom();
    } catch (err: unknown) {
      const errorMsg = getApiErrorMessage(err, "방 이름 변경에 실패했어요.");
      void showAlert(errorMsg);
      throw err;
    }
  };

  // 에러 처리 useEffect 추가
  useEffect(() => {
    if (error) {
      let cancelled = false;
      void (async () => {
        await showAlert(error); // 에러 메시지 표시
        if (!cancelled) {
          navigate(ROUTES.CHAT.LIST, { replace: true }); // 채팅 목록 페이지로 이동
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [error, navigate]);

  const headerRight = React.useMemo(
    () => (
      <HeaderRightArea>
        <IconButton
          onClick={() => {
            mixpanelTrack.chatRoomMenuClicked("메뉴 열기", roomId ?? "");
            setIsMemberListOpen(true);
          }}
          aria-label="채팅방 메뉴 열기"
        >
          <Icon name="hamburger-md" size={24} color="var(--text-primary)" />
        </IconButton>
      </HeaderRightArea>
    ),
    [roomId],
  );

  const isGroupChat = roomInfo
    ? roomInfo.type === "OPEN" || roomInfo.currentParticipants > 2
    : false;

  const headerTitle = React.useMemo(() => {
    if (!roomInfo) return "채팅방";
    const titleText = roomInfo.friendAlias || roomInfo.title;
    const countText = isGroupChat ? ` (${roomInfo.currentParticipants})` : "";
    return (
      <TitleWrapper>
        <span className="text">
          {titleText}
          {countText}
        </span>
        {roomInfo.isOfficial && <OfficialTag>공식</OfficialTag>}
      </TitleWrapper>
    );
  }, [roomInfo, isGroupChat]);

  useHeader({
    title: headerTitle,
    rightArea: headerRight,
  });

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollHeightRef = useRef<number>(0);
  const lastScrollTopRef = useRef<number>(0);

  // 신고/차단/숨김 처리한 메시지는 서버 검토를 기다리지 않고 즉시 화면에서 뺀다
  // (App Store 가이드라인 1.2 — UGC). 페이지네이션·스크롤 계산은 원본 messages를
  // 그대로 쓰고, 렌더 목록만 걸러낸다.
  const visibleMessages = React.useMemo(
    () => chatModeration.filterHidden(messages),
    [messages, chatModeration.filterHidden],
  );

  // 메시지 역순 메모이제이션
  const reversedMessages = React.useMemo(
    () => [...visibleMessages].reverse(),
    [visibleMessages],
  );

  // 스크롤 이벤트로 이전 메시지 트리거 감지
  const handleScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const absScrollTop = Math.abs(el.scrollTop);
    isAtBottomRef.current = absScrollTop < 50;

    // 사용자가 직접 최하단 근처로 스크롤하면 알림 배너를 자연스럽게 숨김
    if (absScrollTop < 30) {
      setShowNewMessageBanner(false);
    }

    if (isLoading || isFetchingPrevious || !hasMore || messages.length === 0)
      return;

    const { scrollTop, scrollHeight, clientHeight } = el;

    // 시각적 상단(물리적 하단) 도달 확인
    if (absScrollTop + clientHeight >= scrollHeight - 100) {
      // 위치 기억
      lastScrollTopRef.current = scrollTop;
      fetchPreviousMessages();
    }
  }, [
    isLoading,
    isFetchingPrevious,
    hasMore,
    messages.length,
    fetchPreviousMessages,
  ]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    el.addEventListener("scroll", handleScroll);
    return () => el.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  // 데이터 업데이트 직전 높이 저장
  useLayoutEffect(() => {
    if (isFetchingPrevious && scrollRef.current) {
      scrollHeightRef.current = scrollRef.current.scrollHeight;
    }
  }, [isFetchingPrevious]);

  // 데이터 업데이트 후 위치 보정 및 실제 최신 메시지 수신 감지
  useLayoutEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl || isFetchingPrevious) return;

    // 이전 메시지 로드 완료 후 위치 복원
    if (scrollHeightRef.current > 0) {
      scrollEl.scrollTop = lastScrollTopRef.current;
      scrollHeightRef.current = 0;
    }

    const newestMessageId = messages.at(-1)?.messageId;
    if (!newestMessageId) return;

    // 최초 동기화와 과거 메시지 페이지 추가는 기준점만 갱신하고 알림을 띄우지 않는다.
    if (!hasInitializedNewestMessageRef.current) {
      lastSeenNewestMessageIdRef.current = newestMessageId;
      hasInitializedNewestMessageRef.current = true;
      return;
    }

    const previousNewestMessageId = lastSeenNewestMessageIdRef.current;
    const hasNewerMessage =
      previousNewestMessageId !== null &&
      compareMessageIds(newestMessageId, previousNewestMessageId) > 0;

    if (hasNewerMessage) {
      // 렌더링으로 스크롤 높이가 바뀌어도 판단이 흔들리지 않도록 스크롤 이벤트에서
      // 기록한 하단 체류 상태를 사용한다.
      if (isAtBottomRef.current) {
        scrollEl.scrollTop = 0;
        requestAnimationFrame(() => {
          scrollEl.scrollTop = 0;
        });
        setShowNewMessageBanner(false);
      } else {
        setShowNewMessageBanner(true);
      }
    }

    lastSeenNewestMessageIdRef.current = newestMessageId;
  }, [messages, isFetchingPrevious]);

  const isMobile = React.useMemo(() => {
    if (typeof window === "undefined" || typeof navigator === "undefined") {
      return false;
    }
    const ua = navigator.userAgent || "";
    const isMobileUA =
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const isIPad =
      /Macintosh/i.test(ua) &&
      typeof navigator.maxTouchPoints === "number" &&
      navigator.maxTouchPoints > 1;

    return isMobileUA || isIPad;
  }, []);

  const handleInput = () => {
    const el = inputRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputValue(val);

    if (!isChatbuliMode) {
      if (isChatbuliCommand(val)) {
        setIsSlashPopupOpen(true);
      } else {
        setIsSlashPopupOpen(false);
      }
    }
  };

  const handleEnterChatbuliMode = () => {
    setIsChatbuliMode(true);
    setInputValue("");
    setIsSlashPopupOpen(false);
    setIsPlusMenuOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleExitChatbuliMode = () => {
    setIsChatbuliMode(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 1. 슬래시 명령어 입력 중 공백/엔터 입력 시 챗불이 모드로 확정 전환
    if (!isChatbuliMode && isChatbuliCommand(inputValue)) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleEnterChatbuliMode();
        return;
      }
    }

    // 2. 챗불이 모드에서 빈 입력창일 때 백스페이스 누르면 모드 해제
    if (isChatbuliMode && inputValue === "" && e.key === "Backspace") {
      e.preventDefault();
      handleExitChatbuliMode();
      return;
    }

    // 3. 엔터 키 처리:
    // - 모바일: Enter는 줄바꿈(개행) 유지, 전송은 전송 버튼으로만 수행
    // - 컴퓨터(PC): Enter는 전송, Shift + Enter는 줄바꿈
    if (e.key === "Enter") {
      if (isMobile) {
        // 모바일 가상 키보드에서는 preventDefault 하지 않고 기본 줄바꿈 수행
        return;
      }

      if (!e.shiftKey) {
        // PC에서 Enter 단독 입력 시 메시지 전송
        if (e.nativeEvent.isComposing) return; // 한글 IME 조합 중 중복 전송 방지
        e.preventDefault();
        handleSendMessage();
      }
      // PC에서 Shift + Enter 입력 시에는 기본 줄바꿈 수행
    }
  };

  const handleSendMessage = () => {
    const trimmed = inputValue.trim();
    if (!trimmed || !roomInfo) return;

    // 욕설·혐오·성적 표현은 전송 전에 차단한다 (커뮤니티 무관용 정책)
    const profanity = checkProfanity(trimmed);
    if (profanity.hasProfanity) {
      void showAlert(buildProfanityAlertMessage(profanity.matched));
      return;
    }

    const isFestivalChat = roomId === "1";
    mixpanelTrack.chatMessageSent(
      roomId ?? "",
      roomInfo.anonymous,
      false,
      isFestivalChat,
    );

    if (isChatbuliMode) {
      const questionContent = trimmed;
      const tempQId = `temp-q-${Date.now()}`;
      const tempBotId = `temp-bot-${Date.now()}`;
      const nowIso = new Date().toISOString();

      const questionMsg: ChatMessage = {
        messageId: tempQId,
        roomId: roomId ?? "",
        senderNickname: userInfo?.nickname || "나",
        senderAlias: null,
        senderChatRoomMemberId: 0,
        senderHash: myHash || "",
        content: questionContent,
        imageCount: 0,
        unreadCount: 0,
        messageType: "BOT_QUESTION",
        extraData: null,
        createDate: nowIso,
      };

      const pendingBotMsg: ChatMessage = {
        messageId: tempBotId,
        roomId: roomId ?? "",
        senderNickname: "챗불이",
        senderAlias: null,
        senderChatRoomMemberId: 0,
        senderHash: "BOT_CHATBULI",
        content: "",
        imageCount: 0,
        unreadCount: 0,
        messageType: "BOT_ANSWER",
        extraData: "PENDING",
        createDate: nowIso,
      };

      setMessages((prev) => [...prev, questionMsg, pendingBotMsg]);
      sendMessage(
        questionContent,
        roomInfo.anonymous,
        [],
        undefined,
        "BOT_QUESTION",
      );

      setInputValue("");
      setIsChatbuliMode(false);
      setIsSlashPopupOpen(false);
    } else {
      sendMessage(
        trimmed,
        roomInfo.anonymous,
        [],
        undefined,
        undefined,
        undefined,
        replyTarget?.messageId ?? null,
      );
      setInputValue("");
      setReplyTarget(null);
    }

    if (inputRef.current) inputRef.current.style.height = "auto";

    // 본인이 메시지를 직접 보낸 것이므로 즉시 스크롤을 최하단으로 정렬
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = 0;
        }
      });
    }
  };

  const handleScrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      setShowNewMessageBanner(false);
    }
  };

  const handleImageClick = (
    url: string,
    senderName: string,
    createDate: string,
    senderChatRoomMemberId?: number | null,
  ) => {
    mixpanelTrack.chatRoomMenuClicked("이미지 크게 보기", roomId ?? "");
    setSelectedImageUrl(url);

    // 백엔드 소켓/조회 응답에서 senderChatRoomMemberId가 null로 올 경우, React Query 캐시의 멤버 목록에서 닉네임/별칭 매칭하여 복원
    let resolvedId = senderChatRoomMemberId;
    if (!resolvedId && senderName) {
      const matched = members.find(
        (m: ChatRoomMemberResponseDto) =>
          m.nickname === senderName || m.friendAlias === senderName,
      );
      resolvedId = matched?.chatRoomMemberId ?? null;
    }

    // 본인 발송 메시지의 경우, 글로벌 UserStore의 userInfo.id를 최종 폴백으로 삼아 100% 매칭 보장
    if (
      !resolvedId &&
      (senderName === "나" || senderName === userInfo?.nickname)
    ) {
      resolvedId = userInfo?.id ?? null;
    }

    setActiveImageMeta({
      senderName,
      createDate,
      senderChatRoomMemberId: resolvedId,
    });
    setIsImageModalOpen(true);
  };

  const handleOpenProfileFromImage = (chatRoomMemberId: number) => {
    if (!chatRoomMemberId || activeImageMeta?.senderName === "INTIP 운영자") {
      return;
    }
    const target = members.find(
      (m: ChatRoomMemberResponseDto) => m.chatRoomMemberId === chatRoomMemberId,
    );
    const isOfficialPersonalRoom =
      Boolean(roomInfo?.official ?? roomInfo?.isOfficial) &&
      roomInfo?.type === "PERSONAL";
    const isTargetOfficialAdmin =
      isOfficialPersonalRoom &&
      Boolean(
        target?.admin ??
          target?.isAdmin ??
          (target?.nickname ? /^운영자\d+$/.test(target.nickname) : false),
      );
    if (
      isWithdrawnNickname(target?.nickname) ||
      isWithdrawnNickname(activeImageMeta?.senderName) ||
      isTargetOfficialAdmin
    )
      return;
    setSelectedChatRoomMemberId(chatRoomMemberId);
    setIsProfileModalOpen(true);
  };

  const handleImageModalOpenChange = (open: boolean) => {
    setIsImageModalOpen(open);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      setPendingFiles(files);
      setIsUploadModalOpen(true);
      e.target.value = "";
    }
  };

  const handleConfirmUpload = () => {
    if (pendingFiles.length > 0 && roomInfo) {
      const isFestivalChat = roomId === "1";
      mixpanelTrack.chatMessageSent(
        roomId ?? "",
        roomInfo.anonymous,
        true,
        isFestivalChat,
      );

      // 1. 임시 ID 생성 및 로컬 이미지 프리뷰 URL(Blob URL) 확보
      const tempId = `upload-${Date.now()}`;
      const previewUrl = URL.createObjectURL(pendingFiles[0]);

      // 2. 프리뷰 상태 리스트에 등록
      setUploadingImages((prev) => [
        ...prev,
        { tempId, previewUrl, progress: 0 },
      ]);

      // 3. 업로드 프로그레스 콜백 연동하여 전송 시작
      sendMessage("", roomInfo.anonymous, pendingFiles, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total,
          );
          setUploadingImages((prev) =>
            prev.map((item) =>
              item.tempId === tempId ? { ...item, progress: percent } : item,
            ),
          );
        }
      });

      setPendingFiles([]);
      setIsUploadModalOpen(false);

      // 이미지 전송 완료 시 즉시 바닥으로 스냅
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }
    }
  };

  const handleCancelUpload = () => {
    setPendingFiles([]);
    setIsUploadModalOpen(false);
  };

  const formatDateLine = (dateString: string) =>
    new Date(dateString).toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    });

  const isSameDate = (date1: string, date2: string) => {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  if (isLoading) {
    return (
      <ChatPageWrapper>
        <ChattingWrapper style={{ flexDirection: "column" }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              style={{
                margin: "12px 16px",
                display: "flex",
                flexDirection: i % 2 === 0 ? "row-reverse" : "row",
                gap: "12px",
              }}
            >
              <Skeleton width="36px" height="36px" circle />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  alignItems: i % 2 === 0 ? "flex-end" : "flex-start",
                }}
              >
                {i % 2 !== 0 && <Skeleton width="60px" height="14px" />}
                <Skeleton
                  width={
                    i % 3 === 0 ? "180px" : i % 2 === 0 ? "140px" : "100px"
                  }
                  height="36px"
                  style={{
                    borderRadius:
                      i % 2 === 0 ? "18px 4px 18px 18px" : "4px 18px 18px 18px",
                  }}
                />
              </div>
            </div>
          ))}
        </ChattingWrapper>
      </ChatPageWrapper>
    );
  }

  // if (error) {
  //   return <div>{error}</div>; // 이 부분은 위의 useEffect로 대체
  // }

  return (
    <ChatPageWrapper>
      <ChatNoticeBanner
        roomId={roomId ?? ""}
        notice={roomInfo?.pinnedNotice}
        canManageNotice={canManageNotice}
        onClearNotice={() => void handleClearNotice()}
      />
      <ChattingWrapper ref={scrollRef}>
        {/* [우아한 프리뷰 우선 배치] column-reverse 특성 상 맨 위에 선언해야 시각적 최하단(최신)에 배치됩니다. */}
        {uploadingImages.map((upload) => (
          <UploadingPreviewItem key={upload.tempId}>
            <PreviewContainer>
              <PreviewImage src={upload.previewUrl} alt="업로드 중 프리뷰" />
              <ProgressOverlay>
                <ProgressGlassRing>
                  <svg width="60" height="60" viewBox="0 0 60 60">
                    {/* 어두운 반투명 원형 배경 (블러 없이 선명하게 투명화) */}
                    <circle
                      cx="30"
                      cy="30"
                      r="27"
                      fill="rgba(0, 0, 0, 0.18)"
                      stroke="rgba(255, 255, 255, 0.2)"
                      strokeWidth="3"
                    />
                    {/* 진행도에 따라 테두리 바깥둘레만 정밀하게 채워지는 서클 */}
                    <circle
                      cx="30"
                      cy="30"
                      r="27"
                      fill="none"
                      stroke="var(--interactive-primary)"
                      strokeWidth="3"
                      strokeDasharray={169.646}
                      strokeDashoffset={169.646 * (1 - upload.progress / 100)}
                      strokeLinecap="round"
                      transform="rotate(-90 30 30)"
                      style={{ transition: "stroke-dashoffset 150ms linear" }}
                    />
                  </svg>
                  <span className="percentage">{upload.progress}%</span>
                </ProgressGlassRing>
              </ProgressOverlay>
            </PreviewContainer>
          </UploadingPreviewItem>
        ))}

        {/* column-reverse를 위해 메시지를 역순으로 렌더링 */}
        {reversedMessages.map((msg, index) => {
          const originalIndex = visibleMessages.length - 1 - index;
          const prevMsg =
            originalIndex > 0 ? visibleMessages[originalIndex - 1] : null;
          const nextMsg =
            originalIndex < visibleMessages.length - 1
              ? visibleMessages[originalIndex + 1]
              : null;

          const showDateLine =
            !prevMsg || !isSameDate(prevMsg.createDate, msg.createDate);

          const isMe = msg.senderHash === myHash;

          // 사용자가 같으면 연속된 메시지로 판단
          const isConsecutive =
            prevMsg && prevMsg.senderHash === msg.senderHash;

          // 상단 메시지에만 이름 표시 (연속된 경우 숨김)
          // 단, 날짜 구분선이 있으면 무조건 표시
          const showName = !isConsecutive || showDateLine;

          // 마지막 메시지에만 시간 표시 (연속된 경우 숨김)
          // 분 단위와 상관없이 묶음의 마지막에만 표시하도록 통일
          const showTime =
            !nextMsg ||
            nextMsg.senderHash !== msg.senderHash ||
            !isSameDate(msg.createDate, nextMsg.createDate);

          const isSystemMessage = msg.senderNickname === "알림";

          const isBotMessage =
            msg.senderNickname === "챗불이" ||
            msg.messageType === "BOT_ANSWER" ||
            (msg.content && msg.content.includes("[CHATBULI_ANSWER]"));

          const isPending =
            msg.extraData === "PENDING" ||
            msg.messageId?.startsWith("temp-bot-");

          return (
            <React.Fragment key={msg.messageId || `msg-${originalIndex}`}>
              {isBotMessage ? (
                <ChatItemBot
                  message={msg}
                  showTime={showTime}
                  isLoading={isPending}
                  onAskHere={handleEnterChatbuliMode}
                />
              ) : isSystemMessage ? (
                <SystemMessage>
                  <div className="bubble">{msg.content}</div>
                </SystemMessage>
              ) : isMe ? (
                <ChatItemMy
                  message={msg}
                  onImageClick={handleImageClick}
                  showTime={showTime}
                  members={members}
                  canCompareByRoom={
                    Boolean(roomInfo) &&
                    roomInfo?.type !== "OPEN" &&
                    !roomInfo?.anonymous
                  }
                  onLongPress={() => handleMessageLongPress(msg, true)}
                  hasTail={showName}
                  isHighlighted={highlightedMessageId === msg.messageId}
                  onReplyClick={handleScrollToMessage}
                  onReactionClick={handleToggleReaction}
                  onReactionLongPress={(messageId, emoji) =>
                    setReactionDetailTarget({ messageId, initialEmoji: emoji })
                  }
                />
              ) : (
                <ChatItemOtherPerson
                  message={msg}
                  onImageClick={handleImageClick}
                  userImageUrl={null}
                  showName={showName}
                  showTime={showTime}
                  members={members}
                  isOfficialRoom={
                    Boolean(roomInfo?.official ?? roomInfo?.isOfficial) &&
                    roomInfo?.type === "PERSONAL"
                  }
                  canCompareByRoom={
                    Boolean(roomInfo) &&
                    roomInfo?.type !== "OPEN" &&
                    !roomInfo?.anonymous
                  }
                  onLongPress={() => handleMessageLongPress(msg, false)}
                  onSenderClick={handleOpenProfileFromImage}
                  isHighlighted={highlightedMessageId === msg.messageId}
                  onReplyClick={handleScrollToMessage}
                  onReactionClick={handleToggleReaction}
                  onReactionLongPress={(messageId, emoji) =>
                    setReactionDetailTarget({ messageId, initialEmoji: emoji })
                  }
                />
              )}
              {showDateLine && (
                <DateDivider>
                  <div className="line" />
                  <span className="text">{formatDateLine(msg.createDate)}</span>
                  <div className="line" />
                </DateDivider>
              )}
            </React.Fragment>
          );
        })}
        {isFetchingPrevious && (
          <LoadingWrapper>
            <Loader2 size={20} color="var(--interactive-primary)" />
          </LoadingWrapper>
        )}
        <TopScrollSpacer $hasNotice={Boolean(roomInfo?.pinnedNotice)} />
      </ChattingWrapper>

      {showNewMessageBanner && (
        <NewMessageBanner onClick={handleScrollToBottom}>
          <span>새로운 메시지</span>
          <ArrowDown size={14} color="var(--text-on-brand)" strokeWidth={3} />
        </NewMessageBanner>
      )}

      <BottomGradient />

      <FloatingInputContainer>
        {replyTarget && (
          <ReplyPreviewBar>
            <ReplyPreviewText>
              <strong>{replyTarget.senderNickname}님에게 답장</strong>
              <span>{replyTarget.content}</span>
            </ReplyPreviewText>
            <ReplyCancelButton
              type="button"
              onClick={() => setReplyTarget(null)}
              aria-label="답장 취소"
            >
              <X size={16} color="var(--text-tertiary)" />
            </ReplyCancelButton>
          </ReplyPreviewBar>
        )}

        {isChatbuliMode && (
          <ChatbuliModeBar>
            <img
              src={TorchAiLogo}
              alt="챗불이"
              width={20}
              height={20}
              style={{ flexShrink: 0, borderRadius: "50%", objectFit: "contain" }}
            />
            <ReplyPreviewText>
              <strong>챗불이에게 질문</strong>
              <span>이전 대화 없이 단건으로 답변해요</span>
            </ReplyPreviewText>
            <ReplyCancelButton
              type="button"
              onClick={handleExitChatbuliMode}
              onMouseDown={(e) => e.preventDefault()}
              aria-label="챗불이 모드 해제"
            >
              <X size={16} color="var(--text-tertiary)" />
            </ReplyCancelButton>
          </ChatbuliModeBar>
        )}

        <ChatSlashCommandPopup
          isOpen={isSlashPopupOpen}
          onSelect={handleEnterChatbuliMode}
        />

        <ChatPlusMenu
          isOpen={isPlusMenuOpen}
          onClose={() => setIsPlusMenuOpen(false)}
          onSelectChatbuli={handleEnterChatbuliMode}
          onSelectImage={() => {
            fileInputRef.current?.click();
          }}
          onSelectFreeTime={
            roomInfo?.type === "PERSONAL" ? handleFindFreeTime : undefined
          }
          onSelectMeetingTime={
            roomInfo?.type === "PERSONAL" || isSchedulePollEnabled
              ? handleFindMeetingTime
              : undefined
          }
        />

        <FloatingInputBar $isChatbuli={isChatbuliMode}>
          <input
            ref={fileInputRef}
            id="image-upload"
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={handleImageUpload}
          />
          <PlusIconButton
            type="button"
            onClick={() => setIsPlusMenuOpen((prev) => !prev)}
            onMouseDown={(e) => e.preventDefault()}
            aria-label="추가 기능 메뉴"
          >
            <Icon name="add-plus-l" size={22} color="var(--interactive-primary)" />
          </PlusIconButton>

          <InputContainer>
            <Input
              placeholder={
                isChatbuliMode
                  ? "질문할 내용을 입력하세요"
                  : "메시지 입력 또는 '/챗불이'"
              }
              ref={inputRef}
              onInput={handleInput}
              rows={1}
              value={inputValue}
              onChange={handleInputChange}
              onFocus={() => {
                // iOS 가상 키보드가 완전히 열릴 때까지 대기 후 스크롤 하단 자동 고정
                setTimeout(() => {
                  if (scrollRef.current) {
                    scrollRef.current.scrollTop = 0;
                  }
                }, 200);
              }}
              onKeyDown={handleKeyDown}
            />
          </InputContainer>

          <SendButton
            type="button"
            onClick={handleSendMessage}
            onMouseDown={(e) => {
              e.preventDefault();
              inputRef.current?.focus();
            }}
            aria-label="전송"
          >
            <Icon name="paper-plane" size={20} color="var(--text-on-brand)" />
          </SendButton>
        </FloatingInputBar>
      </FloatingInputContainer>

      <ImageModal
        imageUrl={selectedImageUrl}
        isOpen={isImageModalOpen}
        onOpenChange={handleImageModalOpenChange}
        senderName={activeImageMeta?.senderName}
        createDate={activeImageMeta?.createDate}
        senderId={activeImageMeta?.senderChatRoomMemberId}
        onSenderClick={handleOpenProfileFromImage}
      />

      {/* 메시지 롱프레스 → 신고 / 작성자 차단 / 숨기기 (App Store 가이드라인 1.2) */}
      {chatModeration.sheets}

      <UserProfileModal
        chatRoomMemberId={selectedChatRoomMemberId}
        isOpen={isProfileModalOpen}
        onOpenChange={setIsProfileModalOpen}
        roomContext={
          roomInfo
            ? {
                roomId: roomId ?? "",
                chatType: roomInfo.type,
                isOwner: roomInfo.owner,
                isOfficial: Boolean(roomInfo.official ?? roomInfo.isOfficial),
                isAnonymous: Boolean(
                  roomInfo.anonymous || roomInfo.identityMode === "ANONYMOUS",
                ),
                participantCount: roomInfo.currentParticipants,
              }
            : undefined
        }
      />

      <ImageUploadModal
        files={pendingFiles}
        isOpen={isUploadModalOpen}
        onOpenChange={setIsUploadModalOpen}
        onSend={handleConfirmUpload}
        onCancel={handleCancelUpload}
      />

      <MemberListDrawer
        roomId={roomId ?? ""}
        isOpen={isMemberListOpen}
        onOpenChange={setIsMemberListOpen}
        roomInfo={roomInfo}
        refreshRoom={refreshRoom}
        onEditTitle={handleUpdateTitle}
        onFindFreeTime={
          roomInfo?.type === "PERSONAL" ? handleFindFreeTime : undefined
        }
        onFindMeetingTime={
          roomInfo?.type === "PERSONAL" || isSchedulePollEnabled
            ? handleFindMeetingTime
            : undefined
        }
        onEnterChatbuli={handleEnterChatbuliMode}
        onReportRoom={() =>
          chatModeration.openRoomReport(roomId ?? "", roomInfo?.title ?? "채팅방")
        }
      />

      <ChatReactionUsersSheet
        open={Boolean(reactionDetailTarget)}
        onOpenChange={(open) => {
          if (!open) setReactionDetailTarget(null);
        }}
        roomId={roomId ?? ""}
        messageId={reactionDetailTarget?.messageId ?? null}
        initialEmoji={reactionDetailTarget?.initialEmoji ?? null}
      />

      <Modal
        isOpen={isTitleModalOpen}
        onClose={() => setIsTitleModalOpen(false)}
        title="채팅방 이름 변경"
        description="나에게만 적용되는 채팅방 이름이에요."
        secondaryButton={{
          text: "취소",
          onClick: () => setIsTitleModalOpen(false),
        }}
        primaryButton={{
          text: "변경하기",
          onClick: async () => {
            if (!editTitle.trim()) {
              void showAlert("이름을 입력해 주세요.");
              return;
            }
            await handleConfirmTitleUpdate(editTitle.trim());
            setIsTitleModalOpen(false);
          },
        }}
      >
        <input
          placeholder="채팅방 이름을 입력하세요"
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          maxLength={50}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: "12px",
            border: "1px solid var(--border-default)",
            fontSize: "16px",
            boxSizing: "border-box",
            outline: "none",
          }}
        />
      </Modal>
    </ChatPageWrapper>
  );
}

const ChatPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  /* 헤더 높이(약 76px)를 제외한 나머지 영역이 Visual Viewport 내에 들어오도록 설정 */
  height: calc(var(--visual-viewport-height, 100dvh));
  overflow: hidden;
  position: fixed;
  /* iOS에서 뷰포트가 밀릴 경우 offset-top만큼 보정하여 헤더 위치 사수 */
  top: calc(var(--visual-viewport-offset-top, 0px));
  left: 0;
  right: 0;
  overscroll-behavior: none;
  background-color: var(--bg-subtle);
  z-index: 60;
`;

const HeaderRightArea = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const ChattingWrapper = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column-reverse;
  overflow-y: auto;
  padding-top: 0;
  padding-bottom: calc(68px + ${SAFE_AREA.BOTTOM});
  padding-left: 16px;
  padding-right: 16px;
  box-sizing: border-box;

  @media ${TABLET_MEDIA} {
    width: 100%;
    max-width: ${SUB_READING_MAX_WIDTH};
    margin: 0 auto;
    padding-left: ${MAIN_PAGE_GUTTER};
    padding-right: ${MAIN_PAGE_GUTTER};
  }

  /* iOS 하드웨어 가속 모멘텀 스크롤 활성화 */
  -webkit-overflow-scrolling: touch;
  will-change: scroll-position;
  contain: content;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background-color: var(--gray-300);
    border-radius: 3px;
  }

  @media ${TABLET_MEDIA} {
    max-width: ${SUB_READING_MAX_WIDTH};
    margin: 0 auto;
    padding-left: ${MAIN_PAGE_GUTTER};
    padding-right: ${MAIN_PAGE_GUTTER};
  }
`;

const TopScrollSpacer = styled.div<{ $hasNotice?: boolean }>`
  width: 100%;
  flex-shrink: 0;
  height: ${({ $hasNotice }) =>
    $hasNotice
      ? `calc(124px + ${SAFE_AREA.TOP})`
      : `calc(76px + ${SAFE_AREA.TOP})`};
`;

const LoadingWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 10px;

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  svg {
    animation: spin 1s linear infinite;
  }
`;

const ChatbuliModeBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 6px;
  border-radius: 12px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-sizing: border-box;
`;

const BottomGradient = styled.div`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 80px;
  background: linear-gradient(
    180deg,
    rgba(248, 249, 251, 0) 16.02%,
    rgb(248, 249, 251) 80.42%
  );
  pointer-events: none;
  z-index: 90;
`;

const FloatingInputContainer = styled.div`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding: 0 16px calc(12px + ${SAFE_AREA.BOTTOM}) 16px;
  box-sizing: border-box;

  @media ${TABLET_MEDIA} {
    max-width: ${SUB_READING_MAX_WIDTH};
    margin: 0 auto;
    padding-left: ${MAIN_PAGE_GUTTER};
    padding-right: ${MAIN_PAGE_GUTTER};
  }
`;

const FloatingInputBar = styled.div<{ $isChatbuli?: boolean }>`
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  padding: 4px 6px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid
    ${(props) =>
      props.$isChatbuli
        ? "var(--interactive-primary)"
        : "var(--border-strong)"};
  border-radius: 28px;
  box-shadow: 0px 4px 12px rgba(0, 0, 0, 0.08);
  box-sizing: border-box;
  width: 100%;
  transition: border-color 0.15s ease;
`;

const PlusIconButton = styled.button`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: none;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 0;
  color: var(--text-brand);
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.7;
  }
`;

const InputContainer = styled.div`
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: 40px;
`;

const Input = styled.textarea`
  flex: 1;
  min-width: 0;
  padding: 9px 6px;
  box-sizing: border-box;
  background: transparent;
  border: none;
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 15px;
  font-weight: 400;
  line-height: 22px;
  color: var(--text-secondary);
  resize: none;
  outline: none;
  max-height: 120px;

  &::placeholder {
    color: var(--text-disabled);
  }

  &::-webkit-input-placeholder {
    color: var(--text-disabled);
  }
`;

const SendButton = styled.button`
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: var(--interactive-primary);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 0;
  transition:
    background-color 0.15s ease,
    transform 0.15s ease;

  &:active {
    background-color: rgb(0, 80, 212);
    transform: scale(0.96);
  }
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

const DateDivider = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin: 16px 0;

  .line {
    flex: 1;
    height: 1px;
    background-color: var(--gray-200);
    min-width: 0;
  }

  .text {
    font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--text-disabled);
    white-space: nowrap;
    flex-shrink: 0;
  }
`;

const SystemMessage = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 12px 0;

  .bubble {
    background-color: var(--bg-muted);
    color: var(--text-tertiary);
    font-size: 12px;
    font-weight: 500;
    padding: 6px 14px;
    border-radius: 20px;
    text-align: center;
    max-width: 85%;
    line-height: 1.4;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
  }
`;

const MessageContainer = styled.div`
  display: flex;
  align-self: flex-start;
  width: 95%;
  margin-right: auto;
  margin-bottom: 8px;
  max-width: 95%;
  min-width: 0;
  box-sizing: border-box;

  @media (min-width: 768px) {
    width: 75%;
    margin-bottom: 12px;
    max-width: 75%;
  }
`;

const ProfileImage = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 999px;
  margin-right: 8px;
  cursor: pointer;
  object-fit: cover;
  flex-shrink: 0;
  background-color: var(--blue-150);
  border: none;
  box-shadow: none;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.95);
  }
`;

const ProfilePlaceholder = styled.div`
  width: 40px;
  margin-right: 8px;
  flex-shrink: 0;
`;

const MessageContent = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 100%;
`;

const SenderHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
`;

const SenderName = styled.span`
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-tertiary);
  cursor: pointer;
  width: fit-content;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &:hover {
    color: var(--interactive-primary);
  }
`;

const MessageBubble = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  /* 길게 누르면 신고/차단 시트가 뜬다 — iOS WebView의 기본 텍스트 선택·복사
     말풍선이 대신 뜨면 시트를 가리므로 막는다. */
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;

  /* 시간 영역은 고정하고 메시지 콘텐츠만 필요할 때 줄어들게 한다. */
  > div {
    flex: 0 1 auto;
    min-width: 0;
  }
`;

const Bubble = styled.div<{ $isMe?: boolean; $hasTail?: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 8px 12px;
  border-radius: ${({ $isMe, $hasTail }) => {
    if ($hasTail) {
      return $isMe ? "20px 4px 20px 20px" : "4px 20px 20px 20px";
    }
    return "20px";
  }};
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.45;
  max-width: calc(100vw - 112px);
  box-sizing: border-box;
  word-break: break-word;
  overflow-wrap: anywhere;
  background-color: ${({ $isMe }) => ($isMe ? "var(--blue-150)" : "var(--bg-base)")};
  color: var(--text-secondary);
  box-shadow: 0px 1px 1px rgba(0, 0, 0, 0.08);
  white-space: pre-wrap;
  cursor: pointer;
  transition:
    transform 0.12s cubic-bezier(0.2, 0, 0, 1),
    opacity 0.12s ease;

  &:active {
    transform: scale(0.96);
    opacity: 0.92;
  }

  @media (min-width: 768px) {
    max-width: 780px;
  }
`;

const BotQuestionTag = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgb(255, 216, 191);
  border-radius: 10px;
  padding: 2px 7px 2px 5px;
  margin-bottom: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: rgb(255, 107, 0);
  width: fit-content;
  box-shadow: 0 1px 3px rgba(255, 107, 0, 0.08);

  img {
    width: 15px;
    height: 15px;
    object-fit: contain;
    border-radius: 50%;
  }
`;

const ImageThumbnail = styled.img`
  width: 50vw;
  height: auto;
  min-width: 100px;
  min-height: 150px;
  background: var(--gray-200);
  border-radius: 16px;
  cursor: pointer;
  object-fit: cover;
  margin-bottom: 4px;
  transition:
    transform 0.12s cubic-bezier(0.2, 0, 0, 1),
    opacity 0.12s ease;

  &:active {
    transform: scale(0.96);
    opacity: 0.92;
  }

  @media (min-width: 1024px) {
    width: 30vw;
  }
`;

const Time = styled.span`
  font-size: 11px;
  font-weight: 400;
  color: var(--text-disabled);
  white-space: nowrap;
`;

const ChatItemOtherPerson = ({
  message,
  onImageClick,
  userImageUrl,
  showName,
  showTime,
  members,
  isOfficialRoom = false,
  canCompareByRoom = false,
  onLongPress,
  onSenderClick,
  isHighlighted = false,
  onReplyClick,
  onReactionClick,
  onReactionLongPress,
}: {
  message: ChatMessage;
  onImageClick: (
    url: string,
    senderName: string,
    createDate: string,
    senderId?: number | null,
  ) => void;
  userImageUrl?: string | null;
  showName: boolean;
  showTime: boolean;
  members: ChatRoomMemberResponseDto[];
  isOfficialRoom?: boolean;
  canCompareByRoom?: boolean;
  onLongPress: () => void;
  onSenderClick: (chatRoomMemberId: number) => void;
  isHighlighted?: boolean;
  onReplyClick?: (messageId: string) => void;
  onReactionClick?: (messageId: string, emoji: string) => void;
  onReactionLongPress?: (messageId: string, emoji: string) => void;
}) => {
  const longPress = useLongPress(onLongPress);
  const matched = members.find(
    (m: ChatRoomMemberResponseDto) =>
      (message.senderChatRoomMemberId &&
        m.chatRoomMemberId === message.senderChatRoomMemberId) ||
      m.nickname === message.senderNickname,
  );
  const getDisplayName = () => {
    return (
      matched?.friendAlias || message.senderAlias || message.senderNickname
    );
  };
  // 탈퇴한 사용자, INTIP 운영자 발송 메시지, 공식 1:1 상담방 운영자는 기본 이미지로 보이고 눌러도 프로필이 열리지 않는다.
  const isWithdrawnSender = isWithdrawnNickname(message.senderNickname);
  const isOfficialAdminBroadcast =
    message.senderHash === "OFFICIAL_ADMIN" ||
    message.senderNickname === "INTIP 운영자";
  const isOfficialAdminSender =
    isOfficialAdminBroadcast ||
    Boolean(
      isOfficialRoom &&
        (matched?.admin ??
          matched?.isAdmin ??
          /^운영자\d+$/.test(message.senderNickname)),
    );
  const isNonClickableSender = isWithdrawnSender || isOfficialAdminSender;
  const safeFireId = isNonClickableSender
    ? DEFAULT_PROFILE_IMAGE_ID
    : normalizeProfileImageId(matched?.fireId, DEFAULT_PROFILE_IMAGE_ID);
  const resolvedProfileImageUrl =
    (!isNonClickableSender && userImageUrl) ||
    `https://portal.inuappcenter.kr/images/profile/${safeFireId}`;
  const handleSenderClick = () => {
    if (isNonClickableSender) return;
    onSenderClick(message.senderChatRoomMemberId);
  };

  const thumbnailUrl =
    message.imageCount > 0
      ? `${BASE_URL}images/chat/${message.roomId}/thumbnail/${message.messageId}`
      : undefined;
  const originalImageUrl =
    message.imageCount > 0
      ? `${BASE_URL}images/chat/${message.roomId}/${message.messageId}-1`
      : undefined;

  const time = new Date(message.createDate).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const isTimetableShare =
    message.messageType === "TIMETABLE_SHARE" ||
    (message.extraData && message.extraData.includes("topFreeTimes"));

  return (
    <MessageContainer
      data-message-id={message.messageId}
      style={
        isHighlighted
          ? { background: "rgba(37, 99, 235, 0.08)", borderRadius: "12px" }
          : undefined
      }
    >
      {showName ? (
        <ProfileImage
          src={resolvedProfileImageUrl}
          alt="profile"
          onClick={handleSenderClick}
          onError={(e) => {
            (e.target as HTMLImageElement).src = `https://portal.inuappcenter.kr/images/profile/${DEFAULT_PROFILE_IMAGE_ID}`;
          }}
        />
      ) : (
        <ProfilePlaceholder />
      )}
      <MessageContent>
        {showName && (
          <SenderHeader>
            <SenderName
              role={isNonClickableSender ? undefined : "button"}
              tabIndex={isNonClickableSender ? undefined : 0}
              onClick={handleSenderClick}
            >
              {getDisplayName()}
            </SenderName>
          </SenderHeader>
        )}
        <MessageBubble {...longPress}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
            }}
          >
            {isSchedulePollMessage(message) ? (
              <SchedulePollCard message={message} />
            ) : isTimetableShare ? (
              <TimetableShareCard
                extraData={message.extraData}
                content={message.content}
                isMe={false}
                roomId={canCompareByRoom ? message.roomId : undefined}
              />
            ) : (
              <>
                {thumbnailUrl && (
                  <ImageThumbnail
                    src={thumbnailUrl}
                    alt="이미지"
                    onClick={() =>
                      originalImageUrl &&
                      onImageClick(
                        originalImageUrl,
                        getDisplayName() || "알 수 없음",
                        message.createDate,
                        message.senderChatRoomMemberId,
                      )
                    }
                  />
                )}
                {message.content && (
                  <Bubble $isMe={false} $hasTail={showName}>
                    {message.replyTo && (
                      <ReplyQuote
                        type="button"
                        $isMe={false}
                        onClick={(e) => {
                          e.stopPropagation();
                          onReplyClick?.(message.replyTo!.messageId);
                        }}
                      >
                        <strong>{message.replyTo.senderNickname}</strong>
                        <span>{message.replyTo.content || "사진"}</span>
                      </ReplyQuote>
                    )}
                    {message.messageType === "BOT_QUESTION" && (
                      <BotQuestionTag>
                        <img src={TorchAiLogo} alt="챗불이" width={17} height={17} />
                        <span>챗불이에게 질문</span>
                      </BotQuestionTag>
                    )}
                    <div>{message.content}</div>
                  </Bubble>
                )}
              </>
            )}
            {message.reactions && message.reactions.length > 0 && (
              <ReactionRow $align="flex-start">
                {message.reactions.map((r) => (
                  <ReactionChipButton
                    key={r.emoji}
                    emoji={r.emoji}
                    count={r.count}
                    active={r.reactedByMe}
                    onToggle={() => onReactionClick?.(message.messageId, r.emoji)}
                    onLongPress={() =>
                      onReactionLongPress?.(message.messageId, r.emoji)
                    }
                  />
                ))}
              </ReactionRow>
            )}
          </div>
          {(message.unreadCount > 0 || showTime) && (
            <TimeArea>
              {message.unreadCount > 0 && (
                <UnreadCount>{message.unreadCount}</UnreadCount>
              )}
              {showTime && <Time>{time}</Time>}
            </TimeArea>
          )}
        </MessageBubble>
      </MessageContent>
    </MessageContainer>
  );
};

const ChatItemMy = ({
  message,
  onImageClick,
  showTime,
  members,
  canCompareByRoom = false,
  onLongPress,
  hasTail = true,
  isHighlighted = false,
  onReplyClick,
  onReactionClick,
  onReactionLongPress,
}: {
  message: ChatMessage;
  onImageClick: (
    url: string,
    senderName: string,
    createDate: string,
    senderId?: number | null,
  ) => void;
  showTime: boolean;
  members: ChatRoomMemberResponseDto[];
  canCompareByRoom?: boolean;
  onLongPress: () => void;
  hasTail?: boolean;
  isHighlighted?: boolean;
  onReplyClick?: (messageId: string) => void;
  onReactionClick?: (messageId: string, emoji: string) => void;
  onReactionLongPress?: (messageId: string, emoji: string) => void;
}) => {
  const longPress = useLongPress(onLongPress);
  const getDisplayName = () => {
    const matched = members.find(
      (m: ChatRoomMemberResponseDto) => m.nickname === message.senderNickname,
    );
    return (
      matched?.friendAlias || message.senderAlias || message.senderNickname
    );
  };
  const thumbnailUrl =
    message.imageCount > 0
      ? `${BASE_URL}images/chat/${message.roomId}/thumbnail/${message.messageId}`
      : undefined;
  const originalImageUrl =
    message.imageCount > 0
      ? `${BASE_URL}images/chat/${message.roomId}/${message.messageId}-1`
      : undefined;

  const time = new Date(message.createDate).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const isTimetableShare =
    message.messageType === "TIMETABLE_SHARE" ||
    (message.extraData && message.extraData.includes("topFreeTimes"));

  return (
    <MyMessageContainer
      data-message-id={message.messageId}
      style={
        isHighlighted
          ? { background: "rgba(37, 99, 235, 0.08)", borderRadius: "12px" }
          : undefined
      }
    >
      <MyMessageContent>
        <MessageBubble {...longPress}>
          {(message.unreadCount > 0 || showTime) && (
            <TimeArea style={{ alignItems: "flex-end" }}>
              {message.unreadCount > 0 && (
                <UnreadCount>{message.unreadCount}</UnreadCount>
              )}
              {showTime && <Time>{time}</Time>}
            </TimeArea>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
            }}
          >
            {isSchedulePollMessage(message) ? (
              <SchedulePollCard message={message} />
            ) : isTimetableShare ? (
              <TimetableShareCard
                extraData={message.extraData}
                content={message.content}
                isMe={true}
                roomId={canCompareByRoom ? message.roomId : undefined}
              />
            ) : (
              <>
                {thumbnailUrl && (
                  <ImageThumbnail
                    src={thumbnailUrl}
                    alt="이미지"
                    onClick={() =>
                      originalImageUrl &&
                      onImageClick(
                        originalImageUrl,
                        getDisplayName() || "나",
                        message.createDate,
                        message.senderChatRoomMemberId,
                      )
                    }
                  />
                )}
                {message.content && (
                  <Bubble $isMe={true} $hasTail={hasTail}>
                    {message.replyTo && (
                      <ReplyQuote
                        type="button"
                        $isMe={true}
                        onClick={(e) => {
                          e.stopPropagation();
                          onReplyClick?.(message.replyTo!.messageId);
                        }}
                      >
                        <strong>{message.replyTo.senderNickname}</strong>
                        <span>{message.replyTo.content || "사진"}</span>
                      </ReplyQuote>
                    )}
                    {message.messageType === "BOT_QUESTION" && (
                      <BotQuestionTag>
                        <img src={TorchAiLogo} alt="챗불이" width={17} height={17} />
                        <span>챗불이에게 질문</span>
                      </BotQuestionTag>
                    )}
                    <div>{message.content}</div>
                  </Bubble>
                )}
              </>
            )}
            {message.reactions && message.reactions.length > 0 && (
              <ReactionRow $align="flex-end">
                {message.reactions.map((r) => (
                  <ReactionChipButton
                    key={r.emoji}
                    emoji={r.emoji}
                    count={r.count}
                    active={r.reactedByMe}
                    onToggle={() => onReactionClick?.(message.messageId, r.emoji)}
                    onLongPress={() =>
                      onReactionLongPress?.(message.messageId, r.emoji)
                    }
                  />
                ))}
              </ReactionRow>
            )}
          </div>
        </MessageBubble>
      </MyMessageContent>
    </MyMessageContainer>
  );
};

const ReplyPreviewBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 6px;
  border-radius: 12px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-sizing: border-box;
`;

const ReplyPreviewText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;

  strong {
    font-size: 12px;
    font-weight: 600;
    color: var(--interactive-primary);
  }

  span {
    font-size: 12px;
    color: var(--text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const ReplyCancelButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
`;

const ReplyQuote = styled.button<{ $isMe: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  width: 100%;
  margin: 0 0 6px;
  padding: 0 0 5px 8px;
  border: none;
  border-left: 2px solid
    ${({ $isMe }) =>
      $isMe ? "rgba(255, 255, 255, 0.55)" : "var(--border-default)"};
  background: transparent;
  text-align: left;
  cursor: pointer;

  strong {
    font-size: 11px;
    font-weight: 600;
    color: ${({ $isMe }) =>
      $isMe ? "rgba(255, 255, 255, 0.9)" : "var(--text-secondary)"};
  }

  span {
    font-size: 12px;
    color: ${({ $isMe }) =>
      $isMe ? "rgba(255, 255, 255, 0.78)" : "var(--text-tertiary)"};
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const ReactionChipButton = ({
  emoji,
  count,
  active,
  onToggle,
  onLongPress,
}: {
  emoji: string;
  count: number;
  active: boolean;
  onToggle: () => void;
  onLongPress: () => void;
}) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = React.useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  return (
    <ReactionChip
      type="button"
      $active={active}
      onPointerDown={(e) => {
        e.stopPropagation();
        longPressedRef.current = false;
        clearTimer();
        timerRef.current = setTimeout(() => {
          longPressedRef.current = true;
          onLongPress();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        clearTimer();
      }}
      onPointerLeave={(e) => {
        e.stopPropagation();
        clearTimer();
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        clearTimer();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (longPressedRef.current) {
          longPressedRef.current = false;
          return;
        }
        onToggle();
      }}
    >
      <span>{emoji}</span>
      <span>{count}</span>
    </ReactionChip>
  );
};

const ReactionRow = styled.div<{ $align: "flex-start" | "flex-end" }>`
  display: flex;
  flex-wrap: wrap;
  justify-content: ${({ $align }) => $align};
  gap: 4px;
  margin-top: 4px;
`;

const ReactionChip = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background: ${({ $active }) =>
    $active ? "rgba(37, 99, 235, 0.1)" : "var(--bg-base)"};
  color: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--text-secondary)"};
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
`;

const TimeArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  justify-content: flex-end;
  flex-shrink: 0;
  font-family: "Pretendard", -apple-system, BlinkMacSystemFont, system-ui, Roboto, sans-serif;
  line-height: 1.3;
`;

const UnreadCount = styled.span`
  font-size: 11px;
  font-weight: 400;
  color: var(--text-brand);
`;

const MyMessageContent = styled(MessageContent)`
  align-items: flex-end;
`;

const MyMessageContainer = styled.div`
  display: flex;
  justify-content: flex-end;
  align-self: flex-end;
  width: 95%;
  margin-left: auto;
  margin-bottom: 8px;
  max-width: 95%;
  min-width: 0;
  box-sizing: border-box;

  @media (min-width: 768px) {
    width: 75%;
    margin-bottom: 12px;
    max-width: 75%;
  }
`;

const TitleWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;

  .text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const OfficialTag = styled.span`
  font-size: 10px;
  font-weight: 600;
  color: var(--text-inverse);
  background: var(--gray-900);
  padding: 1px 4px;
  border-radius: 4px;
  flex-shrink: 0;
`;

const NewMessageBanner = styled.div`
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }
    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  position: absolute;
  bottom: calc(68px + ${SAFE_AREA.BOTTOM}); /* FloatingInputContainer 위에 플로팅 */
  left: 50%;
  transform: translateX(-50%);
  z-index: 101;
  display: flex;
  align-items: center;
  gap: 6px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
  cursor: pointer;
  animation: fadeIn 200ms ease-out forwards;

  &:active {
    background-color: rgb(75, 129, 224);
  }
`;

const UploadingPreviewItem = styled.div`
  @keyframes previewFadeIn {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  display: flex;
  justify-content: flex-end; /* 내가 보낸 메시지이므로 우측 정렬 */
  padding: 8px 16px;
  box-sizing: border-box;
  animation: previewFadeIn 200ms ease-out forwards;
`;

const PreviewContainer = styled.div`
  position: relative;
  width: 160px;
  height: 160px;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  background-color: var(--bg-muted);
`;

const PreviewImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: brightness(
    0.7
  ); /* 전송 중 느낌을 주기 위한 차분한 어두움만 적용 (블러 제거) */
  transition: filter 300ms ease;
`;

const ProgressOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  pointer-events: none;
`;

const ProgressGlassRing = styled.div`
  width: 60px;
  height: 60px;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;

  svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }

  .percentage {
    position: relative;
    color: var(--text-inverse);
    font-size: 12px;
    z-index: 1;
  }
`;
