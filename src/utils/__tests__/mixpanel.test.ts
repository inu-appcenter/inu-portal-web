import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildBridgeDebugProps,
  classifyBridgeFailureStage,
  getSignupCohort,
  getStudentYear,
  sanitizeErrorMessage,
} from "../mixpanel";
import { resolvePageMeta } from "../mixpanelPageMap";

describe("getStudentYear", () => {
  it("학번 앞 4자리를 입학연도로 쓴다", () => {
    expect(getStudentYear("202412345")).toBe(2024);
  });

  it("숫자로 시작하지 않으면 undefined", () => {
    expect(getStudentYear("abc")).toBeUndefined();
    expect(getStudentYear(null)).toBeUndefined();
    expect(getStudentYear("")).toBeUndefined();
  });
});

describe("getSignupCohort", () => {
  it("월·ISO 주차 코호트를 만든다", () => {
    expect(getSignupCohort("2026-03-02T10:00:00")).toEqual({
      month: "2026-03",
      week: "2026-W10",
    });
  });

  it("연말·연초는 ISO 주차의 연도를 따른다", () => {
    expect(getSignupCohort("2027-01-01T00:00:00")?.week).toBe("2026-W53");
    expect(getSignupCohort("2024-12-30")?.week).toBe("2025-W01");
  });

  it("값이 없거나 형식이 다르면 undefined", () => {
    expect(getSignupCohort(undefined)).toBeUndefined();
    expect(getSignupCohort("not-a-date")).toBeUndefined();
  });
});

describe("sanitizeErrorMessage", () => {
  it("학번·토큰·이메일을 마스킹하고 200자로 절삭한다", () => {
    const raw =
      "Authorization: Bearer abc.def.ghi user 202412345 mail test@inu.ac.kr password=secretvalue " +
      "가".repeat(250);
    const sanitized = sanitizeErrorMessage(raw) ?? "";
    expect(sanitized).toContain("Bearer [마스킹]");
    expect(sanitized).toContain("[학번_마스킹]");
    expect(sanitized).toContain("[이메일_마스킹]");
    expect(sanitized).toContain("password=[마스킹]");
    expect(sanitized).not.toContain("202412345");
    expect(sanitized).not.toContain("secretvalue");
    expect(sanitized.length).toBeLessThanOrEqual(200);
  });

  it("빈 문자열과 null/undefined는 undefined를 반환한다", () => {
    expect(sanitizeErrorMessage("")).toBeUndefined();
    expect(sanitizeErrorMessage("   ")).toBeUndefined();
    expect(sanitizeErrorMessage(null)).toBeUndefined();
    expect(sanitizeErrorMessage(undefined)).toBeUndefined();
  });
});

describe("classifyBridgeFailureStage", () => {
  it("주요 브릿지 오류 코드를 한국어 실패 단계로 분류한다", () => {
    expect(classifyBridgeFailureStage("NOT_IN_MOBILE_APP")).toBe("환경_확인");
    expect(classifyBridgeFailureStage("CONSENT_DENIED")).toBe("동의_거부");
    expect(classifyBridgeFailureStage("CONSENT_REQUIRED")).toBe("동의_미완료");
    expect(classifyBridgeFailureStage("REQUEST_TIMEOUT")).toBe("타임아웃");
    expect(classifyBridgeFailureStage("AUTH_EXPIRED")).toBe("인증_만료");
    expect(classifyBridgeFailureStage("PARSE_ERROR")).toBe("응답_파싱");
    expect(classifyBridgeFailureStage("NETWORK_ERROR")).toBe("네트워크_오류");
    expect(classifyBridgeFailureStage("SOME_NATIVE_ERR")).toBe("브릿지_호출");
    expect(classifyBridgeFailureStage(undefined, "")).toBe("알_수_없음");
  });
});

