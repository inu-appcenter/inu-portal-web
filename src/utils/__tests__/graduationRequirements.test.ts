import { describe, expect, it } from "vitest";
import {
  calculateRequiredAverageGpa,
  evaluateGraduation,
  isGraduationRequirementSupported,
  isSwRequirementExempt,
  parseEntryYearFromStudentId,
  resolveGraduationRule,
} from "../graduationRequirements";
import type { EvaluatedSubject } from "../../types/graduation";

const subject = (
  name: string,
  credits: number,
  options: Partial<EvaluatedSubject> = {},
): EvaluatedSubject => ({
  name,
  credits,
  isMajor: false,
  passed: true,
  ...options,
});

describe("resolveGraduationRule", () => {
  it("학번 구간에 맞는 규정을 찾는다", () => {
    const resolved = resolveGraduationRule("COMPUTER_ENGINEERING", 2023);

    expect(resolved?.exact).toBe(true);
    expect(resolved?.rule.generalRequirements.minTotalCredits).toBe(130);
    expect(resolved?.rule.majorRequirements.minMajorCredits).toBe(72);
    expect(resolved?.rule.majorRequirements.minRequiredMajorCredits).toBe(19);
  });

  it("같은 학과라도 학번이 다르면 다른 규정이 나온다", () => {
    const older = resolveGraduationRule("COMPUTER_ENGINEERING", 2018);

    expect(older?.exact).toBe(true);
    expect(older?.rule.generalRequirements.minTotalCredits).toBe(140);
  });

  it("최신 규정만 수집된 학과는 가장 가까운 규정으로 대체하고 알린다", () => {
    // 행정학과는 2020학번 이후 규정만 있다.
    const resolved = resolveGraduationRule("PUBLIC_ADMINISTRATION", 2019);

    expect(resolved?.exact).toBe(false);
    expect(resolved?.rule.startYear).toBe(2020);
  });

  it("폐강된 대학영어 대신 Academic English를 2023학번 이후 영어 요건으로 쓴다", () => {
    // 대학영어1·2(0005058·0005059)는 2023학년도를 끝으로 개설되지 않는다.
    for (const code of [
      "KOREAN_EDUCATION",
      "PHYSICAL_EDUCATION",
      "CHEMISTRY",
      "EARLY_CHILDHOOD_EDUCATION",
    ]) {
      const rule = resolveGraduationRule(code, 2024)!.rule;
      const names = rule.generalRequirements.requiredGeneralCourses.map(
        (course) => course.courseName,
      );

      expect(names).toContain("Academic English");
      expect(names.some((name) => name.startsWith("대학영어1"))).toBe(false);
      expect(names).not.toContain("대학영어");
      expect(rule.generalRequirements.minCoreGeneralCount).toBe(3);
      expect(rule.generalRequirements.minTotalCredits).toBe(130);
    }
  });

  it("학과나 학번이 없으면 판정하지 않는다", () => {
    expect(resolveGraduationRule("", 2023)).toBeNull();
    expect(resolveGraduationRule("COMPUTER_ENGINEERING", null)).toBeNull();
    expect(resolveGraduationRule("NOT_A_DEPARTMENT", 2023)).toBeNull();
  });

  it("navBarList 학과 코드를 그대로 쓴다", () => {
    expect(isGraduationRequirementSupported("COMPUTER_ENGINEERING")).toBe(true);
    // 수집 JSON 쪽 코드는 쓰지 않는다.
    expect(isGraduationRequirementSupported("COMPUTER_SCIENCE")).toBe(false);
  });
});

describe("parseEntryYearFromStudentId", () => {
  it("학번 앞 4자리를 입학연도로 읽는다", () => {
    expect(parseEntryYearFromStudentId("202301234")).toBe(2023);
    expect(parseEntryYearFromStudentId(" 201912345 ")).toBe(2019);
  });

  it("형식이 다르거나 말이 안 되는 연도는 읽지 않는다", () => {
    expect(parseEntryYearFromStudentId("")).toBeNull();
    expect(parseEntryYearFromStudentId(null)).toBeNull();
    expect(parseEntryYearFromStudentId("abc12345")).toBeNull();
    expect(parseEntryYearFromStudentId("197801234")).toBeNull(); // 개교 전
    expect(parseEntryYearFromStudentId("299901234")).toBeNull(); // 미래
  });
});

