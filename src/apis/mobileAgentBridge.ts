import {
  createWebBridgeClient,
  isMobileAppEnvironment as isRnWebViewEnvironment,
  isExtensionAgentEnvironment,
  isLocalActionRunnerAvailable,
} from "@inu-appcenter/inu-action-core/web";
import useUserStore from "@/stores/useUserStore";
import { secureStorage } from "@/utils/secureStorage";
import {
  hasPortalSyncConsent,
  requestPortalSyncConsent,
} from "@/utils/portalSyncConsent";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";
import {
  parseAcademicBasicInfo,
  parseTimetableList,
  parseTlsnTimetableList,
  parseFullAcademicReport,
  parseDormitoryStudentInfo,
  TimetableCourseItem,
  FullAcademicReport,
  DormitoryStudentInfo,
} from "@/utils/ssvParser";

/**
 * 로그인 세션 또는 로컬 스토리지에서 현재 사용자 학번을 안전하게 추출
 */
export function resolveCurrentStudentId(): string {
  try {
    const userStoreState = useUserStore.getState();
    if (userStoreState?.userInfo?.studentId) {
      return String(userStoreState.userInfo.studentId).trim();
    }
  } catch {
    // 무시: 브릿지 환경 초기화/스토리지 접근 실패 시 폴백 사용
  }
  try {
    const portalSaved = secureStorage.getItemSync<Record<string, unknown>>("portal_student_info") || localStorage.getItem("portal_student_info");
    if (portalSaved) {
      const parsed = typeof portalSaved === "string" ? JSON.parse(portalSaved) : portalSaved;
      const sid = parsed.studentId || parsed.stuno || "";
      if (sid) return String(sid).trim();
    }
  } catch {
    // 무시: 브릿지 환경 초기화/스토리지 접근 실패 시 폴백 사용
  }
  try {
    const dormSaved = secureStorage.getItemSync<Record<string, unknown>>("portal_dormitory_student_info") || localStorage.getItem("portal_dormitory_student_info");
    if (dormSaved) {
      const parsed = typeof dormSaved === "string" ? JSON.parse(dormSaved) : dormSaved;
      const sid = parsed.studentId || parsed.profile?.studentId || "";
      if (sid) return String(sid).trim();
    }
  } catch {
    // 무시: 브릿지 환경 초기화/스토리지 접근 실패 시 폴백 사용
  }
  return "";
}

export interface AcademicInfoData {
  studentId: string;
  koreanName: string;
  departmentName: string;
  collegeName?: string;
  enrollmentStatus: string;
  completedSemesterCount?: string;
  acquiredCredits: string;
  gradeAverage: string;
  advisorProfessorName?: string;
  entranceDate?: string;
  latestEnrollmentChange?: string;
  displayFields?: Record<string, string>;
  rawFields: Record<string, string>;
}

/**
 * UI 표시 및 안전한 캐싱을 위한 정제 학적 정보 생성.
 * rawFields 등 저수준 프로토콜 파편 및 불필요한 민감 필드를 배제합니다.
 */
export function toSanitizedAcademicDisplay(data: Record<string, unknown> & { rawFields?: Record<string, string> } | null | undefined) {
  if (!data) return undefined;
  const raw = data.rawFields || {};
  return {
    studentId: data.studentId || raw.stuno || "",
    koreanName: data.koreanName || raw.korNm || "",
    departmentName: data.departmentName || raw.deptNm || "",
    collegeName: data.collegeName || "",
    enrollmentStatus: data.enrollmentStatus || "재학",
    acquiredCredits: String(data.acquiredCredits || raw.acqHp || "0"),
    gradeAverage: String(data.gradeAverage || raw.mrksAvg || "0.0"),
    advisorProfessorName: data.advisorProfessorName || "",
    completedSemesterCount: String(data.completedSemesterCount || raw.mrksCptnTmCnt || ""),
  };
}

export interface BridgeDataRecord {
  list?: unknown[];
  code?: string;
  message?: string;
  id?: number;
  rawSsv?: string;
  timetableSsv?: string;
  ssv?: string;
  seat?: unknown;
  seatCharge?: unknown;
  data?: { id?: number; list?: unknown[]; [key: string]: unknown };
  [key: string]: unknown;
}

export interface AgentActionResult<T = BridgeDataRecord> {
  success: boolean;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
}

declare global {
  interface Window {
    ReactNativeWebView?: {
      postMessage: (message: string) => void;
    };
  }
}

/**
 * 모바일 앱(React Native) 웹뷰 환경인지 확인
 */
export function isMobileAppEnvironment(): boolean {
  return isRnWebViewEnvironment();
}

export { isExtensionAgentEnvironment, isLocalActionRunnerAvailable as isPortalAgentAvailable };

