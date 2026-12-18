import { getCollegeByDepartmentCode } from "./departmentOptions";

export interface AcademicBasicInfo {
  displayFields?: Record<string, string>;
  studentId: string;
  koreanName: string;
  englishName?: string;
  enrollmentStatus: string;
  entranceClassification?: string;
  entranceType?: string;
  entranceDate?: string;
  latestEnrollmentChange?: string;
  latestEnrollmentChangeDate?: string;
  gender?: string;
  birthDate?: string;
  departmentCode?: string;
  departmentName: string;
  majorCode?: string;
  majorName?: string;
  collegeName?: string;
  completedSemesterCode?: string;
  completedSemesterName?: string;
  completedSemesterCount?: string;
  acquiredCredits: string;
  gradeAverage: string;
  advisorProfessorName?: string;
  rawFields: Record<string, string>;
}

export interface TimetableTimeSlot {
  day: string;
  periods: string;
  building?: string;
  room?: string;
  rawLocation?: string;
}

export interface TimetableCourseItem {
  courseName: string;
  courseCode: string;
  credits: string;
  professorName: string;
  courseType: string;
  departmentName: string;
  targetGrade: string;
  lessonType: string;
  timeInfoRaw: string;
  timeSlots: TimetableTimeSlot[];
  year: string;
  semester: string;
  status: string;
  rawFields?: Record<string, string>;
}

export const INU_DEPARTMENT_MAP: Record<string, { departmentName: string; collegeName: string }> = {
  // 인문대학
  AIA1: { departmentName: "국어국문학과", collegeName: "인문대학" },
  AIB1: { departmentName: "영어영문학과", collegeName: "인문대학" },
  AIE1: { departmentName: "독어독문학과", collegeName: "인문대학" },
  AIF1: { departmentName: "불어불문학과", collegeName: "인문대학" },
  "0000793": { departmentName: "일본지역문화학과", collegeName: "인문대학" },
  AID1: { departmentName: "중어중국학과", collegeName: "인문대학" },
  // 자연과학대학
  BKA1: { departmentName: "수학과", collegeName: "자연과학대학" },
  BKB1: { departmentName: "물리학과", collegeName: "자연과학대학" },
  BKC1: { departmentName: "화학과", collegeName: "자연과학대학" },
  BLB1: { departmentName: "패션산업학과", collegeName: "자연과학대학" },
  "0000189": { departmentName: "해양학과", collegeName: "자연과학대학" },
  // 사회과학대학
  "0000144": { departmentName: "사회복지학과", collegeName: "사회과학대학" },
  "0000794": { departmentName: "미디어커뮤니케이션학과", collegeName: "사회과학대학" },
  "0000053": { departmentName: "문헌정보학과", collegeName: "사회과학대학" },
  "0000054": { departmentName: "창의인재개발학과", collegeName: "사회과학대학" },
  // 글로벌정경대학
  "0000698": { departmentName: "행정학과", collegeName: "글로벌정경대학" },
  "0000699": { departmentName: "정치외교학과", collegeName: "글로벌정경대학" },
  "0000700": { departmentName: "경제학과", collegeName: "글로벌정경대학" },
  "0000913": { departmentName: "Global Trade & Service학부", collegeName: "글로벌정경대학" },
  "0000704": { departmentName: "소비자학과", collegeName: "글로벌정경대학" },
  // 공과대학
  "0000055": { departmentName: "에너지화학공학과", collegeName: "공과대학" },
  EPB1: { departmentName: "전기공학과", collegeName: "공과대학" },
  "0000813": { departmentName: "전자공학부", collegeName: "공과대학" },
  EPC1: { departmentName: "전자공학과", collegeName: "공과대학" },
  "0000828": { departmentName: "전자공학전공", collegeName: "공과대학" },
  EPG1: { departmentName: "산업경영공학과", collegeName: "공과대학" },
  "0000076": { departmentName: "신소재공학과", collegeName: "공과대학" },
  "0000459": { departmentName: "기계공학과", collegeName: "공과대학" },
  "0000814": { departmentName: "바이오-로봇시스템공학과", collegeName: "공과대학" },
  "0000075": { departmentName: "안전공학과", collegeName: "공과대학" },
  // 정보기술대학
  "0000077": { departmentName: "컴퓨터공학부", collegeName: "정보기술대학" },
  IAB1: { departmentName: "정보통신공학과", collegeName: "정보기술대학" },
  "0000042": { departmentName: "임베디드시스템공학과", collegeName: "정보기술대학" },
  // 경영대학
  JA01: { departmentName: "경영학부", collegeName: "경영대학" },
  "0000812": { departmentName: "데이터과학과", collegeName: "경영대학" },
  "0000057": { departmentName: "세무회계학과", collegeName: "경영대학" },
  // 예술체육대학
  "0000192": { departmentName: "조형예술학부", collegeName: "예술체육대학" },
  "0000193": { departmentName: "한국화전공", collegeName: "예술체육대학" },
  "0000194": { departmentName: "서양화전공", collegeName: "예술체육대학" },
  "0000195": { departmentName: "디자인학부", collegeName: "예술체육대학" },
  "0000196": { departmentName: "공연예술학과", collegeName: "예술체육대학" },
  "0000815": { departmentName: "스포츠과학부", collegeName: "예술체육대학" },
  "0000191": { departmentName: "운동건강학부", collegeName: "예술체육대학" },
  // 사범대학
  "0000064": { departmentName: "국어교육과", collegeName: "사범대학" },
  "0000065": { departmentName: "영어교육과", collegeName: "사범대학" },
  "0000066": { departmentName: "일어교육과", collegeName: "사범대학" },
  "0000067": { departmentName: "수학교육과", collegeName: "사범대학" },
  "0000068": { departmentName: "체육교육과", collegeName: "사범대학" },
  "0000069": { departmentName: "유아교육과", collegeName: "사범대학" },
  "0000070": { departmentName: "역사교육과", collegeName: "사범대학" },
  "0000071": { departmentName: "윤리교육과", collegeName: "사범대학" },
  // 도시과학대학
  "0000073": { departmentName: "도시행정학과", collegeName: "도시과학대학" },
  "0000156": { departmentName: "건설환경공학전공", collegeName: "도시과학대학" },
  "0000157": { departmentName: "환경공학전공", collegeName: "도시과학대학" },
  "0000463": { departmentName: "도시공학과", collegeName: "도시과학대학" },
  "0000038": { departmentName: "도시건축학부", collegeName: "도시과학대학" },
  "0000160": { departmentName: "건축공학전공", collegeName: "도시과학대학" },
  "0000464": { departmentName: "도시건축학전공", collegeName: "도시과학대학" },
  // 생명과학기술대학
  "0000184": { departmentName: "생명과학전공", collegeName: "생명과학기술대학" },
  "0000185": { departmentName: "분자의생명전공", collegeName: "생명과학기술대학" },
  "0000187": { departmentName: "생명공학전공", collegeName: "생명과학기술대학" },
  "0000833": { departmentName: "나노바이오공학전공", collegeName: "생명과학기술대학" },
  // 융합자유전공 / 동북아 / 법학부
  "0000838": { departmentName: "자유전공학부", collegeName: "융합자유전공대학" },
  "0000817": { departmentName: "동북아국제통상전공", collegeName: "동북아국제통상물류학부" },
  "0000818": { departmentName: "스마트물류공학전공", collegeName: "동북아국제통상물류학부" },
  "0000832": { departmentName: "IBE전공", collegeName: "동북아국제통상물류학부" },
  "0000707": { departmentName: "법학부", collegeName: "법학부" },
};

