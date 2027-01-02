import type { FontelloIconName } from "@/components/common/fontelloIcons";
import { ROUTES } from "@/constants/routes";
import { torchAiLogo } from "@/resources/assets/illustrations/ai";
import { appcenterLogoMark } from "@/resources/assets/illustrations/brand";

export type AllMenuCategoryId = "academic" | "campus" | "community" | "more";

export type AllMenuCustomIconName =
  | "lms"
  | "simulator"
  | "cafeteria"
  | "brief"
  | "routine"
  | "util"
  | "poll"
  | "festival"
  | "labs";

export type AllMenuFeatureFlag =
  | "festival"
  | "labs"
  | "schedulePoll"
  | "library"
  | "lms"
  | "council"
  | "util";

export interface AllMenuServiceItem {
  id: string;
  category: AllMenuCategoryId;
  title: string;
  shortTitle?: string;
  info: string;
  keywords: string[];
  route: string;
  icon?: FontelloIconName;
  iconName?: AllMenuCustomIconName;
  image?: string;
  monochromeImage?: boolean;
  isQuickShortcut?: boolean;
  featureFlag?: AllMenuFeatureFlag;
  requiresAuth?: boolean;
}

export interface AllMenuCategory {
  id: AllMenuCategoryId;
  title: string;
}

export interface AllMenuFeatureFlags {
  festival: boolean;
  labs: boolean;
  schedulePoll: boolean;
  library: boolean;
  lms: boolean;
  council: boolean;
  util: boolean;
}

export const ALL_MENU_CATEGORIES: readonly AllMenuCategory[] = [
  { id: "academic", title: "학업 · 수업" },
  { id: "campus", title: "캠퍼스 생활" },
  { id: "community", title: "소통 · 학교 소식" },
  { id: "more", title: "AI · 더보기" },
];