const portalWebBridge = createWebBridgeClient({
  unavailableMessage:
    "모바일 앱(INTIP 앱) 또는 PC 크롬 확장(인천대 서비스 연동 도우미) 환경에서만 학교 시스템 직접 연동이 가능합니다.",
  nativeEventNames: ["intipAgentResult"],
});

/**
 * 휴대폰에 학교 계정(포털·도서관·이러닝)을 처음 등록·연동할 때 사용하는 브릿지 액션.
 * [필수] 동의가 없으면 동의 시트를 띄워 사용자 동의를 받는다.
 */
const PORTAL_REGISTER_ACTIONS = new Set([
  'savePortalAccount',
  'saveLibraryAccount',
  'saveLmsAccount',
]);

/**
 * 이미 연동된 계정을 전제로 학교 포털·이러닝·도서관에 대신 접속하는(스크래핑) 브릿지 액션.
 * 동의가 없으면 시트를 띄우지 않고 즉시 CONSENT_REQUIRED로 차단한다.
 */
const PORTAL_SCRAPE_ACTIONS = new Set([
  'fetchAcademicInfo',
  'executeAgentAction',
  'registerLocalWatchJob',
  'startLibrarySeatSession',
  'startLmsDeadlineOngoing',
]);

/**
 * 모바일 네이티브 브릿지로 액션 요청을 전송하고 응답을 기다리는 헬퍼.
 * 계정 등록 시에는 동의 시트를 띄우고, 조회/실행 시에는 동의가 없으면 차단한다.
 */
async function sendBridgeAction<T = BridgeDataRecord>(type: string, payload?: unknown, timeoutMs = 15000): Promise<AgentActionResult<T>> {
  if (isLocalActionRunnerAvailable()) {
    if (PORTAL_REGISTER_ACTIONS.has(type)) {
      const agreed = await requestPortalSyncConsent(type);
      if (!agreed) {
        return {
          success: false,
          errorCode: 'CONSENT_REQUIRED',
          errorMessage: '포털 정보 불러오기에 동의해야 이용할 수 있어요.',
        };
      }
    } else if (PORTAL_SCRAPE_ACTIONS.has(type) && !hasPortalSyncConsent()) {
      return {
        success: false,
        errorCode: 'CONSENT_REQUIRED',
        errorMessage: '포털 정보 불러오기에 동의해야 이용할 수 있어요.',
      };
    }
  }
  return portalWebBridge.sendAction<T>(type, payload, timeoutMs);
}

/**
 * 에이전트 작업 화면(앱의 숨은 웹뷰) 보기 명령: 보여 주기·숨기기·넘겨받기/돌려주기·요소 강조.
 * 화면은 앱 안에서만 보여 주고 서버로 보내지 않는다. 응답 data.state는 현재 작업 화면 상태.
 */
export async function sendAgentBrowserViewerCommand(command: Record<string, unknown>): Promise<AgentActionResult<{ state?: unknown }>> {
  const startedAt = Date.now();
  const res = await portalWebBridge.sendAction<{ state?: unknown }>("agentBrowserViewer", command, 5000);
  const cmdName = String(command.action ?? command.type ?? "unknown");
  if (!res.success) {
    mixpanelTrack.agentBridgeFailed("작업 화면 뷰어 명령 실패", {
      bridgeAction: `agentBrowserViewer:${cmdName}`,
      stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
      durationMs: Date.now() - startedAt,
      timeoutMs: 5000,
      isBridgeAvailable: isLocalActionRunnerAvailable(),
    });
  } else {
    mixpanelTrack.agentEvent("작업 화면 뷰어 명령 성공", {
      명령: cmdName,
      소요_시간_ms: Date.now() - startedAt,
    });
  }
  return res;
}

/**
 * 동의 시트 후 재시도용 실행 헬퍼
 */
export async function withPortalConsent<T extends { errorCode?: string }>(run: () => Promise<T>): Promise<T> {
  const first = await run();
  if (first.errorCode !== 'CONSENT_REQUIRED') return first;
  const agreed = await requestPortalSyncConsent();
  return agreed ? run() : first;
}

// dispatchBridgeAction는 @inu-appcenter/inu-action-core/web의 portalWebBridge.sendAction으로 통합됨

/**
 * 포털 계정(학번/비밀번호) 기기 내 등록 여부 및 단말기 지원 기능(capabilities) 확인
 */
export async function checkPortalAccountStatus(): Promise<{
  linked: boolean;
  studentId: string;
  capabilities: string[];
}> {
  const res = await sendBridgeAction<{
    linked: boolean;
    studentId?: string;
    capabilities?: unknown;
  }>('checkPortalAccount');
  const linked = Boolean(res.success && res.data?.linked);
  const rawCaps = res.success ? res.data?.capabilities : undefined;
  const capabilities = Array.isArray(rawCaps) ? rawCaps.map(String) : [];
  const rawStudentId =
    typeof res.data?.studentId === 'string' ? res.data.studentId.trim() : '';
  return {
    linked,
    studentId: linked ? rawStudentId || resolveCurrentStudentId() : '',
    capabilities,
  };
}

