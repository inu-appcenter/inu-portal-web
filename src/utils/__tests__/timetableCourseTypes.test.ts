import { describe, expect, it, vi } from "vitest";
import { resolveTimetableCourseTypes } from "../timetableCourseTypes";
import { matchRequiredMajorCourses } from "../requiredMajorCourses";

describe("시간표 과목의 이수구분 찾기", () => {
  it("과목명으로 개설강의를 찾고 courseOfferingId가 같은 분반의 이수구분을 쓴다", async () => {
    // 같은 과목명이라도 학과마다 이수구분이 다르다(운영체제: 전공핵심/전공심화).
    const fetchOfferings = vi.fn(async (keyword: string) =>
      keyword === "운영체제"
        ? [
            { id: 1, isuName: "전공심화", isuFldName: "전공심화" },
            { id: 2, isuName: "전공핵심", isuFldName: "전공핵심" },
          ]
        : [{ id: 9, isuName: "심화교양", isuFldName: "사회" }],
    );
    const result = await resolveTimetableCourseTypes(
      [
        { name: "운영체제", courseOfferingId: 2 },
        { name: "공간과사회", courseOfferingId: 9 },
        { name: "개인 일정", courseOfferingId: undefined },
      ],
      fetchOfferings,
    );
    expect(result).toEqual([
      { isuName: "전공핵심", isuFldName: "전공핵심", isMajor: true },
      { isuName: "심화교양", isuFldName: "사회", isMajor: false },
      null,
    ]);
    expect(fetchOfferings).toHaveBeenCalledTimes(2);
  });

  it("검색이 실패하거나 분반을 못 찾으면 null(전공 체크는 사용자가 한다)", async () => {
    const result = await resolveTimetableCourseTypes(
      [
        { name: "A", courseOfferingId: 1 },
        { name: "B", courseOfferingId: 2 },
      ],
      async (keyword) => {
        if (keyword === "A") throw new Error("network");
        return [{ id: 3, isuName: "전공기초", isuFldName: "전공기초" }];
      },
    );
    expect(result).toEqual([null, null]);
  });
});

describe("전공필수 과목 수강 중 표시", () => {
  it("성적 미입력으로 듣고 있는 과목은 이수(done)가 아니라 수강 중(inProgress)이다", () => {
    const result = matchRequiredMajorCourses(
      [
        ["운영체제", 3, "전공핵심"],
        ["자료구조", 3, "전공핵심"],
        ["이산수학", 3, "전공기초"],
      ],
      [
        { name: "운영체제", credits: 3, isMajor: true, passed: false, inProgress: true },
        { name: "자료구조", credits: 3, isMajor: true, passed: true },
      ],
    );
    expect(result.map((c) => [c.courseName, c.done, c.inProgress])).toEqual([
      ["운영체제", false, true],
      ["자료구조", true, false],
      ["이산수학", false, false],
    ]);
  });
});
