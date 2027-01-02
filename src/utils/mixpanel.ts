import mixpanel from "mixpanel-browser";
import { parseAppVersion } from "./appVersion";

const MIXPANEL_TOKEN = import.meta.env.VITE_MIXPANEL_TOKEN;

/** 현재 배포된 UI 세대. 리디자인(로그인·마이페이지)이 반영된 빌드부터 "v2". */
export const DESIGN_VERSION = "v2";

const FEATURE_FIRST_USED_PREFIX = "intipFeatureFirstUsed";

/**
 * 주의: 이 파일은 `bridgeChannel.ts`에서 정적 import되므로 leaf 모듈로 유지한다.
 * `useUserStore`, `bridgeChannel`, `appBridgeAdapter`, `apis/*`를 정적 import하지 않는다.
 */

type PlatformLabel =
  | "iOS 앱"
  | "iOS 브라우저"
  | "Android 앱"
  | "Android 브라우저"
  | "기타";

type AppEnvironmentLabel = "신버전 앱" | "구버전 앱" | "웹 브라우저";

type BridgeChannelLabel =
  | "RN 단일 채널"
  | "구 Android"
  | "구 iOS"
  | "없음";

function detectBridgeChannel(): BridgeChannelLabel {
  if (typeof window === "undefined") return "없음";
  if (typeof window.ReactNativeWebView?.postMessage === "function") {
    return "RN 단일 채널";
  }
  const hasAndroidBridge = typeof window.AndroidBridge !== "undefined";
  const hasIosBridge =
    typeof window.webkit?.messageHandlers?.requestAppUpdate !== "undefined";
  if (!hasAndroidBridge && hasIosBridge) return "구 iOS";
  if (hasAndroidBridge) return "구 Android";
  return "없음";
}

function detectAppEnvironment(): AppEnvironmentLabel {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "웹 브라우저";
  }
  if (typeof window.ReactNativeWebView?.postMessage === "function") {
    return "신버전 앱";
  }
  const ua = navigator.userAgent || "";
  const hasOfficialUaTag = ua.includes("INTIPApp");
  const hasAndroidBridge = typeof window.AndroidBridge !== "undefined";
  const hasIosBridge =
    typeof window.webkit?.messageHandlers?.requestAppUpdate !== "undefined";

  if (!hasAndroidBridge && hasIosBridge) {
    return typeof window.webkit?.messageHandlers?.navigateTo !== "undefined"
      ? "신버전 앱"
      : "구버전 앱";
  }
  if (
    hasAndroidBridge ||
    (hasOfficialUaTag && !/iPhone|iPad|iPod/i.test(ua))
  ) {
    return typeof window.AndroidBridge?.navigateTo === "function"
      ? "신버전 앱"
      : "구버전 앱";
  }
  return "웹 브라우저";
}

function detectPlatformLabel(): PlatformLabel {
  if (typeof navigator === "undefined") return "기타";
  const ua = navigator.userAgent || navigator.vendor || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const env = detectAppEnvironment();
  const inApp = env === "신버전 앱" || env === "구버전 앱";

  if (isIos) return inApp ? "iOS 앱" : "iOS 브라우저";
  if (isAndroid) return inApp ? "Android 앱" : "Android 브라우저";
  return "기타";
}

/**
 * Mixpanel 초기화 및 전역 공통 속성 등록.
 */
export const initMixpanel = () => {
  if (!MIXPANEL_TOKEN) {
    if (import.meta.env.DEV) {
      console.warn(
        "Mixpanel token이 없습니다. .env에 VITE_MIXPANEL_TOKEN을 등록해주세요.",
      );
    }
    return;
  }

  try {
    mixpanel.init(MIXPANEL_TOKEN, {
      debug: import.meta.env.DEV,
      track_pageview: false, // SPA이므로 RootLayout에서 수동 단일 추적
      persistence: "localStorage",
      record_sessions_percent: 100,
    });

    const userAgent =
      typeof navigator !== "undefined" ? navigator.userAgent : "";
    mixpanel.register({
      플랫폼: detectPlatformLabel(),
      앱_환경: detectAppEnvironment(),
      앱_버전: parseAppVersion(userAgent) ?? "없음",
      브릿지_채널: detectBridgeChannel(),
      서비스명: "INTIP",
      디자인_버전: DESIGN_VERSION,
    });
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn("[Mixpanel] 초기화 중 오류:", error);
    }
  }
};

/**
 * 일반 이벤트 추적
 */
export const trackEvent = (
  eventName: string,
  properties?: Record<string, unknown>,
) => {
  if (!MIXPANEL_TOKEN) return;
  try {
    mixpanel.track(eventName, properties);
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn("[Mixpanel] 이벤트 전송 중 오류:", eventName, error);
    }
  }
};

/**
 * 사용자 식별
 */
export const identifyUser = (
  userId: string,
  traits?: Record<string, unknown>,
  traitsOnce?: Record<string, unknown>,
) => {
  if (!MIXPANEL_TOKEN) return;
  try {
    // 같은 사용자로 반복 호출돼도 안전하다. 익명 이벤트와의 병합은 identify가 처음
    // 불리는 시점에 일어나므로, 회원가입 이벤트는 반드시 identify 뒤에 보낸다.
    if (mixpanel.get_property("$user_id") !== userId) {
      mixpanel.identify(userId);
    }
    if (traits) {
      mixpanel.people.set(traits);
    }
    if (traitsOnce) {
      mixpanel.people.set_once(traitsOnce);
    }
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn("[Mixpanel] 사용자 식별 중 오류:", error);
    }
  }
};

/**
 * 오류 메시지에서 개인정보·토큰 패턴을 마스킹하고 200자로 절삭한다.
 */
export function sanitizeErrorMessage(raw?: unknown): string | undefined {
  if (raw == null) return undefined;
  const text =
    raw instanceof Error
      ? raw.message
      : typeof raw === "string"
        ? raw
        : String(raw);
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  return trimmed
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [마스킹]")
    .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]*/g, "[JWT_마스킹]")
    .replace(/(cookie|set-cookie|token|password|passwd|secret)\s*[:=]\s*[^\s,;]+/gi, "$1=[마스킹]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[이메일_마스킹]")
    .replace(/\b\d{8,10}\b/g, "[학번_마스킹]")
    .slice(0, 200);
}

/**
 * App Bridge / 클라이언트 직접 실행 기능 공통 실패 단계.
 */
export type BridgeFailureStage =
  | "환경_확인"
  | "동의_거부"
  | "동의_미완료"
  | "브릿지_호출"
  | "타임아웃"
  | "인증_만료"
  | "응답_파싱"
  | "서버_동기화"
  | "네트워크_오류"
  | "알_수_없음";

export interface BridgeDebugParams {
  bridgeAction: string;
  stage?: BridgeFailureStage;
  errorCode?: string | number;
  httpStatus?: number;
  axiosCode?: string;
  errorMessage?: unknown;
  durationMs?: number;
  isTimeout?: boolean;
  timeoutMs?: number;
  retryCount?: number;
  hasPortalConsent?: boolean;
  isBridgeAvailable?: boolean;
  extra?: Record<string, unknown>;
}

