import styled from "styled-components";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { getMembers, patchChatPushSetting } from "@/apis/members";
import { ROUTES } from "@/constants/routes";
import { mixpanelTrack, trackPageView } from "@/utils/mixpanel";
import { buildSmartWatchUrl } from "@/utils/watchJobs";
import Box from "@/components/common/Box";
import TitleContentArea from "@/components/desktop/common/TitleContentArea";
import Divider from "@/components/common/Divider";
import Switch from "@/components/common/Switch";
import Icon from "@/components/common/Icon";
import OsNotificationPermissionBanner from "@/components/mobile/reminders/OsNotificationPermissionBanner";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA, DESKTOP_READING_WIDTH } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";

export default function MobileNotificationSettingsPage() {
  const navigate = useNavigate();
  const { userInfo, setUserInfo } = useUserStore();
  const [isUpdating, setIsUpdating] = useState(false);
  const [chatPushEnabled, setChatPushEnabled] = useState(!!userInfo.chatPushEnabled);

  useEffect(() => {
    setChatPushEnabled(!!userInfo.chatPushEnabled);
  }, [userInfo.chatPushEnabled]);

  useHeader({
    title: "알림 설정",
    subHeader: null,
    hasback: true,
  });

  useEffect(() => {
    trackPageView("알림 설정");

    const fetchUserInfo = async () => {
      try {
        const res = await getMembers();
        setUserInfo(res.data);
      } catch (err) {
        console.error("사용자 정보 로드 실패:", err);
      }
    };
    fetchUserInfo();
  }, [setUserInfo]);

  const handleChatToggle = async () => {
    if (isUpdating) return;

    const targetStatus = !chatPushEnabled;
    setChatPushEnabled(targetStatus);
    setIsUpdating(true);

    try {
      await patchChatPushSetting();
      const userRes = await getMembers();
      const finalStatus = !!userRes.data.chatPushEnabled;
      setChatPushEnabled(finalStatus);
      setUserInfo(userRes.data);
      mixpanelTrack.chatPushToggled(finalStatus, "Notification Settings Page");
    } catch (error) {
      console.error("채팅 알림 설정 변경 실패:", error);
      alert("알림 설정 변경에 실패했습니다.");
      setChatPushEnabled(!targetStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSchoolNoticeClick = () => {
    mixpanelTrack.mypageMenuClicked("알림설정 - 학교 공지 알리미");
    navigate(`${ROUTES.BOARD.DEPT_SETTING}?tab=school`);
  };

  const handleDeptNoticeClick = () => {
    mixpanelTrack.mypageMenuClicked("알림설정 - 학과 공지 알리미");
    navigate(`${ROUTES.BOARD.DEPT_SETTING}?tab=dept`);
  };

  return (
    <PageWrapper>
      <ContentContainer>
        <OsNotificationPermissionBanner />

        {/* 섹션 1: 학업·캠퍼스 알림 */}
        <TitleContentArea
          title="학업·캠퍼스 알림"
          description="수업, 학사일정, 이러닝·도서관 마감 알림을 설정할 수 있어요."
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
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
            </SettingRow>

            <Divider margin="0" />

            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 실시간 수업 카드");
                navigate(ROUTES.DAILY_BRIEF.ROUTINE_DETAIL("system-timetable-nowbar"));
              }}
            >
              <RowContent>
                <RowTitle>실시간 수업 카드</RowTitle>
                <RowDescription>
                  잠금화면과 상단 바에 다음 수업·강의실을 띄워요.
                </RowDescription>
              </RowContent>
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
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
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
            </SettingRow>

            <Divider margin="0" />

            <SettingRow
              onClick={() => {
                mixpanelTrack.mypageMenuClicked("알림설정 - 스마트 감시 관리");
                navigate(buildSmartWatchUrl());
              }}
            >
              <RowContent>
                <RowTitle>이러닝·도서관 마감·빈자리 알림</RowTitle>
                <RowDescription>
                  과제·퀴즈·동영상 마감과 스터디룸·열람실 빈자리 알림을 관리해요.
                </RowDescription>
              </RowContent>
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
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
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
            </SettingRow>
          </Box>
        </TitleContentArea>

        {/* 섹션 2: 공지 알리미 */}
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
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
            </SettingRow>

            <Divider margin="0" />

            <SettingRow onClick={handleDeptNoticeClick}>
              <RowContent>
                <RowTitle>학과 공지 알리미</RowTitle>
                <RowDescription>
                  구독 중인 학과 및 키워드 새 글 알림을 설정해요.
                </RowDescription>
              </RowContent>
              <Icon name="chevron-right" size={20} color="var(--gray-400)" />
            </SettingRow>
          </Box>
        </TitleContentArea>

        {/* 섹션 3: 소통 */}
        <TitleContentArea
          title="소통"
          description="채팅 푸시 알림을 설정할 수 있어요."
        >
          <Box style={{ padding: 0, overflow: "hidden" }}>
            <SettingRow
              onClick={handleChatToggle}
              style={{
                opacity: isUpdating ? 0.6 : 1,
                pointerEvents: isUpdating ? "none" : "auto",
              }}
            >
              <RowContent>
                <RowTitle>채팅 알림</RowTitle>
                <RowDescription>
                  채팅방별 알림 설정은 각 채팅방 안에서 개별 설정할 수 있어요.
                </RowDescription>
              </RowContent>
              <SwitchContainer onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={chatPushEnabled}
                  onCheckedChange={handleChatToggle}
                />
              </SwitchContainer>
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
  padding-right: 16px;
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

const SwitchContainer = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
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