describe("evaluateGraduation", () => {
  const rule = resolveGraduationRule("COMPUTER_ENGINEERING", 2023)!.rule;

  it("전공/교양/총학점 부족분을 낸다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("자료구조", 3, { isMajor: true }),
      subject("운영체제", 3, { isMajor: true }),
      subject("문학과테마기행", 3),
      // F 학점 등 미취득 과목은 어디에도 안 들어간다.
      subject("알고리즘", 3, { isMajor: true, passed: false }),
    ]);

    const byKey = Object.fromEntries(
      evaluation.credits.map((item) => [item.key, item]),
    );

    expect(byKey.total.earned).toBe(9);
    expect(byKey.total.required).toBe(130);
    expect(byKey.major.earned).toBe(6);
    expect(byKey.general.earned).toBe(3);
    expect(evaluation.remainingTotalCredits).toBe(121);
    expect(byKey.major.satisfied).toBe(false);
  });

  it("이수한 필수 교양은 이수 처리하고 나머지는 미이수로 남긴다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("글쓰기이론과실제", 2),
      subject("Academic English 1", 2),
    ]);

    const statuses = Object.fromEntries(
      evaluation.requiredCourses.map((course) => [
        course.courseName,
        course.status,
      ]),
    );

    expect(statuses["글쓰기이론과실제"]).toBe("DONE");
    expect(statuses["Academic English"]).toBe("DONE");
    expect(statuses["대학영어회화1"]).toBe("MISSING");
    expect(statuses["대학영어회화2"]).toBe("MISSING");
    expect(statuses["컴퓨팅적사고와 SW"]).toBe("MISSING");
    expect(statuses["대학수학"]).toBe("MISSING");
  });

  it("학점이 모자란 필수 교양은 부분이수로 남긴다", () => {
    const evaluation = evaluateGraduation(rule, [subject("대학수학1", 3)]);
    const math = evaluation.requiredCourses.find(
      (course) => course.category === "수학",
    );

    expect(math?.status).toBe("PARTIAL");
    expect(math?.earnedCredits).toBe(3);
    expect(math?.requiredCredits).toBe(6);
  });

  it("전공 과목은 교양 필수 요건을 채우지 않는다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("멀티미디어프로그래밍", 3, { isMajor: true }),
    ]);
    const sw = evaluation.requiredCourses.find(
      (course) => course.category === "SW",
    );

    expect(sw?.status).toBe("MISSING");
  });

  it("과목명이 정해진 기타 요건(물리1·선형대수학 등)은 이름으로 판정한다", () => {
    const electronics = resolveGraduationRule("ELECTRONICS_ENGINEERING", 2024)!;
    const evaluation = evaluateGraduation(
      electronics.rule,
      [
        subject("물리(1)", 3, { isuName: "기초교양" }),
        subject("선형대수학", 3, { isuName: "기초교양" }),
      ],
      electronics.departmentCode,
    );
    const statuses = Object.fromEntries(
      evaluation.requiredCourses.map((course) => [
        course.courseName,
        course.status,
      ]),
    );

    expect(statuses["물리1"]).toBe("DONE");
    expect(statuses["물리2"]).toBe("MISSING");
    expect(statuses["선형대수학"]).toBe("DONE");
    expect(statuses["복소함수및벡터"]).toBe("MISSING");
  });

  it("번호 없는 짧은 과목명과 번호를 이어 적은 요건도 판정한다", () => {
    const bioRobot2024 = resolveGraduationRule("BIO_ROBOTICS_ENGINEERING", 2024)!;
    const bioRobot2023 = resolveGraduationRule("BIO_ROBOTICS_ENGINEERING", 2023)!;
    const subjects = [
      subject("물리(1)", 3, { isuName: "기초교양" }),
      subject("물리(2)", 3, { isuName: "기초교양" }),
      subject("공업수학1", 3, { isMajor: true, isuName: "전공기초" }),
    ];
    const status = (
      rule: typeof bioRobot2024.rule,
      courseName: string,
    ) =>
      evaluateGraduation(rule, subjects).requiredCourses.find(
        (course) => course.courseName === courseName,
      );

    // "물리" 3학점 ← 물리(1)
    expect(status(bioRobot2024.rule, "물리")?.status).toBe("DONE");
    // "물리1,2" 6학점 ← 물리(1) + 물리(2)
    expect(status(bioRobot2023.rule, "물리1,2")?.earnedCredits).toBe(6);
    // 학과에 따라 전공기초로 개설되는 과목도 인정한다.
    expect(status(bioRobot2023.rule, "공업수학1")?.status).toBe("DONE");
  });

  it("이수구분 이름이 적힌 요건은 판정하지 않고 확인 필요로 둔다", () => {
    const design = resolveGraduationRule("DESIGN", 2024)!;
    const evaluation = evaluateGraduation(design.rule, [], design.departmentCode);

    expect(
      evaluation.requiredCourses.find((course) => course.courseName === "기초교양")
        ?.status,
    ).toBe("UNKNOWN");
  });

  it("전공필수로 대체되는 요건은 전공 과목으로도 채워진다", () => {
    // 기계공학과 SW 요건은 "SW(=전공필수 기계기초프로그래밍)"으로 적혀 있다.
    const mechanical = resolveGraduationRule("MECHANICAL_ENGINEERING", 2023)!;
    const evaluation = evaluateGraduation(mechanical.rule, [
      subject("기계기초프로그래밍", 2, { isMajor: true }),
    ]);
    const sw = evaluation.requiredCourses.find(
      (course) => course.category === "SW",
    );

    expect(sw?.status).toBe("DONE");
  });

  it("전공필수 학점은 현행 이수구분인 전공기초·전공핵심으로 센다", () => {
    // 인천대는 2022년에 전공필수/전공선택 → 전공기초·전공핵심/전공심화로 바꿨다.
    const withIsuName = evaluateGraduation(rule, [
      subject("컴퓨터공학입문", 3, { isMajor: true, isuName: "전공기초" }),
      subject("자료구조", 3, { isMajor: true, isuName: "전공핵심" }),
      subject("인공지능개론", 3, { isMajor: true, isuName: "전공심화" }),
    ]);
    const requiredMajor = withIsuName.credits.find(
      (item) => item.key === "requiredMajor",
    );

    expect(requiredMajor?.earned).toBe(6);
    expect(requiredMajor?.unverifiable).toBeUndefined();
    // 전공 전체 학점에는 전공심화까지 다 들어간다.
    expect(
      withIsuName.credits.find((item) => item.key === "major")?.earned,
    ).toBe(9);

    const withoutIsuName = evaluateGraduation(rule, [
      subject("자료구조", 3, { isMajor: true }),
    ]);

    expect(
      withoutIsuName.credits.find((item) => item.key === "requiredMajor")
        ?.unverifiable,
    ).toBe(true);
  });

  it("옛 성적표의 전공필수 표기도 그대로 센다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("컴퓨터공학입문", 3, { isMajor: true, isuName: "전공필수" }),
    ]);

    expect(
      evaluation.credits.find((item) => item.key === "requiredMajor")?.earned,
    ).toBe(3);
  });

  it("핵심교양은 영역 관계없이 과목 수로 센다", () => {
    // 학칙: 6개 영역 중 영역 관계없이 3과목 이상, 영역 중복이수 가능
    const evaluation = evaluateGraduation(rule, [
      subject("서양철학의이해", 3, {
        isuName: "핵심교양",
        isuFldName: "(핵심)인문",
      }),
      subject("논리와사고", 3, {
        isuName: "핵심교양",
        isuFldName: "(핵심)인문",
      }),
      subject("스포츠와건강", 1, { isuName: "기초교양", isuFldName: "-" }),
    ]);

    expect(evaluation.coreGeneral?.required).toBe(3);
    expect(evaluation.coreGeneral?.courses).toEqual([
      "서양철학의이해",
      "논리와사고",
    ]);
    expect(evaluation.coreGeneral?.satisfied).toBe(false);
    expect(evaluation.coreGeneral?.unverifiable).toBe(false);
  });

  it("2022학년도까지 이수한 INU핵심교양도 핵심교양으로 센다", () => {
    // 옛 성적표: 이수구분 "교양필수", 이수영역 "INU핵심창의융합"
    const evaluation = evaluateGraduation(rule, [
      subject("디지털기술과미래", 3, {
        isuName: "교양필수",
        isuFldName: "INU핵심창의융합",
      }),
      subject("현대사회와빅데이터", 3, {
        isuName: "교양필수",
        isuFldName: "INU핵심문제해결",
      }),
      subject("사회학개론", 3, {
        isuName: "핵심교양",
        isuFldName: "(핵심)사회",
      }),
      // 같은 교양필수라도 이수영역에 "핵심"이 없으면 기초교양이다.
      subject("대학영어", 2, { isuName: "교양필수", isuFldName: "학문의기초" }),
      // 전공 과목의 이수영역 "전공핵심"은 핵심교양이 아니다.
      subject("자료구조", 3, {
        isMajor: true,
        isuName: "전공핵심",
        isuFldName: "전공핵심",
      }),
      subject("Java언어", 3, {
        isMajor: true,
        isuName: "전공기초",
        isuFldName: "전공핵심",
      }),
    ]);

    expect(evaluation.coreGeneral?.courses).toHaveLength(3);
    expect(evaluation.coreGeneral?.satisfied).toBe(true);
  });

  it("이수구분 정보가 없으면 핵심교양은 판정하지 않고 안내만 한다", () => {
    const evaluation = evaluateGraduation(rule, [subject("서양철학의이해", 3)]);

    expect(evaluation.coreGeneral?.unverifiable).toBe(true);
    expect(
      evaluation.notices.some((notice) => notice.includes("핵심교양")),
    ).toBe(true);
  });

  it("교양 상한을 넘으면 초과분을 알린다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("교양 몰아듣기", 60, { isuName: "심화교양" }),
    ]);

    expect(evaluation.generalOverflow).toBe(5); // 상한 55학점
    expect(
      evaluation.notices.some((notice) => notice.includes("최대 55학점")),
    ).toBe(true);
  });

  it("상한이 없는 학번대는 초과분을 잡지 않는다", () => {
    const oldRule = resolveGraduationRule("COMPUTER_ENGINEERING", 2000)!.rule;
    const evaluation = evaluateGraduation(oldRule, [
      subject("교양 몰아듣기", 90),
    ]);

    expect(evaluation.generalOverflow).toBe(0);
  });
});