/**
 * App Bridge 오류 및 성능 진단 속성을 표준 한국어 키로 조합한다.
 */
export function buildBridgeDebugProps(
  params: BridgeDebugParams,
): Record<string, unknown> {
  const sanitizedMessage = sanitizeErrorMessage(params.errorMessage);
  const inferredTimeout =
    params.isTimeout ??
    (params.stage === "타임아웃" ||
      /timeout|시간이 초과/i.test(
        `${params.errorCode ?? ""} ${sanitizedMessage ?? ""}`,
      ));

  return {
    브릿지_액션: params.bridgeAction,
    ...(params.stage ? { 실패_단계: params.stage } : {}),
    ...(params.errorCode != null && params.errorCode !== ""
      ? { 오류_코드: String(params.errorCode) }
      : {}),
    ...(params.httpStatus != null ? { http_상태코드: params.httpStatus } : {}),
    ...(params.axiosCode ? { 요청_오류_코드: params.axiosCode } : {}),
    ...(sanitizedMessage ? { 오류_메시지: sanitizedMessage } : {}),
    ...(params.durationMs != null
      ? { 소요_시간_ms: Math.max(0, Math.round(params.durationMs)) }
      : {}),
    타임아웃_여부: inferredTimeout,
    ...(params.timeoutMs != null ? { 타임아웃_설정_ms: params.timeoutMs } : {}),
    ...(params.retryCount != null ? { 재시도_횟수: params.retryCount } : {}),
    ...(params.hasPortalConsent != null
      ? { 포털_동의_여부: params.hasPortalConsent }
      : {}),
    ...(params.isBridgeAvailable != null
      ? { 브릿지_지원_여부: params.isBridgeAvailable }
      : {}),
    온라인_여부: typeof navigator !== "undefined" ? navigator.onLine : undefined,
    현재_경로:
      typeof window !== "undefined" ? window.location.pathname : undefined,
    ...(params.extra ?? {}),
  };
}

/**
 * 브릿지 오류 코드·메시지를 표준 실패 단계로 분류한다.
 */
export function classifyBridgeFailureStage(
  errorCode?: string,
  errorMessage?: unknown,
): BridgeFailureStage {
  const code = (errorCode || "").toUpperCase();
  const msg =
    errorMessage instanceof Error
      ? errorMessage.message.toLowerCase()
      : String(errorMessage || "").toLowerCase();

  if (code === "NOT_IN_MOBILE_APP" || code === "UNSUPPORTED") return "환경_확인";
  if (code === "CONSENT_DENIED") return "동의_거부";
  if (code === "CONSENT_REQUIRED") return "동의_미완료";
  if (code.includes("TIMEOUT") || msg.includes("timeout") || msg.includes("시간이 초과")) {
    return "타임아웃";
  }
  if (
    code.includes("AUTH") ||
    code.includes("TOKEN") ||
    code.includes("401") ||
    code.includes("LOGIN") ||
    msg.includes("401") ||
    msg.includes("만료") ||
    msg.includes("비밀번호") ||
    msg.includes("연동")
  ) {
    return "인증_만료";
  }
  if (code.includes("PARSE") || msg.includes("파싱") || msg.includes("json")) {
    return "응답_파싱";
  }
  if (code.includes("NETWORK") || msg.includes("network") || msg.includes("네트워크")) {
    return "네트워크_오류";
  }
  if (code) return "브릿지_호출";
  return "알_수_없음";
}

/**
 * 학번(문자열)에서 입학연도(앞 4자리)를 뽑는다. 학번 전체는 개인정보라 이벤트·프로필에 넣지 않는다.
 */
export const getStudentYear = (
  studentId?: string | null,
): number | undefined => {
  const match = /^(\d{4})/.exec(studentId ?? "");
  return match ? Number(match[1]) : undefined;
};

/**
 * 가입일(joinedAt)로 코호트 키를 만든다. 월: YYYY-MM, 주차: YYYY-Www(ISO 주차).
 */
export const getSignupCohort = (
  joinedAt?: string | null,
): { month: string; week: string } | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(joinedAt ?? "");
  if (!match) return undefined;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (Number.isNaN(date.getTime())) return undefined;

  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const isoYear = date.getUTCFullYear();
  const yearStart = Date.UTC(isoYear, 0, 1);
  const week = Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);

  return {
    month: `${y}-${m}`,
    week: `${isoYear}-W${String(week).padStart(2, "0")}`,
  };
};

/**
 * 계정별 "최초 사용" 이벤트. 로컬 플래그(계정별)로 1회만 보내고 사용자 프로필에도 1회 기록한다.
 */
export const trackFeatureFirstUsed = (featureName: string) => {
  if (!MIXPANEL_TOKEN) return;
  try {
    const userId = mixpanel.get_property("$user_id");
    if (!userId) return;
    const key = `${FEATURE_FIRST_USED_PREFIX}:${userId}:${featureName}`;
    if (localStorage.getItem(key) === "1") return;
    localStorage.setItem(key, "1");
    trackEvent("기능 최초 사용", { 기능_이름: featureName });
    mixpanel.people.set_once({
      [`최초_사용_${featureName}`.replace(/[^\w가-힣$]+/g, "_")]:
        new Date().toISOString(),
    });
  } catch {
    // 스토리지 차단 환경에서는 측정만 건너뛴다.
  }
};

/**
 * 로그아웃 시 사용자 정보 초기화
 */
export const resetMixpanel = () => {
  if (!MIXPANEL_TOKEN) return;
  try {
    mixpanel.reset();
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn("[Mixpanel] 초기화 해제 중 오류:", error);
    }
  }
};

/**
 * 전역 페이지 조회 추적 (`RootLayout.tsx`에서만 1회 호출).
 */
export const trackPageView = (
  screenName: string,
  properties?: Record<string, unknown>,
) => {
  trackEvent("페이지 조회", {
    화면_이름: screenName,
    ...properties,
  });
};

const LOGIN_FAIL_REASON_LABEL: Record<string, string> = {
  invalid_credentials: "인증정보_불일치",
  server_error: "서버_오류",
  network_error: "네트워크_오류",
  unknown: "알_수_없음",
};

const SYNC_STAGE_LABEL: Record<string, string> = {
  env_check: "환경_확인",
  save_account: "계정_저장",
  verify_academic: "학적_검증",
  app_bridge: "브릿지_호출",
  parse: "응답_파싱",
  server_api: "서버_동기화",
  consent_denied: "동의_거부",
  consent_required: "동의_미완료",
  timeout: "타임아웃",
  unknown: "알_수_없음",
};

const SKIP_REASON_LABEL: Record<string, string> = {
  manual_chosen: "직접_입력_선택",
  after_error: "오류_후_전환",
  web_env: "웹_환경",
};

const ENTRY_POINT_LABEL: Record<string, string> = {
  home_banner: "홈_배너",
  onboarding: "온보딩",
};

