import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { ROUTES, isMainTabPath } from "@/constants/routes";
import { SUGANG_SIMULATOR_URL } from "@/constants/externalUrls";
import { appBridge, supportsMultiWebView } from "@/utils/appBridgeAdapter";
import { hasCapability } from "@/utils/bridgeCapabilities";


// Layouts
import RootLayout from "@/layout/RootLayout";
import MainTabLayout from "@/layout/MainTabLayout";
import FullscreenSubLayout from "@/layout/FullscreenSubLayout";
import SubLayout from "@/layout/SubLayout";
import RouteErrorBoundary from "@/components/common/RouteErrorBoundary";

// Critical Path Pages (첫 진입 화면 정적 임포트 유지)
import MobileHomePageV2 from "@/pages/mobile/MobileHomePageV2";
import MobileLoginPage from "@/pages/mobile/MobileLoginPage";
import { TAB_COMPONENTS } from "@/utils/tabImporters";

const MobileTimeTablePage = TAB_COMPONENTS.timetable;
const MobileBusPage = TAB_COMPONENTS.bus;
const MobileChatListPage = TAB_COMPONENTS.chat;
const MobileMyPage = TAB_COMPONENTS.mypage;
const MobileSavePage = TAB_COMPONENTS.save;

// Lazy-loaded Sub Pages
const OnboardingPage = lazyWithRetry(() => import("@/pages/mobile/OnboardingPage"));
const AppDownloadPage = lazyWithRetry(() => import("@/pages/mobile/AppDownloadPage"));
const AgentSsoBridgePage = lazyWithRetry(() => import("@/pages/auth/AgentSsoBridgePage"));
const AiPage = lazyWithRetry(() => import("@/pages/desktop/AiPage"));
const AiBrandPage = lazyWithRetry(() => import("@/pages/mobile/Ai/AiBrandPage"));
const MobileWritePage = lazyWithRetry(() => import("@/pages/mobile/MobileWritePage"));
const AlarmSettingPage = lazyWithRetry(() => import("@/pages/mobile/AlarmSettingPage"));
const MobileMenuPage = lazyWithRetry(() => import("@/pages/mobile/MobileMenuPage"));
const MobileCalendarPage = lazyWithRetry(() => import("@/pages/mobile/MobileCalendarPage"));
const MobileCampusPage = lazyWithRetry(() => import("@/pages/mobile/MobileCampusPage"));
const MobileUtilPage = lazyWithRetry(() => import("@/pages/mobile/MobileUtilPage"));
const MobileCouncilPage = lazyWithRetry(() => import("@/pages/mobile/MobileCouncilPage"));
const MobileClubPage = lazyWithRetry(() => import("@/pages/mobile/MobileClubPage"));
const MobileClubRecruitDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobileClubRecruitDetailPage"));
const MobilePostDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobilePostDetailPage"));
const MobileCouncilNoticeDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobileCouncilNoticeDetailPage"));
const MobilePetitionDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobilePetitionDetailPage"));
const MobileProfilePage = lazyWithRetry(() => import("@/pages/mobile/MobileProfilePage"));
const MobileMyPagePost = lazyWithRetry(() => import("@/pages/mobile/MobileMyPagePost"));
const MobileSettingsPage = lazyWithRetry(() => import("@/pages/mobile/MyPage/MobileSettingsPage"));
const MobileMyPageLike = lazyWithRetry(() => import("@/pages/mobile/MobileMyPageLike"));
const MobileMyPageComment = lazyWithRetry(() => import("@/pages/mobile/MobileMyPageComment"));
const MobileDeletePage = lazyWithRetry(() => import("@/pages/mobile/MobileDelete"));
const MobileFcmStatusPage = lazyWithRetry(() => import("@/pages/mobile/MobileFcmStatusPage"));

const MobileBusInfoPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusInfoPage"));
const MobileBusDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusDetailPage"));
const MobileBusStopPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusStopPage"));
const MobileBusMapPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusMapPage"));
const MobileBusShuttleHelloBusPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusShuttleHelloBusPage"));
const MobileBusShuttleRouteInfoPage = lazyWithRetry(() => import("@/pages/mobile/MobileBus/MobileBusShuttleRouteInfoPage"));
const MobileUnidormPage = lazyWithRetry(() => import("@/pages/mobile/MobileUnidormPage"));
const MobileAdminPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminPage"));
const MobileAdminStatsDashboardPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminStatsDashboardPage"));
const MobileAdminUserStatisticsPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminUserStatisticsPage"));
const MobileAdminApiStatisticsPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminApiStatisticsPage"));
const MobileAdminFeatureFlagsPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminFeatureFlagsPage"));
const MobileAdminBusPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminBusPage"));
const MobileAdminSearchPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminSearchPage"));