const RECORD_SEPARATOR = String.fromCharCode(30);
const UNIT_SEPARATOR = String.fromCharCode(31);
const NULL_MARKER = String.fromCharCode(3);
const ROW_TYPE = "_RowType_";

function formatNexacroDate(raw?: string): string | undefined {
  if (!raw || raw.length !== 8) return raw;
  return `${raw.substring(0, 4)}-${raw.substring(4, 6)}-${raw.substring(6, 8)}`;
}

function firstValue(row: Record<string, string>, keys: string[]): string | undefined {
  return keys.map((key) => row[key]?.trim()).find(Boolean);
}

export function parseRows(responseBody: string, datasetName: string): Record<string, string>[] {
  const records = responseBody.split(RECORD_SEPARATOR);
  let datasetIndex = -1;

  for (let i = 0; i < records.length; i++) {
    if (records[i] === `Dataset:${datasetName}`) {
      datasetIndex = i;
      break;
    }
  }

  if (datasetIndex < 0) {
    throw new Error(`Dataset '${datasetName}' not found in SSV response.`);
  }

  const rows: Record<string, string>[] = [];
  let columnNames: string[] | null = null;
  let hasRowTypeColumn = false;

  for (let i = datasetIndex + 1; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;
    if (record.startsWith("Dataset:")) {
      break;
    }

    if (
      record.startsWith("ErrorCode") ||
      record.startsWith("ErrorMsg") ||
      record.startsWith("_Const_") ||
      record.startsWith("ConstColumnInfo")
    ) {
      continue;
    }

    if (columnNames === null) {
      const parts = record.split(UNIT_SEPARATOR);
      const parsedCols: string[] = [];
      for (const part of parts) {
        if (!part) continue;
        const colName = part.split(":")[0];
        parsedCols.push(colName);
      }

      if (parsedCols.length > 0) {
        hasRowTypeColumn = parsedCols[0] === ROW_TYPE;
        columnNames = hasRowTypeColumn ? parsedCols.slice(1) : parsedCols;
        continue;
      }
    }

    if (!columnNames) continue;
    const tokens = record.split(UNIT_SEPARATOR);
    const startIndex = hasRowTypeColumn || tokens.length === columnNames.length + 1 ? 1 : 0;

    if (tokens.length >= columnNames.length + startIndex) {
      const row: Record<string, string> = {};
      row[ROW_TYPE] = tokens[0];

      for (let c = 0; c < columnNames.length; c++) {
        const rawVal = tokens[c + startIndex];
        if (rawVal === NULL_MARKER || rawVal === "" || rawVal === undefined) {
          row[columnNames[c]] = "";
        } else {
          row[columnNames[c]] = rawVal;
        }
      }
      rows.push(row);
    }
  }

  return rows;
}

/**
 * SSV 문자열 전체에서 모든 Dataset을 파싱하여 { [datasetName]: rows[] } 맵으로 반환
 */