/**
 * 포털 계정(학번/비밀번호) 기기 내 등록 여부 확인
 */
export async function checkPortalAccountLinked(): Promise<boolean> {
  const { linked } = await checkPortalAccountStatus();
  return linked;
}

/**
 * 포털 계정(학번/비밀번호) 기기 보안 저장소에 1회 등록
 */
export async function savePortalAccount(studentId: string, password: string): Promise<AgentActionResult<{ linked: boolean }>> {
  return sendBridgeAction<{ linked: boolean }>('savePortalAccount', { studentId, password });
}

/**
 * 포털 계정 등록 해제 (기기 보안 저장소 삭제)
 */
export async function deletePortalAccount(): Promise<AgentActionResult<{ linked: boolean }>> {
  return sendBridgeAction<{ linked: boolean }>('deletePortalAccount');
}

let inflightAcademicPromise: Promise<AgentActionResult<AcademicInfoData>> | null = null;

/**
 * 모바일 앱 백그라운드 SSO를 통해 최신 학적 정보 조회 실행 및 웹 중앙화 파서 적용
 */
export async function fetchAcademicInfoFromApp(forceRefresh = false): Promise<AgentActionResult<AcademicInfoData>> {
  if (inflightAcademicPromise && !forceRefresh) {
    return inflightAcademicPromise;
  }

  inflightAcademicPromise = (async () => {
    try {
      // The native SSO flow can include portal login and an ERP redirect. Its own
      // scraper budget is 35 seconds, so this must remain longer than that budget.
      const bridgeRes = await sendBridgeAction<BridgeDataRecord>('fetchAcademicInfo', null, 45000);
      if (!bridgeRes.success) {
        return {
          success: false,
          errorCode: bridgeRes.errorCode,
          errorMessage: bridgeRes.errorMessage,
        };
      }

      try {
        const rawPayload = bridgeRes.data?.rawSsv || bridgeRes.data;
        if (typeof rawPayload === 'string') {
          const parsed = parseAcademicBasicInfo(rawPayload);
          return {
            success: true,
            data: parsed as unknown as AcademicInfoData,
          };
        } else if (rawPayload && typeof rawPayload === 'object' && rawPayload.studentId) {
          // 이미 파싱된 객체인 경우 (하위 호환)
          return {
            success: true,
            data: rawPayload as unknown as AcademicInfoData,
          };
        } else {
          throw new Error('ERP 원본 학적 응답 데이터가 비어있습니다.');
        }
      } catch (err: unknown) {
        const rawCandidate = bridgeRes.data?.rawSsv ?? bridgeRes.data;
        const rawLen = typeof rawCandidate === 'string' ? rawCandidate.length : 0;
        const errMessage = err instanceof Error ? err.message : '학적 데이터 파싱 오류';
        mixpanelTrack.portalScrapingFailed('학적 SSV 파싱 실패', {
          bridgeAction: 'fetchAcademicInfo',
          stage: '응답_파싱',
          errorCode: 'ERP_ERROR',
          errorMessage: errMessage,
          isBridgeAvailable: isLocalActionRunnerAvailable(),
          hasPortalConsent: hasPortalSyncConsent(),
          extra: { 파서_이름: 'parseAcademicBasicInfo', 원본_길이: rawLen },
        });
        return {
          success: false,
          errorCode: 'ERP_ERROR',
          errorMessage: errMessage,
        };
      }
    } finally {
      inflightAcademicPromise = null;
    }
  })();

  return inflightAcademicPromise;
}

/**
 * 모바일 앱 백그라운드 SSO를 통해 포털 ERP에서 학생별 수강신청/시간표 목록 조회 및 파싱
 * (개인학적조회 M002043/P001878 수강탭 기반)
 */