describe("calculateRequiredAverageGpa", () => {
  it("남은 학점에서 필요한 평균 평점을 낸다", () => {
    const needed = calculateRequiredAverageGpa({
      targetGpa: 4.0,
      gpaCredits: 60,
      gpaPoints: 60 * 3.5,
      remainingCredits: 60,
    });

    expect(needed).toBeCloseTo(4.5, 5);
  });

  it("목표가 이미 넘은 상태면 필요 평점이 낮게 나온다", () => {
    const needed = calculateRequiredAverageGpa({
      targetGpa: 3.0,
      gpaCredits: 60,
      gpaPoints: 60 * 4.0,
      remainingCredits: 60,
    });

    expect(needed).toBeCloseTo(2.0, 5);
  });

  it("남은 학점이 없으면 계산하지 않는다", () => {
    expect(
      calculateRequiredAverageGpa({
        targetGpa: 4.0,
        gpaCredits: 130,
        gpaPoints: 130 * 4.0,
        remainingCredits: 0,
      }),
    ).toBeNull();
  });
});

describe("SW 필수 교양 이수 대상", () => {
  const rule = resolveGraduationRule("COMPUTER_ENGINEERING", 2023)!.rule;
  const findSw = (evaluation: ReturnType<typeof evaluateGraduation>) =>
    evaluation.requiredCourses.find((course) => course.category === "SW");

  it("정보기술대학 학과는 SW 요건을 면제로 본다", () => {
    expect(isSwRequirementExempt("COMPUTER_ENGINEERING")).toBe(true);
    expect(isSwRequirementExempt("INFORMATION_COMMUNICATION_ENGINEERING")).toBe(
      true,
    );
    expect(isSwRequirementExempt("EMBEDDED_SYSTEM")).toBe(true);
  });

  it("2026 교양 교육과정표의 이수 대상이 아닌 학과는 면제다", () => {
    // 공과·도시과학·생명과학기술대학은 일부 학과만, 사범대학은 수학교육과 제외
    expect(isSwRequirementExempt("MECHANICAL_ENGINEERING")).toBe(true);
    expect(isSwRequirementExempt("URBAN_ENGINEERING")).toBe(true);
    expect(isSwRequirementExempt("LIFE_SCIENCE")).toBe(true);
    expect(isSwRequirementExempt("MATH_EDUCATION")).toBe(true);
  });

  it("이수 대상 학과와 빈 코드는 면제가 아니다", () => {
    expect(isSwRequirementExempt("SAFETY_ENGINEERING")).toBe(false);
    expect(isSwRequirementExempt("URBAN_ARCHITECTURE")).toBe(false);
    expect(isSwRequirementExempt("BIOENGINEERING")).toBe(false);
    expect(isSwRequirementExempt("KOREAN_EDUCATION")).toBe(false);
    expect(isSwRequirementExempt("BUSINESS_ADMINISTRATION")).toBe(false);
    expect(isSwRequirementExempt("")).toBe(false);
    expect(isSwRequirementExempt(null)).toBe(false);
  });

  it("수학교육과는 SW를 안 들어도 미이수로 잡지 않는다", () => {
    const mathEducation = resolveGraduationRule("MATH_EDUCATION", 2024)!;
    const evaluation = evaluateGraduation(
      mathEducation.rule,
      [],
      mathEducation.departmentCode,
    );

    expect(findSw(evaluation)?.status).toBe("EXEMPT");
  });

  it("SW 과목을 안 들었어도 미이수로 잡지 않는다", () => {
    const evaluation = evaluateGraduation(
      rule,
      [subject("자료구조", 3, { isMajor: true })],
      "COMPUTER_ENGINEERING",
    );

    expect(findSw(evaluation)?.status).toBe("EXEMPT");
    // 화면에서 아예 감추는 요건이라 면제를 알리는 안내도 띄우지 않는다.
    expect(evaluation.notices.join()).not.toContain("SW");
  });

  it("면제 학과는 SW 교양을 이미 들었어도 면제로 표시한다", () => {
    const evaluation = evaluateGraduation(
      rule,
      [subject("컴퓨팅적사고와SW", 2)],
      "COMPUTER_ENGINEERING",
    );

    const sw = findSw(evaluation);
    expect(sw?.status).toBe("EXEMPT");
    expect(sw?.earnedCredits).toBe(0);
    expect(sw?.matchedNames).toEqual([]);
  });

  it("학과가 전공 과목으로 대체한 SW 요건은 면제 학과여도 그대로 판정한다", () => {
    const mechanical = resolveGraduationRule("MECHANICAL_ENGINEERING", 2023)!;
    const evaluation = evaluateGraduation(
      mechanical.rule,
      [subject("기계기초프로그래밍", 3, { isMajor: true })],
      mechanical.departmentCode,
    );

    // 기계공학과는 SW 요건이 전공필수 과목으로 대체되는 형태라 그대로 판정한다.
    expect(findSw(evaluation)?.status).toBe("DONE");
  });

  it("학과 코드를 안 넘기면 학칙 그대로 본다", () => {
    const evaluation = evaluateGraduation(rule, [
      subject("자료구조", 3, { isMajor: true }),
    ]);

    expect(findSw(evaluation)?.status).toBe("MISSING");
  });
});