export function parseNexacroDatasets(responseBody: string): Record<string, Record<string, string>[]> {
  const result: Record<string, Record<string, string>[]> = {};
  if (!responseBody) return result;

  const records = responseBody.split(RECORD_SEPARATOR);
  let currentDataset: string | null = null;
  let columnNames: string[] | null = null;
  let hasRowTypeColumn = false;

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (!record) continue;

    if (record.startsWith("Dataset:")) {
      currentDataset = record.substring("Dataset:".length).trim();
      result[currentDataset] = [];
      columnNames = null;
      hasRowTypeColumn = false;
      continue;
    }

    if (!currentDataset) continue;

    if (
      record.startsWith("ErrorCode") ||
      record.startsWith("ErrorMsg") ||
      record.startsWith("_Const_") ||
      record.startsWith("ConstColumnInfo")
    ) {
      continue;
    }

    if (columnNames === null) {
      const parts = record.split(UNIT_SEPARATOR);
      const parsedCols: string[] = [];
      for (const part of parts) {
        if (!part) continue;
        const colName = part.split(":")[0];
        parsedCols.push(colName);
      }

      if (parsedCols.length > 0) {
        hasRowTypeColumn = parsedCols[0] === ROW_TYPE;
        columnNames = hasRowTypeColumn ? parsedCols.slice(1) : parsedCols;
        continue;
      }
    }

    if (!columnNames) continue;
    const tokens = record.split(UNIT_SEPARATOR);
    const startIndex = hasRowTypeColumn || tokens.length === columnNames.length + 1 ? 1 : 0;

    if (tokens.length >= columnNames.length + startIndex) {
      const row: Record<string, string> = {};
      row[ROW_TYPE] = tokens[0];

      for (let c = 0; c < columnNames.length; c++) {
        const rawVal = tokens[c + startIndex];
        if (rawVal === NULL_MARKER || rawVal === "" || rawVal === undefined) {
          row[columnNames[c]] = "";
        } else {
          row[columnNames[c]] = rawVal;
        }
      }
      result[currentDataset].push(row);
    }
  }

  return result;
}

export function parseAcademicBasicInfo(responseBody: string): AcademicBasicInfo {
  let commonCodes = "";
  let departments: Record<string, string> = {};
  if (responseBody.startsWith("{")) {
    try {
      const envelope = JSON.parse(responseBody);
      if (envelope.rawSsv) {
        responseBody = envelope.rawSsv;
      } else if (envelope.ssv) {
        responseBody = envelope.ssv;
        commonCodes = envelope.commonCodes || "";
        departments = envelope.departments || {};
      }
    } catch {
      // not json envelope
    }
  }

  if (!responseBody || !responseBody.includes("ErrorCode:int=0")) {
    const preview = responseBody ? responseBody.substring(0, 200).replace(/[\r\n\x1e\x1f]/g, " ") : "EMPTY_RESPONSE";
    throw new Error(`인천대 학사 시스템(ERP) 응답 오류 또는 세션 만료 (${preview})`);
  }

  const rows = parseRows(responseBody, "DS_SREG101");
  if (rows.length === 0) {
    throw new Error("학적 정보(DS_SREG101) 데이터를 찾을 수 없습니다.");
  }

  const row = rows[0];
  const departmentCode = firstValue(row, ["hgCd", "deptCd", "dptCd", "sustCd", "dpmjCd"]);
  const deptMapped = departmentCode ? INU_DEPARTMENT_MAP[departmentCode] : undefined;
  const departmentName =
    firstValue(row, ["hgNm", "deptNm", "dptNm", "sustNm", "dpmjNm", "dpmjKorNm", "deptKorNm"]) ||
    deptMapped?.departmentName ||
    departments[departmentCode || ""] ||
    "";
  const collegeName =
    row["colgNm"]?.trim() ||
    deptMapped?.collegeName ||
    getCollegeByDepartmentCode(departmentCode) ||
    "";

  // 학적 변동 코드 한글 매핑 기본값
  const SCHREG_MOD_MAP: Record<string, string> = {
    "0101": "신입학",
    "0102": "편입학",
    "0201": "일반휴학",
    "0202": "군휴학",
    "0301": "일반복학",
    "0302": "제대복학",
    "0501": "자퇴",
    "0601": "제적",
    "0701": "졸업유예",
    "0702": "수료",
    "0801": "졸업",
  };

  // 학적 상태 한글 매핑 기본값
  let status = row["schregStGbn"] || "재학";
  const modGbn = row["flSchregModGbn"] || "";
  if (status === "10" || status === "1") status = "재학";
  else if (status === "20" || status === "2") status = "휴학";
  else if (status === "30" || status === "3") status = "졸업";
  else if (status === "70") {
    if (modGbn === "0701" || modGbn === "07") {
      status = "졸업유예";
    } else {
      status = "수료";
    }
  }

  const latestModName = SCHREG_MOD_MAP[modGbn] || modGbn;

  const baseResult: AcademicBasicInfo = {
    studentId: row["stuno"] || "",
    koreanName: row["korNm"] || "",
    englishName: row["engNm"] || "",
    enrollmentStatus: status,
    entranceClassification: row["entrClsfGbn"],
    entranceType: row["entrGbn"],
    entranceDate: formatNexacroDate(row["entrDt"]),
    latestEnrollmentChange: latestModName,
    latestEnrollmentChangeDate: formatNexacroDate(row["flSchregModDt"]),
    gender: row["genGbn"] === "1" ? "남" : row["genGbn"] === "2" ? "여" : row["genGbn"],
    birthDate: formatNexacroDate(row["birthDt"]),
    departmentCode,
    departmentName: departmentName || "학과 미지정",
    majorCode: row["hgMjCd"],
    majorName: row["mjNm"],
    collegeName: collegeName || undefined,
    completedSemesterCode: row["cnpassHySeqGbn"],
    completedSemesterName: row["cptnTmNm"],
    completedSemesterCount: row["mrksCptnTmCnt"] ? `${row["mrksCptnTmCnt"]}학기` : "",
    acquiredCredits: (row["acqHp"] || "0").trim(),
    gradeAverage: (row["mrksAvg"] || "0.0").trim(),
    advisorProfessorName: firstValue(row, ["profNm", "profName", "profKorNm", "advProfNm", "advisorNm", "tutProfNm"]) || "",
    rawFields: Object.fromEntries(
      Object.entries(row).filter(([key]) => !["_RowType_", "_Column_"].includes(key))
    ),
  };

  const enriched = enrichAcademicRow(row, commonCodes || responseBody, departments);
  return {
    ...baseResult,
    ...enriched,
    enrollmentStatus:
      enriched.enrollmentStatus && enriched.enrollmentStatus !== "확인 불가"
        ? enriched.enrollmentStatus
        : baseResult.enrollmentStatus,
    departmentName:
      enriched.departmentName && enriched.departmentName !== "확인 불가"
        ? enriched.departmentName
        : baseResult.departmentName,
    collegeName:
      enriched.collegeName && enriched.collegeName !== "확인 불가"
        ? enriched.collegeName
        : baseResult.collegeName,
  };
}