const MobileSchoolNoticePage = lazyWithRetry(() => import("@/pages/mobile/MobileSchoolNoticePage"));
const MobileSchoolNoticeDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobileSchoolNoticeDetailPage"));
const MobileDeptNoticePage = lazyWithRetry(() => import("@/pages/mobile/MobileDeptNoticePage"));
const MobileTipsPage = lazyWithRetry(() => import("@/pages/mobile/MobileTipsPage"));
const MobileTipsCategoryPage = lazyWithRetry(() => import("@/pages/mobile/MobileTipsCategoryPage"));
const MobileAlertPage = lazyWithRetry(() => import("@/pages/mobile/MobileAlertPage"));
const MobileTimeTableEditPage = lazyWithRetry(() => import("@/pages/mobile/MobileTimeTableEditPage"));
const MobileFriendListPage = lazyWithRetry(() => import("@/pages/mobile/MobileFriendListPage"));
const AgentPage = lazyWithRetry(() => import("@/pages/AgentPage"));
const MobileFriendQrPage = lazyWithRetry(() => import("@/pages/mobile/MobileFriendQrPage"));
const MobileFriendInvitePage = lazyWithRetry(() => import("@/pages/mobile/MobileFriendInvitePage"));
const MobileTimeTableComparePage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimeTableComparePage"));
const MobileTimeTableVisibilityPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimeTableVisibilityPage"));
const MobileCourseAddPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileCourseAddPage"));
const MobileSugangSimulatorPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileSugangSimulatorPage"));
const MobileCourseFilterPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileCourseFilterPage"));
const MobileTimetableWizardPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimetableWizardPage"));
const MobileTimetableGroupWizardPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimetableGroupWizardPage"));
const MobileTimetableImageImportPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimetableImageImportPage"));
const MobileTimetableImportHubPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimetableImportHubPage"));
const MobilePortalTimetableImportPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobilePortalTimetableImportPage"));
const MobileTimeTableListPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileTimeTableListPage"));
const MobileGradeCalculatorPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileGradeCalculatorPage"));
const MobileSyllabusPage = lazyWithRetry(() => import("@/pages/mobile/timetable/MobileSyllabusPage"));
const MobileCourseReviewListPage = lazyWithRetry(() => import("@/pages/mobile/courseReview/MobileCourseReviewListPage"));
const MobileCourseReviewWritePage = lazyWithRetry(() => import("@/pages/mobile/courseReview/MobileCourseReviewWritePage"));
const MobileCourseReviewSearchPage = lazyWithRetry(() => import("@/pages/mobile/courseReview/MobileCourseReviewSearchPage"));
const MobilePhoneBookPage = lazyWithRetry(() => import("@/pages/mobile/phonebook/MobilePhoneBookPage"));
const MobilePhoneBookDetailPage = lazyWithRetry(() => import("@/pages/mobile/phonebook/MobilePhoneBookDetailPage"));
const MobilePhoneBookSearchPage = lazyWithRetry(() => import("@/pages/mobile/phonebook/MobilePhoneBookSearchPage"));
const MobileAdminNotificationPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminNotificationPage"));
const MobileSuggestionWritePage = lazyWithRetry(() => import("@/pages/mobile/Suggestion/MobileSuggestionWritePage"));
const MobileSuggestionListPage = lazyWithRetry(() => import("@/pages/mobile/Suggestion/MobileSuggestionListPage"));
const MobileSuggestionDetailPage = lazyWithRetry(() => import("@/pages/mobile/Suggestion/MobileSuggestionDetailPage"));
const MobileAdminSuggestionPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminSuggestionPage"));
const MobileAdminChatPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminChatPage"));
const MoreAppsPage = lazyWithRetry(() => import("@/pages/mobile/MoreApps/MoreAppsPage"));
const LabsPage = lazyWithRetry(() => import("@/pages/mobile/Labs/LabsPage"));
const LabsRoutinePage = lazyWithRetry(() => import("@/pages/mobile/Labs/LabsRoutinePage"));
const BasicInfoPage = lazyWithRetry(() => import("@/pages/mobile/Labs/BasicInfoPage"));
const PortalTimetableLabPage = lazyWithRetry(() => import("@/pages/mobile/Labs/PortalTimetableLabPage"));
const PortalDormitoryLabPage = lazyWithRetry(() => import("@/pages/mobile/Labs/PortalDormitoryLabPage"));
const MobileDormitoryCardPage = lazyWithRetry(() => import("@/pages/mobile/dormitory/MobileDormitoryCardPage"));
const Festival2026Page = lazyWithRetry(() => import("@/pages/mobile/Festival2026Page"));
const Festival2026DetailPage = lazyWithRetry(() => import("@/pages/mobile/Festival2026DetailPage"));
const ChattingPage = lazyWithRetry(() => import("@/pages/mobile/ChattingPage"));
const CreatePersonalChatPage = lazyWithRetry(() => import("@/pages/mobile/CreatePersonalChatPage"));
const InviteChatMembersPage = lazyWithRetry(() => import("@/pages/mobile/InviteChatMembersPage"));
const MobileNotificationSettingsPage = lazyWithRetry(() => import("@/pages/mobile/MobileNotificationSettingsPage"));
const MobileDailyBriefSettingPage = lazyWithRetry(() => import("@/pages/mobile/MobileDailyBriefSettingPage"));
const MobileDailyBriefPage = lazyWithRetry(() => import("@/pages/mobile/MobileDailyBriefPage"));
const MobileSmartWatchManagementPage = lazyWithRetry(() => import("@/pages/mobile/MobileSmartWatchManagementPage"));
const MobilePortalAccountPage = lazyWithRetry(() => import("@/pages/mobile/MyPage/MobilePortalAccountPage"));
const MobileLibraryHubPage = lazyWithRetry(() => import("@/pages/mobile/MobileLibraryHubPage"));
const MobileLmsHubPage = lazyWithRetry(() => import("@/pages/mobile/MobileLmsHubPage"));
const MobileRoutineDetailPage = lazyWithRetry(() => import("@/pages/mobile/MobileRoutineDetailPage"));
const MobileUnifiedSearchPage = lazyWithRetry(() => import("@/pages/mobile/search/MobileUnifiedSearchPage"));
const SchedulePollCreatePage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollCreatePage"));
const SchedulePollInvitePage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollInvitePage"));
const SchedulePollInputPage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollInputPage"));
const SchedulePollStatusPage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollStatusPage"));
const SchedulePollResultPage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollResultPage"));
const SchedulePollJoinPage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollJoinPage"));
const SchedulePollListPage = lazyWithRetry(() => import("@/pages/mobile/schedulePoll/SchedulePollListPage"));
const MobileAdminCampusMapPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminCampusMapPage"));
const MobileAdminDataVerifyPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminDataVerifyPage"));
const MobileAdminCommunityBotPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminCommunityBotPage"));
const MobileAdminBoardPage = lazyWithRetry(() => import("@/pages/mobile/Admin/MobileAdminBoardPage"));