export async function fetchStudentTimetableFromApp(params?: {
  yy?: string;
  tmGbn?: string;
  stuno?: string;
}): Promise<AgentActionResult<TimetableCourseItem[]>> {
  const targetStuno = (params?.stuno || resolveCurrentStudentId()).trim();
  const instruction = {
    actionId: 'PORTAL_GET_STUDENT_TIMETABLE',
    authDomain: 'PORTAL',
    request: {
      url: 'https://erp.inu.ac.kr:8443/uni/sreg/TsimCtr/findTlsnAplyDetaCtntList.do?menuId=M002043&pgmId=P001878',
      method: 'POST',
      datasetName: 'DS_COND02',
      params: {
        menuId: 'M002043',
        pgmId: 'P001878',
        ...(params?.yy ? { yy: params.yy } : {}),
        ...(params?.tmGbn ? { tmGbn: params.tmGbn } : {}),
        ...(targetStuno ? { stuno: targetStuno } : {}),
      },
      data: {
        ...(params?.yy ? { yy: params.yy } : {}),
        ...(params?.tmGbn ? { tmGbn: params.tmGbn } : {}),
        ...(targetStuno ? { stuno: targetStuno } : {}),
      },
    },
  };

  const res = await sendBridgeAction<BridgeDataRecord>('executeAgentAction', { instruction }, 45000);
  if (!res.success) {
    return {
      success: false,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    };
  }

  try {
    let rawPayload: unknown = res.data;
    if (typeof rawPayload === 'object' && rawPayload !== null) {
      const obj = rawPayload as BridgeDataRecord;
      if (typeof obj.timetableSsv === 'string') {
        rawPayload = obj.timetableSsv;
      } else if (typeof obj.ssv === 'string') {
        rawPayload = obj.ssv;
      } else if (typeof obj.rawSsv === 'string') {
        rawPayload = obj.rawSsv;
      } else if (typeof obj.data === 'string') {
        rawPayload = obj.data;
      }
    }

    if (typeof rawPayload === 'string') {
      // 신규 개인학적조회 수강탭 우선 시도 후 fallback
      let parsed = parseTlsnTimetableList(rawPayload);
      if (parsed.length === 0) {
        parsed = parseTimetableList(rawPayload);
      }
      return {
        success: true,
        data: parsed,
      };
    } else if (Array.isArray(rawPayload)) {
      return {
        success: true,
        data: rawPayload as TimetableCourseItem[],
      };
    } else {
      throw new Error('포털 시간표 원본 응답 데이터가 비어있습니다.');
    }
  } catch (err: unknown) {
    return {
      success: false,
      errorCode: 'ERP_ERROR',
      errorMessage: err instanceof Error ? err.message : '포털 시간표 파싱 오류',
    };
  }
}

/**
 * 모바일 앱 백그라운드 브릿지를 통해 포털 ERP에서 생활원 사생정보조회(학생) 및 파싱
 * (부속행정 > 생활원 > 사생관리 > 사생정보조회)
 *
 * 타임아웃 방지 최적화:
 * - 35초 네이티브 제한을 초과하지 않도록 핵심 탭(메인, 주소, 상벌점, 입퇴사, 신청, 등록금, 학적)을 기본 고속 조회(Fast-Path)
 * - 각 요청마다 Dataset:DS_COND를 명시하여 서버 풀스캔(Slow Query) 방지
 * - 무거운 서약서/공공요금은 includeHeavyTabs=true 또는 개별 조회 함수로 분리
 */
