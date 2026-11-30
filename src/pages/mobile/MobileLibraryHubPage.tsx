import { useEffect, useRef, useState } from "react";
import styled, { css } from "styled-components";
import type { KeyboardEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import {
  getReadingRooms,
  LibraryRequestError,
  getStudyRooms,
  getMyCurrentSeat,
  renewCurrentSeat,
  returnCurrentSeat,
  cancelSeatReservation,
  setFavoriteSeat,
  unsetFavoriteSeat,
  getFavoriteSeats,
  getRoomSeats,
  reserveSeat,
  checkinSeat,
  getStudyRoomDetail,
  reserveStudyRoom,
  checkCompanionPatron,
  CompanionPatron,
  getMyStudyRoomReservations,
  cancelStudyRoomReservation,
  checkinStudyRoom,
  LibrarySeatRoom,
  LibrarySeat,
  LibraryStudyRoom,
  CurrentSeatInfo,
  StudyRoomDetail,
  StudyRoomReservation,
} from "@/apis/library";
import { postRegisterCampusWatch } from "@/apis/agent";
import {
  registerLocalWatchJobInApp,
  checkLibraryAccountLinked,
  startLibrarySeatSessionBridge,
  cancelLibrarySeatSessionBridge,
  isMobileAppEnvironment,
  type LocalWatchJob,
  withPortalConsent,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import Skeleton from "@/components/common/Skeleton";
import BottomSheet from "@/components/common/BottomSheet";
import Modal from "@/components/common/Modal";
import Icon from "@/components/common/Icon";
import { typography } from "@/styles/typography";
import {
  Page,
  Section,
  SectionHead,
  Card,
  CardList,
  SegmentedTabs,
  SearchBar,
  FilterChips,
  Tag,
  type TagTone,
  PillRow,
  PillButton,
  EmptyView,
  EmptyLine,
} from "@/components/mobile/campus/CampusUI";
import { MenuGroup, MenuItem } from "@/components/mobile/mypage/MenuGroup";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { requestPortalSyncConsent } from "@/utils/portalSyncConsent";
import InputField from "@/components/common/InputField";
import { openPortalAccountSheet } from "@/utils/portalAccountSheet";
import { showToast } from "@/stores/useToastStore";
import { mixpanelTrack } from "@/utils/mixpanel";

/**
 * 한국 표준시(KST, UTC+9) 기준 YYYY-MM-DD 문자열을 반환합니다.
 */
function getKstDateString(offsetDays: number = 0): string {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
    return kst.toISOString().split("T")[0];
  }
}

interface Study2HourOccupancyInfo {
  isCurrentOccupied: boolean;
  currentOccupiedUntil: string | null;
  availableMinutesFromNow: number;
  summaryText: string;
  badgeLabel: string;
  badgeType: "avail" | "warning" | "occupied" | "closed";
  previewSlots: Array<{
    timeStr: string;
    type: "avail" | "occ" | "past";
    label: string;
  }>;
}

function computeStudyRoom2HourStatus(detail: StudyRoomDetail | undefined): Study2HourOccupancyInfo {
  const now = new Date();
  const kstHours = (now.getUTCHours() + 9) % 24;
  const kstMinutes = now.getUTCMinutes();
  const currentSlotIndex = Math.floor(kstMinutes / 10);
  const currentTotalMin = kstHours * 60 + currentSlotIndex * 10;

  if (kstHours < 9 || kstHours >= 22) {
    return {
      isCurrentOccupied: false,
      currentOccupiedUntil: null,
      availableMinutesFromNow: 0,
      summaryText: "운영 시간 외 (09:00 ~ 22:00)",
      badgeLabel: "운영 종료",
      badgeType: "closed",
      previewSlots: [],
    };
  }

  if (!detail || !detail.timeLine || detail.timeLine.length === 0) {
    const defaultSlots: Array<{ timeStr: string; type: "avail" | "occ" | "past"; label: string }> = [];
    for (let i = 0; i < 12; i++) {
      const slotMin = currentTotalMin + i * 10;
      const h = Math.floor(slotMin / 60);
      const m = slotMin % 60;
      const timeStr = `${h < 10 ? `0${h}` : h}:${m === 0 ? "00" : m}`;
      if (h >= 22) {
        defaultSlots.push({ timeStr, type: "past", label: `${timeStr} (마감)` });
      } else {
        defaultSlots.push({ timeStr, type: "avail", label: `${timeStr} (이용 가능)` });
      }
    }
    return {
      isCurrentOccupied: false,
      currentOccupiedUntil: null,
      availableMinutesFromNow: 120,
      summaryText: "",
      badgeLabel: "예약 가능",
      badgeType: "avail",
      previewSlots: defaultSlots,
    };
  }

  const slotMap = new Map<number, { isOcc: boolean; isPast: boolean }>();
  detail.timeLine.forEach((slot) => {
    slot.minutes.forEach((m, mIdx) => {
      const minKey = slot.hour * 60 + mIdx * 10;
      slotMap.set(minKey, {
        isOcc: m.class === "occupied",
        isPast: m.class === "disabled",
      });
    });
  });

  const previewSlots: Array<{ timeStr: string; type: "avail" | "occ" | "past"; label: string }> = [];
  let availableConsecutiveMin = 0;
  let isCountingConsecutive = true;
  let isCurrentOccupied = false;
  let occupiedUntilMin: number | null = null;

  for (let i = 0; i < 12; i++) {
    const slotMin = currentTotalMin + i * 10;
    const h = Math.floor(slotMin / 60);
    const m = slotMin % 60;
    const timeStr = `${h < 10 ? `0${h}` : h}:${m === 0 ? "00" : m}`;

    if (h >= 22) {
      previewSlots.push({ timeStr, type: "past", label: `${timeStr} (마감)` });
      isCountingConsecutive = false;
      continue;
    }

    const slotData = slotMap.get(slotMin);
    const isOcc = slotData ? slotData.isOcc : false;
    const isPast = slotData ? slotData.isPast : false;

    if (i === 0) {
      isCurrentOccupied = isOcc;
    }

    if (isCurrentOccupied && isOcc && occupiedUntilMin === null) {
      // continues
    } else if (isCurrentOccupied && !isOcc && occupiedUntilMin === null) {
      occupiedUntilMin = slotMin;
    }

    if (!isOcc && !isPast && isCountingConsecutive) {
      availableConsecutiveMin += 10;
    } else {
      isCountingConsecutive = false;
    }

    previewSlots.push({
      timeStr,
      type: isPast ? "past" : isOcc ? "occ" : "avail",
      label: `${timeStr} ${isPast ? "(마감)" : isOcc ? "(이용 중)" : "(이용 가능)"}`,
    });
  }

  let currentOccupiedUntilStr: string | null = null;
  if (occupiedUntilMin !== null) {
    const oh = Math.floor(occupiedUntilMin / 60);
    const om = occupiedUntilMin % 60;
    currentOccupiedUntilStr = `${oh < 10 ? `0${oh}` : oh}:${om === 0 ? "00" : om}`;
  }

  let summaryText = "";
  let badgeLabel = "";
  let badgeType: "avail" | "warning" | "occupied" | "closed" = "avail";

  if (isCurrentOccupied) {
    badgeType = "occupied";
    badgeLabel = "이용 중";
    summaryText = "";
  } else if (availableConsecutiveMin > 0) {
    badgeType = "avail";
    badgeLabel = "예약 가능";
    summaryText = "";
  } else {
    badgeType = "occupied";
    badgeLabel = "이용 중";
    summaryText = "";
  }

  return {
    isCurrentOccupied,
    currentOccupiedUntil: currentOccupiedUntilStr,
    availableMinutesFromNow: availableConsecutiveMin,
    summaryText,
    badgeLabel,
    badgeType,
    previewSlots,
  };
}

/** 빈자리 알림 등록 토스트. iOS는 위치 권한 결과에 따라 백그라운드 동작 여부가 달라서 함께 안내한다. */
function watchRegisteredMessage(target: string, mode?: LocalWatchJob["keepAliveMode"]): string {
  const base = `'${target}' 빈자리 알림을 켰어요.`;
  if (mode === "ALWAYS" || mode === "NOT_NEEDED") return `${base} 앱을 닫아도 자리가 나면 알려드려요.`;
  if (mode === "WHEN_IN_USE") return `${base} 앱을 완전히 끄면 횃불이도 찾기를 멈춰요.`;
  if (mode === "NONE") return `${base} 위치 권한이 없어 앱을 켜 둔 동안만 확인해요.`;
  return base;
}

type Tab = "seats" | "study" | "my";
type SeatFilter = "all" | "available" | "laptop";
type StudyFilter = "all" | "available" | "small" | "large";

const LIBRARY_TABS: { value: Tab; label: string }[] = [
  { value: "seats", label: "열람실" },
  { value: "study", label: "스터디룸" },
  { value: "my", label: "내 이용" },
];

const SEAT_FILTER_OPTIONS: { value: SeatFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "available", label: "잔여석 있음" },
  { value: "laptop", label: "노트북석" },
];

const STUDY_FILTER_OPTIONS: { value: StudyFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "available", label: "예약 가능" },
  { value: "small", label: "2~4인실" },
  { value: "large", label: "5인 이상" },
];

/** 스터디룸 2시간 점유 상태 배지 → Tag 톤 */
const STUDY_BADGE_TONE: Record<Study2HourOccupancyInfo["badgeType"], TagTone> = {
  avail: "brand",
  warning: "warn",
  occupied: "danger",
  closed: "neutral",
};

/** 반환된 결과가 포털 계정 연동 필요 오류인지 */
function isAuthFailureResult(errorCode?: string, errorMessage?: string): boolean {
  if (errorCode === "AUTH_REQUIRED") return true;
  if (!errorMessage) return false;
  return errorMessage.includes("로그인이 필요") || errorMessage.includes("연동");
}

