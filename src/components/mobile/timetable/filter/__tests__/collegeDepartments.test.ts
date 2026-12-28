import { describe, expect, test } from "vitest";
import { mapFilterToOfferingFilters } from "../../../../../utils/courseSearchResult";
import {
  COLLEGE_DEPARTMENTS,
  DEFAULT_FILTERS,
  DISPLAY_ONLY_COLLEGES,
  LINKED_MAJORS,
  buildCollegeDepartments,
  getDefaultPinnedMajors,
  migratePinnedMajors,
} from "../courseFilterModel";
import snapshot from "../../../../../../scripts/departments/homepage.json";
// @ts-expect-error 타입 선언이 없는 Node 스크립트 모듈
import * as departments from "../../../../../../scripts/departments/lib.mjs";

const { assertPlausible, compareTarget, parseCollegeList } = departments;

const flatten = (map: Record<string, string[]>) =>
  Object.entries(map).flatMap(([college, names]) =>
    names.map((name) => ({ name, college })),
  );

describe("강의 필터의 단과대 소속", () => {
  test("데이터과학과는 경영대학에만 있다", () => {
    const colleges = Object.keys(COLLEGE_DEPARTMENTS).filter((college) =>
      COLLEGE_DEPARTMENTS[college].includes("데이터과학과"),
    );
    expect(colleges).toEqual(["경영대학"]);
  });

  test("한 학과가 두 단과대나 연계전공에 함께 들어가지 않는다", () => {
    const names = [
      ...Object.values(COLLEGE_DEPARTMENTS).flat(),
      ...LINKED_MAJORS,
    ];
    const duplicated = names.filter((name, i) => names.indexOf(name) !== i);
    expect(duplicated).toEqual([]);
  });

  test("데이터과학과 학생의 기본 고정은 경영대학이다", () => {
    expect(getDefaultPinnedMajors("데이터과학과")).toEqual([
      "경영대학",
      "데이터과학과",
    ]);
  });

  test("법학부는 단과대와 학과가 모두 법학부다", () => {
    expect(COLLEGE_DEPARTMENTS["법학부"]).toEqual(["법학부"]);
    expect(getDefaultPinnedMajors("법학부")).toEqual(["법학부"]);
  });

  test("틀린 소속으로 저장된 기본 고정만 바로잡는다", () => {
    expect(migratePinnedMajors(["정보기술대학", "데이터과학과"])).toEqual([
      "경영대학",
      "데이터과학과",
    ]);
    expect(migratePinnedMajors(["단과대구분없음(법학)", "법학부"])).toEqual([
      "법학부",
    ]);
    // 사용자가 직접 바꾼 목록과 원래 맞던 기본값은 그대로 둔다.
    [
      ["정보기술대학", "데이터과학과", "수학과"],
      ["데이터과학과", "정보기술대학"],
      ["정보기술대학", "컴퓨터공학부"],
      [],
    ].forEach((pinned) => expect(migratePinnedMajors(pinned)).toEqual(pinned));
  });

  test("홈페이지 스냅샷과 소속이 모두 같다", () => {
    const result = compareTarget(snapshot, {
      name: "필터",
      entries: flatten(COLLEGE_DEPARTMENTS),
      complete: true,
      allowHomepageOnly: true,
    });
    expect(result.mismatches).toEqual([]);
    expect(result.codeOnly).toEqual([]);
    expect(result.homepageOnly).toEqual([]);

    const linked = compareTarget(snapshot, {
      name: "연계전공",
      entries: LINKED_MAJORS.map((name) => ({ name })),
      linked: true,
    });
    expect(linked.mismatches).toEqual([]);
    expect(linked.codeOnly).toEqual([]);
  });

  test("화면용 묶음 이름은 서버로 보내지 않고, 묶음 안의 학과만 deptName으로 보낸다", () => {
    DISPLAY_ONLY_COLLEGES.forEach((college) => {
      const group = mapFilterToOfferingFilters({
        ...DEFAULT_FILTERS,
        major: college,
      });
      expect(group.collegeName).toBeUndefined();
      // 법학부는 같은 이름의 학과가 있어 deptName으로 보낸다.
      expect(group.deptName).toBe(
        COLLEGE_DEPARTMENTS[college].includes(college) ? college : undefined,
      );

      COLLEGE_DEPARTMENTS[college].forEach((major) => {
        const mapped = mapFilterToOfferingFilters({ ...DEFAULT_FILTERS, major });
        expect(mapped.deptName).toBe(major);
        expect(mapped.collegeName).toBeUndefined();
      });
    });
  });

  test("서버에 있는 단과대 이름은 collegeName으로 보낸다", () => {
    ["경영대학", "단과대구분없음", "단과대구분없음(법학)", "교양"].forEach(
      (major) => {
        const mapped = mapFilterToOfferingFilters({ ...DEFAULT_FILTERS, major });
        expect(mapped.collegeName).toBe(major);
        expect(mapped.deptName).toBeUndefined();
      },
    );
  });
});

