import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { getMembers, patchGlobalChatNotificationMode } from "@/apis/members";
import {
  getChatNotificationModeMeta,
  resolveGlobalChatMode,
  type ChatNotificationMode,
} from "@/utils/chatNotificationMode";
import ChatNotificationModeSheet from "@/components/mobile/chat/ChatNotificationModeSheet";
import { getDailyBriefSettings } from "@/apis/dailyBrief";
import { getAgentReminders } from "@/apis/agentReminder";
import { getKeywords, getKeywordsNotice } from "@/apis/notices";
import { getTimetableNowBarSettings } from "@/apis/timetableNowBarBridge";
import {
  adaptDeadlineReminderStatus,
  getDeadlineReminderSettingsFromApp,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import { mixpanelTrack } from "@/utils/mixpanel";
import { buildSmartWatchUrl } from "@/utils/watchJobs";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import Box from "@/components/common/Box";
import TitleContentArea from "@/components/desktop/common/TitleContentArea";
import Divider from "@/components/common/Divider";
import Icon from "@/components/common/Icon";
import Modal from "@/components/common/Modal";
import OsNotificationPermissionBanner from "@/components/mobile/reminders/OsNotificationPermissionBanner";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA, DESKTOP_READING_WIDTH } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";

type RowStatusTone = "on" | "off" | "warn";

type RowStatus = {
  label: string;
  tone: RowStatusTone;
} | null;

type NotificationStatuses = {
  timetablePre: RowStatus;
  timetableNowBar: RowStatus;
  schedule: RowStatus;
  deadlineAndWatch: RowStatus;
  routineAndBrief: RowStatus;
  schoolNotice: RowStatus;
  deptNotice: RowStatus;
};

const INITIAL_STATUSES: NotificationStatuses = {
  timetablePre: null,
  timetableNowBar: null,
  schedule: null,
  deadlineAndWatch: null,
  routineAndBrief: null,
  schoolNotice: null,
  deptNotice: null,
};