export const ALL_MENU_SERVICES: readonly AllMenuServiceItem[] = [
  // 학업 · 수업
  {
    id: "timetable",
    category: "academic",
    title: "시간표",
    info: "내 시간표 · 편집",
    keywords: ["수업", "강의", "에브리타임", "시간표"],
    route: ROUTES.TIMETABLE.ROOT,
    icon: "timetable",
  },
  {
    id: "grade-calculator",
    category: "academic",
    title: "학점 계산기",
    info: "평점 · 이수학점",
    keywords: ["성적", "평점", "학점", "gpa", "졸업"],
    route: ROUTES.TIMETABLE.CALCULATOR,
    icon: "calculator-02",
  },
  {
    id: "sugang-simulator",
    category: "academic",
    title: "수강신청 시뮬레이터",
    shortTitle: "수강신청 연습",
    info: "수강신청 연습",
    keywords: ["수강", "모의", "연습", "올클", "예비수강"],
    route: ROUTES.TIMETABLE.SIMULATOR,
    iconName: "simulator",
  },
  {
    id: "lms",
    category: "academic",
    title: "이러닝 (LMS)",
    shortTitle: "이러닝",
    info: "강의 · 과제 마감",
    keywords: ["lms", "사이버", "과제", "출석", "동영상", "이러닝"],
    route: ROUTES.SERVICES.LMS,
    iconName: "lms",
    featureFlag: "lms",
    isQuickShortcut: true,
  },
  {
    id: "library",
    category: "academic",
    title: "학산도서관",
    shortTitle: "도서관",
    info: "열람실 · 스터디룸",
    keywords: ["도서관", "열람실", "좌석", "스터디룸", "빈자리"],
    route: ROUTES.SERVICES.LIBRARY,
    icon: "book",
    featureFlag: "library",
    isQuickShortcut: true,
  },
  {
    id: "calendar",
    category: "academic",
    title: "학사일정",
    info: "월간 · 주요 일정",
    keywords: ["일정", "달력", "방학", "개강", "종강", "시험"],
    route: ROUTES.BOARD.CALENDAR,
    icon: "calendar-add",
  },
  {
    id: "academic-info",
    category: "academic",
    title: "학적 정보",
    info: "취득 학점 · 이수 학기 · 성적",
    keywords: ["학적", "성적", "포털", "이수학점", "재학", "학번"],
    route: ROUTES.LABS.PORTAL.BASIC_INFO,
    icon: "user-circle",
    requiresAuth: true,
  },

  // 캠퍼스 생활
  {
    id: "cafeteria",
    category: "campus",
    title: "오늘의 학식",
    shortTitle: "학식",
    info: "학생식당 · 기숙사",
    keywords: ["학식", "식당", "메뉴", "밥", "점심", "저녁", "기숙사식당"],
    route: ROUTES.BOARD.MENU,
    iconName: "cafeteria",
  },
  {
    id: "campus-map",
    category: "campus",
    title: "캠퍼스맵",
    info: "건물 · 위치 검색",
    keywords: ["지도", "맵", "호관", "건물", "위치", "길찾기"],
    route: ROUTES.BOARD.CAMPUS,
    icon: "map",
    isQuickShortcut: true,
  },
  {
    id: "bus",
    category: "campus",
    title: "인입런 (버스)",
    shortTitle: "인입런",
    info: "시내버스 · 셔틀",
    keywords: ["버스", "셔틀", "정류장", "도착", "통학", "지하철"],
    route: ROUTES.BUS.ROOT,
    icon: "bus",
  },
  {
    id: "phonebook",
    category: "campus",
    title: "INU 전화번호부",
    shortTitle: "전화번호부",
    info: "부서 · 교수님",
    keywords: ["전화", "연락처", "교수", "학과사무실", "행정실", "내선"],
    route: ROUTES.PHONEBOOK.ROOT,
    icon: "phone",
  },
  {
    id: "daily-brief",
    category: "campus",
    title: "데일리 브리프",
    info: "오늘의 요약",
    keywords: ["브리프", "요약", "오늘", "날씨", "알림"],
    route: ROUTES.DAILY_BRIEF.ROOT,
    iconName: "brief",
  },
  {
    id: "routine",
    category: "campus",
    title: "루틴",
    info: "하루 일정 자동화",
    keywords: ["루틴", "습관", "리마인더", "알람"],
    route: ROUTES.LABS.ROUTINE,
    iconName: "routine",
  },
  {
    id: "util",
    category: "campus",
    title: "편의시설",
    info: "대여 · 교내 시설",
    keywords: ["대여", "우산", "충전기", "물품", "편의", "복지"],
    route: ROUTES.BOARD.UTIL,
    iconName: "util",
    featureFlag: "util",
  },

  // 소통 · 학교 소식
  {
    id: "tips",
    category: "community",
    title: "커뮤니티",
    info: "꿀팁 · 자유글",
    keywords: ["게시판", "꿀팁", "커뮤니티", "자유", "질문", "글쓰기"],
    route: ROUTES.BOARD.TIPS,
    icon: "chat-conversation",
  },
  {
    id: "notice",
    category: "community",
    title: "학교 공지사항",
    shortTitle: "학교 공지",
    info: "학사 · 장학 · 일반",
    keywords: ["공지", "학교공지", "장학금", "학사공지", "모집"],
    route: ROUTES.BOARD.NOTICE,
    icon: "bell",
  },
  {
    id: "dept-notice",
    category: "community",
    title: "학과 공지사항",
    shortTitle: "학과 공지",
    info: "내 학과 소식",
    keywords: ["학과", "전공", "학과공지", "과공지"],
    route: ROUTES.BOARD.DEPT_NOTICE,
    icon: "file-document",
  },
  {
    id: "schedule-poll",
    category: "community",
    title: "시간 맞추기",
    info: "모임 일정 조율",
    keywords: ["약속", "일정", "투표", "공강", "조율", "팀플"],
    route: ROUTES.SCHEDULE_POLL.LIST,
    iconName: "poll",
    featureFlag: "schedulePoll",
    isQuickShortcut: true,
  },
  {
    id: "club",
    category: "community",
    title: "동아리",
    info: "중앙동아리 · 모집",
    keywords: ["동아리", "모집", "중앙동아리", "소모임"],
    route: ROUTES.BOARD.CLUB,
    icon: "users-group",
  },
  {
    id: "council",
    category: "community",
    title: "총학생회",
    info: "공지 · 청원",
    keywords: ["총학", "학생회", "청원", "공약"],
    route: ROUTES.BOARD.COUNCIL,
    icon: "info",
    featureFlag: "council",
  },

  // AI · 더보기
  {
    id: "torch-ai",
    category: "more",
    title: "횃불이 AI",
    info: "학교 정보 질문",
    keywords: ["ai", "챗봇", "횃불이", "질문", "에이전트"],
    route: ROUTES.AI.ROOT,
    image: torchAiLogo,
    isQuickShortcut: true,
  },
  {
    id: "festival2026",
    category: "more",
    title: "2026 대동제",
    shortTitle: "대동제",
    info: "부스 · 라인업",
    keywords: ["축제", "대동제", "라인업", "부스", "주점"],
    route: ROUTES.FESTIVAL2026,
    iconName: "festival",
    featureFlag: "festival",
  },
  {
    id: "labs",
    category: "more",
    title: "실험실",
    info: "신규 기능 체험",
    keywords: ["실험실", "베타", "실험", "신기능"],
    route: ROUTES.LABS.ROOT,
    iconName: "labs",
    featureFlag: "labs",
  },
  {
    id: "more-apps",
    category: "more",
    title: "앱센터의 다른 앱",
    shortTitle: "다른 앱",
    info: "유니돔 외 서비스",
    keywords: ["앱센터", "유니돔", "다른앱", "동아리"],
    route: ROUTES.MORE_APPS.ROOT,
    image: appcenterLogoMark,
    monochromeImage: true,
  },
];

/**
 * 피처 플래그에 따라 현재 활성화된 서비스 목록을 반환한다.
 */
export function getActiveMenuServices(
  flags: AllMenuFeatureFlags,
): AllMenuServiceItem[] {
  return ALL_MENU_SERVICES.filter((item) => {
    if (!item.featureFlag) return true;
    return flags[item.featureFlag];
  });
}

/**
 * 검색어로 서비스 목록을 필터링한다.
 * 제목, 짧은 이름, 설명, 동의어 키워드에서 공백을 제외한 부분 일치를 검사한다.
 */
export function filterMenuServices(
  services: readonly AllMenuServiceItem[],
  query: string,
): AllMenuServiceItem[] {
  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!normalizedQuery) return [...services];

  return services.filter((item) => {
    const candidates = [
      item.title,
      item.shortTitle ?? "",
      item.info,
      ...item.keywords,
    ];
    return candidates.some((candidate) =>
      candidate.toLowerCase().replace(/\s+/g, "").includes(normalizedQuery),
    );
  });
}