function enrichAcademicRow(row: Record<string, string>, codes: string, departments: Record<string, string>): Record<string, any> {
  const displayFields: Record<string, string> = {};
  const fields: Record<string, string> = {};
  const mappings = [
    ["schregStGbn", "DS_SCHREG_ST_GBN", "enrollmentStatus", "학적 상태"],
    ["entrClsfGbn", "DS_ENTR_CLSF_GBN", "entranceClassification", "입학 구분"],
    ["entrGbn", "DS_ENTR_GBN", "entranceType", "입학 전형"],
    ["flSchregModGbn", "DS_SCHREG_MOD_GBN", "latestEnrollmentChange", "최근 학적 변동"],
    ["genGbn", "DS_GEN_GBN", "gender", "성별"],
    ["corsGbn", "DS_CORS_GBN", "courseName", "과정"],
    ["hySeqGbn", "DS_HY_SEQ_GBN", "semesterSequenceName", "학기"],
    ["natGbn", "DS_NAT_GBN", "nationalityName", "국적"],
    ["milFinishGbn", "DS_MIL_FINISH_GBN", "militaryStatusName", "병역 상태"],
    ["capaIoGbn", "DS_CAPA_IO_GBN", "capacityIoName", "정원 내외 구분"],
    ["skilStdGbn", "DS_SKIL_STD_GBN", "skillStandardName", "특기 기준"],
  ];
  for (const [column, dataset, field, label] of mappings) {
    let name = "";
    if (codes && row[column]) {
      try {
        const item = parseRows(codes, dataset).find((item) => item.code?.trim() === row[column]?.trim());
        if (item) name = firstValue(item, ["chnlCdNm", "fullNm", "korCdNm", "codeNm", "remark"]) || "";
      } catch {
        /* Keep basic data when enrichment is unavailable */
      }
    }
    if (name) {
      fields[field] = name;
      displayFields[label] = name;
    }
  }

  const deptCode = firstValue(row, ["hgCd", "deptCd", "dptCd", "sustCd", "dpmjCd"]);
  const deptMapped = deptCode && INU_DEPARTMENT_MAP[deptCode] ? INU_DEPARTMENT_MAP[deptCode] : undefined;
  const deptNm = row["hgNm"]?.trim() || departments[deptCode || ""] || deptMapped?.departmentName;
  if (deptNm) {
    fields["departmentName"] = deptNm;
    displayFields["학과"] = deptNm;
  }
  const collegeNm = row["colgNm"]?.trim() || deptMapped?.collegeName;
  if (collegeNm) {
    fields["collegeName"] = collegeNm;
    displayFields["단과대"] = collegeNm;
  }

  for (const [column, label] of [
    ["engNm", "영문명"],
    ["entrDt", "입학일"],
    ["flSchregModDt", "학적 변동일"],
    ["birthDt", "생년월일"],
    ["cptnTmNm", "이수 학기명"],
    ["handpNo", "휴대전화"],
  ]) {
    if (row[column]) displayFields[label] = column.endsWith("Dt") ? formatNexacroDate(row[column]) || "" : row[column].trim();
  }
  const advisor = firstValue(row, ["profNm", "profName", "profKorNm", "advProfNm", "advisorNm", "tutProfNm"]);
  if (advisor) {
    displayFields["지도교수"] = `${advisor} 교수님`;
  }
  if (row.rrn) displayFields["주민등록번호(마스킹)"] = "******-*******";
  for (const [column, label] of [
    ["readmiYn", "재입학 여부"],
    ["earlyGrdtYn", "조기졸업 여부"],
    ["grdtExpcYn", "졸업예정 여부"],
    ["bcrmstConnYn", "학석사 연계 여부"],
  ]) {
    if (row[column]) {
      displayFields[label] = ["1", "Y"].includes(row[column]) ? "예" : ["0", "N"].includes(row[column]) ? "아니오" : row[column];
    }
  }
  return { ...fields, displayFields };
}

/**
 * 시간표 요일 및 교시/강의실 문자열 파싱
 * 예: "[04-104:월(7-8A)(8B-9)]" -> { day: "월", periods: "(7-8A)(8B-9)", building: "4호관", room: "104호", rawLocation: "04-104" }
 * 예: "[07-304:금(1)(2)(3)]" -> { day: "금", periods: "(1)(2)(3)", building: "7호관", room: "304호", rawLocation: "07-304" }
 */