export default function MobileNotificationSettingsPage() {
  const navigate = useNavigate();
  const isApp = isMobileAppEnvironment();
  const { userInfo, setUserInfo } = useUserStore();
  const [isUpdating, setIsUpdating] = useState(false);
  const [chatNotificationMode, setChatNotificationMode] =
    useState<ChatNotificationMode>(() => resolveGlobalChatMode(userInfo));
  const [isChatModeSheetOpen, setIsChatModeSheetOpen] = useState(false);
  const [isAppOnlyModalOpen, setIsAppOnlyModalOpen] = useState(false);
  const [statuses, setStatuses] = useState<NotificationStatuses>(INITIAL_STATUSES);

  useEffect(() => {
    setChatNotificationMode(resolveGlobalChatMode(userInfo));
  }, [userInfo]);

  useHeader({
    title: "알림 설정",
    subHeader: null,
    hasback: true,
  });

  const loadStatuses = useCallback(async (isCancelled: () => boolean) => {
    const isApp = isMobileAppEnvironment();

    const [
      dailyBriefRes,
      remindersRes,
      schoolNoticeRes,
      keywordsRes,
      nowBarRes,
      deadlineRes,
      watchJobsRes,
    ] = await Promise.allSettled([
      getDailyBriefSettings(),
      getAgentReminders(),
      getKeywordsNotice(),
      getKeywords(),
      isApp ? getTimetableNowBarSettings() : Promise.resolve(null),
      isApp ? getDeadlineReminderSettingsFromApp() : Promise.resolve(null),
      isApp ? getLocalWatchJobsFromApp() : Promise.resolve(null),
    ]);

    if (isCancelled()) return;

    const dailyBrief =
      dailyBriefRes.status === "fulfilled" ? dailyBriefRes.value?.data ?? null : null;

    const timetablePre: RowStatus = dailyBrief
      ? dailyBrief.timetablePreAlertEnabled
        ? { label: `${dailyBrief.timetablePreAlertMinutes}분 전`, tone: "on" }
        : { label: "꺼짐", tone: "off" }
      : null;

    const nowBarData =
      isApp && nowBarRes.status === "fulfilled" ? nowBarRes.value : null;
    const timetableNowBar: RowStatus = nowBarData
      ? nowBarData.enabled
        ? { label: "켜짐", tone: "on" }
        : { label: "꺼짐", tone: "off" }
      : null;

    const schedule: RowStatus = dailyBrief
      ? dailyBrief.scheduleAlertEnabled
        ? { label: "켜짐", tone: "on" }
        : { label: "꺼짐", tone: "off" }
      : null;

    let deadlineAndWatch: RowStatus = null;
    if (
      isApp &&
      deadlineRes.status === "fulfilled" &&
      deadlineRes.value &&
      deadlineRes.value.success
    ) {
      const deadline = adaptDeadlineReminderStatus(deadlineRes.value.data);
      const watchValue = watchJobsRes.status === "fulfilled" ? watchJobsRes.value : null;
      const activeWatchCount =
        watchValue?.success && Array.isArray(watchValue.data)
          ? watchValue.data.filter((j) => j.status === "ACTIVE").length
          : 0;

      if (deadline.enabled && deadline.exactAlarmAllowed === false) {
        deadlineAndWatch = { label: "권한 필요", tone: "warn" };
      } else if (deadline.enabled || activeWatchCount > 0) {
        deadlineAndWatch = { label: "켜짐", tone: "on" };
      } else {
        deadlineAndWatch = { label: "꺼짐", tone: "off" };
      }
    }

    let routineAndBrief: RowStatus = null;
    if (remindersRes.status === "fulfilled" && Array.isArray(remindersRes.value?.data)) {
      const activeReminders = remindersRes.value.data.filter((r) => r.enabled).length;
      const dailyBriefActive = dailyBrief?.timetableDailyBriefEnabled ? 1 : 0;
      const totalActive = activeReminders + dailyBriefActive;
      routineAndBrief =
        totalActive > 0
          ? { label: `${totalActive}개 켜짐`, tone: "on" }
          : { label: "꺼짐", tone: "off" };
    }

    const schoolNoticeOk = schoolNoticeRes.status === "fulfilled";
    const keywordsOk = keywordsRes.status === "fulfilled";
    const keywordsList =
      keywordsOk && Array.isArray(keywordsRes.value?.data) ? keywordsRes.value.data : [];

    let schoolNotice: RowStatus = null;
    if (schoolNoticeOk || keywordsOk) {
      const schoolCategoryCount =
        schoolNoticeOk && Array.isArray(schoolNoticeRes.value?.data)
          ? schoolNoticeRes.value.data.length
          : 0;
      const schoolKeywordCount = keywordsList.filter(
        (k) => k.type === "SCHOOL_NOTICE" && k.keyword !== null,
      ).length;
      schoolNotice =
        schoolCategoryCount > 0 || schoolKeywordCount > 0
          ? { label: "켜짐", tone: "on" }
          : { label: "꺼짐", tone: "off" };
    }

    let deptNotice: RowStatus = null;
    if (keywordsOk && Array.isArray(keywordsRes.value?.data)) {
      const deptAll = keywordsList.some(
        (k) => k.type === "DEPARTMENT" && k.keyword === null,
      );
      const deptKeywordCount = keywordsList.filter(
        (k) => k.type === "DEPARTMENT" && k.keyword !== null,
      ).length;
      deptNotice =
        deptAll || deptKeywordCount > 0
          ? { label: "켜짐", tone: "on" }
          : { label: "꺼짐", tone: "off" };
    }

    setStatuses({
      timetablePre,
      timetableNowBar,
      schedule,
      deadlineAndWatch,
      routineAndBrief,
      schoolNotice,
      deptNotice,
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;

    const fetchUserInfo = async () => {
      try {
        const res = await getMembers();
        if (!cancelled) setUserInfo(res.data);
      } catch (err) {
        console.error("사용자 정보 로드 실패:", err);
      }
    };

    fetchUserInfo();
    loadStatuses(isCancelled);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadStatuses(isCancelled);
      }
    };
    const handleFocus = () => {
      loadStatuses(isCancelled);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [setUserInfo, loadStatuses]);

  const handleChatModeSelect = async (nextMode: ChatNotificationMode) => {
    if (isUpdating) return;
    if (nextMode === chatNotificationMode) {
      setIsChatModeSheetOpen(false);
      return;
    }

    const prevMode = chatNotificationMode;
    setChatNotificationMode(nextMode);
    setIsUpdating(true);

    try {
      await patchGlobalChatNotificationMode(nextMode);
      const userRes = await getMembers();
      const finalMode = resolveGlobalChatMode(userRes.data);
      setChatNotificationMode(finalMode);
      setUserInfo(userRes.data);
      mixpanelTrack.chatPushToggled(
        finalMode !== "OFF",
        "Notification Settings Page",
      );
      setIsChatModeSheetOpen(false);
    } catch (error) {
      console.error("채팅 알림 설정 변경 실패:", error);
      void showAlert("알림 설정 변경에 실패했어요.");
      setChatNotificationMode(prevMode);
    } finally {
      setIsUpdating(false);
    }
  };

  const chatModeStatus: RowStatus = {
    label: getChatNotificationModeMeta(chatNotificationMode).shortLabel,
    tone: chatNotificationMode === "OFF" ? "off" : "on",
  };

  const handleSchoolNoticeClick = () => {
    mixpanelTrack.mypageMenuClicked("알림설정 - 학교 공지 알리미");
    navigate(`${ROUTES.BOARD.DEPT_SETTING}?tab=school`);
  };

  const handleDeptNoticeClick = () => {
    mixpanelTrack.mypageMenuClicked("알림설정 - 학과 공지 알리미");
    navigate(`${ROUTES.BOARD.DEPT_SETTING}?tab=dept`);
  };

  const handleNowBarClick = () => {
    mixpanelTrack.mypageMenuClicked("알림설정 - 실시간 수업 카드");
    if (!isApp) {
      setIsAppOnlyModalOpen(true);
      return;
    }
    navigate(ROUTES.DAILY_BRIEF.ROUTINE_DETAIL("system-timetable-nowbar"));
  };

  const renderTrailing = (status: RowStatus) => (
    <RowTrailing>
      {status && <StatusText $tone={status.tone}>{status.label}</StatusText>}
      <Icon name="chevron-right" size={20} color="var(--gray-400)" />
    </RowTrailing>
  );

  return (
    <PageWrapper>
      <ContentContainer>
        <OsNotificationPermissionBanner />

        {/* 섹션 1: 학업·캠퍼스 알림 */}
        <TitleContentArea
          title="학업·캠퍼스 알림"
          description="수업, 학사일정과 맞춤 브리핑 푸시 알림을 설정할 수 있어요."
        >
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 수업 시작 전 알림");
                navigate(ROUTES.DAILY_BRIEF.ROUTINE_DETAIL("system-timetable-pre"));
              }}
            >
              <RowContent>
                <RowTitle>수업 시작 전 알림</RowTitle>
                <RowDescription>
                  수업 시작 전 미리 알림을 받을 시간을 설정해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.timetablePre)}
            </SettingRow>

            <Divider margin="0" />

            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 학사일정 알림");
                navigate(ROUTES.DAILY_BRIEF.ROUTINE_DETAIL("system-schedule"));
              }}
            >
              <RowContent>
                <RowTitle>학사일정 알림</RowTitle>
                <RowDescription>
                  오늘의 학교 및 학과 학사일정 브리핑을 설정해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.schedule)}
            </SettingRow>

            <Divider margin="0" />

            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 맞춤 루틴");
                navigate(ROUTES.LABS.ROUTINE);
              }}
            >
              <RowContent>
                <RowTitle>맞춤 루틴·오늘의 브리핑</RowTitle>
                <RowDescription>
                  당일 강의 브리핑과 캠퍼스 맞춤 알림 루틴을 관리해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.routineAndBrief)}
            </SettingRow>
          </Box>
        </TitleContentArea>

        {/* 섹션 2: 앱 기기 알림 */}
        <TitleContentArea
          title="앱 기기 알림"
          description="INTIP 앱이 이 기기에서 직접 동작하는 알림이에요. 기기마다 따로 설정돼요."
        >
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <SettingRow onClick={handleNowBarClick}>
              <RowContent>
                <RowTitleRow>
                  <RowTitle>실시간 수업 카드</RowTitle>
                  <NativeBadge>앱 전용</NativeBadge>
                </RowTitleRow>
                <RowDescription>
                  잠금화면과 상단 바에 다음 수업·강의실을 띄워요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.timetableNowBar)}
            </SettingRow>

            <Divider margin="0" />

            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 스마트 감시 관리");
                navigate(buildSmartWatchUrl());
              }}
            >
              <RowContent>
                <RowTitleRow>
                  <RowTitle>마감·빈자리 알림</RowTitle>
                  <NativeBadge>앱 전용</NativeBadge>
                </RowTitleRow>
                <RowDescription>
                  이러닝 과제·퀴즈·동영상 마감과 도서관 빈자리 알림을 관리해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.deadlineAndWatch)}
            </SettingRow>
          </Box>
        </TitleContentArea>

        {/* 섹션 3: 공지 알리미 */}
        <TitleContentArea
          title="공지 알리미"
          description="새 학교·학과 공지사항과 키워드 알림을 설정할 수 있어요."
        >
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <SettingRow onClick={handleSchoolNoticeClick}>
              <RowContent>
                <RowTitle>학교 공지 알리미</RowTitle>
                <RowDescription>
                  학교 공지 카테고리 및 키워드 새 글 알림을 설정해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.schoolNotice)}
            </SettingRow>

            <Divider margin="0" />

            <SettingRow onClick={handleDeptNoticeClick}>
              <RowContent>
                <RowTitle>학과 공지 알리미</RowTitle>
                <RowDescription>
                  구독 중인 학과 및 키워드 새 글 알림을 설정해요.
                </RowDescription>
              </RowContent>
              {renderTrailing(statuses.deptNotice)}
            </SettingRow>
          </Box>
        </TitleContentArea>

        {/* 섹션 4: 채팅 */}
        <TitleContentArea
          title="채팅"
          description="채팅 푸시 알림을 설정할 수 있어요."
        >
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <SettingRow
              onClick={() => {
                if (!isUpdating) setIsChatModeSheetOpen(true);
              }}
              style={{
                opacity: isUpdating ? 0.6 : 1,
                pointerEvents: isUpdating ? "none" : "auto",
              }}
            >
              <RowContent>
                <RowTitle>채팅 알림</RowTitle>
                <RowDescription>
                  일반 알림, 무음 알림, 받지 않기 중에서 선택할 수 있어요.
                </RowDescription>
              </RowContent>
              {renderTrailing(chatModeStatus)}
            </SettingRow>
          </Box>
        </TitleContentArea>

        <DiagnosticLink
          type="button"
          onClick={() => {
            mixpanelTrack.mypageMenuClicked("알림설정 - 알림 수신 진단");
            navigate(ROUTES.MYPAGE.FCM);
          }}
        >
          알림이 안 오나요? 수신 상태 확인
        </DiagnosticLink>
      </ContentContainer>

      <ChatNotificationModeSheet
        open={isChatModeSheetOpen}
        onOpenChange={setIsChatModeSheetOpen}
        title="채팅 알림 설정"
        value={chatNotificationMode}
        onSelect={handleChatModeSelect}
        disabled={isUpdating}
      />

      <Modal
        isOpen={isAppOnlyModalOpen}
        onClose={() => setIsAppOnlyModalOpen(false)}
        title="INTIP 앱에서 이용할 수 있어요"
        description="실시간 수업 카드는 INTIP 모바일 앱이 설치된 기기에서 동작해요."
        secondaryButton={{
          text: "닫기",
          onClick: () => setIsAppOnlyModalOpen(false),
        }}
        primaryButton={{
          text: "앱 열기",
          onClick: () => {
            openIntipAppOrStore(
              ROUTES.DAILY_BRIEF.ROUTINE_DETAIL("system-timetable-nowbar"),
            );
            setIsAppOnlyModalOpen(false);
          },
        }}
      />
    </PageWrapper>
  );
}

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  background-color: transparent;
  padding: 0 ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};
  box-sizing: border-box;