describe("학과 대조 하네스", () => {
  const compare = (entries: { name: string; college: string }[]) =>
    compareTarget(snapshot, { name: "테스트", entries });

  test("소속이 틀린 학과를 잡는다", () => {
    const result = compare([
      { name: "데이터과학과", college: "정보기술대학" },
      { name: "건설환경공학전공", college: "공과대학" },
      { name: "경제학과(야)", college: "경영대학" },
      { name: "바이오-로봇시스템공학과", college: "공과대학" },
    ]);
    expect(result.mismatches.map((item: { name: string }) => item.name)).toEqual([
      "데이터과학과",
      "건설환경공학전공",
      "경제학과(야)",
    ]);
  });

  test("비슷한 이름을 자동으로 잇지 않는다", () => {
    const result = compare([{ name: "데이터공학과", college: "경영대학" }]);
    expect(result.codeOnly).toHaveLength(1);
    expect(result.mismatches).toEqual([]);
  });

  test("주석·소개·푸터 링크를 학과로 뽑지 않는다", () => {
    const item = (name: string, id: number) =>
      `<li><a href="/inu/${id}/subview.do" class="link-style2"><span>${name}</span></a> <a href="https://a.inu.ac.kr/" class="go-home">홈페이지 바로가기</a></li>`;
    const [college] = parseCollegeList(`
      <div class="major-type-box3 mt80">
        <a href="/x.pdf"><span>경영대학 진로 로드맵</span></a>
        <h2 class="title"><a href="/inu/1/subview.do">경영대학</a></h2>
        <div class="link-wrap"> <ul class="clearfix">
          ${item("경영대학 소개", 791)}${item("경영학부", 792)}
          <!-- ${item("옛학과", 1)} -->
        </ul></div>
      </div>
      <ul>${item("발전기금", 2)}</ul>`);
    expect(college.detailUrl).toBe("https://www.inu.ac.kr/inu/791/subview.do");
    expect(college.departments).toEqual([
      {
        name: "경영학부",
        detailUrl: "https://www.inu.ac.kr/inu/792/subview.do",
        homepageUrl: "https://a.inu.ac.kr/",
      },
    ]);
  });

  test("빈 페이지나 학과가 크게 줄어든 결과는 실패시킨다", () => {
    expect(() => assertPlausible(parseCollegeList("<html></html>"))).toThrow();
    expect(() => assertPlausible(snapshot.colleges.slice(0, 5))).toThrow();
    expect(() => assertPlausible(snapshot.colleges)).not.toThrow();
  });
});

describe("서버 목록으로 만드는 단과대", () => {
  test("표시용 단과대로 묶고 기존 순서를 지킨다", () => {
    const result = buildCollegeDepartments([
      { name: "IBE전공", displayCollegeName: "동북아국제통상물류학부" },
      { name: "세무회계학과", displayCollegeName: "경영대학" },
      { name: "경영학부", displayCollegeName: "경영대학" },
      { name: "인공지능학과", displayCollegeName: "인공지능대학" },
      { name: "반도체융합전공", displayCollegeName: null },
      { name: "HUSS(교류대학)", displayCollegeName: null },
    ]);
    expect(Object.entries(result)).toEqual([
      ["경영대학", ["경영학부", "세무회계학과"]],
      ["동북아국제통상물류학부", ["IBE전공"]],
      ["인공지능대학", ["인공지능학과"]],
    ]);
  });

  test("목록이 없거나 필드가 없는 서버면 예비 목록을 쓴다", () => {
    [undefined, [], [{ name: "경영학부" }]].forEach((departments) =>
      expect(buildCollegeDepartments(departments)).toBe(COLLEGE_DEPARTMENTS),
    );
  });

  test("기본 고정은 서버 목록의 소속을 따른다", () => {
    const colleges = buildCollegeDepartments([
      { name: "컴퓨터공학부", displayCollegeName: "인공지능대학" },
    ]);
    expect(getDefaultPinnedMajors("컴퓨터공학부", colleges)).toEqual([
      "인공지능대학",
      "컴퓨터공학부",
    ]);
  });

  test("서버에만 있는 새 학과도 deptName으로 보낸다", () => {
    const filters = mapFilterToOfferingFilters({
      ...DEFAULT_FILTERS,
      major: "인공지능학과",
    });
    expect(filters.deptName).toBe("인공지능학과");
    expect(filters.collegeName).toBeUndefined();
  });
});
