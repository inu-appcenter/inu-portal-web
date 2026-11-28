import { describe, expect, it } from "vitest";
import { convertPortalGradesToSemestersData } from "../portalGradeSync";
import { parseFullAcademicReport } from "../ssvParser";

/*
 * 포털 개인학적조회(M002043) 성적 응답의 열 구성과 코드값을 그대로 살린 합성 픽스처.
 * 과목명·학수번호·성적은 바꿨다. 실제 응답에서 확인한 사실:
 *  - 성적 처리에서 빠진 과목(재수강 전 성적)은 mrksDipsYn=1, mrksDipsResnGbn=5 로 온다.
 *  - repeatYn=Y 는 "다시 들은 과목" 표시일 뿐, 그 과목은 평점에 들어간다.
 *  - 학교가 계산한 학기 평점(DS_SCOR400V.avgMrks)은 mrksDipsYn=1 과목을 뺀 값이다.
 */
const RS = "\x1e";
const US = "\x1f";

const COURSE_COLUMNS = [
  "yy",
  "tmGbn",
  "scCd",
  "scNm",
  "hp",
  "mrksGrdGbn",
  "cptnGbn",
  "cptnFldGbn",
  "repeatYn",
  "mrksDipsYn",
  "mrksDipsResnGbn",
] as const;

type CourseRow = Record<(typeof COURSE_COLUMNS)[number], string>;

const course = (
  yy: string,
  tmGbn: string,
  scCd: string,
  scNm: string,
  hp: string,
  grade: string,
  cptnGbn: string,
  cptnFldGbn: string,
  extra: Partial<CourseRow> = {},
): CourseRow => ({
  yy,
  tmGbn,
  scCd,
  scNm,
  hp,
  mrksGrdGbn: grade,
  cptnGbn,
  cptnFldGbn,
  repeatYn: "",
  mrksDipsYn: "0",
  mrksDipsResnGbn: "",
  ...extra,
});

const toSsv = (dataset: string, columns: readonly string[], rows: Record<string, string>[]) =>
  [
    "SSV:UTF-8",
    "ErrorCode:int=0",
    `Dataset:${dataset}`,
    ["_RowType_", ...columns.map((c) => `${c}:string(32)`)].join(US),
    ...rows.map((row) => ["N", ...columns.map((c) => row[c] ?? "")].join(US)),
  ].join(RS);

const RETAKE_EXCLUDED = { mrksDipsYn: "1", mrksDipsResnGbn: "5" };

// 2023-2: 두 과목(C+)을 2025-2에 재수강했다. 2025-2의 교양 1과목은 다시 들었지만 성적이 같아 빠졌다.
const ROWS: CourseRow[] = [
  course("2023", "20", "T0001", "교양영어2", "1", "C+", "11", "161"),
  course("2023", "20", "T0002", "수리교양", "3", "P", "23", "184"),
  course("2023", "20", "T0003", "전공A", "3", "B0", "31", "34"),
  course("2023", "20", "T0004", "전공B", "3", "B0", "31", "34"),
  course("2023", "20", "T0005", "전공C", "3", "C+", "31", "34", RETAKE_EXCLUDED),
  course("2023", "20", "T0006", "전공D", "3", "C+", "41", "35", RETAKE_EXCLUDED),
  course("2023", "20", "T0007", "전공E", "3", "B+", "41", "35"),
  course("2025", "20", "T0001", "교양영어2", "1", "C+", "11", "161", {
    repeatYn: "Y",
    ...RETAKE_EXCLUDED,
  }),
  course("2025", "20", "T0008", "교양F", "3", "B+", "23", "183"),
  course("2025", "20", "T0009", "캡스톤", "2", "A+", "31", "34"),
  course("2025", "20", "T0005", "전공C", "3", "B0", "31", "34", { repeatYn: "Y" }),
  course("2025", "20", "T0006", "전공D", "3", "B+", "41", "35", { repeatYn: "Y" }),
];

const report = parseFullAcademicReport({
  courseGradesSsv: toSsv("DS_SCOR300V1", COURSE_COLUMNS, ROWS),
});

const GRADE_POINTS: Record<string, number> = {
  "A+": 4.5,
  A0: 4.0,
  "B+": 3.5,
  B0: 3.0,
  "C+": 2.5,
  C0: 2.0,
  "D+": 1.5,
  D0: 1.0,
  F: 0,
};

/** 학점계산기와 같은 규칙: 제외 과목·P/NP·미입력은 평점에서 뺀다. */
const semesterGpa = (subjects: { credits: number; grade: string; excluded?: boolean }[]) => {
  const counted = subjects.filter((s) => !s.excluded && s.grade in GRADE_POINTS);
  const credits = counted.reduce((sum, s) => sum + s.credits, 0);
  const points = counted.reduce((sum, s) => sum + s.credits * GRADE_POINTS[s.grade], 0);
  return { credits, gpa: credits ? Math.round((points / credits) * 100) / 100 : 0 };
};

describe("포털 성적 → 학점계산기 변환 (학교 계산값과 대조)", () => {
  const data = convertPortalGradesToSemestersData(report.courseGrades);

  it("재수강 전 성적(mrksDipsYn=1)은 그 학기 평점에서 빠진다", () => {
    // 학교 계산: (1×2.5 + 3×3.0 + 3×3.0 + 3×3.5) / 10 = 3.10
    expect(semesterGpa(data["2023-SECOND"])).toEqual({ credits: 10, gpa: 3.1 });
    const excluded = data["2023-SECOND"].filter((s) => s.excluded).map((s) => s.name);
    expect(excluded.sort()).toEqual(["전공C", "전공D"]);
  });

  it("다시 들은 과목(repeatYn=Y)은 평점에 들어가고, 처리 제외된 재수강만 빠진다", () => {
    // 학교 계산: (3×3.5 + 2×4.5 + 3×3.0 + 3×3.5) / 11 = 3.55
    expect(semesterGpa(data["2025-SECOND"])).toEqual({ credits: 11, gpa: 3.55 });
    const retaken = data["2025-SECOND"].find((s) => s.name === "전공C");
    expect(retaken?.excluded).toBe(false);
    const sameGrade = data["2025-SECOND"].find((s) => s.name === "교양영어2");
    expect(sameGrade?.excluded).toBe(true);
  });
});