describe("buildBridgeDebugProps", () => {
  it("표준 한국어 진단 키를 생성하고 오류 메시지를 마스킹한다", () => {
    const props = buildBridgeDebugProps({
      bridgeAction: "fetchAcademicInfo",
      stage: "타임아웃",
      errorCode: "REQUEST_TIMEOUT",
      errorMessage: "timeout for 202400123",
      durationMs: 15002.6,
      timeoutMs: 15000,
      retryCount: 1,
      hasPortalConsent: true,
      isBridgeAvailable: true,
      extra: { 조회_대상: "학적 정보" },
    });

    expect(props.브릿지_액션).toBe("fetchAcademicInfo");
    expect(props.실패_단계).toBe("타임아웃");
    expect(props.오류_코드).toBe("REQUEST_TIMEOUT");
    expect(props.오류_메시지).toBe("timeout for [학번_마스킹]");
    expect(props.소요_시간_ms).toBe(15003);
    expect(props.타임아웃_여부).toBe(true);
    expect(props.타임아웃_설정_ms).toBe(15000);
    expect(props.재시도_횟수).toBe(1);
    expect(props.포털_동의_여부).toBe(true);
    expect(props.브릿지_지원_여부).toBe(true);
    expect(props.조회_대상).toBe("학적 정보");
  });
});

describe("resolvePageMeta", () => {
  it("정적·동적 경로를 한국어 화면명과 도메인으로 매핑한다", () => {
    expect(resolvePageMeta("/services/lms")).toMatchObject({
      화면_이름: "이러닝 허브",
      도메인: "이러닝",
    });
    expect(resolvePageMeta("/chat/12345")).toMatchObject({
      화면_이름: "채팅방",
      도메인: "채팅",
      경로_패턴: "/chat/:roomId",
    });
  });

  it("관리자 경로와 제거 예정 에이전트 경로는 제외 처리한다", () => {
    expect(resolvePageMeta("/admin").제외_여부).toBe(true);
    expect(resolvePageMeta("/admin/stats").제외_여부).toBe(true);
    expect(resolvePageMeta("/admin/unknown-sub").제외_여부).toBe(true);
    expect(resolvePageMeta("/agent").제외_여부).toBe(true);
    expect(resolvePageMeta("/assistant").제외_여부).toBe(true);
  });
});

describe("Mixpanel SDK 예외 격리", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  const loadWithThrowingSdk = async () => {
    vi.stubEnv("VITE_MIXPANEL_TOKEN", "test-token");
    vi.resetModules();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const quotaError = new Error("QuotaExceededError");
    vi.doMock("mixpanel-browser", () => ({
      default: {
        init: vi.fn(() => {
          throw quotaError;
        }),
        register: vi.fn(() => {
          throw quotaError;
        }),
        track: vi.fn(() => {
          throw quotaError;
        }),
        get_property: vi.fn(() => null),
        identify: vi.fn(() => {
          throw quotaError;
        }),
        people: {
          set: vi.fn(() => {
            throw quotaError;
          }),
          set_once: vi.fn(() => {
            throw quotaError;
          }),
        },
        reset: vi.fn(() => {
          throw quotaError;
        }),
      },
    }));
    const mod = await import("../mixpanel");
    return { mod, warnSpy };
  };

  it("initMixpanel은 SDK 예외를 호출부로 전파하지 않는다", async () => {
    const { mod, warnSpy } = await loadWithThrowingSdk();
    expect(() => mod.initMixpanel()).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("trackEvent는 SDK 예외를 호출부로 전파하지 않는다", async () => {
    const { mod, warnSpy } = await loadWithThrowingSdk();
    expect(() =>
      mod.trackEvent("[테스트] 이벤트", { 테스트_키: "값" }),
    ).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("identifyUser는 SDK 예외를 호출부로 전파하지 않는다", async () => {
    const { mod, warnSpy } = await loadWithThrowingSdk();
    expect(() =>
      mod.identifyUser("user-1", { 학과: "컴퓨터공학부" }),
    ).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("resetMixpanel은 SDK 예외를 호출부로 전파하지 않는다", async () => {
    const { mod, warnSpy } = await loadWithThrowingSdk();
    expect(() => mod.resetMixpanel()).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });

  it("mixpanel.init이 성공하고 register만 실패해도 initMixpanel은 예외를 전파하지 않는다", async () => {
    vi.stubEnv("VITE_MIXPANEL_TOKEN", "test-token");
    vi.resetModules();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.doMock("mixpanel-browser", () => ({
      default: {
        init: vi.fn(),
        register: vi.fn(() => {
          throw new Error("register failed");
        }),
        track: vi.fn(),
        get_property: vi.fn(() => null),
        identify: vi.fn(),
        people: { set: vi.fn(), set_once: vi.fn() },
        reset: vi.fn(),
      },
    }));
    const mod = await import("../mixpanel");
    expect(() => mod.initMixpanel()).not.toThrow();
    expect(warnSpy).toHaveBeenCalled();
  });
});