export async function fetchDormitoryStudentInfoFromApp(params?: {
  yy?: string;
  tmGbn?: string;
  stuno?: string;
  includeHeavyTabs?: boolean;
}): Promise<AgentActionResult<DormitoryStudentInfo>> {
  const now = new Date();
  const currentYy = params?.yy || String(now.getFullYear());
  const currentMonth = now.getMonth() + 1;
  const defaultTm =
    currentMonth >= 2 && currentMonth <= 6
      ? "10"
      : currentMonth >= 8 && currentMonth <= 12
      ? "20"
      : currentMonth === 7
      ? "30"
      : "40";
  const currentTmGbn = params?.tmGbn || defaultTm;
  const targetStuno = (params?.stuno || resolveCurrentStudentId()).trim();

  if (!targetStuno) {
    return {
      success: false,
      errorCode: "MISSING_STUDENT_ID",
      errorMessage: "학번 정보가 확인되지 않아 조회를 안전하게 중단했습니다. 학적 정보를 먼저 조회해주세요.",
    };
  }

  const RS = String.fromCharCode(30);
  const US = String.fromCharCode(31);
  const dormCondBody = `Dataset:DS_COND${RS}_RowType_${US}stuno${US}persNo${US}yy${US}tmGbn${RS}N${US}${targetStuno}${US}${targetStuno}${US}${currentYy}${US}${currentTmGbn}${RS}`;
  const academicCondBody = `Dataset:DS_COND${RS}_RowType_${US}stuno${US}korNm${US}gbn${US}colgGrscCd${US}colgCd${US}earnMintStom${RS}U${US}${targetStuno}${US}\x03${US}\x03${US}\x03${US}\x03${US}1${RS}`;

  const coreBatchRequests = [
    {
      key: "mainInfo",
      url: "/aff/dmty/Dmsm0120Ctr/findDmty209List.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "academicInfo",
      url: "/uni/sreg/TsimCtr/findBaseSchregInfoOne.do",
      menuId: "M002043",
      pgmId: "P001878",
      body: academicCondBody,
    },
    {
      key: "tab01Addr",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab01.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab02Reward",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab02.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab03InOut",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab03.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab04Apply",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab04.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab05Pay",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab05.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab07Utility",
      url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab07.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
    {
      key: "tab07Pledge",
      url: "/aff/dmty/Dmsm0120Ctr/findJoinPledgeData.do",
      menuId: "M001035",
      pgmId: "P000886",
      body: dormCondBody,
    },
  ];

  const instruction = {
    actionId: "PORTAL_GET_FULL_ACADEMIC_RECORD",
    authDomain: "PORTAL",
    request: {
      url: "https://erp.inu.ac.kr:8443/aff/dmty/Dmsm0120Ctr/findDmty209List.do?menuId=M001035&pgmId=P000886",
      method: "POST",
      datasetName: "DS_COND",
      params: {
        menuId: "M001035",
        pgmId: "P000886",
        yy: currentYy,
        tmGbn: currentTmGbn,
        ...(targetStuno ? { stuno: targetStuno, persNo: targetStuno } : {}),
      },
      data: {
        yy: currentYy,
        tmGbn: currentTmGbn,
        ...(targetStuno ? { stuno: targetStuno, persNo: targetStuno } : {}),
      },
      batchRequests: coreBatchRequests,
    },
  };

  const res = await sendBridgeAction<BridgeDataRecord>("executeAgentAction", { instruction }, 50000);
  if (!res.success) {
    return {
      success: false,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    };
  }

  try {
    const rawPayload = res.data;
    const parsed = parseDormitoryStudentInfo(rawPayload);
    return {
      success: true,
      data: parsed,
    };
  } catch (err: unknown) {
    return {
      success: false,
      errorCode: "PARSE_ERROR",
      errorMessage: err instanceof Error ? err.message : "생활원 사생정보 데이터 파싱 실패",
    };
  }
}

/**
 * 특정 무거운 탭(공공요금 또는 서약서)을 단독으로 안전하게 조회하는 온디맨드 함수
 */
export async function fetchDormitoryTabSpecificFromApp(
  tabType: "utility" | "pledge",
  params?: { yy?: string; tmGbn?: string; stuno?: string }
): Promise<AgentActionResult<Partial<DormitoryStudentInfo>>> {
  const now = new Date();
  const currentYy = params?.yy || String(now.getFullYear());
  const currentMonth = now.getMonth() + 1;
  const defaultTm =
    currentMonth >= 2 && currentMonth <= 6
      ? "10"
      : currentMonth >= 8 && currentMonth <= 12
      ? "20"
      : currentMonth === 7
      ? "30"
      : "40";
  const currentTmGbn = params?.tmGbn || defaultTm;
  const targetStuno = (params?.stuno || resolveCurrentStudentId()).trim();

  if (!targetStuno) {
    return {
      success: false,
      errorCode: "MISSING_STUDENT_ID",
      errorMessage: "학번 정보가 확인되지 않아 조회를 안전하게 중단했습니다. 학적 정보를 먼저 조회해주세요.",
    };
  }

  const RS = String.fromCharCode(30);
  const US = String.fromCharCode(31);
  const dormCondBody = `Dataset:DS_COND${RS}_RowType_${US}stuno${US}persNo${US}yy${US}tmGbn${RS}N${US}${targetStuno}${US}${targetStuno}${US}${currentYy}${US}${currentTmGbn}${RS}`;

  const targetRequest =
    tabType === "utility"
      ? {
          key: "tab07Utility",
          url: "/aff/dmty/Dmsm0010Ctr/findDmty209ListTab07.do",
          menuId: "M001035",
          pgmId: "P000886",
          body: dormCondBody,
        }
      : {
          key: "tab07Pledge",
          url: "/aff/dmty/Dmsm0120Ctr/findJoinPledgeData.do",
          menuId: "M001035",
          pgmId: "P000886",
          body: dormCondBody,
        };

  const instruction = {
    actionId: "PORTAL_GET_FULL_ACADEMIC_RECORD",
    authDomain: "PORTAL",
    request: {
      url: `https://erp.inu.ac.kr:8443${targetRequest.url}?menuId=M001035&pgmId=P000886`,
      method: "POST",
      datasetName: "DS_COND",
      params: {
        menuId: "M001035",
        pgmId: "P000886",
        yy: currentYy,
        tmGbn: currentTmGbn,
        ...(targetStuno ? { stuno: targetStuno, persNo: targetStuno } : {}),
      },
      data: {
        yy: currentYy,
        tmGbn: currentTmGbn,
        ...(targetStuno ? { stuno: targetStuno, persNo: targetStuno } : {}),
      },
      batchRequests: [targetRequest],
    },
  };

  const res = await sendBridgeAction<BridgeDataRecord>("executeAgentAction", { instruction }, 45000);
  if (!res.success) {
    return {
      success: false,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    };
  }

  try {
    const rawPayload = res.data;
    const parsed = parseDormitoryStudentInfo(rawPayload);
    return {
      success: true,
      data: parsed,
    };
  } catch (err: unknown) {
    return {
      success: false,
      errorCode: "PARSE_ERROR",
      errorMessage: err instanceof Error ? err.message : "단일 탭 데이터 파싱 실패",
    };
  }
}


/**
 * 모바일 앱 백그라운드 SSO를 통해 개인학적조회(M002043) 종합 데이터(시간표, 학기별성적, 과목별성적, 이수학점, 장학금 등) 조회
 * (개인정보는 서버로 전송되지 않고 클라이언트 웹에서만 파싱되어 메모리/로컬스토리지에 보관됨)
 */
export async function fetchFullAcademicReportFromApp(params?: {
  yy?: string;
  tmGbn?: string;
  stuno?: string;
}): Promise<AgentActionResult<FullAcademicReport>> {
  const targetStuno = (params?.stuno || resolveCurrentStudentId()).trim();
  const instruction = {
    actionId: 'PORTAL_GET_FULL_ACADEMIC_RECORD',
    authDomain: 'PORTAL',
    request: {
      url: 'https://erp.inu.ac.kr:8443/uni/sreg/TsimCtr/findBaseSchregInfoOne.do?menuId=M002043&pgmId=P001878',
      method: 'POST',
      params: {
        menuId: 'M002043',
        pgmId: 'P001878',
        ...(params?.yy ? { yy: params.yy } : {}),
        ...(params?.tmGbn ? { tmGbn: params.tmGbn } : {}),
        ...(targetStuno ? { stuno: targetStuno } : {}),
      },
      data: {
        ...(params?.yy ? { yy: params.yy } : {}),
        ...(params?.tmGbn ? { tmGbn: params.tmGbn } : {}),
        ...(targetStuno ? { stuno: targetStuno } : {}),
      },
    },
  };

  const res = await sendBridgeAction<BridgeDataRecord>('executeAgentAction', { instruction }, 50000);
  if (!res.success) {
    return {
      success: false,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    };
  }

  try {
    const parsed = parseFullAcademicReport(res.data);
    return {
      success: true,
      data: parsed,
    };
  } catch (err: unknown) {
    return {
      success: false,
      errorCode: 'PARSE_ERROR',
      errorMessage: err instanceof Error ? err.message : '포털 학업 종합 데이터 파싱 오류',
    };
  }
}


/**
 * 도서관 계정 연동 상태 확인
 */
export async function checkLibraryAccountLinked(): Promise<{ linked: boolean; user?: Record<string, unknown> }> {
  const res = await sendBridgeAction<{ linked: boolean; user?: Record<string, unknown> }>('checkLibraryAccount');
  return {
    linked: Boolean(res.success && res.data?.linked),
    user: res.data?.user,
  };
}

/**
 * 도서관 계정 정보 기기 보안 저장소에 등록
 */
export async function saveLibraryAccount(loginId: string, password: string): Promise<AgentActionResult<unknown>> {
  return sendBridgeAction('saveLibraryAccount', { loginId, password });
}

/**
 * AI 에이전트 범용 액션 실행 브릿지 호출 (모바일 기기에서 학교 시스템 직접 실행)
 */
export async function executeAgentActionBridge(instruction: unknown): Promise<AgentActionResult<BridgeDataRecord>> {
  return sendBridgeAction('executeAgentAction', { instruction }, 45000);
}

/**
 * 이러닝(LMS) 계정 연동 상태 확인
 */
export async function checkLmsAccountLinked(): Promise<{ linked: boolean; user?: Record<string, unknown> }> {
  const res = await sendBridgeAction<{ linked: boolean; user?: Record<string, unknown> }>('checkLmsAccount');
  return {
    linked: Boolean(res.success && res.data?.linked),
    user: res.data?.user,
  };
}

/**
 * LMS 계정 정보 기기 보안 저장소에 등록
 */
export async function saveLmsAccount(username: string, password: string): Promise<AgentActionResult<unknown>> {
  return sendBridgeAction('saveLmsAccount', { username, password });
}

export type LocalWatchType =
  | 'STUDY_ROOM_SNIPER'
  | 'SPECIFIC_SEAT_SNIPER'
  | 'ROOM_ANY_SEAT'
  | 'SEAT_EXPIRATION'
  | 'ASSIGNMENT_REMINDER';

export interface LocalWatchJob {
  id: string;
  type: LocalWatchType;
  title: string;
  targetName: string;
  targetId?: string | number;
  roomId?: number;
  roomName?: string;
  seatId?: number;
  seatNo?: string;
  hopeDate?: string;
  targetHour?: number;
  durationMinutes?: number;
  seatName?: string;
  endTime?: string;
  createdAt: number;
  expiresAt: number;
  status: 'ACTIVE' | 'NOTIFIED' | 'EXPIRED' | 'CANCELLED';
  /** iOS 백그라운드 유지 방식(위치 권한 결과). 구버전 앱은 보내지 않는다. */
  keepAliveMode?: 'ALWAYS' | 'WHEN_IN_USE' | 'NONE' | 'NOT_NEEDED';
}

/**
 * 모바일 기기 로컬 감시(스터디룸 스나이퍼 등) 목록 조회
 */
export async function getLocalWatchJobsFromApp(): Promise<AgentActionResult<LocalWatchJob[]>> {
  return sendBridgeAction<LocalWatchJob[]>('getLocalWatchJobs');
}

/**
 * 모바일 기기 로컬 감시 등록
 */
export async function registerLocalWatchJobInApp(payload: {
  watchType: LocalWatchType;
  roomId?: number;
  roomName?: string;
  seatId?: number;
  seatNo?: string;
  hopeDate?: string;
  targetHour?: number;
  durationMinutes?: number;
  seatName?: string;
  endTime?: string;
}): Promise<AgentActionResult<LocalWatchJob>> {
  return sendBridgeAction<LocalWatchJob>('registerLocalWatchJob', payload);
}

/**
 * 모바일 기기 로컬 감시 취소
 */
export async function cancelLocalWatchJobInApp(id: string): Promise<AgentActionResult<{ id: string; cancelled: boolean }>> {
  return sendBridgeAction<{ id: string; cancelled: boolean }>('cancelLocalWatchJob', { id });
}

/**
 * 도서관 좌석 이용 중 실시간 잔여시간 & 원클릭 반납/연장 Ongoing Bar 등록
 */
export async function startLibrarySeatSessionBridge(params: {
  seatId?: number;
  seatNo: string;
  roomName: string;
  roomId?: number;
  startTime?: number | string;
  endTime: number | string;
  totalMinutes?: number;
}): Promise<AgentActionResult> {
  return sendBridgeAction('startLibrarySeatSession', params);
}

/**
 * 도서관 좌석 이용 세션 Ongoing Bar 취소/종료
 */
export async function cancelLibrarySeatSessionBridge(): Promise<AgentActionResult> {
  return sendBridgeAction('cancelLibrarySeatSession');
}

/**
 * LMS 마감 임박 Ongoing Bar 등록
 */
export async function startLmsDeadlineOngoingBridge(params: {
  id?: string | number;
  courseName: string;
  itemName: string;
  type?: 'ASSIGNMENT' | 'QUIZ' | 'VOD';
  dueTime: number | string;
  courseId?: number;
  cmid?: number;
}): Promise<AgentActionResult> {
  return sendBridgeAction('startLmsDeadlineOngoing', params);
}

/**
 * LMS 마감 임박 Ongoing Bar 취소
 */
export async function cancelLmsDeadlineOngoingBridge(): Promise<AgentActionResult> {
  return sendBridgeAction('cancelLmsDeadlineOngoing');
}

export type DeadlineReminderOptInStatus = 'unasked' | 'accepted' | 'dismissed';
export type LmsReminderKind = 'ASSIGNMENT' | 'QUIZ' | 'VOD';

const DEFAULT_LMS_REMINDER_KINDS: LmsReminderKind[] = ['ASSIGNMENT', 'QUIZ', 'VOD'];

export interface DeadlineReminderSettings {
  enabled: boolean;
  lmsEnabled: boolean;
  lmsEnabledKinds: LmsReminderKind[];
  lmsOffsetsMinutes: number[];
  libraryRoomEnabled: boolean;
  libraryRoomLeadMinutes: number;
  optInStatus: DeadlineReminderOptInStatus;
}

export type DeadlineReminderStatus = DeadlineReminderSettings & {
  exactAlarmAllowed?: boolean;
  scheduledCount?: number;
  lastRefreshedAt?: number | null;
};

/**
 * 구버전·신버전 앱 응답을 모두 수용해 안전한 설정 상태 객체로 정규화한다.
 */
export function adaptDeadlineReminderStatus(
  raw: Partial<DeadlineReminderStatus> | null | undefined
): DeadlineReminderStatus {
  const validKinds = new Set<LmsReminderKind>(DEFAULT_LMS_REMINDER_KINDS);
  const kinds = Array.isArray(raw?.lmsEnabledKinds)
    ? Array.from(new Set(raw.lmsEnabledKinds.filter((k): k is LmsReminderKind => validKinds.has(k))))
    : [...DEFAULT_LMS_REMINDER_KINDS];
  const offsets = Array.isArray(raw?.lmsOffsetsMinutes)
    ? Array.from(new Set(raw.lmsOffsetsMinutes.map(Number)))
        .filter((n) => Number.isFinite(n) && n >= 5 && n <= 7 * 24 * 60)
        .sort((a, b) => b - a)
        .slice(0, 4)
    : [1440, 60];
  const lead = Number(raw?.libraryRoomLeadMinutes);
  const enabled = typeof raw?.enabled === 'boolean' ? raw.enabled : false;
  const optInStatus: DeadlineReminderOptInStatus =
    raw?.optInStatus === 'unasked' || raw?.optInStatus === 'accepted' || raw?.optInStatus === 'dismissed'
      ? raw.optInStatus
      : enabled
        ? 'accepted'
        : 'unasked';

  return {
    enabled,
    lmsEnabled: typeof raw?.lmsEnabled === 'boolean' ? raw.lmsEnabled : true,
    lmsEnabledKinds: kinds,
    lmsOffsetsMinutes: offsets,
    libraryRoomEnabled: typeof raw?.libraryRoomEnabled === 'boolean' ? raw.libraryRoomEnabled : true,
    libraryRoomLeadMinutes: Number.isFinite(lead) && lead >= 1 && lead <= 180 ? lead : 10,
    optInStatus,
    exactAlarmAllowed: typeof raw?.exactAlarmAllowed === 'boolean' ? raw.exactAlarmAllowed : undefined,
    scheduledCount: typeof raw?.scheduledCount === 'number' ? raw.scheduledCount : undefined,
    lastRefreshedAt:
      typeof raw?.lastRefreshedAt === 'number' && raw.lastRefreshedAt > 0
        ? raw.lastRefreshedAt
        : raw?.lastRefreshedAt === null
          ? null
          : undefined,
  };
}

/**
 * 마감 리마인더 로컬 알림 설정 및 Android 정확한 알람 권한 여부 조회
 */
export async function getDeadlineReminderSettingsFromApp(): Promise<AgentActionResult<DeadlineReminderStatus>> {
  return sendBridgeAction<DeadlineReminderStatus>('getDeadlineReminderSettings');
}

/**
 * 마감 리마인더 로컬 알림 설정 저장
 */
export async function saveDeadlineReminderSettingsInApp(
  patch: Partial<DeadlineReminderSettings>
): Promise<AgentActionResult<DeadlineReminderSettings>> {
  return sendBridgeAction<DeadlineReminderSettings>('saveDeadlineReminderSettings', patch);
}

/**
 * Android "알람 및 리마인더" 정확한 알람 권한 설정 화면 열기
 */
export async function openExactAlarmSettingsInApp(): Promise<AgentActionResult> {
  return sendBridgeAction('openExactAlarmSettings');
}

/**
 * 마감 리마인더 원본 데이터 강제/일반 새로고침
 */
export async function refreshDeadlineRemindersInApp(force?: boolean): Promise<AgentActionResult> {
  return sendBridgeAction('refreshDeadlineReminders', { force: Boolean(force) });
}

export interface OsNotificationPermissionStatus {
  granted: boolean;
  status: 'granted' | 'denied' | 'not_determined';
  platform?: string;
}

/**
 * 현재 기기(OS)의 앱 알림 권한 상태 조회 (팝업을 띄우지 않음)
 */
export async function getOsNotificationPermissionFromApp(): Promise<
  AgentActionResult<OsNotificationPermissionStatus>
> {
  return sendBridgeAction<OsNotificationPermissionStatus>('getOsNotificationPermission');
}

/**
 * 기기(OS)의 앱 알림 설정 화면 열기
 */
export async function openOsNotificationSettingsInApp(): Promise<AgentActionResult> {
  return sendBridgeAction('openOsNotificationSettings');
}

/**
 * AI 에이전트 질문 전송 시 앱 환경 여부와 포털 연동 상태를 수집한다.
 */
export async function resolveClientContext(): Promise<Record<string, unknown>> {
  const isApp = isMobileAppEnvironment();
  const hasExtension = isExtensionAgentEnvironment();
  const hasActionRunner = isLocalActionRunnerAvailable();
  const context: Record<string, unknown> = {
    isApp,
    hasExtension,
    hasActionRunner,
  };

  if (!hasActionRunner) {
    return context;
  }

  try {
    const { linked, studentId, capabilities } = await checkPortalAccountStatus();
    context.portal = {
      linked,
      studentId: linked ? studentId || resolveCurrentStudentId() : '',
    };
    context.capabilities = capabilities;
    context.browserActions = capabilities.includes('browser_action');
  } catch (err) {
    console.debug('[resolveClientContext] non-blocking context gathering error:', err);
  }

  return context;
}

/**
 * 신입생 전산망 외부 로그인을 통한 신입생 본인인증 실행
 */
export async function requestFreshmanAuth(
  examNo: string,
  name: string,
  birthDate: string
): Promise<AgentActionResult<{
  userNm: string;
  persNo: string;
  deptNm: string;
  deptTtNm: string;
  userGbn: string;
  encStr: string;
  examNo: string;
  birthDate?: string;
  appCheckToken?: string;
}>> {
  return sendBridgeAction('requestFreshmanAuth', { examNo, name, birthDate }, 45000);
}