/** 던져진 예외 메시지가 포털 계정 연동 필요 오류인지 */
function isAuthFailureMessage(msg: string): boolean {
  return (
    msg.includes("로그인이 필요") ||
    msg.includes("연동") ||
    msg.includes("401") ||
    msg.includes("인증")
  );
}

const SEAT_LINK_DESCRIPTION = "좌석을 배정하려면 인천대학교 포털 계정이 필요해요.";
const STUDY_LINK_DESCRIPTION = "스터디룸을 예약하려면 인천대학교 포털 계정이 필요해요.";

export default function MobileLibraryHubPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (urlTab === "study") return "study";
    if (urlTab === "my") return "my";
    return "seats";
  });
  const [rooms, setRooms] = useState<LibrarySeatRoom[]>([]);
  const [studyRooms, setStudyRooms] = useState<LibraryStudyRoom[]>([]);
  const [studyDetailsMap, setStudyDetailsMap] = useState<Record<number, StudyRoomDetail>>({});
  const [mySeat, setMySeat] = useState<CurrentSeatInfo | null>(null);
  const [myStudyReservations, setMyStudyReservations] = useState<StudyRoomReservation[]>([]);
  const [favoriteSeats, setFavoriteSeats] = useState<LibrarySeat[]>([]);

  // 검색 및 필터 상태
  const [seatSearchQuery, setSeatSearchQuery] = useState<string>("");
  const [seatFilter, setSeatFilter] = useState<SeatFilter>("all");
  const [studySearchQuery, setStudySearchQuery] = useState<string>("");
  const [studyFilter, setStudyFilter] = useState<StudyFilter>("all");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMy, setIsLoadingMy] = useState<boolean>(false);
  const [isLinked, setIsLinked] = useState<boolean | null>(null);
  // 리핸들러 안에서 stale closure 없이 최신 연동 상태를 읽기 위한 ref
  const isLinkedRef = useRef<boolean | null>(null);
  const [roomsFailed, setRoomsFailed] = useState<boolean>(false);
  const [favFailed, setFavFailed] = useState<boolean>(false);
  // null이면 정상, 문자열이면 내 이용 조회의 오류 코드
  const [myError, setMyError] = useState<string | null>(null);

  // 안내/알림 공용 모달 상태
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  // 열람실 좌석 선택 바텀시트 상태
  const [selectedSeatRoom, setSelectedSeatRoom] = useState<LibrarySeatRoom | null>(null);
  const [roomSeats, setRoomSeats] = useState<LibrarySeat[]>([]);
  const [isLoadingSeats, setIsLoadingSeats] = useState<boolean>(false);

  // 스터디룸 예약 바텀시트 상태
  const [selectedStudyRoom, setSelectedStudyRoom] = useState<LibraryStudyRoom | null>(null);
  const [studyRoomDetail, setStudyRoomDetail] = useState<StudyRoomDetail | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getKstDateString(0));
  const [reserveBeginTime, setReserveBeginTime] = useState<string>("09:00");
  const [reserveEndTime, setReserveEndTime] = useState<string>("11:00");
  const [, setReserveDurationHours] = useState<number>(2);
  const [reservePurpose, setReservePurpose] = useState<string>("");
  const [reserveNotes, setReserveNotes] = useState<string>("");
  const [companionName, setCompanionName] = useState<string>("");
  const [companionMemberNo, setCompanionMemberNo] = useState<string>("");
  const [companions, setCompanions] = useState<CompanionPatron[]>([]);
  const [isPrivacyAgreed, setIsPrivacyAgreed] = useState<boolean>(false);
  const [isSearchingCompanion, setIsSearchingCompanion] = useState<boolean>(false);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState<boolean>(false);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);
  const [showAttention, setShowAttention] = useState<boolean>(false);

  // 임시 배정 타이머
  const [remainingCheckinSec, setRemainingCheckinSec] = useState<number | null>(null);

  // 확인 모달 상태
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    onConfirm: () => {},
  });

  useHeader({
    title: "학산도서관",
    subHeader: null,
    hasback: true,
  });

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  // 10분 단위 시간 생성 헬퍼
  const timeOptions10Min = Array.from({ length: 14 * 6 + 1 }, (_, i) => {
    const totalMinutes = 9 * 60 + i * 10;
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h > 22 || (h === 22 && m > 0)) return null;
    return `${h < 10 ? `0${h}` : h}:${m === 0 ? "00" : m}`;
  }).filter(Boolean) as string[];

  const parseTimeToMinutes = (t: string): number => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const loadData = async () => {
    setIsLoading(true);
    // 열람실 조회가 느려도 연동 여부는 바로 확인한다.
    const myData = loadMyData();
    try {
      const [rRooms, sRooms] = await Promise.all([
        getReadingRooms({ throwOnError: true }).catch(() => null),
        getStudyRooms().catch(() => []),
      ]);
      setRoomsFailed(rRooms === null);
      if (rRooms) setRooms(rRooms);
      setStudyRooms(sRooms);

      if (sRooms.length > 0) {
        const today = getKstDateString(0);
        void Promise.all(
          sRooms.map(async (sr) => {
            const res = await getStudyRoomDetail(sr.id, today).catch(() => null);
            if (res && res.success && res.detail) {
              setStudyDetailsMap((prev) => ({ ...prev, [sr.id]: res.detail! }));
            }
          })
        );
      }

      await myData;
    } finally {
      setIsLoading(false);
    }
  };

  const loadMyData = async () => {
    setIsLoadingMy(true);
    try {
      const linkRes = await checkLibraryAccountLinked().catch(() => ({ linked: false }));
      setIsLinked(linkRes.linked);
      isLinkedRef.current = linkRes.linked;

      if (linkRes.linked) {
        const strict = { throwOnError: true };
        const [seatRes, studyRes, favRes] = await Promise.allSettled([
          getMyCurrentSeat(strict),
          getMyStudyRoomReservations(strict),
          getFavoriteSeats(strict),
        ]);
        const failed = [seatRes, studyRes].find((res) => res.status === "rejected");
        setMyError(
          failed?.status === "rejected"
            ? (failed.reason instanceof LibraryRequestError && failed.reason.code) || "UNKNOWN"
            : null
        );
        if (studyRes.status === "fulfilled") setMyStudyReservations(studyRes.value);
        setFavFailed(favRes.status === "rejected");
        if (favRes.status === "fulfilled") setFavoriteSeats(favRes.value);
        // 조회에 실패했을 뿐인데 이용 중인 좌석 알림을 끄지 않는다.
        if (seatRes.status === "rejected") return;
        const curSeat = seatRes.value;
        setMySeat(curSeat);

        if (curSeat) {
          startLibrarySeatSessionBridge({
            seatNo: curSeat.seatName,
            roomName: curSeat.roomName,
            endTime: curSeat.endTime,
            seatId: curSeat.seatId,
            roomId: curSeat.roomId,
          }).catch(() => {});
        } else {
          cancelLibrarySeatSessionBridge().catch(() => {});
        }
      }
    } finally {
      setIsLoadingMy(false);
    }
  };

  // 포털 계정 등록 시트를 열고, 등록이 끝나면(true) 데이터(연동 상태 포함)를 다시 불러온다
  const requestLink = async (description?: string) => {
    const linked = await openPortalAccountSheet(description ? { description } : {});
    if (linked) await loadData();
    // 다시 등록하다 실패하면 기존 계정이 지워져 있을 수 있어 상태를 다시 확인한다.
    else if (isLinkedRef.current) await loadMyData();
    return linked;
  };

  useEffect(() => {
    loadData();

    const handleOpenModal = () => {
      void requestLink();
    };
    window.addEventListener("openLibraryAccountModal", handleOpenModal);
    return () => {
      window.removeEventListener("openLibraryAccountModal", handleOpenModal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 알림·Live Activity 딥링크: /services/library?tab=seats&roomId=..&seatId=..
  // 또는 ?tab=study&roomId=..&date=YYYY-MM-DD&hour=H → 해당 열람실 배치도 / 스터디룸 예약 시트를 연다.
  // 특정 좌석이고 지금 비어 있으면 바로 배정 확인창까지 띄운다.
  const deepLinkHandledRef = useRef<string | null>(null);
  useEffect(() => {
    const roomIdParam = Number(searchParams.get("roomId"));
    if (!roomIdParam) return;
    const key = searchParams.toString();
    if (deepLinkHandledRef.current === key) return;

    if (urlTab === "study") {
      const sRoom = studyRooms.find((r) => r.id === roomIdParam);
      if (!sRoom) return;
      deepLinkHandledRef.current = key;
      setActiveTab("study");
      void (async () => {
        const opened = await handleOpenStudyBooking(sRoom);
        if (!opened) return;
        const date = searchParams.get("date");
        if (date && date !== getKstDateString(0)) {
          setSelectedDate(date);
          const res = await withPortalConsent(() => getStudyRoomDetail(sRoom.id, date));
          if (res.success && res.detail) setStudyRoomDetail(res.detail);
        }
        const hour = Number(searchParams.get("hour"));
        if (hour >= 9 && hour <= 21) handleBeginTimeChange(`${hour < 10 ? `0${hour}` : hour}:00`);
      })();
      return;
    }

    const room = rooms.find((r) => r.id === roomIdParam);
    if (!room) return;
    deepLinkHandledRef.current = key;
    setActiveTab("seats");
    void (async () => {
      const seats = await handleOpenSeatPicker(room);
      const seatId = Number(searchParams.get("seatId"));
      const target = seatId ? seats?.find((seat) => seat.id === seatId) : undefined;
      if (target && !target.isOccupied && target.isActive !== false) handleAssignSeat(target);
    })();
    // 핸들러는 매 렌더 새로 만들어지므로 의존성에서 뺀다(데이터·URL이 바뀔 때만 실행).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, studyRooms, searchParams]);

  // 임시 배정 남은 시간 카운트다운
  useEffect(() => {
    if (!mySeat?.isTempCharge || !mySeat.beginTime) {
      setRemainingCheckinSec(null);
      return;
    }

    const calcRemaining = () => {
      try {
        const beginDate = new Date(mySeat.beginTime.replace(" ", "T"));
        const deadlineDate = new Date(beginDate.getTime() + 20 * 60 * 1000);
        const now = new Date();
        const diffSec = Math.max(0, Math.floor((deadlineDate.getTime() - now.getTime()) / 1000));
        setRemainingCheckinSec(diffSec);
      } catch {
        setRemainingCheckinSec(null);
      }
    };

    calcRemaining();
    const interval = setInterval(calcRemaining, 1000);
    return () => clearInterval(interval);
  }, [mySeat]);

  // 좌석 배치도 열기. retried가 true면 이미 한 번 계정을 등록하고 재시도한 상태라 더 열지 않는다.
  const handleOpenSeatPicker = async (
    room: LibrarySeatRoom,
    retried: boolean = false
  ): Promise<LibrarySeat[] | null> => {
    setIsLoadingSeats(true);
    try {
      // 앱 안에서 계정이 확실히 미연동이면 브릿지를 부르기 전에 먼저 등록 시트를 연다
      if (isMobileAppEnvironment() && isLinkedRef.current === false && !retried) {
        setIsLoadingSeats(false);
        const linked = await requestLink(SEAT_LINK_DESCRIPTION);
        if (!linked) return null;
        return await handleOpenSeatPicker(room, true);
      }
      const res = await withPortalConsent(() => getRoomSeats(room.id));
      if (res.success && res.seats.length > 0) {
        setRoomSeats(res.seats);
        setSelectedSeatRoom(room);
        return res.seats;
      } else if (res.errorCode === "NOT_IN_APP") {
        showAlert(
          "모바일 앱 전용 기능",
          "좌석 배정 및 배치도 확인은 INTIP 앱에서 이용할 수 있어요."
        );
      } else if (!retried && isMobileAppEnvironment() && isAuthFailureResult(res.errorCode, res.errorMessage)) {
        setIsLoadingSeats(false);
        const linked = await requestLink(SEAT_LINK_DESCRIPTION);
        return linked ? await handleOpenSeatPicker(room, true) : null;
      } else {
        showAlert(
          "좌석 정보를 불러오지 못했어요",
          isAuthFailureResult(res.errorCode, res.errorMessage)
            ? "도서관에 연결하지 못했어요. 잠시 후 다시 시도해주세요."
            : res.errorMessage || "잠시 후 다시 시도해주세요."
        );
      }
    } catch (e: unknown) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "";
      if (!retried && isMobileAppEnvironment() && isAuthFailureMessage(msg)) {
        setIsLoadingSeats(false);
        const linked = await requestLink(SEAT_LINK_DESCRIPTION);
        return linked ? await handleOpenSeatPicker(room, true) : null;
      } else {
        showAlert("좌석 조회 오류", "좌석 목록을 불러오는 중 오류가 발생했어요.");
      }
    } finally {
      setIsLoadingSeats(false);
    }
    return null;
  };

  // 좌석 즉시 배정
  const handleAssignSeat = async (seat: LibrarySeat) => {
    setConfirmModal({
      isOpen: true,
      title: "좌석을 배정할까요?",
      description: `'${seat.name || seat.code}' 좌석을 배정할게요.`,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        try {
          const res = await withPortalConsent(() => reserveSeat(seat.id));
          if (res.success) {
            showToast(`'${seat.name || seat.code}' 좌석을 배정했어요.`);
            setSelectedSeatRoom(null);
            await loadMyData();
            setActiveTab("my");
          } else if (isMobileAppEnvironment() && isAuthFailureResult(res.errorCode, res.message)) {
            void requestLink(SEAT_LINK_DESCRIPTION);
          } else {
            showAlert("좌석 배정 실패", res.message || "좌석 배정에 실패했어요.");
          }
        } catch (e: unknown) {
          console.error(e);
          const msg = e instanceof Error ? e.message : "";
          if (isMobileAppEnvironment() && isAuthFailureMessage(msg)) {
            void requestLink(SEAT_LINK_DESCRIPTION);
          } else {
            showAlert("좌석 배정 오류", msg || "좌석 배정 중 오류가 발생했어요.");
          }
        }
      },
    });
  };

  // 특정 좌석 빈자리 알림 등록 (앱 로컬 감시: 백그라운드에서도 30초마다 확인)
  const handleRegisterSpecificSeatSniper = async (seat: LibrarySeat) => {
    const roomId = seat.roomId ?? selectedSeatRoom?.id;
    const roomName = seat.roomName || selectedSeatRoom?.name || "열람실";
    if (!roomId) {
      showAlert("알림 등록 실패", "좌석이 속한 열람실 정보를 찾을 수 없어요.");
      return;
    }
    const res = await withPortalConsent(() => registerLocalWatchJobInApp({
      watchType: "SPECIFIC_SEAT_SNIPER",
      roomId,
      roomName,
      seatId: seat.id,
      seatNo: seat.code,
      durationMinutes: 180,
    }));
    if (!res.success) {
      showAlert("알림 등록 실패", res.errorMessage || "빈자리 알림 등록에 실패했어요.");
      return;
    }
    mixpanelTrack.contentCreated("library", "seat_watch", {
      scope: "seat",
    });
    showToast(watchRegisteredMessage(`${roomName} ${seat.code}번`, res.data?.keepAliveMode));
  };

  // 열람실 전체 빈자리 알림 등록 (앱이면 기기 로컬 감시, 웹이면 서버 감시)
  const handleRegisterSeatSniper = async (room: LibrarySeatRoom) => {
    const res = isMobileAppEnvironment()
      ? await withPortalConsent(() => registerLocalWatchJobInApp({
          watchType: "ROOM_ANY_SEAT",
          roomId: room.id,
          roomName: room.name,
          durationMinutes: 180,
        }))
      : null;
    // 구버전 앱은 ROOM_ANY_SEAT를 모르므로("지원하지 않는 로컬 감시 타입") 서버 감시로 폴백
    const unsupported = !!res && !res.success && (res.errorMessage || "").includes("지원하지 않는");
    if (res && !unsupported) {
      if (!res.success) {
        showAlert("알림 등록 실패", res.errorMessage || "빈자리 알림 등록에 실패했어요.");
        return;
      }
      mixpanelTrack.contentCreated("library", "seat_watch", {
        scope: "room",
      });
      showToast(watchRegisteredMessage(room.name, res.data?.keepAliveMode));
      return;
    }
    try {
      await postRegisterCampusWatch({
        domain: "LIBRARY_SEAT",
        targetId: String(room.id),
        targetName: room.name,
      });
      mixpanelTrack.contentCreated("library", "seat_watch", {
        scope: "room",
      });
      showToast(`'${room.name}' 빈자리 알림을 등록했어요.`);
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "알림 등록에 실패했어요.");
    }
  };

  // 선호좌석 등록 / 해제
  const handleToggleFavoriteSeat = async () => {
    if (!mySeat) return;
    try {
      if (mySeat.isFavoriteSeat) {
        await unsetFavoriteSeat(mySeat.seatId);
        showToast("선호좌석을 해제했어요.");
      } else {
        await setFavoriteSeat(mySeat.seatId);
        showToast("선호좌석으로 등록했어요.");
      }
      await loadMyData();
    } catch (e) {
      console.error(e);
      showAlert("선호좌석 오류", "선호좌석 설정 처리에 실패했어요.");
    }
  };

  const handleRemoveFavoriteSeat = async (seatId: number) => {
    try {
      await unsetFavoriteSeat(seatId);
      showToast("선호좌석을 해제했어요.");
      await loadMyData();
    } catch (e) {
      console.error(e);
      showAlert("선호좌석 오류", "선호좌석 해제에 실패했어요.");
    }
  };

  // 스터디룸 예약 바텀시트 열기. retried가 true면 이미 한 번 계정을 등록하고 재시도한 상태라 더 열지 않는다.
  const handleOpenStudyBooking = async (
    sRoom: LibraryStudyRoom,
    retried: boolean = false
  ): Promise<boolean> => {
    setCompanions([]);
    setCompanionName("");
    setCompanionMemberNo("");
    setIsPrivacyAgreed(false);
    setShowAttention(false);
    const today = getKstDateString(0);
    setSelectedDate(today);

    const now = new Date();
    const curHour = now.getHours();
    const curMin = now.getMinutes();
    const nextSlotMin = Math.ceil(curMin / 10) * 10;
    let startH = curHour;
    let startM = nextSlotMin;
    if (startM >= 60) {
      startH += 1;
      startM = 0;
    }
    if (startH < 9) {
      startH = 9;
      startM = 0;
    } else if (startH >= 20) {
      startH = 20;
      startM = 0;
    }
    const beginStr = `${startH < 10 ? `0${startH}` : startH}:${startM === 0 ? "00" : startM}`;
    const endH = Math.min(22, startH + 2);
    const endStr = `${endH < 10 ? `0${endH}` : endH}:${startM === 0 ? "00" : startM}`;

    setReserveBeginTime(beginStr);
    setReserveEndTime(endStr);
    setReserveDurationHours(2);
    setReservePurpose("");
    setReserveNotes("");

    setIsLoadingTimeline(true);
    try {
      // 앱 안에서 계정이 확실히 미연동이면 브릿지를 부르기 전에 먼저 등록 시트를 연다
      if (isMobileAppEnvironment() && isLinkedRef.current === false && !retried) {
        setIsLoadingTimeline(false);
        const linked = await requestLink(STUDY_LINK_DESCRIPTION);
        if (!linked) return false;
        return await handleOpenStudyBooking(sRoom, true);
      }
      const res = await withPortalConsent(() => getStudyRoomDetail(sRoom.id, today));
      if (res.success && res.detail) {
        setStudyRoomDetail(res.detail);
        setStudyDetailsMap((prev) => ({ ...prev, [sRoom.id]: res.detail! }));
        setSelectedStudyRoom(sRoom);
        return true;
      } else if (res.errorCode === "NOT_IN_APP") {
        showAlert(
          "모바일 앱 전용 기능",
          "스터디룸 상세 시간표 확인 및 예약은 INTIP 앱에서 이용할 수 있어요."
        );
      } else if (!retried && isMobileAppEnvironment() && isAuthFailureResult(res.errorCode, res.errorMessage)) {
        setIsLoadingTimeline(false);
        const linked = await requestLink(STUDY_LINK_DESCRIPTION);
        return linked ? await handleOpenStudyBooking(sRoom, true) : false;
      } else {
        showAlert("스터디룸 정보를 불러오지 못했어요",
          isAuthFailureResult(res.errorCode, res.errorMessage)
            ? "도서관에 연결하지 못했어요. 잠시 후 다시 시도해주세요."
            : res.errorMessage || "잠시 후 다시 시도해주세요.");
      }
    } catch (e: unknown) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "";
      if (!retried && isMobileAppEnvironment() && isAuthFailureMessage(msg)) {
        setIsLoadingTimeline(false);
        const linked = await requestLink(STUDY_LINK_DESCRIPTION);
        return linked ? await handleOpenStudyBooking(sRoom, true) : false;
      } else {
        showAlert("스터디룸 조회 오류", "스터디룸 상세 정보를 불러오는 중 오류가 발생했어요.");
      }
    } finally {
      setIsLoadingTimeline(false);
    }
    return false;
  };

  // 날짜 변경 시 타임라인 갱신
  const handleDateChange = async (dateStr: string) => {
    setSelectedDate(dateStr);
    if (!selectedStudyRoom) return;
    setIsLoadingTimeline(true);
    try {
      const res = await withPortalConsent(() => getStudyRoomDetail(selectedStudyRoom.id, dateStr));
      if (res.success && res.detail) {
        setStudyRoomDetail(res.detail);
        setStudyDetailsMap((prev) => ({ ...prev, [selectedStudyRoom.id]: res.detail! }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingTimeline(false);
    }
  };

  const handleBeginTimeChange = (newBegin: string) => {
    setReserveBeginTime(newBegin);
    const beginMin = parseTimeToMinutes(newBegin);
    const minTime = studyRoomDetail?.rule?.minTime || 60;
    const maxTime = studyRoomDetail?.rule?.maxTime || 240;
    const targetEndMin = Math.min(22 * 60, beginMin + Math.min(120, maxTime));

    if (targetEndMin > beginMin && targetEndMin - beginMin >= minTime) {
      const endH = Math.floor(targetEndMin / 60);
      const endM = targetEndMin % 60;
      setReserveEndTime(`${endH < 10 ? `0${endH}` : endH}:${endM === 0 ? "00" : endM}`);
    } else {
      const fallbackEndMin = Math.min(22 * 60, beginMin + minTime);
      const endH = Math.floor(fallbackEndMin / 60);
      const endM = fallbackEndMin % 60;
      setReserveEndTime(`${endH < 10 ? `0${endH}` : endH}:${endM === 0 ? "00" : endM}`);
    }
  };

  const handleSelectDuration = (durationMinutes: number) => {
    const beginMin = parseTimeToMinutes(reserveBeginTime);
    const targetEndMin = Math.min(22 * 60, beginMin + durationMinutes);
    const endH = Math.floor(targetEndMin / 60);
    const endM = targetEndMin % 60;
    setReserveEndTime(`${endH < 10 ? `0${endH}` : endH}:${endM === 0 ? "00" : endM}`);
    setReserveDurationHours(Math.max(1, Math.round(durationMinutes / 60)));
  };

  // 동반이용자 추가
  const handleAddCompanion = async () => {
    if (!selectedStudyRoom) return;
    if (!companionName.trim() || !companionMemberNo.trim()) {
      showAlert("입력 안내", "동반이용자의 이름과 학번을 모두 입력해 주세요.");
      return;
    }
    if (companions.some((c) => c.memberNo === companionMemberNo.trim())) {
      showAlert("중복 안내", "이미 등록된 동반이용자예요.");
      return;
    }

    setIsSearchingCompanion(true);
    try {
      const res = await checkCompanionPatron(
        selectedStudyRoom.id,
        companionName.trim(),
        companionMemberNo.trim(),
        selectedDate
      );
      if (res.success && res.patron) {
        setCompanions((prev) => [...prev, res.patron!]);
        setCompanionName("");
        setCompanionMemberNo("");
      } else {
        showAlert("동반이용자 확인", res.message || "학산도서관 등록 이용자 정보와 일치하지 않아요. 이름과 학번을 다시 확인해 주세요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("동반이용자 조회 오류", msg || "동반이용자 조회에 실패했어요.");
    } finally {
      setIsSearchingCompanion(false);
    }
  };

  const handleRemoveCompanion = (patronId: number) => {
    setCompanions((prev) => prev.filter((c) => c.id !== patronId));
  };

  // 스터디룸 예약 제출
  const handleSubmitStudyBooking = async () => {
    if (!selectedStudyRoom) return;

    const minQuota = studyRoomDetail?.minQuota || selectedStudyRoom.minQuota || 1;
    const maxQuota = studyRoomDetail?.maxQuota || selectedStudyRoom.maxQuota || 10;
    const minCompanions = Math.max(0, minQuota - 1);

    if (companions.length < minCompanions) {
      showAlert("인원 미달", `본인을 제외하고 동반이용자를 최소 ${minCompanions}명 이상 등록해야 해요.`);
      return;
    }
    if (companions.length + 1 > maxQuota) {
      showAlert("인원 초과", `최대 수용 인원은 ${maxQuota}명이에요.`);
      return;
    }
    if (!isPrivacyAgreed) {
      showAlert("동의 필요", "동반이용자 개인정보 수집 및 이용 동의에 체크해 주세요.");
      return;
    }
    if (!reservePurpose.trim()) {
      showAlert("목적 입력 필요", "사용 목적을 입력해 주세요.");
      return;
    }

    const durationMin = parseTimeToMinutes(reserveEndTime) - parseTimeToMinutes(reserveBeginTime);
    const minTime = studyRoomDetail?.rule?.minTime || 30;
    const maxTime = studyRoomDetail?.rule?.maxTime || 240;
    if (durationMin < minTime) {
      showAlert("시간 범위 안내", `최소 이용 시간은 ${minTime}분이에요.`);
      return;
    }
    if (durationMin > maxTime) {
      showAlert("시간 범위 안내", `최대 이용 시간은 ${maxTime}분이에요.`);
      return;
    }

    setIsSubmittingBooking(true);
    try {
      const res = await reserveStudyRoom({
        roomId: selectedStudyRoom.id,
        beginTime: `${selectedDate} ${reserveBeginTime}`,
        endTime: `${selectedDate} ${reserveEndTime}`,
        companionCnt: companions.length + 1,
        companionPatrons: companions.map((c) => c.id),
        purpose: reservePurpose.trim(),
        patronMessage: reserveNotes.trim(),
      });

      if (res.success) {
        showToast(`'${selectedStudyRoom.name}' 예약이 완료됐어요.`);
        setSelectedStudyRoom(null);
        await loadMyData();
        setActiveTab("my");
      } else {
        showAlert("예약 실패", res.message || "스터디룸 예약에 실패했어요.");
      }
    } catch (e: unknown) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "";
      showAlert("예약 처리 오류", msg || "예약 처리 중 오류가 발생했어요.");
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  // 스터디룸 특정 시간대 취소표 알림 등록
  const handleRegisterStudySlotSniper = async () => {
    if (!selectedStudyRoom) return;
    const targetH = parseInt(reserveBeginTime.split(":")[0], 10);
    try {
      await registerLocalWatchJobInApp({
        watchType: "STUDY_ROOM_SNIPER",
        roomId: selectedStudyRoom.id,
        roomName: selectedStudyRoom.name,
        hopeDate: selectedDate,
        targetHour: targetH,
        durationMinutes: 60,
      });
      showToast(`'${selectedStudyRoom.name}' ${selectedDate} ${reserveBeginTime} 취소표 알림을 등록했어요.`);
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "알림 등록에 실패했어요.");
    }
  };

  // 내 좌석 연장
  const handleRenewSeat = async () => {
    if (!mySeat) return;
    try {
      const ok = await renewCurrentSeat(mySeat.chargeId);
      if (ok) {
        showToast("좌석 이용 시간을 연장했어요.");
        await loadMyData();
      } else {
        showAlert("연장 실패", "좌석 연장에 실패했어요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("연장 오류", msg || "연장 처리 중 오류가 발생했어요.");
    }
  };

  // 내 좌석 반납/취소
  const handleReturnSeat = async () => {
    if (!mySeat) return;
    const isTemp = mySeat.isTempCharge;
    setConfirmModal({
      isOpen: true,
      title: isTemp ? "예약을 취소할까요?" : "퇴실 반납할까요?",
      description: isTemp ? "배정된 좌석 예약을 취소할게요." : "좌석을 반납하고 퇴실 처리할게요.",
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        try {
          if (isTemp) {
            const res = await cancelSeatReservation(mySeat.chargeId);
            if (res.success) {
              showToast("예약을 취소했어요.");
            } else {
              showAlert("취소 실패", res.message || "예약 취소에 실패했어요.");
            }
          } else {
            const res = await returnCurrentSeat(mySeat.chargeId);
            if (res.success) {
              showToast("좌석을 반납했어요.");
            } else {
              showAlert("반납 실패", res.message || "좌석 반납에 실패했어요.");
            }
          }
          await loadMyData();
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "";
          showAlert("처리 오류", msg || "반납/취소 처리 중 오류가 발생했어요.");
        }
      },
    });
  };

  // 임시 배정 확정
  const handleCheckinSeat = async () => {
    if (!mySeat) return;
    try {
      const res = await checkinSeat(mySeat.chargeId, mySeat.roomId);
      if (res.success) {
        showToast("좌석 배정이 확정됐어요.");
        await loadMyData();
      } else {
        showAlert("배정 확정 실패", res.message || "배정 확정에 실패했어요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("배정 확정 오류", msg || "배정 확정 중 오류가 발생했어요.");
    }
  };

  // 스터디룸 예약 취소
  const handleCancelStudyReservation = async (bookingId: number, roomName: string) => {
    setConfirmModal({
      isOpen: true,
      title: "예약을 취소할까요?",
      description: `'${roomName}' 스터디룸 예약을 취소할게요.`,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        try {
          const ok = await cancelStudyRoomReservation(bookingId);
          if (ok) {
            showToast("스터디룸 예약을 취소했어요.");
            await loadMyData();
          } else {
            showAlert("취소 실패", "예약 취소에 실패했어요.");
          }
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "";
          showAlert("취소 오류", msg || "취소 중 오류가 발생했어요.");
        }
      },
    });
  };

  // 스터디룸 입실 체크인
  const handleCheckinStudyReservation = async (bookingId: number) => {
    try {
      const ok = await checkinStudyRoom(bookingId);
      if (ok) {
        showToast("입실 체크인을 완료했어요.");
        await loadMyData();
      } else {
        showAlert("체크인 실패", "입실 체크인에 실패했어요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("체크인 오류", msg || "체크인 중 오류가 발생했어요.");
    }
  };

  // 좌석 만료 알림 등록
  const handleRegisterSeatReminder = async () => {
    if (!mySeat) return;
    try {
      await registerLocalWatchJobInApp({
        watchType: "SEAT_EXPIRATION",
        seatName: `${mySeat.roomName} ${mySeat.seatName}`,
        endTime: mySeat.endTime,
      });
      showToast("좌석 만료 20분 전 알림을 등록했어요.");
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "알림 등록에 실패했어요.");
    }
  };

  const dateOptions = [0, 1, 2].map((offset) => {
    const str = getKstDateString(offset);
    const label = offset === 0 ? "오늘" : offset === 1 ? "내일" : "모레";
    return { value: str, label: `${label} ${str.slice(5).replace("-", ".")}` };
  });

  const filteredRooms = rooms.filter((room) => {
    if (seatSearchQuery.trim()) {
      const q = seatSearchQuery.trim().toLowerCase();
      if (!room.name.toLowerCase().includes(q)) return false;
    }
    if (seatFilter === "available") {
      const available = room.seats?.available ?? room.availableSeats ?? 0;
      if (available <= 0) return false;
    } else if (seatFilter === "laptop") {
      const isLaptop = room.name.includes("노트북");
      if (!isLaptop) return false;
    }
    return true;
  });

  const filteredStudyRooms = studyRooms.filter((s) => {
    if (studySearchQuery.trim()) {
      const q = studySearchQuery.trim().toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchLoc = s.location ? s.location.toLowerCase().includes(q) : false;
      if (!matchName && !matchLoc) return false;
    }
    if (studyFilter === "available") {
      const occInfo = computeStudyRoom2HourStatus(studyDetailsMap[s.id]);
      if (occInfo.badgeType === "occupied" || occInfo.badgeType === "closed") return false;
    } else if (studyFilter === "small") {
      const maxQ = s.maxQuota || 4;
      if (maxQ > 4) return false;
    } else if (studyFilter === "large") {
      const maxQ = s.maxQuota || 1;
      if (maxQ < 5) return false;
    }
    return true;
  });

  const inApp = isMobileAppEnvironment();

  const requestConsent = async () => {
    if (await requestPortalSyncConsent()) await loadMyData();
  };

  const seatReminderButton = (
    <PillButton tone="secondary" full onClick={() => void handleRegisterSeatReminder()}>
      종료 20분 전 알림 받기
    </PillButton>
  );

  const renderFavoriteCard = (fav: LibrarySeat) => (
    <Card key={fav.id}>
      <CardTopRow>
        <CardName>{fav.name}</CardName>
        <Tag $tone={!fav.isOccupied ? "brand" : "neutral"}>
          {!fav.isOccupied ? "배정 가능" : "이용 중"}
        </Tag>
      </CardTopRow>
      <CardActions>
        <PillButton
          tone="brand"
          full
          onClick={() =>
            void (fav.isOccupied ? handleRegisterSpecificSeatSniper(fav) : handleAssignSeat(fav))
          }
        >
          {!fav.isOccupied ? "즉시 배정" : "빈자리 알림"}
        </PillButton>
        <PillButton
          tone="secondary"
          aria-label={`${fav.name} 선호좌석 해제`}
          onClick={() => void handleRemoveFavoriteSeat(fav.id)}
        >
          해제
        </PillButton>
      </CardActions>
    </Card>
  );

  const skeletonCards = (count: number) => (
    <CardList aria-busy aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <CardTopRow>
            <Skeleton width="45%" height="22px" />
            <Skeleton width="72px" height="24px" style={{ borderRadius: "var(--radius-full)" }} />
          </CardTopRow>
          <Skeleton
            width="100%"
            height="6px"
            style={{ marginTop: "12px", borderRadius: "var(--radius-full)" }}
          />
          <Skeleton width="40%" height="16px" style={{ marginTop: "8px" }} />
        </Card>
      ))}
    </CardList>
  );

  const roomCards = (list: LibrarySeatRoom[]) => (
    <CardList>
      {list.map((room) => {
        const total = room.seats?.total ?? room.totalSeats ?? 0;
        const available = room.seats?.available ?? room.availableSeats ?? 0;
        const occupied = room.seats?.occupied ?? room.occupiedSeats ?? 0;
        const rate = total > 0 ? Math.round((occupied / total) * 100) : 0;
        const isFull = available === 0 && total > 0;
        return (
          <TapCard key={room.id} {...tapProps(() => void handleOpenSeatPicker(room))}>
            <CardTopRow>
              <CardName>{room.name}</CardName>
              <Tag $tone={isFull ? "danger" : "brand"}>
                {isFull ? "만석" : `${available}석 남음`}
              </Tag>
            </CardTopRow>
            <Progress>
              <ProgressFill $rate={rate} $isFull={isFull} />
            </Progress>
            <CardMeta>{`${occupied} / ${total}석 이용 중`}</CardMeta>
            {isFull && (
              <CardActions>
                <PillButton
                  tone="brand"
                  full
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleRegisterSeatSniper(room);
                  }}
                >
                  빈자리 알림 받기
                </PillButton>
              </CardActions>
            )}
          </TapCard>
        );
      })}
    </CardList>
  );

  const roomsErrorView = (
    <EmptyView
      icon="circle-warning"
      title="열람실을 불러오지 못했어요"
      description="잠시 후 다시 시도해주세요."
      action={{ label: "다시 시도", onClick: () => void loadData() }}
    />
  );

  // 연동 전: 설명 하나와 버튼 하나. 계정 없이도 볼 수 있던 좌석 현황은 아래에 그대로 둔다.
  const renderUnlinked = () => (
    <>
      <Card>
        <CardName as="h2">좌석과 스터디룸을 이용해 보세요</CardName>
        <LinkDescription>
          {inApp
            ? "포털 계정을 등록하면 좌석을 배정받고 스터디룸을 예약할 수 있어요."
            : "INTIP 앱에서 좌석을 배정받고 스터디룸을 예약할 수 있어요."}
        </LinkDescription>
        <CardActions>
          <PillButton
            tone="primary"
            size="L"
            full
            onClick={() =>
              inApp ? void requestLink() : openIntipAppOrStore(`library?tab=${activeTab}`)
            }
          >
            {inApp ? "포털 계정 등록하기" : "앱에서 열기"}
          </PillButton>
        </CardActions>
      </Card>
      <Section aria-label="열람실 좌석 현황">
        <SectionHead title="열람실 좌석 현황" />
        {isLoading
          ? skeletonCards(4)
          : roomsFailed
            ? roomsErrorView
            : rooms.length === 0
              ? <EmptyLine>지금 볼 수 있는 열람실이 없어요.</EmptyLine>
              : roomCards(rooms)}
      </Section>
    </>
  );

  const renderSeats = () => (
    <>
      {favoriteSeats.length > 0 && (
        <Section aria-label="선호 좌석">
          <SectionHead title="선호 좌석" count={favoriteSeats.length} />
          <CardList>{favoriteSeats.map(renderFavoriteCard)}</CardList>
        </Section>
      )}
      <Section aria-label="열람실">
        {!isLoading && roomsFailed ? (
          roomsErrorView
        ) : (
          <>
            <SectionHead
              title="열람실"
              count={isLoading ? 0 : filteredRooms.length}
              onRefresh={isLoading ? undefined : () => void loadData()}
            />
            {!isLoading && rooms.length > 0 && (
              <>
                <SearchBar
                  value={seatSearchQuery}
                  onChange={setSeatSearchQuery}
                  placeholder="열람실 이름 검색"
                  ariaLabel="열람실 검색"
                />
                <FilterChips
                  options={SEAT_FILTER_OPTIONS}
                  value={seatFilter}
                  onChange={setSeatFilter}
                  ariaLabel="열람실 필터"
                />
              </>
            )}
            {isLoading ? (
              skeletonCards(4)
            ) : rooms.length === 0 ? (
              <EmptyView icon="book" title="지금 볼 수 있는 열람실이 없어요" />
            ) : filteredRooms.length === 0 ? (
              <EmptyLine>검색 결과가 없어요.</EmptyLine>
            ) : (
              roomCards(filteredRooms)
            )}
          </>
        )}
      </Section>
    </>
  );

  const renderStudy = () => (
    <Section aria-label="스터디룸">
      <SectionHead
        title="스터디룸"
        count={isLoading ? 0 : filteredStudyRooms.length}
        onRefresh={isLoading ? undefined : () => void loadData()}
      />
      {!isLoading && studyRooms.length > 0 && (
        <>
          <SearchBar
            value={studySearchQuery}
            onChange={setStudySearchQuery}
            placeholder="스터디룸 이름 또는 위치 검색"
            ariaLabel="스터디룸 검색"
          />
          <FilterChips
            options={STUDY_FILTER_OPTIONS}
            value={studyFilter}
            onChange={setStudyFilter}
            ariaLabel="스터디룸 필터"
          />
        </>
      )}
      {isLoading ? (
        skeletonCards(4)
      ) : studyRooms.length === 0 ? (
        <EmptyView icon="users-group" title="지금 볼 수 있는 스터디룸이 없어요" />
      ) : filteredStudyRooms.length === 0 ? (
        <EmptyLine>검색 결과가 없어요.</EmptyLine>
      ) : (
        <CardList>
          {filteredStudyRooms.map((s) => {
            const occInfo = computeStudyRoom2HourStatus(studyDetailsMap[s.id]);
            // 시간표를 못 받은 방을 "예약 가능"으로 보여주지 않는다.
            const known = Boolean(studyDetailsMap[s.id]) || occInfo.badgeType === "closed";
            return (
              <TapCard key={s.id} {...tapProps(() => void handleOpenStudyBooking(s))}>
                <CardTopRow>
                  <CardName>{s.name}</CardName>
                  {known && (
                    <Tag $tone={STUDY_BADGE_TONE[occInfo.badgeType]}>{occInfo.badgeLabel}</Tag>
                  )}
                </CardTopRow>
                <CardMeta>{[s.location, s.quota].filter(Boolean).join(" · ")}</CardMeta>
                {known && occInfo.previewSlots.length > 0 && (
                  <>
                    <PreviewRow>
                      {occInfo.previewSlots.map((slot, i) => (
                        <PreviewSlot key={i} $type={slot.type} title={slot.label} />
                      ))}
                    </PreviewRow>
                    <PreviewLabels>
                      <span>지금</span>
                      <span>1시간 뒤</span>
                      <span>2시간 뒤</span>
                    </PreviewLabels>
                  </>
                )}
                {s.tags && s.tags.length > 0 && (
                  <TagWrap>
                    {s.tags.map((t) => (
                      <Tag key={t} $tone="neutral">{t}</Tag>
                    ))}
                  </TagWrap>
                )}
              </TapCard>
            );
          })}
        </CardList>
      )}
    </Section>
  );

  const renderMySeat = (seat: CurrentSeatInfo) => (
    <Card>
      <CardTopRow>
        <CardName>{`${seat.roomName} ${seat.seatName}`}</CardName>
        <Tag $tone={seat.isTempCharge ? "warn" : "brand"}>
          {seat.isTempCharge ? "입실 전" : "이용 중"}
        </Tag>
      </CardTopRow>
      <CardMeta>{`${timeOnly(seat.beginTime)} ~ ${timeOnly(seat.endTime)}`}</CardMeta>

      {seat.isTempCharge && (
        <TempNotice>
          <TempNoticeTitle>
            {remainingCheckinSec !== null
              ? `${Math.floor(remainingCheckinSec / 60)}분 ${String(remainingCheckinSec % 60).padStart(2, "0")}초 안에 확정해주세요`
              : "배정을 확정해주세요"}
          </TempNoticeTitle>
          <TempNoticeText>
            도서관 게이트를 통과한 뒤 배정 확정을 눌러주세요. 20분 안에 입실하지 않으면 예약이
            자동으로 취소되고, 3회 쌓이면 7일 동안 이용할 수 없어요.
          </TempNoticeText>
          <TempNoticeText>20분 안에 예약을 취소하면 페널티가 없어요.</TempNoticeText>
        </TempNotice>
      )}

      <CardActionStack>
        <PillButton
          tone="primary"
          full
          onClick={() => void (seat.isTempCharge ? handleCheckinSeat() : handleRenewSeat())}
        >
          {seat.isTempCharge ? "배정 확정" : "1시간 연장"}
        </PillButton>
        <PillRow>
          <PillButton tone="secondary" full onClick={() => void handleToggleFavoriteSeat()}>
            {seat.isFavoriteSeat ? "선호좌석 해제" : "선호좌석 등록"}
          </PillButton>
          <PillButton tone="danger" full onClick={() => void handleReturnSeat()}>
            {seat.isTempCharge ? "예약 취소" : "퇴실 반납"}
          </PillButton>
        </PillRow>
        {seatReminderButton}
      </CardActionStack>
    </Card>
  );

  const renderMy = () => {
    if (isLoadingMy || isLoading) {
      return (
        <Section aria-label="내 이용">
          <SectionHead title="이용 중인 좌석" />
          {skeletonCards(2)}
        </Section>
      );
    }
    if (myError) {
      const isConsent = myError === "CONSENT_REQUIRED";
      const isAuth = myError === "AUTH_REQUIRED";
      return (
        <EmptyView
          icon="circle-warning"
          title={isConsent ? "불러오려면 동의가 필요해요" : "내 이용을 불러오지 못했어요"}
          description={
            isConsent
              ? "포털 정보 불러오기에 동의하면\n내 좌석과 예약을 볼 수 있어요."
              : isAuth
                ? "포털 계정을 다시 등록하면\n이어서 볼 수 있어요."
                : "잠시 후 다시 시도해주세요."
          }
          action={
            isConsent
              ? { label: "동의하고 불러오기", onClick: () => void requestConsent() }
              : isAuth
                ? { label: "포털 계정 다시 등록하기", onClick: () => void requestLink() }
                : { label: "다시 시도", onClick: () => void loadMyData() }
          }
        />
      );
    }
    return (
      <>
        <Section aria-label="이용 중인 좌석">
          <SectionHead title="이용 중인 좌석" onRefresh={() => void loadData()} />
          {mySeat ? (
            renderMySeat(mySeat)
          ) : (
            <Card><EmptyLine>이용 중인 좌석이 없어요.</EmptyLine></Card>
          )}
        </Section>

        <Section aria-label="스터디룸 예약">
          <SectionHead title="스터디룸 예약" count={myStudyReservations.length} />
          {myStudyReservations.length === 0 ? (
            <Card><EmptyLine>예약한 스터디룸이 없어요.</EmptyLine></Card>
          ) : (
            <CardList>
              {myStudyReservations.map((res) => {
                const isCheckinCompleted =
                  res.status === "USE" ||
                  res.status === "이용중" ||
                  res.status === "입실" ||
                  res.status === "CHARGE";
                return (
                  <Card key={res.id}>
                    <CardTopRow>
                      <CardName>{res.roomName}</CardName>
                      <Tag $tone={isCheckinCompleted ? "brand" : "neutral"}>
                        {!res.status || res.status === "RESERVED" ? "예약됨" : res.status}
                      </Tag>
                    </CardTopRow>
                    <CardMeta>{`${res.beginTime} ~ ${res.endTime}`}</CardMeta>
                    {Boolean(res.companionCnt) && (
                      <CardMeta>{`동반 인원 ${res.companionCnt}명`}</CardMeta>
                    )}
                    <CardActions>
                      {!isCheckinCompleted && (
                        <PillButton
                          tone="brand"
                          full
                          onClick={() => void handleCheckinStudyReservation(res.id)}
                        >
                          입실 체크인
                        </PillButton>
                      )}
                      <PillButton
                        tone="danger"
                        full
                        onClick={() => void handleCancelStudyReservation(res.id, res.roomName)}
                      >
                        예약 취소
                      </PillButton>
                    </CardActions>
                  </Card>
                );
              })}
            </CardList>
          )}
        </Section>

        <Section aria-label="선호 좌석">
          <SectionHead title="선호 좌석" count={favoriteSeats.length} />
          {favoriteSeats.length === 0 ? (
            <Card><EmptyLine>{favFailed ? "선호 좌석을 불러오지 못했어요." : "선호 좌석이 없어요."}</EmptyLine></Card>
          ) : (
            <CardList>{favoriteSeats.map(renderFavoriteCard)}</CardList>
          )}
        </Section>
      </>
    );
  };

  const minQuota = studyRoomDetail?.minQuota || selectedStudyRoom?.minQuota || 1;
  const maxQuota = studyRoomDetail?.maxQuota || selectedStudyRoom?.maxQuota || 10;
  const minCompanions = Math.max(0, minQuota - 1);
  const companionsSatisfied = companions.length >= minCompanions;
  const currentDuration = parseTimeToMinutes(reserveEndTime) - parseTimeToMinutes(reserveBeginTime);

  return (
    <Page>
      {isLinked === null ? (
        skeletonCards(4)
      ) : !isLinked ? (
        renderUnlinked()
      ) : (
        <>
          <SegmentedTabs
            options={LIBRARY_TABS.map((tab) => ({
              ...tab,
              dot: tab.value === "my" && Boolean(mySeat || myStudyReservations.length > 0),
            }))}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="학산도서관 메뉴"
          />
          {activeTab === "seats" && renderSeats()}
          {activeTab === "study" && renderStudy()}
          {activeTab === "my" && renderMy()}
          {!isLoading && (
            <MenuGroup>
              <MenuItem
                icon="bell"
                title="내 알림"
                info="빈자리 · 좌석 만료"
                onClick={() => navigate(ROUTES.MYPAGE.SMART_WATCH)}
              />
            </MenuGroup>
          )}
        </>
      )}

      {/* 열람실 좌석 선택 */}
      <BottomSheet
        open={Boolean(selectedSeatRoom)}
        onOpenChange={(open) => {
          if (!open) setSelectedSeatRoom(null);
        }}
        height="85%"
        maxHeight="92%"
        handle="compact"
      >
        <SheetContainer>
          <SheetHeader>
            <SheetTitle>{selectedSeatRoom?.name}</SheetTitle>
            <SheetSubtitle>빈 좌석을 누르면 바로 배정할 수 있어요.</SheetSubtitle>
          </SheetHeader>
          {isLoadingSeats ? (
            <SeatGrid>
              {Array.from({ length: 24 }, (_, i) => (
                <Skeleton key={i} height="40px" style={{ borderRadius: "var(--radius-md)" }} />
              ))}
            </SeatGrid>
          ) : roomSeats.length === 0 ? (
            <EmptyLine>조회된 좌석이 없어요.</EmptyLine>
          ) : (
            <>
              <Legend>
                <LegendItem><LegendBox $type="avail" />배정 가능</LegendItem>
                <LegendItem><LegendBox $type="occ" />사용 중 (누르면 알림)</LegendItem>
              </Legend>
              <SeatGrid>
                {roomSeats.map((seat) => {
                  const isAvailable = !seat.isOccupied && seat.isActive !== false;
                  return (
                    <SeatButton
                      key={seat.id}
                      type="button"
                      $available={isAvailable}
                      disabled={seat.isActive === false}
                      onClick={() => {
                        if (isAvailable) void handleAssignSeat(seat);
                        else if (seat.isOccupied) void handleRegisterSpecificSeatSniper(seat);
                      }}
                    >
                      {seat.code}
                    </SeatButton>
                  );
                })}
              </SeatGrid>
            </>
          )}
        </SheetContainer>
      </BottomSheet>

      {/* 스터디룸 예약 */}
      <BottomSheet
        open={Boolean(selectedStudyRoom)}
        onOpenChange={(open) => {
          if (!open) setSelectedStudyRoom(null);
        }}
        height="90%"
        maxHeight="95%"
        handle="compact"
      >
        <SheetContainer>
          <SheetHeader>
            <SheetTitle>{`${selectedStudyRoom?.name ?? ""} 예약`}</SheetTitle>
            <SheetSubtitle>
              {[
                `${studyRoomDetail?.building?.name || "중앙관"} ${studyRoomDetail?.floor?.name || selectedStudyRoom?.location || ""}`.trim(),
                `${minQuota}~${maxQuota}명`,
                `${studyRoomDetail?.rule?.minTime || 30}~${studyRoomDetail?.rule?.maxTime || 240}분`,
              ].join(" · ")}
            </SheetSubtitle>
          </SheetHeader>

          {(studyRoomDetail?.description || studyRoomDetail?.attention) && (
            <Notice>
              <NoticeToggle
                type="button"
                aria-expanded={showAttention}
                onClick={() => setShowAttention((prev) => !prev)}
              >
                이용 안내와 주의사항
                <Icon
                  name={showAttention ? "chevron-up" : "chevron-down"}
                  size={20}
                  color="var(--text-tertiary)"
                />
              </NoticeToggle>
              {showAttention && (
                <NoticeBody>
                  {[studyRoomDetail.description, studyRoomDetail.attention]
                    .filter(Boolean)
                    .map((text, i) => <p key={i}>{text}</p>)}
                </NoticeBody>
              )}
            </Notice>
          )}

          <ChoiceRow role="group" aria-label="날짜">
            {dateOptions.map((opt) => (
              <Choice
                key={opt.value}
                type="button"
                aria-pressed={selectedDate === opt.value}
                $selected={selectedDate === opt.value}
                onClick={() => void handleDateChange(opt.value)}
              >
                {opt.label}
              </Choice>
            ))}
          </ChoiceRow>

          <FieldGroup>
            <FieldLabel>시간대별 현황</FieldLabel>
            <Legend>
              <LegendItem><LegendBox $type="avail" />가능</LegendItem>
              <LegendItem><LegendBox $type="occ" />이용 중</LegendItem>
              <LegendItem><LegendBox $type="past" />마감</LegendItem>
            </Legend>
            {isLoadingTimeline ? (
              <Skeleton height="96px" width="100%" style={{ borderRadius: "var(--radius-md)" }} />
            ) : studyRoomDetail?.timeLine ? (
              <TimelineGrid>
                {studyRoomDetail.timeLine.map((slot) => (
                  <HourSlot key={slot.hour}>
                    <HourLabel>{slot.hour}시</HourLabel>
                    {slot.minutes.map((m, mIdx) => {
                      const type =
                        m.class === "disabled" ? "past" : m.class === "occupied" ? "occ" : "avail";
                      const timeStr = `${String(slot.hour).padStart(2, "0")}:${String(mIdx * 10).padStart(2, "0")}`;
                      return (
                        <MinuteBar
                          key={mIdx}
                          type="button"
                          $type={type}
                          disabled={type !== "avail"}
                          aria-label={`${timeStr}부터`}
                          onClick={() => handleBeginTimeChange(timeStr)}
                        />
                      );
                    })}
                  </HourSlot>
                ))}
              </TimelineGrid>
            ) : (
              <EmptyLine>이 날짜의 시간표를 불러올 수 없어요.</EmptyLine>
            )}
          </FieldGroup>

          <PillRow>
            <FieldGroup>
              <FieldLabel as="label" htmlFor="study-begin">시작 시간</FieldLabel>
              <SelectBox>
              <Select
                id="study-begin"
                value={reserveBeginTime}
                onChange={(e) => handleBeginTimeChange(e.target.value)}
              >
                {timeOptions10Min.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
              <span><Icon name="chevron-down" size={20} color="var(--text-tertiary)" /></span>
              </SelectBox>
            </FieldGroup>
            <FieldGroup>
              <FieldLabel as="label" htmlFor="study-end">{`종료 시간 (${currentDuration}분)`}</FieldLabel>
              <SelectBox>
              <Select
                id="study-end"
                value={reserveEndTime}
                onChange={(e) => {
                  setReserveEndTime(e.target.value);
                  const diff = parseTimeToMinutes(e.target.value) - parseTimeToMinutes(reserveBeginTime);
                  setReserveDurationHours(Math.max(1, Math.round(diff / 60)));
                }}
              >
                {timeOptions10Min
                  .filter((t) => parseTimeToMinutes(t) > parseTimeToMinutes(reserveBeginTime))
                  .map((t) => (
                    <option key={t} value={t}>
                      {`${t} (${parseTimeToMinutes(t) - parseTimeToMinutes(reserveBeginTime)}분)`}
                    </option>
                  ))}
              </Select>
              <span><Icon name="chevron-down" size={20} color="var(--text-tertiary)" /></span>
              </SelectBox>
            </FieldGroup>
          </PillRow>

          <ChoiceRow role="group" aria-label="이용 시간">
            {[30, 60, 120, 180, 240].map((mins) => {
              if (
                mins < (studyRoomDetail?.rule?.minTime || 30) ||
                mins > (studyRoomDetail?.rule?.maxTime || 240)
              ) {
                return null;
              }
              return (
                <Choice
                  key={mins}
                  type="button"
                  aria-pressed={currentDuration === mins}
                  $selected={currentDuration === mins}
                  onClick={() => handleSelectDuration(mins)}
                >
                  {mins < 60 ? `${mins}분` : `${mins / 60}시간`}
                </Choice>
              );
            })}
          </ChoiceRow>

          <InputField
            label="사용 목적*"
            value={reservePurpose}
            onChange={setReservePurpose}
            placeholder="예: 과제 및 스터디"
          />

          <FieldGroup>
            <CardTopRow>
              <FieldLabel>동반 이용자</FieldLabel>
              <Tag $tone={companionsSatisfied ? "brand" : "danger"}>
                {minCompanions > 0 ? `${companions.length}/${minCompanions}명` : `${companions.length}명`}
              </Tag>
            </CardTopRow>
            {minCompanions > 0 && !companionsSatisfied && (
              <FieldHelp>{`함께 이용할 사람을 ${minCompanions}명 이상 등록해주세요.`}</FieldHelp>
            )}
            <CompanionRow>
              <TextInput
                type="text"
                aria-label="동반 이용자 이름"
                placeholder="이름"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddCompanion();
                  }
                }}
              />
              <TextInput
                type="text"
                aria-label="동반 이용자 학번"
                placeholder="학번"
                value={companionMemberNo}
                onChange={(e) => setCompanionMemberNo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddCompanion();
                  }
                }}
              />
              <PillButton
                size="L"
                style={{ padding: "0 16px" }}
                loading={isSearchingCompanion}
                disabled={!companionName.trim() || !companionMemberNo.trim()}
                onClick={() => void handleAddCompanion()}
              >
                추가
              </PillButton>
            </CompanionRow>
            {companions.map((c) => (
              <CardTopRow key={c.id}>
                <CompanionName>{`${c.name} (${c.memberNo})`}</CompanionName>
                <PillButton
                  tone="secondary"
                  aria-label={`${c.name} 삭제`}
                  onClick={() => handleRemoveCompanion(c.id)}
                >
                  삭제
                </PillButton>
              </CardTopRow>
            ))}
          </FieldGroup>

          <AgreeRow
            type="button"
            role="checkbox"
            aria-checked={isPrivacyAgreed}
            onClick={() => setIsPrivacyAgreed((prev) => !prev)}
          >
            <AgreeBox $checked={isPrivacyAgreed}>
              {isPrivacyAgreed && <Icon name="check" size={16} color="var(--text-on-brand)" />}
            </AgreeBox>
            <AgreeText>
              <strong>동반이용자 개인정보 수집 및 이용 동의 (필수)</strong>
              <span>
                스터디룸 이용 및 입실 확인 관리를 위해 동반이용자의 이름 및 학번 정보를
                수집·이용하는 것에 동의해요.
              </span>
            </AgreeText>
          </AgreeRow>

          <InputField
            label="기타 요청사항 (선택)"
            value={reserveNotes}
            onChange={setReserveNotes}
            placeholder="요청사항이 있으면 입력해주세요"
          />

          <SheetActions>
            <PillButton
              tone="primary"
              size="L"
              full
              loading={isSubmittingBooking}
              onClick={() => void handleSubmitStudyBooking()}
            >
              예약하기
            </PillButton>
            <PillButton
              tone="secondary"
              size="L"
              full
              onClick={() => void handleRegisterStudySlotSniper()}
            >
              취소표 알림 받기
            </PillButton>
          </SheetActions>
        </SheetContainer>
      </BottomSheet>

      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        title={confirmModal.title}
        description={confirmModal.description}
        primaryButton={{ text: "확인", variant: "brand", onClick: confirmModal.onConfirm }}
        secondaryButton={{
          text: "취소",
          variant: "secondary",
          onClick: () => setConfirmModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />

      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        description={alertModal.description}
        primaryButton={{
          text: "확인",
          variant: "brand",
          onClick: () => setAlertModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />
    </Page>
  );
}

/** 카드 전체를 버튼처럼 누르게 한다. 안쪽 버튼에서 올라온 키 입력은 무시한다. */
function tapProps(onTap: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: onTap,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      onTap();
    },
  };
}

/** "2026-11-30 13:00" → "13:00" */
function timeOnly(value?: string): string {
  if (!value) return "-";
  return value.length >= 16 ? value.slice(11, 16) : value;
}

type SlotType = "avail" | "occ" | "past";

const SLOT_COLOR: Record<SlotType, ReturnType<typeof css>> = {
  avail: css`
    background: var(--blue-200);
  `,
  occ: css`
    background: var(--gray-400);
  `,
  past: css`
    background: var(--bg-disabled);
  `,
};

const keepWords = css`
  min-width: 0;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const TapCard = styled(Card)`
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  &:active {
    background: var(--bg-subtle);
  }
`;

const CardTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
`;

const CardName = styled.h3`
  ${typography.heading2}
  ${keepWords}
  margin: 0;
  color: var(--text-primary);
`;

const LinkDescription = styled.p`
  ${typography.body2}
  ${keepWords}
  margin: var(--space-1) 0 0;
  color: var(--text-tertiary);
  text-wrap: balance;
`;

const CardMeta = styled.p`
  ${typography.caption1}
  ${keepWords}
  margin: var(--space-2) 0 0;
  color: var(--text-tertiary);
`;

const CardActions = styled(PillRow)`
  margin-top: var(--space-4);
`;

const CardActionStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-4);

  /* 세로로 쌓을 때 flex: 1이 버튼 높이를 바꾸지 않게 한다. */
  > button {
    flex: 0 0 auto;
  }
`;

const Progress = styled.div`
  width: 100%;
  height: 6px;
  margin-top: var(--space-3);
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  overflow: hidden;
`;

const ProgressFill = styled.div<{ $rate: number; $isFull: boolean }>`
  width: ${({ $rate }) => $rate}%;
  height: 100%;
  border-radius: var(--radius-full);
  background: ${({ $isFull }) => ($isFull ? "var(--text-error)" : "var(--interactive-primary)")};
`;

const PreviewRow = styled.div`
  display: flex;
  gap: 2px;
  width: 100%;
  margin-top: var(--space-3);
`;

const PreviewSlot = styled.div<{ $type: SlotType }>`
  flex: 1 1 0;
  height: 8px;
  border-radius: var(--radius-full);
  ${({ $type }) => SLOT_COLOR[$type]}
`;

const PreviewLabels = styled.div`
  ${typography.caption1}
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-1);
  color: var(--text-tertiary);