describe("직접 고친 취득 학점", () => {
  const rule = resolveGraduationRule("COMPUTER_ENGINEERING", 2023)!.rule;

  it("총 취득학점 요건과 남은 학점을 넘긴 값으로 계산한다", () => {
    const subjects = [subject("자료구조", 30, { isMajor: true })];
    const evaluation = evaluateGraduation(rule, subjects, null, {
      minTotalCredits: 100,
    });
    const total = evaluation.credits.find((item) => item.key === "total");

    expect(total?.required).toBe(100);
    expect(total?.remaining).toBe(70);
    expect(evaluation.remainingTotalCredits).toBe(70);
    expect(
      evaluation.notices.some((notice) => notice.includes("직접 설정한 100학점")),
    ).toBe(true);
  });

  it("학칙과 같은 값이면 안내하지 않는다", () => {
    const evaluation = evaluateGraduation(rule, [], null, {
      minTotalCredits: rule.generalRequirements.minTotalCredits,
    });

    expect(
      evaluation.notices.some((notice) => notice.includes("직접 설정한")),
    ).toBe(false);
  });

  it("넘기지 않으면 학칙 기준을 쓴다", () => {
    const evaluation = evaluateGraduation(rule, []);

    expect(evaluation.credits.find((item) => item.key === "total")?.required).toBe(
      rule.generalRequirements.minTotalCredits,
    );
  });
});

