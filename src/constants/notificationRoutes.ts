/**
 * 관리자 푸시 알림 '클릭 시 이동할 화면' 선택기의 경로 목록.
 *
 * 라우터(src/router.tsx)에 존재하는 사용자 페이지를 기능(논리) 단위로 묶은
 * 2단계 트리다. URL 접두사(도메인) 기준으로 묶지 않은 이유: 이 앱은 URL과
 * 기능이 1:1가 아니라서(BOARD.*는 전부 /home/* 아래, 데일리 브리프는
 * /daily-brief와 /mypage/notification/daily-brief에 흩어짐) 관리자가 찾기
 * 어려워지기 때문이다. 알림 작성자의 선택 기준은 기능이지 URL이 아니다.
 *
 * 이 목록이 라우터와 어긋나면 CI(vitest)가 실패한다
 * (scripts/check-notification-routes.mjs). 새 페이지를 추가할 때는:
 *  1) 사용자가 알림 랜딩으로 쓸 만한 페이지면 이 매니페스트의 알맞은
 *     그룹에 라벨과 함께 추가한다.
 *  2) 알림 대상이 아니면 NOTIFICATION_ROUTE_EXCLUDED에 이유를 적어 등록한다.
 * 어느 쪽에도 없으면 테스트가 "매니페스트에 없는 라우트"로 실패하므로,
 * 이 트리는 라우터가 바뀌는 PR에서 항상 함께 갱신된다.
 */

export type NotificationRouteParam = {
  name: string;
  /** 경로 세그먼트(:name)인지 쿼리 파라미터(?name=)인지. */
  in: "path" | "query";
  required: boolean;
  label: string;
  placeholder?: string;
};

export type NotificationRouteEntry = {
  /** 라우터의 정규 경로. 동적 세그먼트는 ":name"으로 적는다. */
  path: string;
  label: string;
  description?: string;
  params?: NotificationRouteParam[];
};

export type NotificationRouteGroup = {
  key: string;
  label: string;
  description?: string;
  entries: NotificationRouteEntry[];
};

const idParam = (label: string, placeholder: string): NotificationRouteParam => ({
  name: "id",
  in: "path",
  required: true,
  label,
  placeholder,
});

const queryIdParam = (label: string, placeholder: string): NotificationRouteParam => ({
  name: "id",
  in: "query",
  required: true,
  label,
  placeholder,
});

const pollIdParam = (): NotificationRouteParam => ({
  name: "pollId",
  in: "path",
  required: true,
  label: "조율 ID",
  placeholder: "예: 42",
});

const roomIdParam = (): NotificationRouteParam => ({
  name: "roomId",
  in: "path",
  required: true,
  label: "채팅방 ID",
  placeholder: "예: 123",
});