`;

const TagWrap = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
  margin-top: var(--space-3);
`;

const TempNotice = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin-top: var(--space-3);
`;

const TempNoticeTitle = styled.strong`
  ${typography.label2}
  ${keepWords}
  color: var(--text-warn);
`;

const TempNoticeText = styled.p`
  ${typography.body2}
  ${keepWords}
  margin: 0;
  color: var(--text-secondary);
`;

const SheetContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-bottom: var(--space-6);
`;

const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding-top: var(--space-4);
`;

const SheetTitle = styled.h2`
  ${typography.title2}
  ${keepWords}
  margin: 0;
  color: var(--text-primary);
`;

const SheetSubtitle = styled.p`
  ${typography.body2}
  ${keepWords}
  margin: 0;
  color: var(--text-tertiary);
`;

const Legend = styled.div`
  ${typography.caption1}
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  color: var(--text-tertiary);
`;

const LegendItem = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

const LegendBox = styled.span<{ $type: SlotType }>`
  width: 12px;
  height: 12px;
  border-radius: 4px;
  ${({ $type }) => SLOT_COLOR[$type]}
`;

const SeatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: var(--space-2);
`;

const SeatButton = styled.button<{ $available: boolean }>`
  ${typography.label2}
  height: 44px;
  padding: 0;
  border: 1px solid
    ${({ $available }) => ($available ? "var(--border-brand-subtle)" : "var(--border-default)")};
  border-radius: 12px;
  background: ${({ $available }) => ($available ? "var(--bg-brand)" : "var(--bg-muted)")};
  color: ${({ $available }) => ($available ? "var(--text-brand)" : "var(--text-tertiary)")};
  cursor: pointer;

  &:disabled {
    background: var(--bg-disabled);
    color: var(--text-disabled);
    cursor: not-allowed;
  }
`;