const SERVICE_LABEL: Record<string, string> = {
  chat: "채팅",
  friend: "친구",
  library: "도서관",
  lms: "이러닝",
  tips: "TIPS",
  club: "동아리",
  council: "총학생회",
  timetable: "시간표",
  schedule_poll: "시간 맞추기",
  notice_alert: "공지알리미",
  daily_brief: "데일리 브리프",
  course_review: "강의평",
  suggestion: "건의사항",
};

const CONTENT_TYPE_LABEL: Record<string, string> = {
  personal_chat_room: "개인_채팅방",
  open_chat_room: "오픈_채팅방",
  friend_request: "친구_요청",
  seat_watch: "좌석_감시",
  room_watch: "열람실_감시",
  assignment_watch: "과제_감시",
  post: "게시글",
  comment: "댓글",
  recruit_notice: "모집_공고",
  petition: "청원",
  keyword: "키워드",
  routine: "루틴",
  poll: "투표",
  timetable_course: "시간표_강의",
  timetable_custom_item: "시간표_직접일정",
  course_review: "강의평",
};

function toKoreanService(service: string): string {
  return SERVICE_LABEL[service] ?? service;
}

function toKoreanContentType(contentType: string): string {
  return CONTENT_TYPE_LABEL[contentType] ?? contentType;
}

/**
 * 핵심 기능별 한국어 프리셋 함수.
 * 모든 이벤트명과 속성 키·속성값은 한국어 표준을 따른다.
 */