export function parseTimeInfo(raw?: string): TimetableTimeSlot[] {
  if (!raw || !raw.trim()) return [];
  const text = raw.trim();
  const slots: TimetableTimeSlot[] = [];

  // Match pattern like [room:day(periods)]
  const bracketMatches = text.match(/\[([^\]]+)\]/g);
  if (bracketMatches) {
    for (const match of bracketMatches) {
      const inner = match.slice(1, -1).trim(); // "04-104:월(7-8A)(8B-9)"
      if (inner.includes(":")) {
        const [locPart, timePart] = inner.split(":");
        const dayMatch = timePart.match(/^([월화수목금토일])/);
        const day = dayMatch ? dayMatch[1] : "";
        const periods = dayMatch ? timePart.slice(dayMatch[0].length).trim() : timePart.trim();

        let building: string | undefined;
        let room: string | undefined;
        if (locPart.includes("-")) {
          const [b, r] = locPart.split("-");
          building = `${parseInt(b, 10) || b}호관`;
          room = `${r}호`;
        }

        slots.push({
          day,
          periods,
          building,
          room,
          rawLocation: locPart,
        });
      } else {
        slots.push({
          day: "",
          periods: inner,
        });
      }
    }
  } else {
    // Fallback if not wrapped in brackets e.g. "월1,2,3"
    const dayMatch = text.match(/^([월화수목금토일])/);
    if (dayMatch) {
      slots.push({
        day: dayMatch[1],
        periods: text.slice(dayMatch[0].length).trim(),
      });
    } else {
      slots.push({
        day: "",
        periods: text,
      });
    }
  }

  return slots;
}

/**
 * 학생별 수강 시간표 SSV 응답(DS_LIST) 파싱
 */
export function parseTimetableList(responseBody: string): TimetableCourseItem[] {
  let ssv = responseBody;
  if (responseBody.startsWith("{")) {
    try {
      const envelope = JSON.parse(responseBody);
      if (envelope.rawSsv) ssv = envelope.rawSsv;
      else if (envelope.ssv) ssv = envelope.ssv;
    } catch {
      // not json envelope
    }
  }

  if (!ssv || !ssv.includes("ErrorCode:int=0")) {
    const preview = ssv ? ssv.substring(0, 200).replace(/[\r\n\x1e\x1f]/g, " ") : "EMPTY_RESPONSE";
    throw new Error(`인천대 학사 시스템(ERP) 시간표 응답 오류 또는 세션 만료 (${preview})`);
  }

  let rows: Record<string, string>[] = [];
  try {
    rows = parseRows(ssv, "DS_LIST");
  } catch (err: any) {
    // Empty timetable or dataset missing
    return [];
  }

  return rows
    .map((row) => {
      const timeInfoRaw = row["timeInfo"] || "";
      const status = (row["delGbn"] || "신청").trim();
      return {
        courseName: (row["scNm"] || "").trim(),
        courseCode: (row["haksuNo"] || "").trim(),
        credits: (row["hp"] || "0").trim(),
        professorName: (row["profNm"] || "").trim(),
        courseType: (row["cptnGbn"] || "").trim(),
        departmentName: (row["openHgMjNm"] || "").trim(),
        targetGrade: (row["openHySeqGbn"] || "").trim(),
        lessonType: (row["lsnTypeGbn"] || "").trim(),
        timeInfoRaw,
        timeSlots: parseTimeInfo(timeInfoRaw),
        year: (row["yy"] || "").trim(),
        semester: (row["tmGbn"] || "").trim(),
        status,
        rawFields: row,
      };
    })
    .filter((item) => {
      // 수강 취소/삭제된 과목은 제외하고 정상 '신청' 상태인 과목만 포함
      const s = item.status;
      if (s === "취소" || s === "삭제" || s === "C" || s === "Y" || s.includes("취소") || s.includes("삭제")) {
        return false;
      }
      return true;
    });
}

// ==========================================
// 신규 개인학적조회(M002043) 기반 종합 성적/장학/시간표 타입 및 파서
// ==========================================

export interface SemesterGradeItem {
  year: string;
  semester: string;
  semesterName: string;
  targetGrade: string; // 학년
  appliedCredits: string; // 신청학점
  acquiredCredits: string; // 취득학점
  averageScore: string; // 평점평균 (예: 4.33)
  percentage: string; // 백분위 (예: 98.30)
  rank: string; // 전공석차 (예: 14/92)
  departmentRank?: string;
  cumulativeAppliedCredits: string; // 총누적신청학점
  cumulativeAcquiredCredits: string; // 총누적취득학점
  cumulativeAverageScore: string; // 총누적평점평균 (예: 4.24)
  cumulativePercentage: string; // 총누적백분위 (예: 97.40)
  isAcademicWarning: boolean;
}

export interface CourseGradeItem {
  year: string;
  semester: string;
  semesterName: string;
  courseCode: string; // 학수번호
  courseName: string;
  courseNameEng?: string;
  courseType: string; // 이수구분 코드
  courseTypeName: string; // 이수구분명 (전선, 전필 등)
  credits: string; // 학점
  grade: string; // 등급 (A+, A0, P 등)
  score: string; // 평점 (4.50, 4.00 등)
  /** 다시 들은 과목인지(포털 repeatYn). 이 과목은 평점에 들어간다. */
  isRetake: boolean;
  /**
   * 학교가 성적 처리에서 뺀 과목인지(포털 mrksDipsYn=1). 재수강 전 성적(사유 5)이나,
   * 다시 들었지만 성적이 오르지 않아 반영되지 않은 재수강이 여기에 든다.
   * 학교의 학기 평점(DS_SCOR400V.avgMrks)은 이 과목을 뺀 값이다.
   */
  isExcluded: boolean;
  isPassed: boolean;
  /** 이수영역 코드(cptnFldGbn) */
  courseAreaCode?: string;
  /** 이수영역명. 코드표나 영역별 이수학점으로 못 정하면 null. */
  courseAreaName?: string | null;
}

export interface CreditSummary {
  totalCredits: string;
  standardTotalCredits: string;
  majorCredits: string;
  majorCoreCredits: string;
  majorDeepCredits: string;
  generalCredits: string;
  generalRequiredCredits: string;
  collegeGeneralCredits: string;
  completedSemesterCount: string;
}