const Notice = styled.div`
  display: flex;
  flex-direction: column;
`;

const NoticeToggle = styled.button`
  ${typography.label2}
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;
`;

const NoticeBody = styled.div`
  ${typography.body2}
  color: var(--text-tertiary);

  p {
    ${keepWords}
    margin: 0 0 var(--space-2);
    white-space: pre-line;
  }
`;

const ChoiceRow = styled.div`
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  scrollbar-width: none;
  flex-shrink: 0;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Choice = styled.button<{ $selected: boolean }>`
  ${typography.label2}
  flex: 1 0 auto;
  height: 40px;
  padding: 0 var(--space-2);
  border: 1px solid
    ${({ $selected }) => ($selected ? "var(--border-brand-subtle)" : "var(--border-default)")};
  border-radius: var(--radius-full);
  background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "var(--bg-base)")};
  color: ${({ $selected }) => ($selected ? "var(--text-brand)" : "var(--text-secondary)")};
  white-space: nowrap;
  cursor: pointer;
`;

const FieldGroup = styled.div`
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

const FieldLabel = styled.span`
  ${typography.label2}
  color: var(--text-secondary);
`;

const FieldHelp = styled.p`
  ${typography.caption1}
  ${keepWords}
  margin: 0;
  color: var(--text-error);
`;

const TimelineGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: var(--space-2) 6px;
`;

const HourSlot = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
  min-width: 0;
`;

const HourLabel = styled.span`
  ${typography.caption1}
  flex: 0 0 100%;
  color: var(--text-tertiary);
  text-align: center;
`;

const MinuteBar = styled.button<{ $type: SlotType }>`
  flex: 1 1 0;
  height: 16px;
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: 2px;
  cursor: pointer;
  ${({ $type }) => SLOT_COLOR[$type]}

  &:disabled {
    cursor: default;
  }
`;

const fieldBox = css`
  ${typography.body1}
  width: 100%;
  min-width: 0;
  height: 48px;
  box-sizing: border-box;
  padding: 0 var(--space-3);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--bg-subtle);
  color: var(--text-primary);
`;

const SelectBox = styled.span`
  position: relative;
  display: block;

  > :last-child {
    position: absolute;
    top: 14px;
    right: 12px;
    pointer-events: none;
  }
`;

/* 기본 모양을 끄면 글자가 위에 붙으므로 줄 높이로 세로 가운데를 맞춘다. */
const Select = styled.select`
  ${fieldBox}
  padding: 10px 32px 10px var(--space-3);
  appearance: none;
  text-overflow: ellipsis;

  @media (max-width: 359px) {
    padding-right: 28px;
    font-size: var(--body-2-font-size);
  }
`;

const TextInput = styled.input`
  ${fieldBox}
  flex: 1 1 0;

  &::placeholder {
    color: var(--text-tertiary);
  }
`;

const CompanionRow = styled(PillRow)`
  align-items: center;
`;

const CompanionName = styled.span`
  ${typography.body2}
  ${keepWords}
  color: var(--text-primary);
`;

const AgreeRow = styled.button`
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: 0;
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
`;

const AgreeBox = styled.span<{ $checked: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  border: 1px solid
    ${({ $checked }) => ($checked ? "var(--border-brand)" : "var(--border-strong)")};
  border-radius: 6px;
  background: ${({ $checked }) => ($checked ? "var(--interactive-primary)" : "var(--bg-base)")};
`;

const AgreeText = styled.span`
  ${typography.caption1}
  ${keepWords}
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--text-tertiary);

  strong {
    ${typography.label2}
    color: var(--text-primary);
  }
`;

const SheetActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);

  > button {
    flex: 0 0 auto;
  }
`;