describe("필수 교양 매칭 (강의 카탈로그 기반)", () => {
  const findCourse = (
    evaluation: ReturnType<typeof evaluateGraduation>,
    courseName: string,
  ) => evaluation.requiredCourses.find((c) => c.courseName === courseName);

  const korean2016 = resolveGraduationRule("KOREAN", 2016)!;

  it("과목을 넣은 순서가 판정을 바꾸지 않는다", () => {
    // 예전에는 위에 있는 광의 요건 "영어(...)"가 아래 회화 요건의 과목을 먼저
    // 삼켜서, 같은 과목 집합인데 입력 순서에 따라 회화가 미이수로 나왔다.
    const subjects = [
      subject("대학영어1", 2, { isuName: "기초교양" }),
      subject("대학영어회화1", 1, { isuName: "기초교양" }),
      subject("대학영어회화2", 1, { isuName: "기초교양" }),
    ];
    const forward = evaluateGraduation(korean2016.rule, subjects, "KOREAN");
    const reversed = evaluateGraduation(
      korean2016.rule,
      [...subjects].reverse(),
      "KOREAN",
    );

    expect(forward.requiredCourses).toEqual(reversed.requiredCourses);
    expect(findCourse(forward, "대학영어회화1")?.status).toBe("DONE");
    expect(findCourse(forward, "대학영어회화2")?.status).toBe("DONE");
    expect(
      findCourse(forward, "영어(대학영어 또는 Academic English)")?.matchedNames,
    ).toEqual(["대학영어1"]);
  });

  it("끝자리만 다른 과목을 요건별로 가른다", () => {
    const evaluation = evaluateGraduation(
      korean2016.rule,
      [subject("대학영어회화2", 1, { isuName: "기초교양" })],
      "KOREAN",
    );

    expect(findCourse(evaluation, "대학영어회화2")?.status).toBe("DONE");
    expect(findCourse(evaluation, "대학영어회화1")?.status).toBe("MISSING");
  });

  it.each([
    ["대학영어회화Ⅰ", "대학영어회화Ⅱ"],
    ["대학영어회화 I", "대학영어회화 II"],
    ["대학영어회화I", "대학영어회화II"],
    ["대학영어회화(I)", "대학영어회화(II)"],
  ])("로마 숫자로 적은 회화(%s·%s)도 이수로 본다", (first, second) => {
    const evaluation = evaluateGraduation(
      korean2016.rule,
      [subject(second, 1), subject(first, 1)],
      "KOREAN",
    );

    expect(findCourse(evaluation, "대학영어회화1")?.matchedNames).toEqual([
      first,
    ]);
    expect(findCourse(evaluation, "대학영어회화1")?.status).toBe("DONE");
    expect(findCourse(evaluation, "대학영어회화2")?.matchedNames).toEqual([
      second,
    ]);
    expect(findCourse(evaluation, "대학영어회화2")?.status).toBe("DONE");
  });

  it("로마 숫자 회화 하나로 나머지 회화 요건까지 채우지 않는다", () => {
    const evaluation = evaluateGraduation(
      korean2016.rule,
      [subject("대학영어회화Ⅱ", 1)],
      "KOREAN",
    );

    expect(findCourse(evaluation, "대학영어회화2")?.status).toBe("DONE");
    expect(findCourse(evaluation, "대학영어회화1")?.status).toBe("MISSING");
  });

  it("학점이 여러 과목에 나뉜 요건은 실제 개설 과목을 합쳐 센다", () => {
    // "대학수학" 6학점 요건 ↔ 실제 개설은 대학수학(1)·(2) 각 3학점
    const physics = resolveGraduationRule("PHYSICS", 2023)!;
    const evaluation = evaluateGraduation(
      physics.rule,
      [
        subject("대학수학(1)", 3, { isuName: "기초교양" }),
        subject("대학수학(2)", 3, { isuName: "기초교양" }),
      ],
      "PHYSICS",
    );

    expect(findCourse(evaluation, "대학수학")?.status).toBe("DONE");
    expect(findCourse(evaluation, "대학수학")?.earnedCredits).toBe(6);
  });

  it("요건이 지목한 대체 과목도 인정한다", () => {
    // 화학과 학과 페이지의 2017~2018학번 기준: "글쓰기이론과실제 또는 공학작문및발표"
    const chemistry = resolveGraduationRule("CHEMISTRY", 2018)!;
    const evaluation = evaluateGraduation(
      chemistry.rule,
      [subject("공학작문및발표", 2, { isuName: "교양선택" })],
      "CHEMISTRY",
    );

    expect(
      findCourse(evaluation, "글쓰기이론과실제 또는 공학작문및발표")?.status,
    ).toBe("DONE");
  });

  it("카테고리 키워드가 다른 영역 과목까지 끌어오지 않는다", () => {
    // "영어독해와작문"은 국어 키워드 "작문"에 걸리지만 국어 요건 과목이 아니다.
    const german = resolveGraduationRule("GERMAN", 1990)!;
    const evaluation = evaluateGraduation(
      german.rule,
      [subject("영어독해와작문", 3, { isuName: "교양선택" })],
      "GERMAN",
    );

    expect(findCourse(evaluation, "국어 관련 1과목")?.matchedNames).toEqual([]);
    expect(findCourse(evaluation, "영어")?.matchedNames).toEqual([
      "영어독해와작문",
    ]);
  });

  it("카탈로그에 없는 신설 과목은 카테고리 키워드로 판정한다", () => {
    // 2026학번 요건의 AI 교양은 강의계획서(2020~2025)에 아직 없다.
    const physics2026 = resolveGraduationRule("PHYSICS", 2026)!;
    const evaluation = evaluateGraduation(
      physics2026.rule,
      [subject("AI시대의글쓰기이론과실제", 2, { isuName: "기초교양" })],
      "PHYSICS",
    );

    expect(findCourse(evaluation, "AI시대의글쓰기이론과실제")?.status).toBe(
      "DONE",
    );
  });
});