`;

const ContentContainer = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 24px;

  @media ${DESKTOP_MEDIA} {
    width: min(100%, ${DESKTOP_READING_WIDTH});
    margin: 0 auto;
  }
`;

const SettingRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px;
  width: 100%;
  box-sizing: border-box;
  cursor: pointer;
  background-color: var(--bg-base);
  transition: background-color 0.2s ease;

  &:active {
    background-color: var(--bg-subtle);
  }
`;

const RowContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
  padding-right: 12px;
`;

const RowTrailing = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`;

const StatusText = styled.span<{ $tone: RowStatusTone }>`
  font-size: 13px;
  font-weight: ${({ $tone }) => ($tone === "off" ? 500 : 600)};
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  color: ${({ $tone }) => {
    if ($tone === "on") return "var(--text-brand)";
    if ($tone === "warn") return "var(--text-warn)";
    return "var(--text-tertiary)";
  }};
`;

const RowTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const NativeBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  background-color: var(--bg-muted);
  color: var(--text-secondary);
`;

const RowTitle = styled.div`
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: keep-all;
`;

const RowDescription = styled.div`
  font-size: 13px;
  color: var(--text-tertiary);
  line-height: 1.4;
  word-break: keep-all;
`;

const DiagnosticLink = styled.button`
  align-self: center;
  background: transparent;
  border: none;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
`;