export const router = createBrowserRouter([
  {
    path: ROUTES.ROOT,
    errorElement: <RouteErrorBoundary />,
    element: <RootLayout />, // 최상위 슬라이드 제어
    children: [
      // ----------------------------------------------------------------
      // 1. 메인 탭 (MainTabLayout) - 페이드 전환, 하단 탭바 노출
      // ----------------------------------------------------------------
      {
        element: <MainTabLayout showNav={true} showHeader={true} />,
        children: [
          { path: "", element: <MobileHomePageV2 /> },
          { path: ROUTES.HOME, element: <MobileHomePageV2 /> },
          { path: ROUTES.HOME_V2, element: <Navigate to={ROUTES.HOME} replace /> },
          { path: ROUTES.BUS.ROOT, element: <MobileBusPage /> },
          { path: ROUTES.CHAT.LIST, element: <MobileChatListPage /> },
          { path: ROUTES.SAVE, element: <MobileSavePage /> },
          { path: ROUTES.MYPAGE.ROOT, element: <MobileMyPage /> },
          { path: ROUTES.TIMETABLE.ROOT, element: <MobileTimeTablePage /> },
        ],
      },

      // ---------------------------------------
      // /m 전용 경로 추가
      // ---------------------------------------
      {
        path: ROUTES.MOBILE_ROOT, // "/m"
        element: <MainTabLayout showNav={true} showHeader={true} />,
        children: [
          { path: "", element: <MobileHomePageV2 /> },
          { path: "home", element: <MobileHomePageV2 /> },
          { path: "bus", element: <MobileBusPage /> },
          { path: "chat/list", element: <MobileChatListPage /> },
          { path: "save", element: <MobileSavePage /> },
          { path: "mypage", element: <MobileMyPage /> },
          { path: "timetable", element: <MobileTimeTablePage /> },
        ],
      },

      // ----------------------------------------------------------------
      // 2. 서브 페이지 (SubLayout) - RootLayout에 의해 슬라이드, 하단 탭바 숨김
      // ----------------------------------------------------------------
      {
        element: (
          <SubLayout
            showNav={false}
            backgroundColor="var(--bg-base)"
            maxWidth="reading"
          />
        ),
        children: [
          // 채팅
          { path: "/chat/:roomId", element: <ChattingPage /> },
          { path: "/chat/:roomId/invite", element: <InviteChatMembersPage /> },
          { path: ROUTES.CHAT.CREATE_PERSONAL, element: <CreatePersonalChatPage /> },
        ],
      },
      // ----------------------------------------------------------------
      // 2-1. Wave 1 반응형 프리셋 적용 서브 페이지 (narrow / reading / wide)
      // ----------------------------------------------------------------
      {
        element: (
          <SubLayout
            showNav={false}
            backgroundColor="transparent"
            maxWidth="narrow"
          />
        ),
        children: [
          { path: ROUTES.LOGIN, element: <MobileLoginPage /> },
          // 온보딩 및 앱 다운로드 / 인증 (narrow 640px)
          { path: ROUTES.ONBOARDING, element: <OnboardingPage /> },
          { path: ROUTES.APP_DOWNLOAD, element: <AppDownloadPage /> },
          { path: "/auth/agent-bridge", element: <AgentSsoBridgePage /> },
          // 친구 QR·초대 / 시간표 공개 설정 / 학과 알림 설정 (narrow 640px)
          { path: ROUTES.FRIEND.QR, element: <MobileFriendQrPage /> },
          {
            path: ROUTES.FRIEND.INVITE_PATTERN,
            element: <MobileFriendInvitePage />,
          },
          { path: ROUTES.TIMETABLE.VISIBILITY, element: <MobileTimeTableVisibilityPage /> },
          {
            path: ROUTES.BOARD.DEPT_SETTING,
            element: <AlarmSettingPage />,
          },
          // 마이페이지 설정·계정·폼 (narrow 640px)
          { path: ROUTES.MYPAGE.SETTINGS, element: <MobileSettingsPage /> },
          { path: ROUTES.MYPAGE.PROFILE, element: <MobileProfilePage /> },
          { path: ROUTES.MYPAGE.DELETE, element: <MobileDeletePage /> },
          { path: ROUTES.MYPAGE.FCM, element: <MobileFcmStatusPage /> },
          { path: ROUTES.MYPAGE.PORTAL_ACCOUNT, element: <MobilePortalAccountPage /> },
          { path: ROUTES.MYPAGE.NOTIFICATION, element: <MobileNotificationSettingsPage /> },
          { path: ROUTES.MYPAGE.DAILY_BRIEF, element: <MobileDailyBriefSettingPage /> },
          { path: ROUTES.MYPAGE.SMART_WATCH, element: <MobileSmartWatchManagementPage /> },
          { path: ROUTES.MYPAGE.SUGGESTION_WRITE, element: <MobileSuggestionWritePage /> },
        ],
      },
      {
        element: (
          <SubLayout
            showNav={false}
            backgroundColor="transparent"
            maxWidth="reading"
          />
        ),
        children: [
          { path: ROUTES.UNIFIED_SEARCH, element: <MobileUnifiedSearchPage /> },
          { path: "/m/search", element: <MobileUnifiedSearchPage /> },
          { path: ROUTES.BOARD.ALERT, element: <MobileAlertPage /> },
          {
            path: ROUTES.BOARD.TIPS,
            children: [
              { index: true, element: <MobileTipsPage /> },
              {
                path: "category/:category",
                element: <MobileTipsCategoryPage />,
              },
              { path: ":id", element: <MobilePostDetailPage /> },
            ],
          },
          { path: ROUTES.BOARD.TIPS_WRITE, element: <MobileWritePage /> },
          {
            path: `${ROUTES.BOARD.TIPS_WRITE}/:id`,
            element: <MobileWritePage />,
          },
          {
            path: ROUTES.BOARD.NOTICE,
            children: [
              { index: true, element: <MobileSchoolNoticePage /> },
              { path: ":id", element: <MobileSchoolNoticeDetailPage /> },
            ],
          },
          {
            path: ROUTES.BOARD.DEPT_NOTICE,
            element: <MobileDeptNoticePage />,
          },
          { path: ROUTES.DETAIL.POST, element: <MobilePostDetailPage /> },
          // 강의평 (상세/작성 reading 840px, 메인 둘러보기/검색은 wide 1120px)
          { path: ROUTES.COURSE.REVIEW_PATTERN, element: <MobileCourseReviewListPage /> },
          { path: ROUTES.COURSE.REVIEW_WRITE_PATTERN, element: <MobileCourseReviewWritePage /> },
          // 친구 목록 (reading 840px)
          { path: ROUTES.FRIEND.LIST, element: <MobileFriendListPage /> },
          // 시간 맞추기(일정 조율) (reading 840px)
          { path: ROUTES.SCHEDULE_POLL.LIST, element: <SchedulePollListPage /> },
          { path: ROUTES.SCHEDULE_POLL.NEW, element: <SchedulePollCreatePage /> },
          {
            path: ROUTES.SCHEDULE_POLL.JOIN_PATTERN,
            element: <SchedulePollJoinPage />,
          },
          {
            path: ROUTES.SCHEDULE_POLL.INVITE_PATTERN,
            element: <SchedulePollInvitePage />,
          },
          {
            path: ROUTES.SCHEDULE_POLL.INPUT_PATTERN,
            element: <SchedulePollInputPage />,
          },
          {
            path: ROUTES.SCHEDULE_POLL.STATUS_PATTERN,
            element: <SchedulePollStatusPage />,
          },
          {
            path: ROUTES.SCHEDULE_POLL.RESULT_PATTERN,
            element: <SchedulePollResultPage />,
          },
          // 버스 상세 (reading 840px)
          { path: ROUTES.BUS.INFO, element: <MobileBusInfoPage /> },
          { path: ROUTES.BUS.DETAIL, element: <MobileBusDetailPage /> },
          { path: ROUTES.BUS.STOP_INFO, element: <MobileBusStopPage /> },
          {
            path: ROUTES.BUS.SHUTTLE_HELLO,
            element: <MobileBusShuttleHelloBusPage />,
          },
          {
            path: ROUTES.BUS.SHUTTLE_ROUTE,
            element: <MobileBusShuttleRouteInfoPage />,
          },
          // 시간표 보조 플로우 (reading 840px)
          { path: ROUTES.TIMETABLE.FILTER, element: <MobileCourseFilterPage /> },
          { path: ROUTES.TIMETABLE.WIZARD, element: <MobileTimetableWizardPage /> },
          {
            path: ROUTES.TIMETABLE.WIZARD_GROUP,
            element: <MobileTimetableGroupWizardPage />,
          },
          {
            path: ROUTES.TIMETABLE.IMPORT_HUB,
            element: <MobileTimetableImportHubPage />,
          },
          {
            path: ROUTES.TIMETABLE.PORTAL_IMPORT,
            element: <MobilePortalTimetableImportPage />,
          },
          {
            path: ROUTES.TIMETABLE.IMAGE_IMPORT,
            element: <MobileTimetableImageImportPage />,
          },
          { path: ROUTES.TIMETABLE.LIST, element: <MobileTimeTableListPage /> },
          { path: ROUTES.TIMETABLE.SYLLABUS, element: <MobileSyllabusPage /> },
          // 전화번호부 상세 (reading 840px)
          {
            path: ROUTES.PHONEBOOK.DETAIL,
            element: <MobilePhoneBookDetailPage />,
          },
          // 기타 서비스/콘텐츠 (reading 840px)
          { path: ROUTES.MORE_APPS.ROOT, element: <MoreAppsPage /> },
          { path: ROUTES.FESTIVAL2026, element: <Festival2026Page /> },
          { path: ROUTES.FESTIVAL2026_DETAIL, element: <Festival2026DetailPage /> },
          {
            path: ROUTES.LABS.ROOT, // "/labs"
            children: [
              {
                index: true,
                element: <LabsPage />,
              },
              {
                /* 실제 경로: /labs/routine */
                path: "routine",
                element: <LabsRoutinePage />,
              },
              {
                /* 실제 경로: /labs/portal/basic-info */
                path: "portal/basic-info",
                element: <BasicInfoPage />,
              },
              {
                /* 실제 경로: /labs/portal/timetable */
                path: "portal/timetable",
                element: <PortalTimetableLabPage />,
              },
              {
                /* 실제 경로: /labs/portal/dormitory */
                path: "portal/dormitory",
                element: <PortalDormitoryLabPage />,
              },
            ],
          },
          {
            path: ROUTES.AI.ROOT,
            children: [
              { index: true, element: <AiBrandPage /> },
              { path: "image-generation", element: <AiPage /> },
            ],
          },
          { path: ROUTES.UNIDORM, element: <MobileUnidormPage /> },
          // 학생회·편의·동아리 상세·청원 (reading 840px)
          { path: ROUTES.BOARD.UTIL, element: <MobileUtilPage /> },
          { path: ROUTES.BOARD.COUNCIL, element: <MobileCouncilPage /> },
          {
            path: ROUTES.BOARD.CLUB_RECRUIT_DETAIL,
            element: <MobileClubRecruitDetailPage />,
          },
          {
            path: ROUTES.DETAIL.COUNCIL_NOTICE,
            element: <MobileCouncilNoticeDetailPage />,
          },
          {
            path: ROUTES.DETAIL.PETITION,
            element: <MobilePetitionDetailPage />,
          },
          // 마이페이지 목록/상세·루틴 상세 (reading 840px)
          { path: ROUTES.MYPAGE.POSTS, element: <MobileMyPagePost /> },
          { path: ROUTES.MYPAGE.LIKES, element: <MobileMyPageLike /> },
          { path: ROUTES.MYPAGE.COMMENTS, element: <MobileMyPageComment /> },
          { path: ROUTES.MYPAGE.SUGGESTION_LIST, element: <MobileSuggestionListPage /> },
          { path: ROUTES.MYPAGE.SUGGESTION_DETAIL_PATTERN, element: <MobileSuggestionDetailPage /> },
          {
            path: ROUTES.DAILY_BRIEF.ROUTINE_DETAIL_PATTERN,
            element: <MobileRoutineDetailPage />,
          },
        ],
      },
      {
        element: (
          <SubLayout
            showNav={false}
            backgroundColor="transparent"
            maxWidth="wide"
          />
        ),
        children: [
          { path: ROUTES.BOARD.MENU, element: <MobileMenuPage /> },
          { path: ROUTES.BOARD.CALENDAR, element: <MobileCalendarPage /> },
          { path: ROUTES.DAILY_BRIEF.ROOT, element: <MobileDailyBriefPage /> },
          // 학업 핵심 도구 (wide 1120px)
          { path: ROUTES.TIMETABLE.EDIT, element: <MobileTimeTableEditPage /> },
          { path: ROUTES.TIMETABLE.COMPARE, element: <MobileTimeTableComparePage /> },
          { path: ROUTES.TIMETABLE.ADD, element: <MobileCourseAddPage /> },
          { path: ROUTES.TIMETABLE.CALCULATOR, element: <MobileGradeCalculatorPage /> },
          { path: ROUTES.SERVICES.LIBRARY, element: <MobileLibraryHubPage /> },
          { path: ROUTES.SERVICES.LMS, element: <MobileLmsHubPage /> },
          { path: ROUTES.COURSE.HOME, element: <MobileCourseReviewSearchPage /> },
          // 디렉토리/2열 카드 그리드 (wide 1120px)
          { path: ROUTES.PHONEBOOK.ROOT, element: <MobilePhoneBookPage /> },
          { path: ROUTES.PHONEBOOK.SEARCH, element: <MobilePhoneBookSearchPage /> },
          { path: ROUTES.BOARD.CLUB, element: <MobileClubPage /> },
        ],
      },
      {
        element: <SubLayout showNav={false} backgroundColor="transparent" />,
        children: [
          // 관리자 (대시보드/통계/테이블용 기본 1600px 유지)
          { path: ROUTES.ADMIN.ROOT, element: <MobileAdminPage /> },
          {
            path: ROUTES.ADMIN.STATS,
            element: <MobileAdminStatsDashboardPage />,
          },
          {
            path: ROUTES.ADMIN.USER_STAT,
            element: <MobileAdminUserStatisticsPage />,
          },
          {
            path: ROUTES.ADMIN.API_STAT,
            element: <MobileAdminApiStatisticsPage />,
          },
          {
            path: ROUTES.ADMIN.USER_NOTIFICATIION,
            element: <MobileAdminNotificationPage />,
          },
          {
            path: ROUTES.ADMIN.FEATURE_FLAGS,
            element: <MobileAdminFeatureFlagsPage />,
          },
          {
            path: ROUTES.ADMIN.CHAT,
            element: <MobileAdminChatPage />,
          },
          {
            path: ROUTES.ADMIN.BUS,
            element: <MobileAdminBusPage />,
          },
          {
            path: ROUTES.ADMIN.SEARCH,
            element: <MobileAdminSearchPage />,
          },
          {
            path: ROUTES.ADMIN.SUGGESTIONS,
            element: <MobileAdminSuggestionPage />,
          },
          {
            path: ROUTES.ADMIN.SUGGESTION_DETAIL_PATTERN,
            element: <MobileSuggestionDetailPage admin />,
          },
          {
            path: ROUTES.ADMIN.CAMPUS_MAP,
            element: <MobileAdminCampusMapPage />,
          },
          {
            path: ROUTES.ADMIN.DATA_VERIFY,
            element: <MobileAdminDataVerifyPage />,
          },
          {
            path: ROUTES.ADMIN.COMMUNITY_BOTS,
            element: <MobileAdminCommunityBotPage />,
          },
          {
            path: ROUTES.ADMIN.BOARDS,
            element: <MobileAdminBoardPage />,
          },

        ],
      },
      // ----------------------------------------------------------------
      // 3. 서브 페이지 (풀스크린 뷰포트 고정 - 지도 등)
      // ----------------------------------------------------------------
      {
        element: (
          <SubLayout
            showNav={false}
            fillsViewportOnDesktop={true}
            fullBleedDesktop={true}
          />
        ),
        children: [{ path: ROUTES.BOARD.CAMPUS, element: <MobileCampusPage /> }],
      },
      {
        element: <SubLayout showNav={false} fillsViewportOnDesktop={true} />,
        children: [
          { path: ROUTES.BUS.INFO_MAP, element: <MobileBusMapPage /> },
        ],
      },
      {
        element: <FullscreenSubLayout backgroundColor="var(--bg-base)" />,
        children: [
          { path: ROUTES.TIMETABLE.SIMULATOR, element: <MobileSugangSimulatorPage /> },
          { path: "/agent", element: <AgentPage /> },
          { path: "/assistant", element: <AgentPage /> },
          { path: ROUTES.DORMITORY_CARD, element: <MobileDormitoryCardPage /> },
          { path: ROUTES.LABS.PORTAL.DORMITORY_CARD, element: <MobileDormitoryCardPage /> },
        ],
      },
    ],
  },
]);

