export const ROUTES = {
  ROOT: "/",
  MOBILE_ROOT: "/m",

  LOGIN: "/login",
  ONBOARDING: "/onboarding",
  APP_DOWNLOAD: "/app-download",

  HOME: "/home",
  MOBILE_HOME: "/m/home",
  HOME_V2: "/home/v2",

  // 통합 검색
  UNIFIED_SEARCH: "/search",

  // 횃불이 AI
  AI: {
    ROOT: "/ai",
    IMAGE_GEN: "/ai/image-generation",
  },
  SAVE: "/save",

  FESTIVAL2026: "/festival2026",
  FESTIVAL2026_DETAIL: "/festival2026/detail",

  TIMETABLE: {
    ROOT: "/timetable",
    EDIT: "/timetable/edit",
    COMPARE: "/timetable/compare",
    VISIBILITY: "/timetable/visibility",
    ADD: "/timetable/add",
    SIMULATOR: "/timetable/simulator",
    FILTER: "/timetable/filter",
    LIST: "/timetable/list",
    CALCULATOR: "/timetable/calculator",
    SYLLABUS: "/timetable/syllabus",
    WIZARD: "/timetable/wizard",
    WIZARD_GROUP: "/timetable/wizard-group",
    IMPORT_HUB: "/timetable/import",
    PORTAL_IMPORT: "/timetable/portal-import",
    IMAGE_IMPORT: "/timetable/image-import",
  },

  // 교과목 및 강의평
  COURSE: {
    HOME: "/course/reviews",
    REVIEW: (courseId: string | number) => `/course/${courseId}/reviews`,
    REVIEW_PATTERN: "/course/:courseId/reviews",
    REVIEW_WRITE: (courseId: string | number) => `/course/${courseId}/reviews/write`,
    REVIEW_WRITE_PATTERN: "/course/:courseId/reviews/write",
  },

  // 친구
  FRIEND: {
    LIST: "/friend/list",
    QR: "/friend/qr",
    // 초대 링크. functions/_middleware.ts 의 OG 태그 주입 경로와 맞춰져 있다.
    INVITE: (code: string) => `/friend/invite/${code}`,
    INVITE_PATTERN: "/friend/invite/:code",
  },

  // 시간 맞추기(일정 조율)
  SCHEDULE_POLL: {
    LIST: "/schedule-polls",
    NEW: "/schedule-polls/new",
    // 참여 링크. 앱 딥링크·functions/_middleware.ts 의 OG 태그 주입 경로와 맞춰져 있다.
    JOIN: (token: string) => `/schedule-polls/join/${token}`,
    JOIN_PATTERN: "/schedule-polls/join/:token",
    STATUS: (pollId: string | number) => `/schedule-polls/${pollId}`,
    STATUS_PATTERN: "/schedule-polls/:pollId",
    INVITE: (pollId: string | number) => `/schedule-polls/${pollId}/invite`,
    INVITE_PATTERN: "/schedule-polls/:pollId/invite",
    INPUT: (pollId: string | number) => `/schedule-polls/${pollId}/input`,
    INPUT_PATTERN: "/schedule-polls/:pollId/input",
    RESULT: (pollId: string | number) => `/schedule-polls/${pollId}/result`,
    RESULT_PATTERN: "/schedule-polls/:pollId/result",
  },

  //전화번호부
  PHONEBOOK: {
    ROOT: "/phonebook",
    SEARCH: "/phonebook/search",
    DETAIL: "/phonebook/detail",
  },

  //앱센터의 다른 앱
  MORE_APPS: {
    ROOT: "/more-apps",
  },

  //실험실
  LABS: {
    ROOT: "/labs",
    ROUTINE: "/labs/routine",
    PORTAL: {
      BASIC_INFO: "/labs/portal/basic-info",
      TIMETABLE: "/labs/portal/timetable",
      DORMITORY: "/labs/portal/dormitory",
      DORMITORY_CARD: "/labs/portal/dormitory/card",
    },
  },

  // 스마트 캠퍼스 서비스 허브 (도서관, LMS 등)
  SERVICES: {
    ROOT: "/services",
    LIBRARY: "/services/library",
    LMS: "/services/lms",
  },

  // 마이페이지
  MYPAGE: {
    ROOT: "/mypage",
    SETTINGS: "/mypage/settings",
    PROFILE: "/mypage/profile",
    POSTS: "/mypage/post",
    LIKES: "/mypage/like",
    COMMENTS: "/mypage/comment",
    DELETE: "/mypage/delete",
    FCM: "/mypage/fcm",
    NOTIFICATION: "/mypage/notification",
    PORTAL_ACCOUNT: "/mypage/portal",
    DAILY_BRIEF: "/mypage/notification/daily-brief",
    SMART_WATCH: "/mypage/notification/smart-watch",
    // 의견 보내기(건의사항)
    SUGGESTION_LIST: "/mypage/suggestion",
    SUGGESTION_WRITE: "/mypage/suggestion/write",
    SUGGESTION_DETAIL: (id: number | string) => `/mypage/suggestion/${id}`,
    SUGGESTION_DETAIL_PATTERN: "/mypage/suggestion/:id",
  },

  // 게시판 및 기능
  BOARD: {
    ALERT: "/home/alert",
    TIPS: "/home/tips",
    TIPS_CATEGORY: (category: string) => `/home/tips/category/${category}`,
    TIPS_DETAIL: (id: string | number) => `/home/tips/${id}`,
    TIPS_WRITE: "/home/tips/write",
    TIPS_EDIT: (id: string | number) => `/home/tips/write/${id}`,
    NOTICE: "/home/notice",
    NOTICE_DETAIL: (id: string | number) => `/home/notice/${id}`,
    DEPT_NOTICE: "/home/deptnotice",
    DEPT_NOTICE_DETAIL: (dept: string | number) =>
      `/home/deptnotice?dept=${dept}`,
    DEPT_SETTING: "/home/deptnotice/setting",
    MENU: "/home/menu",
    CALENDAR: "/home/calendar",
    CAMPUS: "/home/campus",
    UTIL: "/home/util",
    COUNCIL: "/home/council",
    CLUB: "/home/club",
    CLUB_RECRUIT_DETAIL: "/home/recruitdetail",
  },

  // 상세 페이지
  DETAIL: {
    POST: "/postdetail",
    COUNCIL_NOTICE: "/councilnoticedetail",
    PETITION: "/petitiondetail",
  },

  // 버스
  BUS: {
    ROOT: "/bus",
    INFO: "/bus/info",
    INFO_MAP: "/bus/info/map",
    DETAIL: "/bus/info/detail",
    STOP_INFO: "/bus/stopinfo",
    SHUTTLE_HELLO: "/bus/shuttle/hellobus",
    SHUTTLE_ROUTE: "/bus/shuttle",
  },

  // 데일리 브리프
  DAILY_BRIEF: {
    ROOT: "/daily-brief",
    SETTING: "/mypage/notification/daily-brief",
    ROUTINE_DETAIL: (id: string | number) => `/daily-brief/routine/${id}`,
    ROUTINE_DETAIL_PATTERN: "/daily-brief/routine/:id",
  },

  // 채팅
  CHAT: {
    ROOT: "/chat",
    LIST: "/chat/list",
    CREATE_PERSONAL: "/chat/create/personal",
  },

  // 기타
  UNIDORM: "/unidorm",
  DORMITORY_CARD: "/dormitory/card",

  // 관리자
  ADMIN: {
    ROOT: "/admin",
    STATS: "/admin/stats",
    USER_STAT: "/admin/userstatistics",
    API_STAT: "/admin/apistatistics",
    USER_NOTIFICATIION: "/admin/usernotification",
    FEATURE_FLAGS: "/admin/feature-flags",
    CHAT: "/admin/chat",
    BUS: "/admin/bus",
    SEARCH: "/admin/search",
    SUGGESTIONS: "/admin/suggestions",
    SUGGESTION_DETAIL: (id: number | string) => `/admin/suggestions/${id}`,
    SUGGESTION_DETAIL_PATTERN: "/admin/suggestions/:id",
    CAMPUS_MAP: "/admin/campus-map",
    DATA_VERIFY: "/admin/data-verify",
    COMMUNITY_BOTS: "/admin/community-bots",
    BOARDS: "/admin/boards",
  },

} as const;

export const MAIN_TAB_PATHS = new Set([
  "/",
  "/home",
  "/bus",
  "/chat/list",
  "/save",
  "/mypage",
  "/timetable",
  "/m",
  "/m/home",
  "/m/bus",
  "/m/chat/list",
  "/m/save",
  "/m/mypage",
  "/m/timetable",
]);

export function isMainTabPath(path: string): boolean {
  if (!path) return false;
  const cleanPath = path.split("?")[0].split("#")[0];
  return MAIN_TAB_PATHS.has(cleanPath);
}