export interface GeneralEducationAreaItem {
  areaName: string; // 영역명 (예: INU핵심문제해결)
  courseTypeName: string; // 이수구분명 (교양필수, 교양선택 등)
  acquiredCredits: string; // 취득학점
  standardCredits: string; // 기준학점
  isSatisfied: boolean;
}

export interface ScholarshipItem {
  year: string;
  semester: string;
  semesterName: string;
  scholarshipName: string;
  amount: number;
  tuitionAmount: number;
  entranceAmount: number;
  paymentMethod: string;
}

export interface GraduationRequirement {
  passFlag: string;
  graduationYear?: string;
  graduationDate?: string;
  englishTestPassed: boolean;
  thesisPassed: boolean;
  degreeName?: string;
}

export interface FullAcademicReport {
  studentId: string;
  semesterGrades: SemesterGradeItem[];
  courseGrades: CourseGradeItem[];
  creditSummary: CreditSummary;
  generalEducationAreas: GeneralEducationAreaItem[];
  scholarships: ScholarshipItem[];
  totalScholarshipAmount: number;
  graduation: GraduationRequirement | null;
  timetable: TimetableCourseItem[];
}

/**
 * 학기 코드 변환 헬퍼 (10: 1학기, 20: 2학기, 30: 여름학기, 40: 겨울학기)
 */
export function formatTmGbn(tmGbn: string): string {
  switch (tmGbn) {
    case "10":
      return "1학기";
    case "20":
      return "2학기";
    case "30":
      return "여름학기";
    case "40":
      return "겨울학기";
    default:
      return `${tmGbn}학기`;
  }
}

/**
 * 이수구분 코드 한글 변환
 */
/**
 * 이수구분 코드(cptnGbn) → 이수구분명.
 * 개인학적조회 성적 응답(DS_SCOR300V1·V2·V3)에서 확인한 값이다. 이수학점 요약(V2)의
 * scoMj = sco25 + sco31 + sco40 + sco41, scoCore = sco31, scoDeep = sco41 + sco40 로 맞아떨어진다.
 * 21·50·70·80은 개설강의(GET /api/course-offerings)의 isuCode·isuName으로 확인했다.
 * 10·20·30·40은 옛 교육과정 코드로 성적 응답에서만 보인다. 60은 확인하지 못한 옛 값이다.
 */
const COURSE_TYPE_NAMES: Record<string, string> = {
  "10": "교양필수",
  "11": "기초교양",
  "20": "교양선택",
  "21": "핵심교양",
  "23": "심화교양",
  "25": "전공기초",
  "30": "전공필수",
  "31": "전공핵심",
  "40": "전공선택",
  "41": "전공심화",
  "50": "교직",
  "60": "교직",
  "70": "군사학",
  "80": "일반선택",
};

/**
 * 이수영역 코드(cptnFldGbn) → 이수영역명. 개설강의의 isuFldCode·isuFldName(2025-1~2026-1)에서 모았다.
 * 옛 교육과정 코드(101·112·157 등)는 여기에 없고, 응답의 영역별 이수학점(DS_SCOR300V3)으로 맞춘다.
 */
const COURSE_AREA_NAMES: Record<string, string> = {
  "31": "전공기초",
  "34": "전공핵심",
  "35": "전공심화",
  "51": "교직",
  "71": "군사학",
  "81": "일반선택",
  "161": "학문의기초",
  "162": "기초과학ㆍ공학",
  "171": "(핵심)INU세미나",
  "172": "(핵심)인문",
  "173": "(핵심)사회",
  "174": "(핵심)과학기술",
  "175": "(핵심)예술체육",
  "176": "(핵심)외국어",
  "182": "인문",
  "183": "사회",
  "184": "과학기술",
  "185": "예술체육",
  "186": "외국어",
};

/**
 * 표에 없는 이수영역 코드에 이름을 붙인다. 같은 이수구분 안에서 그 영역 과목의 취득학점 합이
 * 영역별 이수학점(V3)의 학점과 같은 행을 찾는다. 후보가 여럿인데 모두 옛 INU핵심 영역이면
 * "INU핵심교양"으로 묶는다(핵심교양 판정은 "INU핵심" 접두어만 본다). 못 정하면 null.
 */
function resolveCourseAreaNames(
  courses: CourseGradeItem[],
  areaRows: Record<string, string>[],
): void {
  const creditsByArea = new Map<string, number>();
  courses.forEach((c) => {
    if (!c.courseAreaCode || COURSE_AREA_NAMES[c.courseAreaCode]) return;
    if (c.isExcluded || !c.isPassed) return;
    const key = `${c.courseType}|${c.courseAreaCode}`;
    creditsByArea.set(key, (creditsByArea.get(key) ?? 0) + (Number(c.credits) || 0));
  });

  const inferred = new Map<string, string | null>();
  creditsByArea.forEach((credits, key) => {
    const [courseType] = key.split("|");
    const candidates = areaRows
      .filter(
        (row) =>
          (row["cptnGbn"] || "").trim() === courseType &&
          Number((row["hp"] || "").trim()) === credits,
      )
      .map((row) => (row["cptnFldGbnNm"] || "").trim())
      .filter(Boolean);
    if (candidates.length === 1) inferred.set(key, candidates[0]);
    else if (candidates.length > 1 && candidates.every((n) => n.startsWith("INU핵심")))
      inferred.set(key, "INU핵심교양");
    else inferred.set(key, null);
  });

  courses.forEach((c) => {
    if (!c.courseAreaCode) return;
    c.courseAreaName =
      COURSE_AREA_NAMES[c.courseAreaCode] ??
      inferred.get(`${c.courseType}|${c.courseAreaCode}`) ??
      null;
  });
}