type NavigateTarget = number | string | { pathname?: string; search?: string; hash?: string } | null;
type NavigateOptions = { replace?: boolean; state?: Record<string, unknown> } | undefined;

function getPathname(to: NavigateTarget): string {
  if (!to) return "";
  if (typeof to === "string") {
    return to.split("?")[0].split("#")[0];
  }
  if (typeof to === "object" && to !== null) {
    return to.pathname || "";
  }
  return "";
}

if (typeof window !== "undefined") {
  const originalNavigate = router.navigate;

  (router as unknown as { navigate: (to: NavigateTarget, opts?: NavigateOptions) => Promise<void> }).navigate = function (to: NavigateTarget, opts?: NavigateOptions) {
    // 1. 숫자가 전달된 경우 (뒤로가기)
    if (typeof to === "number") {
      if (to === -1 && supportsMultiWebView()) {
        // 이 웹뷰 안에 되돌릴 것(모달/SPA 히스토리)이 있으면 웹에서 처리하고,
        // 없을 때만 네이티브가 웹뷰를 pop 한다. appBridgeAdapter 참고.
        appBridge.requestBack();
        return Promise.resolve();
      }
      return (originalNavigate as unknown as (to: NavigateTarget, opts?: NavigateOptions) => Promise<void>).call(router, to, opts);
    }

    const path = getPathname(to);
    const isTabNavigation = opts?.state?.isTabNavigation === true;
    const isHomePath = path === ROUTES.HOME || path === ROUTES.MOBILE_HOME;
    // 이 웹뷰 자신의 최초 부트스트랩 리다이렉트(루트 인덱스 라우트의
    // <Navigate to={ROUTES.HOME} replace />, router.tsx 라우트 테이블 참고).
    const isBootstrapRedirect = window.location.pathname === "/" && isHomePath;

    // 단순 해시(#)나 쿼리(?)만 변경하는 라우팅이거나 빈 이동인지 확인
    const isHashOrSearchOnly =
      to === "" ||
      (typeof to === "string" && (to.startsWith("#") || to.startsWith("?"))) ||
      (typeof to === "object" && to !== null && !to.pathname);
    const isSamePath = window.location.pathname === path;
    const isCurrentInMainTab = isMainTabPath(window.location.pathname);

    // 2. 메인 탭 경로 이동:
    // - 이미 루트/메인 탭 화면에 있는 상태에서 다른 메인 탭으로 이동하거나 쿼리를 변경하는 경우: 웹 내부 SPA 이동 유지
    // - 서브 웹뷰(pushed webview)에서 메인 탭으로 복귀하는 경우에만 네이티브로 위임(collapse stack)
    if (
      supportsMultiWebView() &&
      isMainTabPath(path) &&
      !isCurrentInMainTab &&
      !isTabNavigation &&
      !isBootstrapRedirect &&
      !isSamePath &&
      !isHashOrSearchOnly
    ) {
      appBridge.goHome(path);
      return Promise.resolve();
    }

    // DEV 런타임 가드: 비-메인탭 경로로 location.state를 넘기면 브라우저에서도 바로 드러나게 경고한다.
    // 앱(멀티 웹뷰)에서는 appBridge.navigateTo(URL) 전환 시 state가 유실된다.
    if (
      import.meta.env.DEV &&
      !isMainTabPath(path) &&
      !isTabNavigation &&
      !isHashOrSearchOnly &&
      opts?.state &&
      typeof opts.state === "object"
    ) {
      const nonTabStateKeys = Object.keys(opts.state).filter(
        (key) => key !== "isTabNavigation",
      );
      if (nonTabStateKeys.length > 0) {
        console.error(
          `[MultiWebView Navigation Guard] 비-메인탭 경로("${path}") 이동에 location.state(${nonTabStateKeys.join(", ")})가 전달되었습니다. 앱(멀티 웹뷰)에서는 appBridge.navigateTo(URL) 전환 시 state가 유실되므로 URL 쿼리 파라미터 또는 ID 기반 재조회를 사용하세요.`,
        );
      }
    }

    // 3-0. 신버전 앱에서는 모의 수강신청을 iframe 대신 전용 외부 인앱 웹뷰로 직접 연다.
    // 구버전 앱(capability 미수신)과 일반 브라우저는 기존 /timetable/simulator(iframe)로 폴백한다.
    if (
      supportsMultiWebView() &&
      path === ROUTES.TIMETABLE.SIMULATOR &&
      !opts?.replace &&
      hasCapability("externalInAppWebView")
    ) {
      appBridge.navigateTo(SUGANG_SIMULATOR_URL);
      return Promise.resolve();
    }

    // 3. 신규 멀티 웹뷰 환경이고 메인 탭이 아니며, 탭 이동 옵션도 없는 경우 -> 새 웹뷰 액티비티로 오픈
    if (
      supportsMultiWebView() &&
      !isMainTabPath(path) &&
      !isTabNavigation &&
      !opts?.replace &&
      !isHashOrSearchOnly
    ) {
      const fullPath = typeof to === "string"
        ? to
        : `${to?.pathname || ""}${to?.search || ""}${to?.hash || ""}`;
      appBridge.navigateTo(fullPath);
      return Promise.resolve(); // 현재 웹뷰에서의 SPA 라우팅을 수행하지 않음
    }

    return (originalNavigate as unknown as (to: NavigateTarget, opts?: NavigateOptions) => Promise<void>).call(router, to, opts);
  };
}


