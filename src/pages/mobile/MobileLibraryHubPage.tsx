import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import {
  cancelSeatReservation,
  cancelStudyRoomReservation,
  checkCompanionPatron,
  checkinSeat,
  checkinStudyRoom,
  type CompanionPatron,
  type CurrentSeatInfo,
  getFavoriteSeats,
  getMyCurrentSeat,
  getMyStudyRoomReservations,
  getReadingRooms,
  getRoomSeats,
  getStudyRoomDetail,
  getStudyRooms,
  type LibrarySeat,
  type LibrarySeatRoom,
  type LibraryStudyRoom,
  renewCurrentSeat,
  reserveSeat,
  reserveStudyRoom,
  returnCurrentSeat,
  setFavoriteSeat,
  type StudyRoomDetail,
  type StudyRoomReservation,
  unsetFavoriteSeat,
} from "@/apis/library";
import {
  type CampusWatchJob,
  deleteCancelCampusWatch,
  getMyCampusWatchJobs,
  postRegisterCampusWatch,
} from "@/apis/agent";
import {
  cancelLibrarySeatSessionBridge,
  cancelLocalWatchJobInApp,
  checkLibraryAccountLinked,
  getDeadlineReminderSettingsFromApp,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  type LocalWatchJob,
  registerLocalWatchJobInApp,
  startLibrarySeatSessionBridge,
  withPortalConsent,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import Modal from "@/components/common/Modal";
import PortalLinkBanner from "@/components/common/PortalLinkBanner";
import SegmentedTabs, {
  type SegmentedTabOption,
} from "@/components/common/SegmentedTabs";
import WatchManageHeaderButton from "@/components/common/WatchManageHeaderButton";
import DeadlineReminderOptInSheet from "@/components/mobile/reminders/DeadlineReminderOptInSheet";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";
import { showToast } from "@/utils/toast";
import {
  buildSmartWatchUrl,
  buildUnifiedWatchJobs,
  countActiveWatchJobsByCategory,
  findActiveRoomWatch,
  findActiveSeatExpirationWatch,
  findActiveSeatWatch,
  findActiveStudySlotWatch,
  type UnifiedWatchJob,
} from "@/utils/watchJobs";
import {
  calcTempCheckinRemainingSec,
  computeStudyRoom2HourStatus,
  formatMinutesToTime,
  getDefaultStudyTimeRange,
  getKstDateString,
  parseTimeToMinutes,
  watchRegisteredMessage,
} from "@/components/mobile/library/libraryTime";
import {
  PageContainer,
  WebEnvActionBtn,
  WebEnvBanner,
  WebEnvText,
} from "@/components/mobile/library/libraryStyles";
import ReadingRoomsTab, {
  type SeatFilterType,
} from "@/components/mobile/library/ReadingRoomsTab";
import StudyRoomsTab, {
  type StudyFilterType,
} from "@/components/mobile/library/StudyRoomsTab";
import MyLibraryTab from "@/components/mobile/library/MyLibraryTab";
import SeatPickerSheet from "@/components/mobile/library/SeatPickerSheet";
import { getLibraryRoomLayout } from "@/components/mobile/library/seatMap/seatMapLayout";
import StudyBookingSheet from "@/components/mobile/library/StudyBookingSheet";

type LibraryTabKey = "seats" | "study" | "my";

export default function MobileLibraryHubPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const isAppEnv = isMobileAppEnvironment();

  const [activeTab, setActiveTab] = useState<LibraryTabKey>(() => {
    if (urlTab === "study") return "study";
    if (urlTab === "my") return "my";
    return "seats";
  });

  const [rooms, setRooms] = useState<LibrarySeatRoom[]>([]);
  const [studyRooms, setStudyRooms] = useState<LibraryStudyRoom[]>([]);
  const [studyDetailsMap, setStudyDetailsMap] = useState<
    Record<number, StudyRoomDetail>
  >({});
  const [mySeat, setMySeat] = useState<CurrentSeatInfo | null>(null);
  const [myStudyReservations, setMyStudyReservations] = useState<
    StudyRoomReservation[]
  >([]);
  const [favoriteSeats, setFavoriteSeats] = useState<LibrarySeat[]>([]);
  const [serverWatchJobs, setServerWatchJobs] = useState<CampusWatchJob[]>([]);
  const [localWatchJobs, setLocalWatchJobs] = useState<LocalWatchJob[]>([]);

  // 검색 및 필터 상태
  const [seatSearchQuery, setSeatSearchQuery] = useState<string>("");
  const [seatFilter, setSeatFilter] = useState<SeatFilterType>("all");
  const [studySearchQuery, setStudySearchQuery] = useState<string>("");
  const [studyFilter, setStudyFilter] = useState<StudyFilterType>("all");

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMy, setIsLoadingMy] = useState<boolean>(false);
  const [isLinked, setIsLinked] = useState<boolean | null>(null);
  const optInCheckedRef = useRef(false);
  const [optInSheet, setOptInSheet] = useState<{
    isOpen: boolean;
    exactAlarmAllowed?: boolean;
  }>({ isOpen: false });

  useEffect(() => {
    if (!isAppEnv || isLinked !== true) return;
    if (optInCheckedRef.current) return;
    optInCheckedRef.current = true;
    void (async () => {
      const res = await getDeadlineReminderSettingsFromApp().catch(() => null);
      if (res?.success && res.data?.optInStatus === "unasked") {
        setOptInSheet({
          isOpen: true,
          exactAlarmAllowed: res.data.exactAlarmAllowed,
        });
      }
    })();
  }, [isAppEnv, isLinked]);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  // 안내 모달 상태
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    actionText?: string;
    onAction?: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  // 확인 모달 상태
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    confirmVariant: "brand" | "danger";
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    confirmText: "확인",
    confirmVariant: "brand",
    onConfirm: () => {},
  });

  // 열람실 좌석 선택 바텀시트 상태
  const [selectedSeatRoom, setSelectedSeatRoom] =
    useState<LibrarySeatRoom | null>(null);
  const [roomSeats, setRoomSeats] = useState<LibrarySeat[]>([]);
  const [isLoadingSeats, setIsLoadingSeats] = useState<boolean>(false);
  /** 좌석 번호 검색·내 자리 보기로 열 때 배치도에서 확대할 좌석 */
  const [focusSeatCode, setFocusSeatCode] = useState<string | null>(null);

  // 스터디룸 예약 바텀시트 상태
  const [selectedStudyRoom, setSelectedStudyRoom] =
    useState<LibraryStudyRoom | null>(null);
  const [studyRoomDetail, setStudyRoomDetail] =
    useState<StudyRoomDetail | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getKstDateString(0),
  );
  const [reserveBeginTime, setReserveBeginTime] = useState<string>("09:00");
  const [reserveEndTime, setReserveEndTime] = useState<string>("11:00");
  const [reservePurpose, setReservePurpose] = useState<string>("");
  const [reserveNotes, setReserveNotes] = useState<string>("");
  const [companionName, setCompanionName] = useState<string>("");
  const [companionMemberNo, setCompanionMemberNo] = useState<string>("");
  const [companions, setCompanions] = useState<CompanionPatron[]>([]);
  const [isPrivacyAgreed, setIsPrivacyAgreed] = useState<boolean>(false);
  const [isSearchingCompanion, setIsSearchingCompanion] =
    useState<boolean>(false);
  const [isSubmittingBooking, setIsSubmittingBooking] =
    useState<boolean>(false);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState<boolean>(false);

  // 임시 배정 타이머
  const [remainingCheckinSec, setRemainingCheckinSec] = useState<number | null>(
    null,
  );

  const activeWatchJobs = useMemo(
    () =>
      buildUnifiedWatchJobs(serverWatchJobs, localWatchJobs).filter(
        (j) => j.status === "ACTIVE",
      ),
    [serverWatchJobs, localWatchJobs],
  );

  const activeLibraryWatchCount = useMemo(
    () => countActiveWatchJobsByCategory(activeWatchJobs, "library"),
    [activeWatchJobs],
  );

  const handleOpenWatchManager = useCallback(() => {
    mixpanelTrack.libraryEvent("스마트 감시 관리 이동", {
      활성_알림_수: activeLibraryWatchCount,
    });
    navigate(buildSmartWatchUrl({ filter: "library", from: "library" }));
  }, [activeLibraryWatchCount, navigate]);

  const headerRightArea = useMemo(
    () => (
      <WatchManageHeaderButton
        activeCount={activeLibraryWatchCount}
        onClick={handleOpenWatchManager}
      />
    ),
    [activeLibraryWatchCount, handleOpenWatchManager],
  );

  useHeader({
    title: "학산도서관",
    subHeader: null,
    hasback: true,
    rightArea: headerRightArea,
    rightAreaNotCircle: true,
  });

  const notifyWithManageAction = useCallback(
    (msg: string) => {
      showToast(msg, {
        action: {
          text: "관리",
          onClick: handleOpenWatchManager,
        },
      });
    },
    [handleOpenWatchManager],
  );

  const showAlert = useCallback(
    (
      title: string,
      description: string,
      options?: { actionText: string; onAction: () => void },
    ) => {
      setAlertModal({
        isOpen: true,
        title,
        description,
        actionText: options?.actionText,
        onAction: options?.onAction,
      });
    },
    [],
  );

  const showAppOnlyAlert = useCallback(
    (title: string, description: string) => {
      showAlert(title, description, {
        actionText: "INTIP 앱 열기",
        onAction: () => {
          setAlertModal((prev) => ({ ...prev, isOpen: false }));
          openIntipAppOrStore(`library?tab=${activeTab}`);
        },
      });
    },
    [activeTab, showAlert],
  );

  const loadWatchJobs = useCallback(async () => {
    const serverRes = await getMyCampusWatchJobs().catch(() => null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawData: any = serverRes?.data;
    const rawJobs = Array.isArray(rawData) ? rawData : rawData?.data;
    setServerWatchJobs(
      Array.isArray(rawJobs) ? (rawJobs as CampusWatchJob[]) : [],
    );

    if (isMobileAppEnvironment()) {
      const localRes = await getLocalWatchJobsFromApp().catch(() => ({
        success: false,
        data: [],
      }));
      if (localRes.success && Array.isArray(localRes.data)) {
        setLocalWatchJobs(localRes.data);
      }
    }
  }, []);

  const cancelWatchJob = useCallback(
    async (job: UnifiedWatchJob, successMessage: string) => {
      setPendingAction(`cancel-watch-${job.source}-${job.id}`);
      try {
        if (job.source === "SERVER") {
          await deleteCancelCampusWatch(Number(job.id));
          setServerWatchJobs((prev) =>
            prev.filter((j) => j.id !== Number(job.id)),
          );
        } else {
          const res = await cancelLocalWatchJobInApp(String(job.id));
          if (!res.success) {
            showAlert(
              "알림 해제 실패",
              res.errorMessage || "알림을 끄지 못했어요.",
            );
            return;
          }
          setLocalWatchJobs((prev) =>
            prev.map((j) =>
              j.id === String(job.id) ? { ...j, status: "CANCELLED" } : j,
            ),
          );
        }
        showToast(successMessage);
      } catch (e) {
        console.error(e);
        showAlert("알림 해제 오류", "알림을 끄는 중 오류가 발생했어요.");
      } finally {
        setPendingAction(null);
      }
    },
    [showAlert],
  );

  const promptCancelWatchJob = useCallback(
    (
      job: UnifiedWatchJob,
      title: string,
      description: string,
      successMessage: string,
    ) => {
      setConfirmModal({
        isOpen: true,
        title,
        description,
        confirmText: "알림 끄기",
        confirmVariant: "danger",
        onConfirm: () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          void cancelWatchJob(job, successMessage);
        },
      });
    },
    [cancelWatchJob],
  );

  const loadStudyDetails = useCallback(
    async (targetRooms: LibraryStudyRoom[]) => {
      if (!isAppEnv || targetRooms.length === 0) return;
      const today = getKstDateString(0);
      const entries = await Promise.all(
        targetRooms.map(async (sr) => {
          const res = await getStudyRoomDetail(sr.id, today).catch(() => null);
          return res && res.success && res.detail
            ? ([sr.id, res.detail] as const)
            : null;
        }),
      );
      const nextMap: Record<number, StudyRoomDetail> = {};
      entries.forEach((entry) => {
        if (entry) nextMap[entry[0]] = entry[1];
      });
      if (Object.keys(nextMap).length > 0) {
        setStudyDetailsMap((prev) => ({ ...prev, ...nextMap }));
      }
    },
    [isAppEnv],
  );

  const loadMyData = useCallback(async () => {
    setIsLoadingMy(true);
    try {
      const linkRes = await checkLibraryAccountLinked().catch(() => ({
        linked: false,
      }));
      setIsLinked(linkRes.linked);

      if (linkRes.linked) {
        const [curSeat, curStudy, favSeats] = await Promise.all([
          getMyCurrentSeat().catch(() => null),
          getMyStudyRoomReservations().catch(() => []),
          getFavoriteSeats().catch(() => []),
        ]);
        setMySeat(curSeat);
        setMyStudyReservations(curStudy);
        setFavoriteSeats(favSeats);

        if (curSeat) {
          startLibrarySeatSessionBridge({
            seatNo: curSeat.seatName,
            roomName: curSeat.roomName,
            startTime: curSeat.beginTime,
            endTime: curSeat.endTime,
            seatId: curSeat.seatId,
            roomId: curSeat.roomId,
          }).then((res) => {
            if (!res.success) {
              mixpanelTrack.libraryBridgeFailed("좌석 실시간 세션 시작 실패", {
                bridgeAction: "startLibrarySeatSession",
                stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
                errorCode: res.errorCode,
                errorMessage: res.errorMessage,
                isBridgeAvailable: true,
                extra: { 열람실_id: curSeat.roomId, 좌석_id: curSeat.seatId },
              });
            }
          }).catch((err: unknown) => {
            mixpanelTrack.libraryBridgeFailed("좌석 실시간 세션 시작 예외", {
              bridgeAction: "startLibrarySeatSession",
              stage: "알_수_없음",
              errorMessage: err,
              isBridgeAvailable: true,
            });
          });
        } else {
          cancelLibrarySeatSessionBridge().catch(() => {});
        }
      }
    } finally {
      setIsLoadingMy(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [rRooms, sRooms] = await Promise.all([
        getReadingRooms().catch(() => []),
        getStudyRooms().catch(() => []),
        loadWatchJobs(),
      ]);
      setRooms(rRooms);
      setStudyRooms(sRooms);
      await loadMyData();
    } finally {
      setIsLoading(false);
    }
  }, [loadMyData, loadWatchJobs]);

  useEffect(() => {
    void loadData();

    const handleOpenModal = () => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void loadWatchJobs();
      }
    };

    window.addEventListener("openLibraryAccountModal", handleOpenModal);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      window.removeEventListener("openLibraryAccountModal", handleOpenModal);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [loadData, loadWatchJobs, navigate]);

  // 스터디룸 탭 진입 시 상세 시간표 일괄 조회 (이미 조회된 경우 생략)
  const studyDetailsLoadedRef = useRef(false);
  useEffect(() => {
    if (
      activeTab === "study" &&
      isAppEnv &&
      studyRooms.length > 0 &&
      !studyDetailsLoadedRef.current
    ) {
      studyDetailsLoadedRef.current = true;
      void loadStudyDetails(studyRooms);
    }
  }, [activeTab, isAppEnv, studyRooms, loadStudyDetails]);

  const handleRefreshStudyTab = useCallback(async () => {
    await loadData();
    if (studyRooms.length > 0) {
      await loadStudyDetails(studyRooms);
    }
  }, [loadData, loadStudyDetails, studyRooms]);

  // 임시 배정 남은 시간 카운트다운
  useEffect(() => {
    if (!mySeat?.isTempCharge) {
      setRemainingCheckinSec(null);
      return;
    }

    const updateSec = () => {
      setRemainingCheckinSec(calcTempCheckinRemainingSec(mySeat));
    };

    updateSec();
    const interval = setInterval(updateSec, 1000);
    return () => clearInterval(interval);
  }, [mySeat]);

  // 좌석 배치도 열기
  const handleOpenSeatPicker = async (
    room: LibrarySeatRoom,
    seatCodeToFocus: string | null = null,
  ): Promise<LibrarySeat[] | null> => {
    setFocusSeatCode(seatCodeToFocus);
    setIsLoadingSeats(true);
    try {
      const res = await withPortalConsent(() => getRoomSeats(room.id));
      if (res.success && res.seats.length > 0) {
        mixpanelTrack.libraryEvent("열람실 배치도 열기", {
          열람실_id: room.id,
          열람실명: room.name,
          전체_좌석_수: res.seats.length,
        });
        setRoomSeats(res.seats);
        setSelectedSeatRoom(room);
        return res.seats;
      }
      if (res.errorCode === "NOT_IN_APP") {
        showAppOnlyAlert(
          "모바일 앱 전용 기능",
          "좌석 배정과 배치도 확인은 INTIP 모바일 앱에서 이용할 수 있어요.",
        );
      } else {
        showAlert(
          "좌석 조회 안내",
          res.errorMessage ||
            "좌석 목록을 불러오지 못했어요. 계정 연동 상태를 확인해 주세요.",
        );
      }
    } catch (e: unknown) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("연동") || msg.includes("401") || msg.includes("인증")) {
        window.dispatchEvent(new CustomEvent("openLibraryAccountModal"));
      } else {
        showAlert(
          "좌석 조회 오류",
          "좌석 목록을 불러오는 중 오류가 발생했어요.",
        );
      }
    } finally {
      setIsLoadingSeats(false);
    }
    return null;
  };

  // 좌석 배정 확인 모달
  const handleAssignSeat = (seat: LibrarySeat) => {
    setConfirmModal({
      isOpen: true,
      title: "좌석 배정",
      description: `'${seat.name || seat.code}' 좌석을 배정할까요?`,
      confirmText: "배정하기",
      confirmVariant: "brand",
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setPendingAction("assign-seat");
        try {
          const res = await withPortalConsent(() => reserveSeat(seat.id));
          if (res.success) {
            showToast(`'${seat.name || seat.code}' 좌석을 배정했어요.`);
            setSelectedSeatRoom(null);
            await loadMyData();
            setActiveTab("my");
          } else {
            showAlert(
              "좌석 배정 실패",
              res.message || "좌석 배정에 실패했어요.",
            );
          }
        } catch (e: unknown) {
          console.error(e);
          const msg = e instanceof Error ? e.message : "";
          if (
            msg.includes("연동") ||
            msg.includes("401") ||
            msg.includes("인증")
          ) {
            window.dispatchEvent(new CustomEvent("openLibraryAccountModal"));
          } else {
            showAlert(
              "좌석 배정 오류",
              msg || "좌석 배정 중 오류가 발생했어요.",
            );
          }
        } finally {
          setPendingAction(null);
        }
      },
    });
  };

  // 특정 좌석 빈자리 알림 등록/해제
  const handleToggleSpecificSeatSniper = async (seat: LibrarySeat) => {
    const existingWatch = findActiveSeatWatch(activeWatchJobs, seat.id);
    if (existingWatch) {
      promptCancelWatchJob(
        existingWatch,
        "빈자리 알림 끄기",
        `'${seat.name || `${seat.code}번`}' 빈자리 알림을 끌까요?`,
        "좌석 빈자리 알림을 껐어요.",
      );
      return;
    }

    const roomId = seat.roomId ?? selectedSeatRoom?.id;
    const roomName = seat.roomName || selectedSeatRoom?.name || "열람실";
    if (!roomId) {
      showAlert("알림 등록 실패", "좌석이 속한 열람실 정보를 찾을 수 없어요.");
      return;
    }
    setPendingAction(`seat-sniper-${seat.id}`);
    try {
      const res = await withPortalConsent(() =>
        registerLocalWatchJobInApp({
          watchType: "SPECIFIC_SEAT_SNIPER",
          roomId,
          roomName,
          seatId: seat.id,
          seatNo: seat.code,
          durationMinutes: 180,
        }),
      );
      if (!res.success) {
        mixpanelTrack.libraryBridgeFailed("좌석 빈자리 알림 등록 실패", {
          bridgeAction: "registerLocalWatchJob",
          stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
          isBridgeAvailable: true,
          extra: { 열람실_id: roomId, 좌석_id: seat.id },
        });
        showAlert(
          "알림 등록 실패",
          res.errorMessage || "빈자리 알림을 등록하지 못했어요.",
        );
        return;
      }
      await loadWatchJobs();
      mixpanelTrack.contentCreated("library", "seat_watch", { scope: "seat" });
      notifyWithManageAction(
        watchRegisteredMessage(
          `${roomName} ${seat.code}번`,
          res.data?.keepAliveMode,
        ),
      );
    } finally {
      setPendingAction(null);
    }
  };

  // 열람실 전체 빈자리 알림 등록/해제
  const handleToggleRoomSniper = async (room: LibrarySeatRoom) => {
    const existingWatch = findActiveRoomWatch(activeWatchJobs, room.id);
    if (existingWatch) {
      promptCancelWatchJob(
        existingWatch,
        "빈자리 알림 끄기",
        `'${room.name}' 빈자리 알림을 끌까요?`,
        "열람실 빈자리 알림을 껐어요.",
      );
      return;
    }

    setPendingAction(`room-sniper-${room.id}`);
    try {
      const res = isAppEnv
        ? await withPortalConsent(() =>
            registerLocalWatchJobInApp({
              watchType: "ROOM_ANY_SEAT",
              roomId: room.id,
              roomName: room.name,
              durationMinutes: 180,
            }),
          )
        : null;
      const unsupported =
        Boolean(res) &&
        !res?.success &&
        (res?.errorMessage || "").includes("지원하지 않는");
      if (res && !unsupported) {
        if (!res.success) {
          showAlert(
            "알림 등록 실패",
            res.errorMessage || "빈자리 알림을 등록하지 못했어요.",
          );
          return;
        }
        await loadWatchJobs();
        mixpanelTrack.contentCreated("library", "seat_watch", {
          scope: "room",
        });
        notifyWithManageAction(
          watchRegisteredMessage(room.name, res.data?.keepAliveMode),
        );
        return;
      }
      await postRegisterCampusWatch({
        domain: "LIBRARY_SEAT",
        targetId: String(room.id),
        targetName: room.name,
      });
      await loadWatchJobs();
      mixpanelTrack.contentCreated("library", "seat_watch", { scope: "room" });
      notifyWithManageAction(`'${room.name}' 빈자리 알림을 켰어요.`);
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "알림을 등록하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  // 내 좌석에서 선호좌석 등록/해제
  const handleToggleFavoriteSeat = async () => {
    if (!mySeat) return;
    setPendingAction("toggle-fav");
    try {
      if (mySeat.isFavoriteSeat) {
        await unsetFavoriteSeat(mySeat.seatId);
        showToast("선호좌석에서 뺐어요.");
      } else {
        await setFavoriteSeat(mySeat.seatId);
        showToast("선호좌석으로 등록했어요.");
      }
      await loadMyData();
    } catch (e) {
      console.error(e);
      showAlert("선호좌석 오류", "선호좌석 설정을 변경하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  // 시트 내에서 특정 좌석 선호좌석 등록/해제
  const handleToggleSeatFavoriteInSheet = async (
    seat: LibrarySeat,
    isCurrentlyFav: boolean,
  ) => {
    setPendingAction(`fav-${seat.id}`);
    try {
      if (isCurrentlyFav) {
        await unsetFavoriteSeat(seat.id);
        showToast("선호좌석에서 뺐어요.");
      } else {
        await setFavoriteSeat(seat.id);
        showToast("선호좌석으로 등록했어요.");
      }
      await loadMyData();
    } catch (e) {
      console.error(e);
      showAlert("선호좌석 오류", "선호좌석 설정을 변경하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleRemoveFavoriteSeat = async (seatId: number) => {
    setPendingAction(`remove-fav-${seatId}`);
    try {
      await unsetFavoriteSeat(seatId);
      showToast("선호좌석에서 뺐어요.");
      await loadMyData();
    } catch (e) {
      console.error(e);
      showAlert("선호좌석 오류", "선호좌석을 해제하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  // 스터디룸 예약 바텀시트 열기
  const handleOpenStudyBooking = async (
    sRoom: LibraryStudyRoom,
  ): Promise<boolean> => {
    setCompanions([]);
    setCompanionName("");
    setCompanionMemberNo("");
    setIsPrivacyAgreed(false);
    const today = getKstDateString(0);
    setSelectedDate(today);

    const { beginTime, endTime } = getDefaultStudyTimeRange();
    setReserveBeginTime(beginTime);
    setReserveEndTime(endTime);
    setReservePurpose("");
    setReserveNotes("");

    setIsLoadingTimeline(true);
    try {
      const res = await withPortalConsent(() =>
        getStudyRoomDetail(sRoom.id, today),
      );
      if (res.success && res.detail) {
        setStudyRoomDetail(res.detail);
        setStudyDetailsMap((prev) => ({ ...prev, [sRoom.id]: res.detail! }));
        setSelectedStudyRoom(sRoom);
        return true;
      }
      if (res.errorCode === "NOT_IN_APP") {
        showAppOnlyAlert(
          "모바일 앱 전용 기능",
          "스터디룸 시간표 확인과 예약은 INTIP 모바일 앱에서 이용할 수 있어요.",
        );
      } else {
        showAlert(
          "스터디룸 조회 안내",
          res.errorMessage || "스터디룸 정보를 불러오지 못했어요.",
        );
      }
    } catch (e: unknown) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("연동") || msg.includes("401") || msg.includes("인증")) {
        window.dispatchEvent(new CustomEvent("openLibraryAccountModal"));
      } else {
        showAlert(
          "스터디룸 조회 오류",
          "스터디룸 상세 정보를 불러오는 중 오류가 발생했어요.",
        );
      }
    } finally {
      setIsLoadingTimeline(false);
    }
    return false;
  };

  // 알림·Live Activity 딥링크 처리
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
          const res = await withPortalConsent(() =>
            getStudyRoomDetail(sRoom.id, date),
          );
          if (res.success && res.detail) setStudyRoomDetail(res.detail);
        }
        const hour = Number(searchParams.get("hour"));
        if (hour >= 9 && hour <= 21) {
          handleBeginTimeChange(`${hour < 10 ? `0${hour}` : hour}:00`);
        }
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
      const target = seatId
        ? seats?.find((seat) => seat.id === seatId)
        : undefined;
      if (target && !target.isOccupied && target.isActive !== false) {
        handleAssignSeat(target);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, studyRooms, searchParams]);

  const handleDateChange = async (dateStr: string) => {
    setSelectedDate(dateStr);
    if (!selectedStudyRoom) return;
    setIsLoadingTimeline(true);
    try {
      const res = await withPortalConsent(() =>
        getStudyRoomDetail(selectedStudyRoom.id, dateStr),
      );
      if (res.success && res.detail) {
        setStudyRoomDetail(res.detail);
        setStudyDetailsMap((prev) => ({
          ...prev,
          [selectedStudyRoom.id]: res.detail!,
        }));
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
      setReserveEndTime(formatMinutesToTime(targetEndMin));
    } else {
      const fallbackEndMin = Math.min(22 * 60, beginMin + minTime);
      setReserveEndTime(formatMinutesToTime(fallbackEndMin));
    }
  };

  const handleSelectDuration = (durationMinutes: number) => {
    const beginMin = parseTimeToMinutes(reserveBeginTime);
    const targetEndMin = Math.min(22 * 60, beginMin + durationMinutes);
    setReserveEndTime(formatMinutesToTime(targetEndMin));
  };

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
        selectedDate,
      );
      if (res.success && res.patron) {
        setCompanions((prev) => [...prev, res.patron!]);
        setCompanionName("");
        setCompanionMemberNo("");
      } else {
        showAlert(
          "동반이용자 확인",
          res.message ||
            "도서관 등록 이용자 정보와 일치하지 않아요. 이름과 학번을 다시 확인해 주세요.",
        );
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

  const handleSubmitStudyBooking = async () => {
    if (!selectedStudyRoom) return;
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
        showToast(`'${selectedStudyRoom.name}' 예약을 완료했어요.`);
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

  const handleToggleStudySlotSniper = async () => {
    if (!selectedStudyRoom) return;
    const targetH = parseInt(reserveBeginTime.split(":")[0], 10);
    const existingWatch = findActiveStudySlotWatch(
      activeWatchJobs,
      selectedStudyRoom.id,
      selectedDate,
      targetH,
    );

    if (existingWatch) {
      promptCancelWatchJob(
        existingWatch,
        "취소표 알림 끄기",
        `'${selectedStudyRoom.name}' ${selectedDate} ${reserveBeginTime} 취소표 알림을 끌까요?`,
        "취소표 알림을 껐어요.",
      );
      return;
    }

    setPendingAction("study-sniper");
    try {
      const res = await withPortalConsent(() =>
        registerLocalWatchJobInApp({
          watchType: "STUDY_ROOM_SNIPER",
          roomId: selectedStudyRoom.id,
          roomName: selectedStudyRoom.name,
          hopeDate: selectedDate,
          targetHour: targetH,
          durationMinutes: 60,
        }),
      );
      if (!res.success) {
        showAlert(
          "알림 등록 실패",
          res.errorMessage || "취소표 알림을 등록하지 못했어요.",
        );
        return;
      }
      await loadWatchJobs();
      notifyWithManageAction(
        `'${selectedStudyRoom.name}' ${selectedDate} ${reserveBeginTime} 취소표 알림을 켰어요.`,
      );
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "취소표 알림을 등록하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleRenewSeat = async () => {
    if (!mySeat) return;
    setPendingAction("renew-seat");
    try {
      const ok = await renewCurrentSeat(mySeat.chargeId);
      if (ok) {
        showToast("좌석 이용 시간을 1시간 연장했어요.");
        await loadMyData();
      } else {
        showAlert("연장 실패", "좌석을 연장하지 못했어요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("연장 오류", msg || "연장 처리 중 오류가 발생했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleReturnSeat = () => {
    if (!mySeat) return;
    const isTemp = mySeat.isTempCharge;
    const chargeId = mySeat.chargeId;
    setConfirmModal({
      isOpen: true,
      title: isTemp ? "좌석 예약 취소" : "좌석 퇴실 반납",
      description: isTemp
        ? "임시 배정된 좌석 예약을 취소할까요?"
        : "사용 중인 좌석을 반납하고 퇴실할까요?",
      confirmText: isTemp ? "예약 취소하기" : "퇴실하기",
      confirmVariant: "danger",
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setPendingAction("return-seat");
        try {
          if (isTemp) {
            const res = await cancelSeatReservation(chargeId);
            if (res.success) {
              showToast("좌석 예약을 취소했어요.");
            } else {
              showAlert("취소 실패", res.message || "예약 취소에 실패했어요.");
            }
          } else {
            const res = await returnCurrentSeat(chargeId);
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
        } finally {
          setPendingAction(null);
        }
      },
    });
  };

  const handleCheckinSeat = async () => {
    if (!mySeat) return;
    setPendingAction("checkin-seat");
    try {
      const res = await checkinSeat(mySeat.chargeId, mySeat.roomId);
      if (res.success) {
        showToast("좌석 배정을 확정했어요.");
        await loadMyData();
      } else {
        showAlert("배정 확정 실패", res.message || "배정 확정에 실패했어요.");
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      showAlert("배정 확정 오류", msg || "배정 확정 중 오류가 발생했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleCancelStudyReservation = (
    bookingId: number,
    roomName: string,
  ) => {
    setConfirmModal({
      isOpen: true,
      title: "스터디룸 예약 취소",
      description: `'${roomName}' 스터디룸 예약을 취소할까요?`,
      confirmText: "예약 취소하기",
      confirmVariant: "danger",
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setPendingAction(`cancel-study-${bookingId}`);
        try {
          const ok = await cancelStudyRoomReservation(bookingId);
          if (ok) {
            showToast("스터디룸 예약을 취소했어요.");
            await loadMyData();
          } else {
            showAlert("취소 실패", "예약을 취소하지 못했어요.");
          }
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "";
          showAlert("취소 오류", msg || "취소 처리 중 오류가 발생했어요.");
        } finally {
          setPendingAction(null);
        }
      },
    });
  };

  const handleCheckinStudyReservation = async (bookingId: number) => {
    setPendingAction(`checkin-study-${bookingId}`);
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
      showAlert("체크인 오류", msg || "체크인 처리 중 오류가 발생했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleToggleSeatReminder = async () => {
    if (!mySeat) return;
    const existingWatch = findActiveSeatExpirationWatch(activeWatchJobs);
    if (existingWatch) {
      promptCancelWatchJob(
        existingWatch,
        "만료 알림 끄기",
        "좌석 종료 20분 전 알림을 끌까요?",
        "좌석 만료 알림을 껐어요.",
      );
      return;
    }

    setPendingAction("seat-reminder");
    try {
      const res = await withPortalConsent(() =>
        registerLocalWatchJobInApp({
          watchType: "SEAT_EXPIRATION",
          seatName: `${mySeat.roomName} ${mySeat.seatName}`,
          endTime: mySeat.endTime,
        }),
      );
      if (!res.success) {
        showAlert(
          "알림 등록 실패",
          res.errorMessage || "만료 알림을 등록하지 못했어요.",
        );
        return;
      }
      await loadWatchJobs();
      notifyWithManageAction("좌석 만료 20분 전 알림을 켰어요.");
    } catch (e) {
      console.error(e);
      showAlert("알림 등록 실패", "만료 알림을 등록하지 못했어요.");
    } finally {
      setPendingAction(null);
    }
  };

  // 이용 중인 좌석의 열람실. 배치도에 그 좌석이 있을 때만 "내 자리 보기"를 보여준다.
  const mySeatRoom = useMemo(() => {
    if (!mySeat) return null;
    const room =
      rooms.find((r) => r.id === mySeat.roomId) ??
      rooms.find((r) => r.name === mySeat.roomName);
    if (!room) return null;
    const layout = getLibraryRoomLayout(room.id);
    return layout?.seats.some((s) => s.code === mySeat.seatName) ? room : null;
  }, [mySeat, rooms]);

  const filteredRooms = useMemo(
    () =>
      rooms.filter((room) => {
        if (seatSearchQuery.trim()) {
          const q = seatSearchQuery.trim().toLowerCase();
          if (!room.name.toLowerCase().includes(q)) return false;
        }
        if (seatFilter === "available") {
          const available = room.seats?.available ?? room.availableSeats ?? 0;
          if (available <= 0) return false;
        } else if (seatFilter === "laptop") {
          if (!room.name.includes("노트북")) return false;
        }
        return true;
      }),
    [rooms, seatSearchQuery, seatFilter],
  );

  const filteredStudyRooms = useMemo(
    () =>
      studyRooms.filter((s) => {
        if (studySearchQuery.trim()) {
          const q = studySearchQuery.trim().toLowerCase();
          const matchName = s.name.toLowerCase().includes(q);
          const matchLoc = s.location
            ? s.location.toLowerCase().includes(q)
            : false;
          if (!matchName && !matchLoc) return false;
        }
        if (studyFilter === "available") {
          const occInfo = computeStudyRoom2HourStatus(
            studyDetailsMap[s.id],
            isAppEnv,
          );
          if (occInfo.badgeType !== "avail") return false;
        } else if (studyFilter === "small") {
          if ((s.maxQuota || 4) > 4) return false;
        } else if (studyFilter === "large") {
          if ((s.maxQuota || 1) < 5) return false;
        }
        return true;
      }),
    [studyRooms, studySearchQuery, studyFilter, studyDetailsMap, isAppEnv],
  );

  const favoriteSeatIds = useMemo(
    () => new Set(favoriteSeats.map((s) => s.id)),
    [favoriteSeats],
  );

  const isSeatExpirationWatchActive = useMemo(
    () => Boolean(findActiveSeatExpirationWatch(activeWatchJobs)),
    [activeWatchJobs],
  );

  const isStudySlotWatchActive = useMemo(() => {
    if (!selectedStudyRoom) return false;
    const targetH = parseInt(reserveBeginTime.split(":")[0], 10);
    return Boolean(
      findActiveStudySlotWatch(
        activeWatchJobs,
        selectedStudyRoom.id,
        selectedDate,
        targetH,
      ),
    );
  }, [activeWatchJobs, selectedStudyRoom, selectedDate, reserveBeginTime]);

  const tabOptions: ReadonlyArray<SegmentedTabOption<LibraryTabKey>> = useMemo(
    () => [
      { key: "seats", label: "열람실 좌석" },
      { key: "study", label: "스터디룸 예약" },
      {
        key: "my",
        label: "내 이용 현황",
        showDot: Boolean(mySeat || myStudyReservations.length > 0),
      },
    ],
    [mySeat, myStudyReservations.length],
  );

  return (
    <PageContainer>
      <SegmentedTabs
        options={tabOptions}
        value={activeTab}
        onChange={(nextTab) => {
          mixpanelTrack.libraryEvent("탭 전환", {
            탭_이름:
              nextTab === "seats"
                ? "열람실"
                : nextTab === "study"
                  ? "스터디룸"
                  : "내 이용",
          });
          setActiveTab(nextTab);
        }}
        ariaLabel="학산도서관 메뉴"
      />

      {isAppEnv && isLinked === false && activeTab !== "my" && (
        <PortalLinkBanner
          title="도서관 계정 연동"
          description="포털 계정을 연동하면 열람실 좌석 배정과 스터디룸 예약을 이용할 수 있어요."
          actionText="연동하기"
          onAction={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
        />
      )}

      {!isAppEnv && activeTab !== "my" && (
        <WebEnvBanner>
          <WebEnvText>
            좌석 배정과 스터디룸 예약은 INTIP 앱에서 할 수 있어요.
          </WebEnvText>
          <WebEnvActionBtn
            type="button"
            onClick={() => openIntipAppOrStore(`library?tab=${activeTab}`)}
          >
            앱 열기
          </WebEnvActionBtn>
        </WebEnvBanner>
      )}

      {activeTab === "seats" && (
        <ReadingRoomsTab
          rooms={rooms}
          filteredRooms={filteredRooms}
          favoriteSeats={favoriteSeats}
          activeWatchJobs={activeWatchJobs}
          searchQuery={seatSearchQuery}
          filter={seatFilter}
          isLoading={isLoading}
          pendingAction={pendingAction}
          onSearchChange={setSeatSearchQuery}
          onFilterChange={setSeatFilter}
          onRefresh={() => void loadData()}
          onOpenSeatPicker={(room) => void handleOpenSeatPicker(room)}
          onOpenSeatInRoom={(room, code) =>
            void handleOpenSeatPicker(room, code)
          }
          onToggleRoomSniper={(room) => void handleToggleRoomSniper(room)}
          onAssignSeat={handleAssignSeat}
          onToggleSeatSniper={(seat) =>
            void handleToggleSpecificSeatSniper(seat)
          }
          onRemoveFavoriteSeat={(id) => void handleRemoveFavoriteSeat(id)}
        />
      )}

      {activeTab === "study" && (
        <StudyRoomsTab
          studyRooms={studyRooms}
          filteredStudyRooms={filteredStudyRooms}
          studyDetailsMap={studyDetailsMap}
          isAppEnv={isAppEnv}
          searchQuery={studySearchQuery}
          filter={studyFilter}
          isLoading={isLoading}
          onSearchChange={setStudySearchQuery}
          onFilterChange={setStudyFilter}
          onRefresh={() => void handleRefreshStudyTab()}
          onOpenStudyBooking={(room) => void handleOpenStudyBooking(room)}
        />
      )}

      {activeTab === "my" && (
        <MyLibraryTab
          isAppEnv={isAppEnv}
          isLinked={isLinked}
          isLoadingMy={isLoadingMy}
          mySeat={mySeat}
          remainingCheckinSec={remainingCheckinSec}
          myStudyReservations={myStudyReservations}
          favoriteSeats={favoriteSeats}
          activeWatchJobs={activeWatchJobs}
          isSeatReminderActive={isSeatExpirationWatchActive}
          pendingAction={pendingAction}
          onRefresh={() => void loadData()}
          onOpenApp={() => openIntipAppOrStore("library?tab=my")}
          onLinkPortal={() => navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT)}
          onCheckinSeat={() => void handleCheckinSeat()}
          onRenewSeat={() => void handleRenewSeat()}
          onReturnSeat={handleReturnSeat}
          onToggleFavoriteSeat={() => void handleToggleFavoriteSeat()}
          onToggleSeatReminder={() => void handleToggleSeatReminder()}
          onShowMySeatOnMap={
            mySeat && mySeatRoom
              ? () => void handleOpenSeatPicker(mySeatRoom, mySeat.seatName)
              : undefined
          }
          onCheckinStudyReservation={(id) =>
            void handleCheckinStudyReservation(id)
          }
          onCancelStudyReservation={handleCancelStudyReservation}
          onAssignFavoriteSeat={handleAssignSeat}
          onToggleFavoriteSniper={(seat) =>
            void handleToggleSpecificSeatSniper(seat)
          }
          onRemoveFavoriteSeat={(id) => void handleRemoveFavoriteSeat(id)}
        />
      )}

      <SeatPickerSheet
        room={selectedSeatRoom}
        seats={roomSeats}
        favoriteSeatIds={favoriteSeatIds}
        activeWatchJobs={activeWatchJobs}
        isLoading={isLoadingSeats}
        pendingAction={pendingAction}
        onClose={() => {
          setSelectedSeatRoom(null);
          setFocusSeatCode(null);
        }}
        focusSeatCode={focusSeatCode}
        mySeatCode={
          mySeat && selectedSeatRoom && selectedSeatRoom.id === mySeatRoom?.id
            ? mySeat.seatName
            : null
        }
        onAssignSeat={handleAssignSeat}
        onToggleSniper={(seat) => void handleToggleSpecificSeatSniper(seat)}
        onToggleFavoriteSeat={(seat, isFav) =>
          void handleToggleSeatFavoriteInSheet(seat, isFav)
        }
      />

      <StudyBookingSheet
        room={selectedStudyRoom}
        detail={studyRoomDetail}
        selectedDate={selectedDate}
        beginTime={reserveBeginTime}
        endTime={reserveEndTime}
        purpose={reservePurpose}
        notes={reserveNotes}
        companionName={companionName}
        companionMemberNo={companionMemberNo}
        companions={companions}
        isPrivacyAgreed={isPrivacyAgreed}
        isLoadingTimeline={isLoadingTimeline}
        isSearchingCompanion={isSearchingCompanion}
        isSubmitting={isSubmittingBooking}
        isSlotWatchActive={isStudySlotWatchActive}
        pendingAction={pendingAction}
        onClose={() => setSelectedStudyRoom(null)}
        onDateChange={(d) => void handleDateChange(d)}
        onBeginTimeChange={handleBeginTimeChange}
        onEndTimeChange={setReserveEndTime}
        onSelectDuration={handleSelectDuration}
        onPurposeChange={setReservePurpose}
        onNotesChange={setReserveNotes}
        onCompanionNameChange={setCompanionName}
        onCompanionMemberNoChange={setCompanionMemberNo}
        onAddCompanion={() => void handleAddCompanion()}
        onRemoveCompanion={handleRemoveCompanion}
        onTogglePrivacy={() => setIsPrivacyAgreed((prev) => !prev)}
        onSubmitBooking={() => void handleSubmitStudyBooking()}
        onToggleSlotSniper={() => void handleToggleStudySlotSniper()}
      />

      <Modal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        title={confirmModal.title}
        description={confirmModal.description}
        primaryButton={{
          text: confirmModal.confirmText,
          variant: confirmModal.confirmVariant,
          onClick: confirmModal.onConfirm,
        }}
        secondaryButton={{
          text: "닫기",
          variant: "secondary",
          onClick: () =>
            setConfirmModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />

      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        description={alertModal.description}
        primaryButton={
          alertModal.actionText && alertModal.onAction
            ? {
                text: alertModal.actionText,
                variant: "brand",
                onClick: alertModal.onAction,
              }
            : {
                text: "확인",
                variant: "brand",
                onClick: () =>
                  setAlertModal((prev) => ({ ...prev, isOpen: false })),
              }
        }
        secondaryButton={
          alertModal.actionText && alertModal.onAction
            ? {
                text: "닫기",
                variant: "secondary",
                onClick: () =>
                  setAlertModal((prev) => ({ ...prev, isOpen: false })),
              }
            : undefined
        }
      />

      <DeadlineReminderOptInSheet
        isOpen={optInSheet.isOpen}
        exactAlarmAllowed={optInSheet.exactAlarmAllowed}
        onClose={() => setOptInSheet((prev) => ({ ...prev, isOpen: false }))}
      />
    </PageContainer>
  );
}