/** 전공 학점(scoMj)에 들어가는 이수구분 코드 */
export const MAJOR_COURSE_TYPE_CODES = new Set(["25", "30", "31", "40", "41"]);

export function formatCourseType(cptnGbn: string): string {
  return COURSE_TYPE_NAMES[cptnGbn] ?? "기타";
}

/**
 * findTlsnAplyDetaCtntList.do (개인학적조회 수강탭) 응답 SSV 파싱
 */
export function parseTlsnTimetableList(responseBody: string): TimetableCourseItem[] {
  let ssv = responseBody;
  if (responseBody.startsWith("{")) {
    try {
      const envelope = JSON.parse(responseBody);
      if (envelope.timetableSsv) ssv = envelope.timetableSsv;
      else if (envelope.ssv) ssv = envelope.ssv;
    } catch {}
  }

  if (!ssv || !ssv.includes("ErrorCode:int=0")) {
    return [];
  }

  let rows: Record<string, string>[] = [];
  try {
    // 개인학적조회 수강탭 데이터셋은 DS_COUR760V2
    rows = parseRows(ssv, "DS_COUR760V2");
  } catch (err: any) {
    // Fallback: 기존 DS_LIST
    try {
      rows = parseRows(ssv, "DS_LIST");
    } catch {
      return [];
    }
  }

  return rows.map((row) => {
    const timeInfoRaw = row["suupTime"] || row["timeInfo"] || "";
    const status = (row["delGbn"] || "신청").trim();
    return {
      courseName: (row["scNm"] || "").trim(),
      courseCode: (row["haksuNo"] || "").trim(),
      credits: (row["hp"] || "0").trim(),
      professorName: (row["profEmpNm"] || row["profNm"] || "").trim(),
      courseType: formatCourseType((row["cptnGbn"] || "").trim()),
      departmentName: (row["deptClsfNm"] || row["openHgMjNm"] || "").trim(),
      targetGrade: (row["hySeqGbn"] || row["openHySeqGbn"] || "").trim(),
      lessonType: (row["lsnTypeGbn"] || "").trim(),
      timeInfoRaw,
      timeSlots: parseTimeInfo(timeInfoRaw),
      year: (row["yy"] || "").trim(),
      semester: (row["tmGbn"] || "").trim(),
      status,
      rawFields: row,
    };
  });
}

/**
 * 종합 학적·성적·장학·시간표 데이터 파싱
 */