export const NOTIFICATION_ROUTE_GROUPS: NotificationRouteGroup[] = [
  {
    key: "home",
    label: "홈·검색",
    entries: [
      { path: "/home", label: "홈", description: "앱 기본 홈 화면" },
      { path: "/home/alert", label: "알림함" },
      { path: "/search", label: "통합 검색" },
      { path: "/onboarding", label: "온보딩", description: "앱 소개 슬라이드" },
    ],
  },
  {
    key: "board",
    label: "공지·게시판",
    entries: [
      { path: "/home/notice", label: "학교 공지사항" },
      {
        path: "/home/notice/:id",
        label: "학교 공지 상세",
        params: [idParam("공지 번호", "예: 12345")],
      },
      {
        path: "/home/deptnotice",
        label: "학과 공지사항",
        description: "dept 미지정 시 수신자 학과로 열림",
        params: [
          {
            name: "dept",
            in: "query",
            required: false,
            label: "학과",
            placeholder: "예: 컴퓨터공학과",
          },
        ],
      },
      { path: "/home/deptnotice/setting", label: "학과 공지 설정" },
      { path: "/home/council", label: "총학생회 공지" },
      { path: "/home/club", label: "동아리 목록" },
      { path: "/home/recruitdetail", label: "동아리 모집 공지" },
      { path: "/home/tips", label: "꿀팁 게시판" },
      {
        path: "/home/tips/category/:category",
        label: "꿀팁 카테고리",
        params: [
          {
            name: "category",
            in: "path",
            required: true,
            label: "카테고리",
            placeholder: "예: 학사",
          },
        ],
      },
      {
        path: "/home/tips/:id",
        label: "꿀팁 상세",
        params: [idParam("게시글 번호", "예: 12")],
      },
      { path: "/home/tips/write", label: "꿀팁 글쓰기" },
      {
        path: "/home/tips/write/:id",
        label: "꿀팁 글 수정",
        params: [idParam("수정할 게시글 번호", "예: 12")],
      },
      {
        path: "/postdetail",
        label: "게시글 상세",
        params: [queryIdParam("게시글 번호", "예: 123")],
      },
      {
        path: "/councilnoticedetail",
        label: "총학 공지 상세",
        params: [queryIdParam("공지 번호", "예: 456")],
      },
      {
        path: "/petitiondetail",
        label: "청원 상세",
        params: [queryIdParam("청원 번호", "예: 789")],
      },
    ],
  },
  {
    key: "campus",
    label: "캠퍼스·편의",
    entries: [
      { path: "/home/menu", label: "기능 메뉴 전체" },
      { path: "/home/calendar", label: "학사 일정 캘린더" },
      { path: "/home/campus", label: "캠퍼스 맵" },
      { path: "/home/util", label: "편의 기능" },
    ],
  },
  {
    key: "timetable",
    label: "시간표",
    entries: [
      { path: "/timetable", label: "시간표" },
      { path: "/timetable/edit", label: "시간표 편집" },
      { path: "/timetable/compare", label: "시간표 비교" },
      { path: "/timetable/visibility", label: "시간표 공개 설정" },
      { path: "/timetable/add", label: "과목 추가" },
      { path: "/timetable/filter", label: "과목 필터" },
      { path: "/timetable/wizard", label: "시간표 마법사" },
      { path: "/timetable/wizard-group", label: "그룹 시간표 마법사" },
      { path: "/timetable/import", label: "시간표 가져오기" },
      { path: "/timetable/portal-import", label: "포털 시간표 가져오기" },
      { path: "/timetable/image-import", label: "이미지 시간표 가져오기" },
      { path: "/timetable/list", label: "시간표 목록" },
      { path: "/timetable/calculator", label: "학점 계산기" },
      { path: "/timetable/syllabus", label: "강의계획서 검색" },
      { path: "/timetable/simulator", label: "수강신청 시뮬레이터" },
      { path: "/course/reviews", label: "강의평 둘러보기" },
      {
        path: "/course/:courseId/reviews",
        label: "강의평 상세",
        params: [
          {
            name: "courseId",
            in: "path",
            required: true,
            label: "강의 ID",
            placeholder: "예: 123",
          },
        ],
      },
      {
        path: "/course/:courseId/reviews/write",
        label: "강의평 작성",
        params: [
          {
            name: "courseId",
            in: "path",
            required: true,
            label: "강의 ID",
            placeholder: "예: 123",
          },
        ],
      },
    ],
  },
  {
    key: "friend",
    label: "친구",
    entries: [
      { path: "/friend/list", label: "친구 목록" },
      { path: "/friend/qr", label: "내 QR 코드" },
      {
        path: "/friend/invite/:code",
        label: "친구 초대 링크",
        params: [
          {
            name: "code",
            in: "path",
            required: true,
            label: "초대 코드",
            placeholder: "초대 코드 문자열",
          },
        ],
      },
    ],
  },
  {
    key: "schedule-poll",
    label: "시간 맞추기",
    entries: [
      { path: "/schedule-polls", label: "일정 조율 목록" },
      { path: "/schedule-polls/new", label: "새 일정 조율 만들기" },
      {
        path: "/schedule-polls/:pollId",
        label: "조율 현황",
        params: [pollIdParam()],
      },
      {
        path: "/schedule-polls/:pollId/input",
        label: "조율 입력",
        params: [pollIdParam()],
      },
      {
        path: "/schedule-polls/:pollId/result",
        label: "조율 결과",
        params: [pollIdParam()],
      },
      {
        path: "/schedule-polls/:pollId/invite",
        label: "조율 초대",
        params: [pollIdParam()],
      },
      {
        path: "/schedule-polls/join/:token",
        label: "초대 링크 참여",
        params: [
          {
            name: "token",
            in: "path",
            required: true,
            label: "초대 토큰",
            placeholder: "초대 토큰 문자열",
          },
        ],
      },
    ],
  },
  {
    key: "bus",
    label: "버스",
    entries: [
      { path: "/bus", label: "버스" },
      { path: "/bus/info", label: "버스 노선 정보" },
      { path: "/bus/info/map", label: "버스 노선 지도" },
      { path: "/bus/info/detail", label: "버스 상세" },
      { path: "/bus/stopinfo", label: "정류장 정보" },
      { path: "/bus/shuttle", label: "셔틀 노선" },
      { path: "/bus/shuttle/hellobus", label: "헬로버스" },
    ],
  },
  {
    key: "chat",
    label: "채팅",
    entries: [
      { path: "/chat/list", label: "채팅 목록" },
      { path: "/chat/create/personal", label: "새 개인 채팅" },
      {
        path: "/chat/:roomId",
        label: "채팅방",
        params: [roomIdParam()],
      },
      {
        path: "/chat/:roomId/invite",
        label: "채팅방 멤버 초대",
        params: [roomIdParam()],
      },
    ],
  },
  {
    key: "mypage",
    label: "마이페이지",
    entries: [
      { path: "/save", label: "저장함" },
      { path: "/mypage", label: "마이페이지" },
      { path: "/mypage/profile", label: "프로필" },
      { path: "/mypage/settings", label: "설정" },
      { path: "/mypage/post", label: "내 글" },
      { path: "/mypage/like", label: "좋아요한 글" },
      { path: "/mypage/comment", label: "내 댓글" },
      { path: "/mypage/delete", label: "회원 탈퇴" },
      { path: "/mypage/fcm", label: "알림 수신 상태" },
      { path: "/mypage/portal", label: "포털 계정 연동" },
      { path: "/mypage/notification", label: "알림 설정" },
      { path: "/mypage/notification/daily-brief", label: "데일리 브리프 설정" },
      { path: "/mypage/notification/smart-watch", label: "빈자리·마감 알림" },
      { path: "/mypage/suggestion", label: "내가 보낸 의견" },
      {
        path: "/mypage/suggestion/:id",
        label: "의견 상세",
        params: [idParam("의견 번호", "예: 12")],
      },
      { path: "/mypage/suggestion/write", label: "의견 보내기" },
    ],
  },
  {
    key: "daily-brief",
    label: "데일리 브리프",
    entries: [
      { path: "/daily-brief", label: "데일리 브리프" },
      {
        path: "/daily-brief/routine/:id",
        label: "루틴 상세",
        params: [idParam("루틴 번호", "예: 7")],
      },
    ],
  },
  {
    key: "ai",
    label: "횃불이 AI",
    entries: [
      { path: "/ai", label: "횃불이 AI" },
      { path: "/ai/image-generation", label: "AI 이미지 생성" },
    ],
  },
  {
    key: "services",
    label: "학교 서비스",
    entries: [
      { path: "/services/library", label: "도서관" },
      { path: "/services/lms", label: "LMS (스마트캠퍼스)" },
      { path: "/phonebook", label: "전화번호부" },
      { path: "/phonebook/search", label: "전화번호부 검색" },
      {
        path: "/phonebook/detail",
        label: "전화번호부 상세",
        params: [
          {
            name: "kind",
            in: "query",
            required: true,
            label: "종류",
            placeholder: "person 또는 office",
          },
          queryIdParam("번호부 항목 ID", "예: 31"),
        ],
      },
      { path: "/unidorm", label: "기숙사 (유니돔)" },
      { path: "/dormitory/card", label: "기숙사 식권 카드" },
      { path: "/more-apps", label: "앱센터 다른 앱" },
    ],
  },
  {
    key: "labs",
    label: "실험실",
    entries: [
      { path: "/labs", label: "실험실" },
      { path: "/labs/routine", label: "루틴" },
      { path: "/labs/portal/basic-info", label: "포털 기본정보" },
      { path: "/labs/portal/timetable", label: "포털 시간표" },
      { path: "/labs/portal/dormitory", label: "포털 기숙사" },
    ],
  },
  {
    key: "event",
    label: "이벤트",
    entries: [
      { path: "/festival2026", label: "축제 2026" },
      { path: "/festival2026/detail", label: "축제 2026 상세" },
    ],
  },
];

