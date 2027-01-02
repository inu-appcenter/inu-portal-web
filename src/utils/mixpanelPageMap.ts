/**
 * 라우트 경로 → Mixpanel 한국어 화면명·도메인 매핑 테이블.
 *
 * `RootLayout.tsx`가 이 테이블을 참조해 `페이지 조회` 이벤트를 전역에서 1회만 전송한다.
 * 개별 페이지에서는 중복으로 `trackPageView`를 호출하지 않는다.
 *
 * 제외 규칙:
 * - 관리자 페이지(`/admin`, `/admin/*`): 일반 사용자 지표 오염 방지를 위해 수집 제외
 * - 제거 예정 페이지(`/agent`, `/assistant`): `AgentPage.tsx` 제거 예정으로 수집 제외
 */

export interface MixpanelPageMeta {
  /** Mixpanel에 기록될 한국어 화면명 */
  화면_이름: string;
  /** 도메인 분류명 */
  도메인: string;
  /** 동적 파라미터를 정규화한 경로 패턴 */
  경로_패턴: string;
  /** true이면 `페이지 조회` 이벤트를 전송하지 않는다 */
  제외_여부?: boolean;
  /** 제외 사유(문서·감사용) */
  제외_사유?: string;
}

interface RoutePatternEntry extends MixpanelPageMeta {
  regex: RegExp;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compilePattern(pattern: string): RegExp {
  const normalized = pattern.length > 1 ? pattern.replace(/\/+$/, "") : pattern;
  const regexStr = normalized
    .split("/")
    .map((segment) => (segment.startsWith(":") ? "[^/]+" : escapeRegex(segment)))
    .join("/");
  return new RegExp(`^${regexStr}/?$`);
}

function entry(
  pattern: string,
  screenName: string,
  domain: string,
  options?: { exclude?: boolean; reason?: string },
): RoutePatternEntry {
  return {
    경로_패턴: pattern,
    화면_이름: screenName,
    도메인: domain,
    제외_여부: options?.exclude,
    제외_사유: options?.reason,
    regex: compilePattern(pattern),
  };
}

/**
 * 구체적 정적 경로를 동적 경로보다 먼저 배치한다.
 */
export const MIXPANEL_PAGE_MAP: readonly RoutePatternEntry[] = [
  // 메인 탭 및 /m 별칭
  entry("/", "홈", "홈"),
  entry("/m", "홈", "홈"),
  entry("/home", "홈", "홈"),
  entry("/m/home", "홈", "홈"),
  entry("/home/v2", "홈", "홈"),
  entry("/bus", "인입런 홈", "버스"),
  entry("/m/bus", "인입런 홈", "버스"),
  entry("/chat/list", "채팅 목록", "채팅"),
  entry("/m/chat/list", "채팅 목록", "채팅"),
  entry("/save", "저장함", "저장"),
  entry("/m/save", "저장함", "저장"),
  entry("/mypage", "전체 메뉴", "마이페이지"),
  entry("/m/mypage", "전체 메뉴", "마이페이지"),
  entry("/timetable", "시간표 홈", "시간표"),
  entry("/m/timetable", "시간표 홈", "시간표"),

  // 인증·온보딩·앱 다운로드
  entry("/login", "로그인", "인증"),
  entry("/onboarding", "온보딩", "온보딩"),
  entry("/app-download", "앱 다운로드 안내", "유입"),
  entry("/auth/agent-bridge", "에이전트 인증 브릿지", "에이전트"),

  // 채팅
  entry("/chat/create/personal", "개인 채팅 생성", "채팅"),
  entry("/chat/:roomId/invite", "채팅방 멤버 초대", "채팅"),
  entry("/chat/:roomId", "채팅방", "채팅"),

  // 친구
  entry("/friend/list", "친구 목록", "친구"),
  entry("/friend/qr", "내 친구 QR", "친구"),
  entry("/friend/invite/:code", "친구 초대 링크", "친구"),

  // 시간표
  entry("/timetable/edit", "시간표 편집", "시간표"),
  entry("/timetable/compare", "친구 시간표 비교", "시간표"),
  entry("/timetable/visibility", "시간표 공개 범위 설정", "시간표"),
  entry("/timetable/add", "강의 추가", "시간표"),
  entry("/timetable/simulator", "모의 수강신청", "시간표"),
  entry("/timetable/filter", "강의 필터 설정", "시간표"),
  entry("/timetable/list", "시간표 목록", "시간표"),
  entry("/timetable/calculator", "학점 계산기", "시간표"),
  entry("/timetable/syllabus", "강의계획서", "시간표"),
  entry("/timetable/wizard", "시간표 마법사", "시간표"),
  entry("/timetable/wizard-group", "그룹 시간표 마법사", "시간표"),
  entry("/timetable/import", "시간표 가져오기 허브", "시간표"),
  entry("/timetable/portal-import", "포털 시간표 가져오기", "시간표"),
  entry("/timetable/image-import", "이미지 시간표 가져오기", "시간표"),

  // 강의평
  entry("/course/reviews", "강의평 검색", "강의평"),
  entry("/course/:courseId/reviews/write", "강의평 작성", "강의평"),
  entry("/course/:courseId/reviews", "강의평 목록", "강의평"),

  // 시간 맞추기(일정 조율)
  entry("/schedule-polls", "시간 맞추기 목록", "시간 맞추기"),
  entry("/schedule-polls/new", "시간 맞추기 생성", "시간 맞추기"),
  entry("/schedule-polls/join/:token", "시간 맞추기 참여", "시간 맞추기"),
  entry("/schedule-polls/:pollId/invite", "시간 맞추기 초대", "시간 맞추기"),
  entry("/schedule-polls/:pollId/input", "시간 맞추기 입력", "시간 맞추기"),
  entry("/schedule-polls/:pollId/result", "시간 맞추기 결과", "시간 맞추기"),
  entry("/schedule-polls/:pollId", "시간 맞추기 현황", "시간 맞추기"),

  // 전화번호부·통합 검색·기타 앱·축제
  entry("/phonebook", "전화번호부 홈", "전화번호부"),
  entry("/phonebook/search", "전화번호부 검색", "전화번호부"),
  entry("/phonebook/detail", "전화번호부 상세", "전화번호부"),
  entry("/search", "통합 검색", "검색"),
  entry("/m/search", "통합 검색", "검색"),
  entry("/more-apps", "앱센터 다른 앱", "더보기"),
  entry("/festival2026", "축제 홈", "축제"),
  entry("/festival2026/detail", "축제 상세", "축제"),

  // 실험실·기숙사 카드
  entry("/labs", "실험실 홈", "실험실"),
  entry("/labs/routine", "맞춤 루틴 실험실", "실험실"),
  entry("/labs/portal/basic-info", "포털 기본 학적 정보 실험실", "실험실"),
  entry("/labs/portal/timetable", "포털 시간표 실험실", "실험실"),
  entry("/labs/portal/dormitory", "포털 기숙사 실험실", "실험실"),
  entry("/labs/portal/dormitory/card", "기숙사 출입카드", "기숙사"),
  entry("/dormitory/card", "기숙사 출입카드", "기숙사"),

  // 스마트 캠퍼스 서비스 허브
  entry("/services/library", "도서관 허브", "도서관"),
  entry("/services/lms", "이러닝 허브", "이러닝"),

  // 횃불이 AI
  entry("/ai", "횃불이 AI 소개", "AI"),
  entry("/ai/image-generation", "횃불이 AI 이미지 생성", "AI"),

  // 제거 예정 에이전트 페이지 (제외)
  entry("/agent", "에이전트(제거 예정)", "에이전트", {
    exclude: true,
    reason: "제거 예정 페이지(AgentPage.tsx)",
  }),
  entry("/assistant", "어시스턴트(제거 예정)", "에이전트", {
    exclude: true,
    reason: "제거 예정 페이지(AgentPage.tsx)",
  }),

  // 게시판 및 캠퍼스 정보
  entry("/home/alert", "알림함", "알림"),
  entry("/home/tips", "TIPS 홈", "커뮤니티"),
  entry("/home/tips/write/:id", "TIPS 글 수정", "커뮤니티"),
  entry("/home/tips/write", "TIPS 글쓰기", "커뮤니티"),
  entry("/home/tips/category/:category", "TIPS 카테고리", "커뮤니티"),
  entry("/home/tips/:id", "TIPS 글 상세", "커뮤니티"),
  entry("/home/notice", "학교 공지 목록", "공지"),
  entry("/home/notice/:id", "학교 공지 상세", "공지"),
  entry("/home/deptnotice/setting", "학과 공지 알림 설정", "공지"),
  entry("/home/deptnotice", "학과 공지 목록", "공지"),
  entry("/home/menu", "식당 메뉴", "식당"),
  entry("/home/calendar", "학사일정", "학사일정"),
  entry("/home/campus", "캠퍼스맵", "캠퍼스맵"),
  entry("/home/util", "유틸리티", "유틸"),
  entry("/home/council", "총학생회", "총학생회"),
  entry("/home/club", "동아리", "동아리"),
  entry("/home/recruitdetail", "동아리 모집 상세", "동아리"),
  entry("/postdetail", "게시글 상세", "커뮤니티"),
  entry("/councilnoticedetail", "총학생회 공지 상세", "총학생회"),
  entry("/petitiondetail", "청원 상세", "총학생회"),

  // 마이페이지·데일리 브리프·건의사항
  entry("/mypage/settings", "설정", "마이페이지"),
  entry("/mypage/profile", "내 정보 설정", "마이페이지"),
  entry("/mypage/post", "내가 쓴 글", "마이페이지"),
  entry("/mypage/like", "좋아요한 글", "마이페이지"),
  entry("/mypage/comment", "댓글 단 글", "마이페이지"),
  entry("/mypage/delete", "회원 탈퇴", "마이페이지"),
  entry("/mypage/fcm", "알림 수신 진단", "알림"),
  entry("/mypage/portal", "포털 계정 연동", "포털 연동"),
  entry("/mypage/notification", "알림 설정", "알림"),
  entry("/mypage/notification/daily-brief", "데일리 브리프 설정", "데일리 브리프"),
  entry("/mypage/notification/smart-watch", "스마트 감시 관리", "스마트 감시"),
  entry("/mypage/suggestion", "건의사항 목록", "건의사항"),
  entry("/mypage/suggestion/write", "건의사항 작성", "건의사항"),
  entry("/mypage/suggestion/:id", "건의사항 상세", "건의사항"),
  entry("/daily-brief", "데일리 브리프 홈", "데일리 브리프"),
  entry("/daily-brief/routine/:id", "맞춤 루틴 상세", "루틴"),

  // 버스(인입런)
  entry("/bus/info", "버스 정보", "버스"),
  entry("/bus/info/map", "버스 노선 지도", "버스"),
  entry("/bus/info/detail", "버스 노선 상세", "버스"),
  entry("/bus/stopinfo", "정류장 도착 정보", "버스"),
  entry("/bus/shuttle/hellobus", "헬로버스 셔틀", "버스"),
  entry("/bus/shuttle", "셔틀버스 노선 정보", "버스"),

  // 기타
  entry("/unidorm", "유니돔", "기타"),

  // 관리자 (전면 제외)
  entry("/admin", "관리자 홈", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/stats", "관리자 통계 대시보드", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/userstatistics", "관리자 사용자 통계", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/apistatistics", "관리자 API 통계", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/usernotification", "관리자 알림 발송", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/feature-flags", "관리자 피처 플래그", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/chat", "관리자 채팅 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/bus", "관리자 버스 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/search", "관리자 검색 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/suggestions", "관리자 건의사항 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/suggestions/:id", "관리자 건의사항 상세", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/campus-map", "관리자 캠퍼스맵 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/data-verify", "관리자 데이터 검수", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/community-bots", "관리자 커뮤니티 봇", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
  entry("/admin/boards", "관리자 게시판 관리", "관리자", {
    exclude: true,
    reason: "관리자 전용 페이지",
  }),
];

/**
 * pathname으로 한국어 화면 메타 정보를 찾는다.
 * `/admin` 하위 미등록 경로도 안전하게 제외 처리한다.
 */
export function resolvePageMeta(pathname: string): MixpanelPageMeta {
  const cleanPath = (pathname || "/").split("?")[0].split("#")[0] || "/";
  const normalized =
    cleanPath.length > 1 ? cleanPath.replace(/\/+$/, "") : cleanPath;

  for (const item of MIXPANEL_PAGE_MAP) {
    if (item.regex.test(normalized)) {
      return {
        화면_이름: item.화면_이름,
        도메인: item.도메인,
        경로_패턴: item.경로_패턴,
        제외_여부: item.제외_여부,
        제외_사유: item.제외_사유,
      };
    }
  }

  if (normalized === "/admin" || normalized.startsWith("/admin/")) {
    return {
      화면_이름: "관리자 페이지",
      도메인: "관리자",
      경로_패턴: "/admin/*",
      제외_여부: true,
      제외_사유: "관리자 전용 페이지",
    };
  }

  return {
    화면_이름: "미등록 화면",
    도메인: "기타",
    경로_패턴: normalized,
  };
}