export function parseFullAcademicReport(payload: any): FullAcademicReport {
  let envelope: any = payload;
  if (typeof payload === "string") {
    try {
      envelope = JSON.parse(payload);
    } catch {
      envelope = { ssv: payload };
    }
  }

  const timetableSsv = envelope.timetableSsv || envelope.ssv || "";
  const semGradesSsv = envelope.semesterGradesSsv || "";
  const crsGradesSsv = envelope.courseGradesSsv || "";
  const creditSsv = envelope.creditSummarySsv || "";
  const tmCntSsv = envelope.semesterCountSsv || "";
  const scalSsv = envelope.scholarshipSsv || "";
  const grdtSsv = envelope.graduationSsv || "";

  // 1. 시간표
  const timetable = parseTlsnTimetableList(timetableSsv);

  // 2. 학기별 성적 (DS_SCOR400V)
  let semesterGrades: SemesterGradeItem[] = [];
  try {
    if (semGradesSsv) {
      const rows = parseRows(semGradesSsv, "DS_SCOR400V");
      semesterGrades = rows.map((r) => {
        const yy = r["yy"] || "";
        const tm = r["tmGbn"] || "";
        return {
          year: yy,
          semester: tm,
          semesterName: `${yy}년 ${formatTmGbn(tm)}`,
          targetGrade: r["hySeqGbn"] ? `${r["hySeqGbn"]}학년` : "",
          appliedCredits: (r["aplyHp"] || "0").trim(),
          acquiredCredits: (r["acqHp"] || "0").trim(),
          averageScore: (r["avgMrks"] || "0.0").trim(),
          percentage: (r["percentage"] || "0.0").trim(),
          rank: (r["totRank"] || "").trim(),
          departmentRank: (r["deptClsfRank"] || "").trim(),
          cumulativeAppliedCredits: (r["sumAplyHp"] || "0").trim(),
          cumulativeAcquiredCredits: (r["sumAcqHp"] || "0").trim(),
          cumulativeAverageScore: (r["sumMrksAvg"] || "0.0").trim(),
          cumulativePercentage: (r["sumPercent"] || "0.0").trim(),
          isAcademicWarning: r["schaffWarnYn"] === "1",
        };
      });
    }
  } catch (e) {
    console.warn("Failed to parse semester grades:", e);
  }

  // 3. 과목별 성적 (DS_SCOR300V1)
  let courseGrades: CourseGradeItem[] = [];
  try {
    if (crsGradesSsv) {
      const rows = parseRows(crsGradesSsv, "DS_SCOR300V1");
      courseGrades = rows.map((r) => {
        const yy = r["yy"] || "";
        const tm = r["tmGbn"] || "";
        const cptn = (r["cptnGbn"] || "").trim();
        const grade = (r["mrksGrdGbn"] || "").trim();
        const score = (r["mrks"] || "").trim().replace(/\x03/g, "");
        return {
          year: yy,
          semester: tm,
          semesterName: `${yy}년 ${formatTmGbn(tm)}`,
          courseCode: (r["scCd"] || "").trim(),
          courseName: (r["scNm"] || "").trim(),
          courseNameEng: (r["scNmEng"] || "").trim(),
          courseType: cptn,
          courseTypeName: formatCourseType(cptn),
          credits: (r["hp"] || "0").trim(),
          grade,
          score,
          isRetake: r["repeatYn"] === "Y" || r["repeatYn"] === "1",
          isExcluded: (r["mrksDipsYn"] || "").trim() === "1",
          isPassed: grade !== "F" && grade !== "NP" && grade !== "FA",
          courseAreaCode: (r["cptnFldGbn"] || "").trim(),
        };
      });
      let areaRows: Record<string, string>[] = [];
      try {
        areaRows = creditSsv ? parseRows(creditSsv, "DS_SCOR300V3") : [];
      } catch {
        // 영역별 이수학점이 없으면 코드표로만 이름을 붙인다.
      }
      resolveCourseAreaNames(courseGrades, areaRows);
    }
  } catch (e) {
    console.warn("Failed to parse course grades:", e);
  }

  // 4. 이수구분별 취득학점 (DS_SCOR300V2 & DS_TMCNT)
  let creditSummary: CreditSummary = {
    totalCredits: "0",
    standardTotalCredits: "0",
    majorCredits: "0",
    majorCoreCredits: "0",
    majorDeepCredits: "0",
    generalCredits: "0",
    generalRequiredCredits: "0",
    collegeGeneralCredits: "0",
    completedSemesterCount: "0",
  };

  try {
    if (creditSsv) {
      const rows = parseRows(creditSsv, "DS_SCOR300V2");
      if (rows.length > 0) {
        const r = rows[0];
        creditSummary.totalCredits = (r["scoTot"] || r["hpTot"] || "0").trim();
        creditSummary.standardTotalCredits = (r["detmTot"] || "0").trim();
        creditSummary.majorCredits = (r["scoMj"] || "0").trim();
        creditSummary.majorCoreCredits = (r["scoCore"] || "0").trim();
        creditSummary.majorDeepCredits = (r["scoDeep"] || "0").trim();
        creditSummary.generalCredits = (r["scoCul"] || "0").trim();
        creditSummary.generalRequiredCredits = (r["sco10"] || "0").trim();
        creditSummary.collegeGeneralCredits = (r["sco11"] || "0").trim();
      }
    }
    if (tmCntSsv) {
      const rows = parseRows(tmCntSsv, "DS_TMCNT");
      if (rows.length > 0) {
        creditSummary.completedSemesterCount = (rows[0]["allTmCnt"] || "").trim();
      }
    }
  } catch (e) {
    console.warn("Failed to parse credit summary:", e);
  }

  // 5. 교양 영역별 이수 현황 (DS_SCOR300V3)
  let generalEducationAreas: GeneralEducationAreaItem[] = [];
  try {
    if (creditSsv) {
      const rows = parseRows(creditSsv, "DS_SCOR300V3");
      generalEducationAreas = rows.map((r) => {
        const acquired = Number(r["hp"] || 0);
        const standard = Number(r["detmHp"] || 0);
        return {
          areaName: (r["cptnFldGbnNm"] || "").trim(),
          courseTypeName: (r["cptnGbnNm"] || "").trim(),
          acquiredCredits: String(acquired),
          standardCredits: String(standard),
          isSatisfied: standard > 0 ? acquired >= standard : acquired > 0,
        };
      });
    }
  } catch (e) {
    console.warn("Failed to parse GE areas:", e);
  }

  // 6. 장학금 수혜 내역 (DS_ENRO020)
  let scholarships: ScholarshipItem[] = [];
  let totalScholarshipAmount = 0;
  try {
    if (scalSsv) {
      const rows = parseRows(scalSsv, "DS_ENRO020");
      scholarships = rows.map((r) => {
        const sumAmt = parseInt(r["sumAmt"] || "0", 10) || 0;
        const tuitAmt = parseInt(r["tuitAmt"] || "0", 10) || 0;
        const entrAmt = parseInt(r["entrAmt"] || "0", 10) || 0;
        const yy = r["yy"] || "";
        const tm = r["tmGbn"] || "";
        totalScholarshipAmount += sumAmt;
        return {
          year: yy,
          semester: tm,
          semesterName: `${yy}년 ${formatTmGbn(tm)}`,
          scholarshipName: (r["scalAmtNm"] || "").trim(),
          amount: sumAmt,
          tuitionAmount: tuitAmt,
          entranceAmount: entrAmt,
          paymentMethod: r["payMthdGbn"] === "1" ? "등록금 감면" : "계좌 지급",
        };
      });
    }
  } catch (e) {
    console.warn("Failed to parse scholarships:", e);
  }

  // 7. 졸업 요건 (DS_GRDT504)
  let graduation: GraduationRequirement | null = null;
  try {
    if (grdtSsv) {
      const rows = parseRows(grdtSsv, "DS_GRDT504");
      if (rows.length > 0) {
        const r = rows[0];
        graduation = {
          passFlag: (r["passFlag"] || "").trim(),
          graduationYear: (r["grdtYy"] || "").trim(),
          graduationDate: formatNexacroDate(r["grdtDt"]),
          englishTestPassed: Boolean(r["engVldScGbnNm"]),
          thesisPassed: Boolean(r["thssApprRsltCtnt"]),
          degreeName: (r["degrNm"] || "").trim(),
        };
      }
    }
  } catch (e) {
    console.warn("Failed to parse graduation:", e);
  }

  return {
    studentId: envelope.studentId || "",
    semesterGrades,
    courseGrades,
    creditSummary,
    generalEducationAreas,
    scholarships,
    totalScholarshipAmount,
    graduation,
    timetable,
  };
}