/**
 * 선택기에 노출하지 않지만, 라우터에 존재함을 등록해두는 경로.
 * '/*'로 끝나면 그 하위 전부를 가리킨다(예: '/m/*'는 '/m', '/m/home' 모두 매칭).
 */
export const NOTIFICATION_ROUTE_EXCLUDED: Array<{
  pattern: string;
  reason: string;
}> = [
  { pattern: "/", reason: "루트 인덱스 — /home과 같은 홈 화면" },
  { pattern: "/login", reason: "로그인 — 알림 랜딩 대상 아님" },
  { pattern: "/auth/agent-bridge", reason: "에이전트 인증 브릿지 — 알림 랜딩 대상 아님" },
  { pattern: "/agent", reason: "내부 에이전트 페이지" },
  { pattern: "/assistant", reason: "내부 에이전트 페이지" },
  { pattern: "/m/*", reason: "레거시 /m 미러 — 알림은 정규 경로만 사용" },
  { pattern: "/admin/*", reason: "관리자 페이지 — 사용자 페이지 아님" },
  {
    pattern: "/labs/prototypes/*",
    reason: "기획 목업 갤러리 — 알림 랜딩 대상 아님",
  },
  {
    pattern: "/app-download",
    reason: "앱 다운로드 QR·스토어 안내 페이지 — 알림 랜딩 대상 아님",
  },
  {
    pattern: "/labs/portal/dormitory/card",
    reason: "/dormitory/card와 동일 페이지의 실험실 경로",
  },
];

export function matchesNotificationRouteExclusion(
  path: string,
  pattern: string,
): boolean {
  if (!pattern.endsWith("/*")) return path === pattern;
  const base = pattern.slice(0, -2);
  return path === base || path.startsWith(`${base}/`);
}

/**
 * 매니페스트 항목과 파라미터 값을 실제 알림 path로 조립한다.
 * 필수 파라미터가 비어 있으면 null을 반환한다(호출부에서 발송을 막아야 함).
 */
export function resolveNotificationRoutePath(
  entry: Pick<NotificationRouteEntry, "path" | "params">,
  values: Record<string, string>,
): string | null {
  let resolved = entry.path;
  const query = new URLSearchParams();

  for (const param of entry.params ?? []) {
    const raw = (values[param.name] ?? "").trim();
    if (!raw) {
      if (param.required) return null;
      continue;
    }
    if (param.in === "path") {
      resolved = resolved.split(`:${param.name}`).join(encodeURIComponent(raw));
    } else {
      query.set(param.name, raw);
    }
  }

  const queryString = query.toString();
  return queryString ? `${resolved}?${queryString}` : resolved;
}