export const mixpanelTrack = {
  // --- 1. 진입 및 이동 ---

  navTabClicked: (tabName: string) => {
    trackEvent("바텀바 탭 클릭", {
      탭_이름: tabName,
    });
  },

  featureClicked: (featureName: string, location: string) => {
    trackEvent("기능 클릭", {
      기능_이름: featureName,
      위치: location,
    });
    trackFeatureFirstUsed(featureName);
  },

  /**
   * 서비스 전반 공통 콘텐츠 생성 이벤트.
   */
  contentCreated: (
    service: string,
    contentType: string,
    properties?: Record<string, unknown>,
  ) => {
    const koService = toKoreanService(service);
    const koType = toKoreanContentType(contentType);
    trackEvent("콘텐츠 생성", {
      서비스: koService,
      콘텐츠_유형: koType,
      ...properties,
    });
    trackFeatureFirstUsed(`${koService}_${koType}_생성`);
  },

  // --- 2. 인입런(버스) ---

  busUiSwitched: (toVersion: "new" | "legacy", fromLocation: string) => {
    trackEvent("[인입런] UI 전환", {
      전환_버전: toVersion === "new" ? "신버전" : "구버전",
      위치: fromLocation,
    });
  },

  busChecked: (
    busType: string,
    routeName: string,
    stopName?: string,
    uiVersion?: string,
  ) => {
    trackEvent("[인입런] 버스 정보 확인", {
      버스_유형: busType,
      노선명: routeName,
      정류장명: stopName,
      화면_버전: uiVersion === "hub" ? "허브" : uiVersion,
    });
  },

  busRouteSaved: (action: "추가" | "삭제", routeName: string) => {
    trackEvent("[인입런] 즐겨찾기 노선 변경", {
      동작: action,
      노선명: routeName,
    });
  },

  // --- 3. 식당·공지·학사일정·캠퍼스맵·동아리·전화번호부 ---

  cafeteriaViewed: (cafeteriaName: string, day: string) => {
    trackEvent("[식당 메뉴] 조회", {
      식당명: cafeteriaName,
      요일: day,
    });
  },

  noticeViewed: (
    category: string,
    title: string,
    isFromSearch: boolean = false,
    location?: string,
  ) => {
    trackEvent("[학교 공지] 조회", {
      공지_유형: "학교",
      카테고리: category,
      제목: title,
      검색_경유_여부: isFromSearch,
      위치: location || (isFromSearch ? "학교 공지 검색" : "학교 공지 목록"),
    });
  },

  deptNoticeViewed: (
    deptName: string,
    title: string,
    isFromSearch: boolean = false,
    location?: string,
  ) => {
    trackEvent("[학과 공지] 조회", {
      공지_유형: "학과",
      학과명: deptName,
      제목: title,
      검색_경유_여부: isFromSearch,
      위치: location || (isFromSearch ? "학과 공지 검색" : "학과 공지 목록"),
    });
  },

  academicCalendarMonthChanged: (
    year: number,
    month: number,
    direction: "Prev" | "Next" | "이전" | "다음",
  ) => {
    trackEvent("[학사 일정] 월 변경", {
      연도: year,
      월: month,
      방향: direction === "Prev" ? "이전" : direction === "Next" ? "다음" : direction,
    });
  },

  calendarDateClicked: (date: string) => {
    trackEvent("[학사 일정] 날짜 클릭", {
      클릭_날짜: date,
    });
  },

  calendarNotificationClicked: () => {
    trackEvent("[학사 일정] 알림 설정 버튼 클릭", {});
  },

  scheduleModalViewed: (
    source: "Calendar" | "Dept Notice" | "학사일정" | "학과공지",
    scheduleCount: number,
  ) => {
    trackEvent("[학사 일정] 상세 모달 조회", {
      출처:
        source === "Calendar"
          ? "학사일정"
          : source === "Dept Notice"
            ? "학과공지"
            : source,
      일정_개수: scheduleCount,
    });
  },

  scheduleInteraction: (
    actionType: "Toggle Detail" | "View Original Notice" | "상세 토글" | "원문 보기",
    title: string,
    type: "school" | "dept",
  ) => {
    trackEvent("[학사 일정] 상세 모달 상호작용", {
      동작_유형:
        actionType === "Toggle Detail"
          ? "상세 토글"
          : actionType === "View Original Notice"
            ? "원문 보기"
            : actionType,
      일정_제목: title,
      일정_유형: type === "school" ? "학교" : "학과",
    });
  },

  campusMapTabSwitched: (tabName: string) => {
    trackEvent("[캠퍼스맵] 탭 전환", {
      탭_이름: tabName,
    });
  },

  campusMapPlaceSelected: (
    placeName: string,
    category: string,
    method: "List" | "Marker" | "목록" | "마커",
  ) => {
    trackEvent("[캠퍼스맵] 장소 선택", {
      장소명: placeName,
      카테고리: category,
      선택_방식: method === "List" ? "목록" : method === "Marker" ? "마커" : method,
    });
  },

  campusMapTrackingToggled: (isEnabled: boolean) => {
    trackEvent("[캠퍼스맵] 내 위치 버튼", {
      활성_여부: isEnabled,
    });
  },

  clubCategorySelected: (category: string) => {
    trackEvent("[동아리] 카테고리 선택", {
      카테고리: category,
    });
  },

  clubExternalLinkClicked: (
    clubName: string,
    linkType: "Intro" | "Homepage" | "소개" | "홈페이지",
  ) => {
    trackEvent("[동아리] 외부 링크 클릭", {
      동아리명: clubName,
      링크_유형:
        linkType === "Intro" ? "소개" : linkType === "Homepage" ? "홈페이지" : linkType,
    });
  },

  clubRecruitViewed: (clubName: string) => {
    trackEvent("[동아리] 공고 조회", {
      동아리명: clubName,
    });
  },

  phonebookSearchPerformed: (
    keyword: string,
    category: string,
    section: string,
  ) => {
    trackEvent("[전화번호부] 검색", {
      검색어: keyword,
      카테고리: category,
      구분: section,
    });
  },

  phonebookDetailViewed: (name: string, kind: "person" | "office") => {
    trackEvent("[전화번호부] 상세 조회", {
      대상명: name,
      대상_유형: kind === "person" ? "교직원" : "부서",
    });
  },

  phonebookInteraction: (
    actionType: "Call" | "Copy" | "Email" | "Visit" | "전화" | "복사" | "이메일" | "방문",
    entryName: string,
    label: string,
  ) => {
    const actionMap: Record<string, string> = {
      Call: "전화",
      Copy: "복사",
      Email: "이메일",
      Visit: "방문",
    };
    trackEvent("[전화번호부] 상호작용", {
      동작_유형: actionMap[actionType] ?? actionType,
      대상명: entryName,
      항목명: label,
    });
  },

  // --- 4. 커뮤니티(TIPS) · 검색 · 강의평 · 총학생회 ---

  tipViewed: (category: string, title: string) => {
    trackEvent("[TIPS] 글 조회", {
      카테고리: category,
      제목: title,
    });
  },

  boardInteraction: (
    actionType: "Write" | "Comment" | "Like" | "Scrap" | "작성" | "댓글" | "좋아요" | "스크랩",
    boardType: string,
    category?: string,
  ) => {
    const actionMap: Record<string, string> = {
      Write: "작성",
      Comment: "댓글",
      Like: "좋아요",
      Scrap: "스크랩",
    };
    const koAction = actionMap[actionType] ?? actionType;
    trackEvent("[TIPS] 상호작용", {
      동작_유형: koAction,
      게시판_유형: boardType,
      카테고리: category,
    });
    if (koAction === "작성") {
      mixpanelTrack.contentCreated("tips", "post", { 카테고리: category });
    } else if (koAction === "댓글") {
      mixpanelTrack.contentCreated("tips", "comment", {
        대댓글_여부: category === "Re-Reply" || category === "대댓글",
      });
    }
  },

  searchPerformed: (
    searchType: "Phonebook" | "Post" | "Notice" | "Unified" | "전화번호부" | "게시글" | "공지" | "통합",
    keyword: string,
    resultCount: number,
  ) => {
    const typeMap: Record<string, string> = {
      Phonebook: "전화번호부",
      Post: "게시글",
      Notice: "공지",
      Unified: "통합",
    };
    trackEvent("[검색] 검색 수행", {
      검색_유형: typeMap[searchType] ?? searchType,
      검색어: keyword,
      결과_개수: resultCount,
    });
  },

  courseReviewAction: (
    action: "검색" | "목록_조회" | "작성_완료" | "작성_실패" | "필터_변경",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent(`[강의평] ${action.replace(/_/g, " ")}`, properties);
  },

  councilAction: (
    action: "탭_전환" | "공지_조회" | "청원_조회" | "청원_동의" | "청원_작성",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent(`[총학생회] ${action.replace(/_/g, " ")}`, properties);
  },

  // --- 5. 가입 · 로그인 · 온보딩 · 포털 연동 · 신입생 ---

  signUp: (properties?: {
    studentYear?: number;
    method?: "school_portal" | "freshman";
  }) => {
    trackEvent("[인증] 회원가입 완료", {
      가입_방식: properties?.method === "freshman" ? "신입생" : "학교_포털",
      입학_연도: properties?.studentYear,
    });
  },

  loginAttempted: () => {
    trackEvent("[인증] 로그인 시도");
  },

  loginSucceeded: (properties: {
    isNewMember: boolean | null;
    durationMs: number;
    timeOnScreenMs: number;
  }) => {
    trackEvent("[인증] 로그인 성공", {
      신규_회원_여부: properties.isNewMember,
      요청_소요_시간_ms: Math.round(properties.durationMs),
      화면_체류_시간_ms: Math.round(properties.timeOnScreenMs),
    });
  },

  loginFailed: (properties: {
    reason: "invalid_credentials" | "server_error" | "network_error" | "unknown";
    status?: number;
    durationMs: number;
  }) => {
    trackEvent("[인증] 로그인 실패", {
      실패_사유: LOGIN_FAIL_REASON_LABEL[properties.reason] ?? properties.reason,
      http_상태코드: properties.status,
      요청_소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  onboardingProfileCompleted: (properties: {
    hasDepartment: boolean;
    hasRealName: boolean;
    nicknameChanged: boolean;
  }) => {
    trackEvent("[온보딩] 프로필 설정 완료", {
      약관_동의_여부: true,
      학과_입력_여부: properties.hasDepartment,
      실명_입력_여부: properties.hasRealName,
      닉네임_변경_여부: properties.nicknameChanged,
    });
  },

  onboardingFirstHomeViewed: () => {
    trackEvent("[온보딩] 첫 홈 진입");
  },

  academicSyncStarted: (properties: {
    entryPoint: "home_banner" | "onboarding";
    isAppEnv: boolean;
  }) => {
    trackEvent("[포털 연동] 학적 인증 시작", {
      진입_경로: ENTRY_POINT_LABEL[properties.entryPoint] ?? properties.entryPoint,
      앱_환경_여부: properties.isAppEnv,
    });
  },

  academicSyncSucceeded: (properties: {
    entryPoint: "home_banner" | "onboarding";
    hasDepartmentCode: boolean;
    durationMs: number;
    freshmanMerged?: boolean;
  }) => {
    trackEvent("[포털 연동] 학적 인증 성공", {
      진입_경로: ENTRY_POINT_LABEL[properties.entryPoint] ?? properties.entryPoint,
      학과코드_추출_여부: properties.hasDepartmentCode,
      소요_시간_ms: Math.round(properties.durationMs),
      신입생_계정_통합_여부: properties.freshmanMerged,
    });
  },

  academicSyncFailed: (properties: {
    entryPoint: "home_banner" | "onboarding";
    stage:
      | "env_check"
      | "save_account"
      | "app_bridge"
      | "parse"
      | "server_api"
      | "unknown"
      | BridgeFailureStage;
    errorCode?: string;
    httpStatus?: number;
    errorMessage?: unknown;
    durationMs: number;
    missingFields?: string[];
    isTimeout?: boolean;
    hasPortalConsent?: boolean;
  }) => {
    const mappedStage = SYNC_STAGE_LABEL[properties.stage] ?? properties.stage;
    trackEvent("[포털 연동] 학적 인증 실패", {
      진입_경로: ENTRY_POINT_LABEL[properties.entryPoint] ?? properties.entryPoint,
      ...buildBridgeDebugProps({
        bridgeAction: "fetchAcademicInfo",
        stage: mappedStage as BridgeFailureStage,
        errorCode: properties.errorCode,
        httpStatus: properties.httpStatus,
        errorMessage: properties.errorMessage,
        durationMs: properties.durationMs,
        isTimeout: properties.isTimeout,
        hasPortalConsent: properties.hasPortalConsent,
        extra: properties.missingFields?.length
          ? { 누락_필드: properties.missingFields }
          : undefined,
      }),
    });
  },

  academicSyncBannerDismissed: (properties: { memberType: string }) => {
    trackEvent("[포털 연동] 학적 인증 배너 닫기", {
      회원_유형: properties.memberType,
    });
  },

  onboardingStepViewed: (properties: {
    step: string;
    memberType: string;
    isAppEnv: boolean;
    academicLocked: boolean;
  }) => {
    trackEvent("[온보딩] 단계 진입", {
      단계: properties.step,
      회원_유형: properties.memberType,
      앱_환경_여부: properties.isAppEnv,
      학적_잠금_여부: properties.academicLocked,
    });
  },

  onboardingPortalSkipped: (properties: {
    reason: "manual_chosen" | "after_error" | "web_env";
  }) => {
    trackEvent("[온보딩] 포털 연동 건너뛰기", {
      건너뛰기_사유: SKIP_REASON_LABEL[properties.reason] ?? properties.reason,
    });
  },

  onboardingCompleted: (properties: {
    memberType: string;
    isAcademicVerified: boolean;
    realNameSource: "PORTAL_SCRAPE" | "MANUAL";
    hasDepartment: boolean;
    durationMs: number;
  }) => {
    trackEvent("[온보딩] 완료", {
      회원_유형: properties.memberType,
      학적_인증_여부: properties.isAcademicVerified,
      실명_출처: properties.realNameSource === "PORTAL_SCRAPE" ? "포털_연동" : "직접_입력",
      학과_입력_여부: properties.hasDepartment,
      소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  onboardingFailed: (properties: {
    step: string;
    httpStatus?: number;
    errorCode?: string;
    errorMessage?: unknown;
    durationMs: number;
  }) => {
    trackEvent("[온보딩] 저장 실패", {
      단계: properties.step,
      http_상태코드: properties.httpStatus,
      오류_코드: properties.errorCode,
      오류_메시지: sanitizeErrorMessage(properties.errorMessage),
      소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  portalAccountLinkStarted: (properties: {
    mode: "page" | "modal";
    isRelink: boolean;
    isAppEnv: boolean;
  }) => {
    trackEvent("[포털 연동] 계정 연동 시작", {
      화면_방식: properties.mode === "page" ? "페이지" : "모달",
      재연동_여부: properties.isRelink,
      앱_환경_여부: properties.isAppEnv,
    });
  },

  portalAccountLinkSucceeded: (properties: {
    mode: "page" | "modal";
    isRelink: boolean;
    verifiedAcademic: boolean;
    academicErrorCode?: string;
    durationMs: number;
  }) => {
    trackEvent("[포털 연동] 계정 연동 성공", {
      화면_방식: properties.mode === "page" ? "페이지" : "모달",
      재연동_여부: properties.isRelink,
      학적_검증_여부: properties.verifiedAcademic,
      학적_오류_코드: properties.academicErrorCode,
      소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  portalAccountLinkFailed: (properties: {
    mode: "page" | "modal";
    isRelink: boolean;
    stage:
      | "env_check"
      | "save_account"
      | "verify_academic"
      | "unknown"
      | BridgeFailureStage;
    errorCode?: string;
    errorMessage?: unknown;
    durationMs: number;
    hasPortalConsent?: boolean;
  }) => {
    const mappedStage = SYNC_STAGE_LABEL[properties.stage] ?? properties.stage;
    trackEvent("[포털 연동] 계정 연동 실패", {
      화면_방식: properties.mode === "page" ? "페이지" : "모달",
      재연동_여부: properties.isRelink,
      ...buildBridgeDebugProps({
        bridgeAction: "savePortalAccount",
        stage: mappedStage as BridgeFailureStage,
        errorCode: properties.errorCode,
        errorMessage: properties.errorMessage,
        durationMs: properties.durationMs,
        hasPortalConsent: properties.hasPortalConsent,
      }),
    });
  },

  portalAccountDeleted: (success: boolean, debug?: Partial<BridgeDebugParams>) => {
    trackEvent(success ? "[포털 연동] 계정 해제 완료" : "[포털 연동] 계정 해제 실패", {
      ...(debug
        ? buildBridgeDebugProps({ bridgeAction: "deletePortalAccount", ...debug })
        : {}),
    });
  },

  portalConsentSheetEvent: (
    event: "노출" | "동의" | "거부",
    sourceAction?: string,
  ) => {
    trackEvent(`[포털 연동] 동의 시트 ${event}`, {
      호출_액션: sourceAction,
    });
  },

  portalAutoSyncEvent: (
    event: "시작" | "성공" | "실패" | "건너뜀",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent(`[포털 연동] 자동 동기화 ${event}`, properties);
  },

  freshmanConvertStarted: () => {
    trackEvent("[신입생 전환] 시작");
  },

  freshmanConvertSucceeded: (properties: {
    portalSaved: boolean;
    durationMs: number;
  }) => {
    trackEvent("[신입생 전환] 성공", {
      포털_저장_여부: properties.portalSaved,
      소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  freshmanConvertFailed: (properties: {
    httpStatus?: number;
    errorCode?: string;
    errorMessage?: unknown;
    durationMs: number;
  }) => {
    trackEvent("[신입생 전환] 실패", {
      http_상태코드: properties.httpStatus,
      오류_코드: properties.errorCode,
      오류_메시지: sanitizeErrorMessage(properties.errorMessage),
      소요_시간_ms: Math.round(properties.durationMs),
    });
  },

  freshmanLoginOpened: (properties: { isAppEnv: boolean }) => {
    trackEvent("[신입생 로그인] 모달 열기", {
      앱_환경_여부: properties.isAppEnv,
    });
  },

  freshmanLoginClosed: (properties: {
    hadError: boolean;
    attemptCount: number;
    isLoading: boolean;
    timeOnModalMs: number;
  }) => {
    trackEvent("[신입생 로그인] 모달 닫기", {
      오류_발생_여부: properties.hadError,
      시도_횟수: properties.attemptCount,
      로딩_중_이탈_여부: properties.isLoading,
      모달_체류_시간_ms: Math.round(properties.timeOnModalMs),
    });
  },

  freshmanLoginStarted: (properties: {
    isAppEnv: boolean;
    attemptCount: number;
    examNoLength: number;
    nameLength: number;
  }) => {
    trackEvent("[신입생 로그인] 시도", {
      앱_환경_여부: properties.isAppEnv,
      시도_횟수: properties.attemptCount,
      수험번호_길이: properties.examNoLength,
      이름_길이: properties.nameLength,
    });
  },

  freshmanLoginBridgeSucceeded: (properties: {
    attemptCount: number;
    bridgeDurationMs: number;
    hasDept: boolean;
    hasAppCheckToken: boolean;
    userGbn?: string;
  }) => {
    trackEvent("[신입생 로그인] 브릿지 인증 성공", {
      시도_횟수: properties.attemptCount,
      브릿지_소요_시간_ms: Math.round(properties.bridgeDurationMs),
      학과_추출_여부: properties.hasDept,
      앱체크_토큰_유무: properties.hasAppCheckToken,
      사용자_구분: properties.userGbn,
    });
  },

  freshmanLoginSucceeded: (properties: {
    attemptCount: number;
    bridgeDurationMs: number;
    serverDurationMs: number;
    totalDurationMs: number;
    hasDept: boolean;
    hasAppCheckToken: boolean;
    isNewMember: boolean | null;
  }) => {
    trackEvent("[신입생 로그인] 성공", {
      시도_횟수: properties.attemptCount,
      브릿지_소요_시간_ms: Math.round(properties.bridgeDurationMs),
      서버_소요_시간_ms: Math.round(properties.serverDurationMs),
      전체_소요_시간_ms: Math.round(properties.totalDurationMs),
      학과_추출_여부: properties.hasDept,
      앱체크_토큰_유무: properties.hasAppCheckToken,
      신규_회원_여부: properties.isNewMember,
    });
  },

  freshmanLoginFailed: (properties: {
    stage: "env_check" | "app_bridge" | "server_api" | "unknown" | BridgeFailureStage;
    attemptCount: number;
    errorCode?: string;
    httpStatus?: number;
    axiosCode?: string;
    errorMessage?: unknown;
    hasAppCheckToken?: boolean;
    hasDept?: boolean;
    bridgeDurationMs?: number;
    serverDurationMs?: number;
    totalDurationMs: number;
  }) => {
    const mappedStage = SYNC_STAGE_LABEL[properties.stage] ?? properties.stage;
    trackEvent("[신입생 로그인] 실패", {
      시도_횟수: properties.attemptCount,
      ...buildBridgeDebugProps({
        bridgeAction: "requestFreshmanAuth",
        stage: mappedStage as BridgeFailureStage,
        errorCode: properties.errorCode,
        httpStatus: properties.httpStatus,
        axiosCode: properties.axiosCode,
        errorMessage: properties.errorMessage,
        durationMs: properties.totalDurationMs,
        extra: {
          앱체크_토큰_유무: properties.hasAppCheckToken,
          학과_추출_여부: properties.hasDept,
          브릿지_소요_시간_ms:
            properties.bridgeDurationMs != null
              ? Math.round(properties.bridgeDurationMs)
              : undefined,
          서버_소요_시간_ms:
            properties.serverDurationMs != null
              ? Math.round(properties.serverDurationMs)
              : undefined,
          전체_소요_시간_ms: Math.round(properties.totalDurationMs),
        },
      }),
    });
  },

  // --- 6. App Bridge 도메인 전용 (이러닝 · 도서관 · 포털 스크래핑 · 워치 · 나우바 · 에이전트 · 네이티브 유틸) ---

  lmsEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[이러닝] ${action}`, properties);
  },

  lmsBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[이러닝] ${action}`, buildBridgeDebugProps(debug));
  },

  libraryEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[도서관] ${action}`, properties);
  },

  libraryBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[도서관] ${action}`, buildBridgeDebugProps(debug));
  },

  portalScrapingEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[포털 연동] ${action}`, properties);
  },

  portalScrapingFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[포털 연동] ${action}`, buildBridgeDebugProps(debug));
  },

  dormitoryEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[기숙사] ${action}`, properties);
  },

  dormitoryBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[기숙사] ${action}`, buildBridgeDebugProps(debug));
  },

  smartWatchEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[스마트 감시] ${action}`, properties);
  },

  smartWatchBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[스마트 감시] ${action}`, buildBridgeDebugProps(debug));
  },

  nowBarEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[나우바] ${action}`, properties);
  },

  nowBarBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[나우바] ${action}`, buildBridgeDebugProps(debug));
  },

  nativeUtilEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[네이티브] ${action}`, properties);
  },

  nativeUtilFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[네이티브] ${action}`, buildBridgeDebugProps(debug));
  },

  agentEvent: (action: string, properties?: Record<string, unknown>) => {
    trackEvent(`[에이전트] ${action}`, properties);
  },

  agentBridgeFailed: (action: string, debug: BridgeDebugParams) => {
    trackEvent(`[에이전트] ${action}`, buildBridgeDebugProps(debug));
  },

  // --- 7. 알림 및 공지알리미 ---

  notificationClicked: (properties: {
    notification_id: string;
    notification_type?: string;
    campaign_id?: string;
    source: "push" | "inbox";
    target_screen?: string;
    target_id?: number;
    sent_at?: string;
    clicked_at: string;
  }) => {
    trackEvent("알림 클릭", {
      알림_id: properties.notification_id,
      알림_유형: properties.notification_type,
      캠페인_id: properties.campaign_id,
      유입_출처: properties.source === "push" ? "푸시" : "알림함",
      대상_화면: properties.target_screen,
      대상_id: properties.target_id,
      발송_시각: properties.sent_at,
      클릭_시각: properties.clicked_at,
    });
  },

  notificationSettingsOpened: (location: string, tab?: string) => {
    trackEvent("[공지알리미] 설정 진입", {
      위치: location,
      탭_이름: tab,
    });
  },

  noticeSettingTabSwitched: (toTab: string) => {
    trackEvent("[공지알리미] 탭 전환", {
      이동_탭: toTab,
    });
  },

  noticeCategoryToggled: (
    category: string,
    isSubscribed: boolean,
    location?: string,
  ) => {
    trackEvent("[공지알리미] 학교 공지 카테고리 토글", {
      공지_유형: "학교",
      카테고리: category,
      구독_여부: isSubscribed,
      위치: location,
    });
  },

  noticeKeywordAdded: (
    noticeType: "School" | "Department",
    keyword: string,
    extraInfo?: string,
    location?: string,
    isExcluded: boolean = false,
  ) => {
    const properties: Record<string, unknown> = {
      공지_유형: noticeType === "School" ? "학교" : "학과",
      키워드: keyword,
      제외_키워드_여부: isExcluded,
      위치: location,
    };
    if (noticeType === "School") {
      properties.카테고리_범위 = extraInfo || "전체";
    } else {
      properties.학과명 = extraInfo;
    }

    trackEvent("[공지알리미] 키워드 추가", properties);
    mixpanelTrack.contentCreated("notice_alert", "keyword", {
      공지_유형: noticeType === "School" ? "학교" : "학과",
      제외_키워드_여부: isExcluded,
    });
  },

  noticeKeywordDeleted: (
    noticeType: "School" | "Department",
    keyword: string,
    extraInfo?: string,
    location?: string,
    isExcluded: boolean = false,
  ) => {
    const properties: Record<string, unknown> = {
      공지_유형: noticeType === "School" ? "학교" : "학과",
      키워드: keyword,
      제외_키워드_여부: isExcluded,
      위치: location,
    };
    if (noticeType === "School") {
      properties.카테고리_범위 = extraInfo || "전체";
    } else {
      properties.학과명 = extraInfo;
    }

    trackEvent("[공지알리미] 키워드 삭제", properties);
  },

  noticeAllToggled: (
    departmentName: string,
    isSubscribed: boolean,
    location?: string,
  ) => {
    trackEvent("[공지알리미] 학과 공지 전체 토글", {
      공지_유형: "학과",
      학과명: departmentName,
      구독_여부: isSubscribed,
      위치: location,
    });
  },

  // --- 8. 홈 위젯 · 프로모션 · 마이페이지 ---

  widgetImpression: (widgetName: string, location: string) => {
    trackEvent("[홈 위젯] 노출", {
      위젯명: widgetName,
      위치: location,
    });
  },

  promotionImpression: (promoName: string, location: string) => {
    trackEvent("[프로모션/배너] 노출", {
      프로모션명: promoName,
      위치: location,
    });
  },

  promotionClicked: (
    promoName: string,
    actionType: string,
    location: string,
  ) => {
    trackEvent("[프로모션/배너] 클릭", {
      프로모션명: promoName,
      동작_유형: actionType,
      위치: location,
    });
  },

  mypageMenuClicked: (menuName: string) => {
    trackEvent("[마이페이지] 메뉴 클릭", {
      메뉴명: menuName,
    });
  },

  profileUpdated: (updatedFields: string[]) => {
    trackEvent("[내정보] 프로필 수정 완료", {
      수정_항목: updatedFields,
    });
  },

  userLoggedOut: () => {
    trackEvent("사용자 로그아웃");
    resetMixpanel();
  },

  userAccountDeleted: (reason?: string) => {
    trackEvent("회원 탈퇴", {
      탈퇴_사유: reason,
    });
    resetMixpanel();
  },

  // --- 9. 축제 ---

  festivalCategorySwitched: (categoryName: string) => {
    trackEvent("[축제] 카테고리 탭 전환", {
      카테고리: categoryName,
    });
  },

  festivalDetailViewed: (infoType: string, infoTitle: string) => {
    trackEvent("[축제] 상세 정보 조회", {
      정보_유형: infoType,
      제목: infoTitle,
    });
  },

  festivalChatEntered: (roomId: number) => {
    trackEvent("[축제] 채팅방 진입", {
      채팅방_id: roomId,
    });
  },

  // --- 10. 채팅 · 친구 ---

  chatMessageSent: (
    roomId: string,
    isAnonymous: boolean,
    hasImage: boolean,
    isFestivalChat: boolean = false,
  ) => {
    trackEvent("[채팅] 메시지 전송", {
      채팅방_id: roomId,
      익명_여부: isAnonymous,
      이미지_첨부_여부: hasImage,
      축제_채팅_여부: isFestivalChat,
    });
  },

  chatTabSwitched: (tabName: string) => {
    trackEvent("[채팅] 탭 전환", {
      탭_이름: tabName,
    });
  },

  chatRoomClicked: (roomId: number, roomType: string) => {
    trackEvent("[채팅] 채팅방 클릭", {
      채팅방_id: roomId,
      채팅방_유형: roomType,
    });
  },

  chatRoomEntered: (roomId: string, properties?: Record<string, unknown>) => {
    trackEvent("[채팅] 채팅방 진입", {
      채팅방_id: roomId,
      ...properties,
    });
  },

  friendActionClicked: (actionName: string) => {
    trackEvent("[친구] 기능 클릭", {
      기능명: actionName,
    });
  },

  chatRoomMenuClicked: (featureName: string, roomId: string) => {
    trackEvent("[채팅] 메뉴 클릭", {
      기능명: featureName,
      채팅방_id: roomId,
    });
  },

  chatPushToggled: (isEnabled: boolean, location?: string) => {
    trackEvent("[채팅] 푸시 알림 토글", {
      활성_여부: isEnabled,
      위치: location,
    });
  },

  friendAdded: (properties: {
    method: "요청 수락" | "초대 링크";
    location: string;
    friendId?: number;
  }) => {
    trackEvent("[친구] 친구 추가 완료", {
      추가_방식: properties.method,
      위치: properties.location,
      친구_id: properties.friendId,
    });
  },

  // --- 11. 시간표 ---

  timetableViewed: (
    pageName: string,
    properties?: {
      semester?: string;
      timetable_count?: number;
      course_count?: number;
      is_logged_in?: boolean;
    },
  ) => {
    trackEvent("[시간표] 화면 조회", {
      화면_이름: pageName,
      학기: properties?.semester,
      시간표_개수: properties?.timetable_count,
      강의_개수: properties?.course_count,
      로그인_여부: properties?.is_logged_in,
    });
  },

  timetableFeatureClicked: (
    featureName: string,
    location: string,
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 기능 클릭", {
      기능명: featureName,
      위치: location,
      ...properties,
    });
  },

  timetableActionCompleted: (
    actionType:
      | "생성"
      | "이름 변경"
      | "삭제"
      | "대표 설정"
      | "공개 범위 변경"
      | "테마 변경"
      | "링크 공유",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 관리 액션 완료", {
      동작_유형: actionType,
      ...properties,
    });
  },

  timetableItemActionCompleted: (
    actionType: "강의 추가" | "직접 일정 추가" | "직접 일정 수정" | "항목 삭제",
    itemType: "강의" | "직접 일정",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 항목 액션 완료", {
      동작_유형: actionType,
      항목_유형: itemType,
      ...properties,
    });
    if (actionType === "강의 추가" || actionType === "직접 일정 추가") {
      mixpanelTrack.contentCreated(
        "timetable",
        actionType === "강의 추가" ? "timetable_course" : "timetable_custom_item",
      );
    }
  },

  timetableCourseSearchAction: (
    actionType: "필터 열기" | "필터 적용" | "필터 초기화" | "강의 펼치기",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 강의 검색 액션", {
      동작_유형: actionType,
      ...properties,
    });
  },

  timetableCompareAction: (
    actionType: "탭 전환" | "친구 선택" | "공강 선택" | "공유",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 비교 액션", {
      동작_유형: actionType,
      ...properties,
    });
  },

  friendTimetableViewed: (properties: {
    friendId: number;
    visibility: "PUBLIC" | "PROTECTED";
    entry: "채팅방" | "친구";
  }) => {
    trackEvent("[시간표] 친구 시간표 조회", {
      친구_id: properties.friendId,
      공개_범위: properties.visibility === "PUBLIC" ? "전체_공개" : "친구_공개",
      진입_경로: properties.entry,
    });
  },

  timetableCompareStarted: (properties: {
    tab: string;
    entry: "채팅방" | "친구";
    friendCount: number;
  }) => {
    trackEvent("[시간표] 비교 시작", {
      탭_이름: properties.tab,
      진입_경로: properties.entry,
      친구_수: properties.friendCount,
    });
  },

  timetableCompareCompleted: (properties: {
    tab: string;
    entry: "채팅방" | "친구";
    friendCount: number;
    visibleFriendCount: number;
    unavailableFriendCount: number;
    freeSlotCount?: number;
  }) => {
    trackEvent("[시간표] 비교 완료", {
      탭_이름: properties.tab,
      진입_경로: properties.entry,
      친구_수: properties.friendCount,
      조회_가능_친구_수: properties.visibleFriendCount,
      조회_불가_친구_수: properties.unavailableFriendCount,
      결과_유무: properties.visibleFriendCount > 0,
      공강_칸_수: properties.freeSlotCount,
    });
  },

  friendCompareExposed: (
    location: string,
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 친구 비교 노출", {
      위치: location,
      ...properties,
    });
  },

  timetableWizardAction: (
    actionType: "시작" | "단계 완료" | "추천 생성" | "후보 선택" | "저장",
    properties?: Record<string, unknown>,
  ) => {
    trackEvent("[시간표] 마법사 액션", {
      동작_유형: actionType,
      ...properties,
    });
  },

  // --- 12. 운영/기술 이벤트 ---

  pwaCleanupCompleted: (properties: {
    hadController: boolean;
    unregisteredCount: number;
    deletedCacheCount: number;
    scopes: string[];
  }) => {
    trackEvent("[PWA] 잔재 정리 완료", {
      제어_워커_존재_여부: properties.hadController,
      해제_워커_수: properties.unregisteredCount,
      삭제_캐시_수: properties.deletedCacheCount,
      스코프_목록: properties.scopes,
    });
  },

  pwaCleanupFailed: (properties: {
    hadController: boolean;
    errorMessage: string;
  }) => {
    trackEvent("[PWA] 잔재 정리 실패", {
      제어_워커_존재_여부: properties.hadController,
      오류_메시지: sanitizeErrorMessage(properties.errorMessage),
    });
  },

  // --- 13. 시간 맞추기(일정 조율) ---

  pollCreate: (properties: {
    pollId: number;
    entry: "STANDALONE" | "CHAT";
    isRecurring: boolean;
    duration: string;
    hasDeadline: boolean;
  }) => {
    trackEvent("[시간 맞추기] 생성", {
      투표_id: properties.pollId,
      진입_경로: properties.entry === "CHAT" ? "채팅방" : "단독_진입",
      반복_여부: properties.isRecurring,
      소요_시간: properties.duration,
      마감기한_여부: properties.hasDeadline,
    });
    mixpanelTrack.contentCreated("schedule_poll", "poll", {
      진입_경로: properties.entry === "CHAT" ? "채팅방" : "단독_진입",
    });
  },

  pollLinkOpen: (properties: {
    pollId: number;
    loggedIn: boolean;
    hasTimetable: boolean | null;
  }) => {
    trackEvent("[시간 맞추기] 링크 열기", {
      투표_id: properties.pollId,
      로그인_여부: properties.loggedIn,
      시간표_보유_여부: properties.hasTimetable,
    });
  },

  pollJoin: (properties: {
    pollId: number;
    joinSource: string;
    isCreator: boolean;
  }) => {
    trackEvent("[시간 맞추기] 참여", {
      투표_id: properties.pollId,
      참여_출처: properties.joinSource,
      생성자_여부: properties.isCreator,
    });
  },

  pollOverlayToggleCourse: (pollId: number, included: boolean) => {
    trackEvent("[시간 맞추기] 내 시간표 겹쳐보기 토글", {
      투표_id: pollId,
      포함_여부: included,
    });
  },

  pollModeToggle: (pollId: number, toMode: string) => {
    trackEvent("[시간 맞추기] 입력 모드 전환", {
      투표_id: pollId,
      변경_모드: toMode,
    });
  },

  pollSubmit: (properties: {
    pollId: number;
    availableCount: number;
    importedCount: number;
    via: "SUBMIT" | "ANYTIME";
    isUpdate: boolean;
  }) => {
    trackEvent("[시간 맞추기] 제출", {
      투표_id: properties.pollId,
      가능_시간_수: properties.availableCount,
      불러온_시간_수: properties.importedCount,
      제출_방식: properties.via === "ANYTIME" ? "언제든_가능" : "직접_제출",
      수정_여부: properties.isUpdate,
    });
  },

  pollShare: (properties: {
    pollId: number;
    kind: "INVITE" | "RESULT";
    version: number | null;
    chatRoomCount: number;
    friendCount: number;
    external?: "SHARE_SHEET" | "COPY_LINK";
  }) => {
    trackEvent("[시간 맞추기] 공유", {
      투표_id: properties.pollId,
      공유_유형: properties.kind === "INVITE" ? "초대" : "결과",
      결과_버전: properties.version,
      채팅방_수: properties.chatRoomCount,
      친구_수: properties.friendCount,
      외부_공유_방식:
        properties.external === "SHARE_SHEET"
          ? "공유_시트"
          : properties.external === "COPY_LINK"
            ? "링크_복사"
            : undefined,
    });
  },

  pollAddToTimetable: (pollId: number, version: number) => {
    trackEvent("[시간 맞추기] 시간표에 추가", {
      투표_id: pollId,
      결과_버전: version,
    });
  },

  // --- 14. 실명 입력 유도 ---

  realNamePromptShown: (source: string) => {
    trackEvent("[내정보] 실명 입력 유도 노출", {
      출처: source === "FORCED_REDIRECT" ? "강제_이동" : source,
    });
  },

  realNameSaved: (source: string) => {
    trackEvent("[내정보] 실명 저장 완료", {
      출처: source,
    });
  },

  // --- 15. 건의사항 (관리자 상태 변경은 일반 지표 오염 방지를 위해 제외) ---

  suggestionFormOpened: (location: string) => {
    trackEvent("[건의사항] 작성 화면 열기", {
      위치: location,
    });
  },

  suggestionSubmitted: (properties: {
    category: string;
    imageCount: number;
    success: boolean;
    failureReason?: string;
  }) => {
    trackEvent("[건의사항] 제출", {
      카테고리: properties.category,
      이미지_개수: properties.imageCount,
      성공_여부: properties.success,
      실패_사유: sanitizeErrorMessage(properties.failureReason),
    });
  },

  suggestionListViewed: (total: number) => {
    trackEvent("[건의사항] 목록 조회", {
      전체_개수: total,
    });
  },

  suggestionDetailViewed: (properties: {
    suggestionId: number;
    category: string;
    status: string;
    imageCount: number;
  }) => {
    trackEvent("[건의사항] 상세 조회", {
      건의_id: properties.suggestionId,
      카테고리: properties.category,
      상태: properties.status,
      이미지_개수: properties.imageCount,
    });
  },

  suggestionDeleted: (suggestionId: number, isAdmin: boolean) => {
    if (isAdmin) return;
    trackEvent("[건의사항] 삭제", {
      건의_id: suggestionId,
    });
  },

  /**
   * @deprecated 관리자 액션은 일반 사용자 지표 오염 방지를 위해 수집하지 않는다.
   */
  adminSuggestionStatusChanged: (
    ..._args: [suggestionId?: number, fromStatus?: string, toStatus?: string]
  ) => {
    void _args;
    // 수집 제외 (no-op)
  },
};
