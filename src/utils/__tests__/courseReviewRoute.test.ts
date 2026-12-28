import { describe, it, expect } from "vitest";
import {
  buildCourseReviewListUrl,
  buildCourseReviewWriteUrl,
  normalizeCourseReviewTerm,
  parseCourseReviewListParams,
  parseCourseReviewWriteParams,
  termNumberToTerm,
} from "../courseReviewRoute";

describe("courseReviewRoute", () => {
  describe("normalizeCourseReviewTerm", () => {
    it("숫자 및 문자열 학기 값을 1~4 정수로 정규화한다", () => {
      expect(normalizeCourseReviewTerm(1)).toBe(1);
      expect(normalizeCourseReviewTerm("2")).toBe(2);
      expect(normalizeCourseReviewTerm("FIRST")).toBe(1);
      expect(normalizeCourseReviewTerm("SECOND")).toBe(2);
      expect(normalizeCourseReviewTerm("SUMMER")).toBe(3);
      expect(normalizeCourseReviewTerm("WINTER")).toBe(4);
      expect(normalizeCourseReviewTerm("1학기")).toBe(1);
      expect(normalizeCourseReviewTerm(" 2학기 ")).toBe(2);
      expect(normalizeCourseReviewTerm("여름학기")).toBe(3);
      expect(normalizeCourseReviewTerm("하계계절학기")).toBe(3);
      expect(normalizeCourseReviewTerm("겨울학기")).toBe(4);
      expect(normalizeCourseReviewTerm("동계")).toBe(4);
      expect(normalizeCourseReviewTerm("UNKNOWN")).toBeUndefined();
      expect(normalizeCourseReviewTerm(undefined)).toBeUndefined();
    });
  });

  describe("termNumberToTerm", () => {
    it("숫자 학기를 Term 문자열로 변환한다", () => {
      expect(termNumberToTerm(1)).toBe("FIRST");
      expect(termNumberToTerm(2)).toBe("SECOND");
      expect(termNumberToTerm(3)).toBe("SUMMER");
      expect(termNumberToTerm(4)).toBe("WINTER");
    });
  });

  describe("buildCourseReviewWriteUrl", () => {
    it("유효한 쿼리 파라미터를 URL에 직렬화한다", () => {
      const url = buildCourseReviewWriteUrl(42, {
        courseTitle: "자료구조",
        professor: "김철수/이영희",
        year: 2026,
        term: "SECOND",
        courseOfferingId: 105,
      });

      const parsed = new URL(url, "https://example.com");
      expect(parsed.pathname).toBe("/course/42/reviews/write");
      expect(parsed.searchParams.get("courseTitle")).toBe("자료구조");
      expect(parsed.searchParams.get("professor")).toBe("김철수/이영희");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("term")).toBe("2");
      expect(parsed.searchParams.get("courseOfferingId")).toBe("105");
    });

    it("빈 교수명이나 '-'는 쿼리에서 제외한다", () => {
      const url = buildCourseReviewWriteUrl(10, {
        professor: "-",
        courseTitle: "  ",
        year: 2026,
      });

      const parsed = new URL(url, "https://example.com");
      expect(parsed.pathname).toBe("/course/10/reviews/write");
      expect(parsed.searchParams.has("professor")).toBe(false);
      expect(parsed.searchParams.has("courseTitle")).toBe(false);
      expect(parsed.searchParams.get("year")).toBe("2026");
    });
  });

  describe("parseCourseReviewWriteParams", () => {
    it("searchParams를 location.state보다 우선 적용한다", () => {
      const searchParams = new URLSearchParams(
        "courseTitle=운영체제&professor=박교수&year=2025&term=2&courseOfferingId=77",
      );
      const result = parseCourseReviewWriteParams(searchParams, {
        courseTitle: "이전과목",
        professor: "이전교수",
        year: 2024,
        term: 1,
        courseOfferingId: 11,
      });

      expect(result).toEqual({
        courseTitle: "운영체제",
        professor: "박교수",
        year: 2025,
        term: 2,
        courseOfferingId: 77,
      });
    });

    it("쿼리가 없으면 location.state의 professor 및 professorName을 폴백으로 읽는다", () => {
      const result = parseCourseReviewWriteParams(new URLSearchParams(), {
        courseTitle: "알고리즘",
        professorName: "신유현",
        year: 2026,
        term: "FIRST",
        courseOfferingId: 300,
      });

      expect(result).toEqual({
        courseTitle: "알고리즘",
        professor: "신유현",
        year: 2026,
        term: 1,
        courseOfferingId: 300,
      });
    });

    it("'-' 교수명은 빈 문자열로 정제한다", () => {
      const result = parseCourseReviewWriteParams(
        new URLSearchParams("professor=-"),
        { professor: "-" },
      );

      expect(result.professor).toBe("");
    });
  });

  describe("buildCourseReviewListUrl", () => {
    it("강의평 목록 이동용 쿼리 파라미터를 URL에 직렬화한다", () => {
      const url = buildCourseReviewListUrl(17, {
        courseName: "선형대수학",
        professorName: "김교수",
        year: 2026,
        term: "FIRST",
        courseOfferingId: 501,
      });

      const parsed = new URL(url, "https://example.com");
      expect(parsed.pathname).toBe("/course/17/reviews");
      expect(parsed.searchParams.get("courseName")).toBe("선형대수학");
      expect(parsed.searchParams.get("professor")).toBe("김교수");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("term")).toBe("1");
      expect(parsed.searchParams.get("courseOfferingId")).toBe("501");
    });

    it("빈 값이나 '-' 교수명은 쿼리에서 생략한다", () => {
      const url = buildCourseReviewListUrl(17, {
        courseName: "   ",
        professorName: "-",
      });

      expect(url).toBe("/course/17/reviews");
    });
  });

  describe("parseCourseReviewListParams", () => {
    it("searchParams를 location.state보다 우선 적용한다", () => {
      const searchParams = new URLSearchParams(
        "courseName=선형대수학&professor=이교수&year=2026&term=2&courseOfferingId=99",
      );
      const result = parseCourseReviewListParams(searchParams, {
        courseName: "다른과목",
        professorName: "이전교수",
        year: 2025,
        term: 1,
        courseOfferingId: 10,
      });

      expect(result).toEqual({
        courseName: "선형대수학",
        professorName: "이교수",
        year: 2026,
        term: 2,
        courseOfferingId: 99,
      });
    });

    it("쿼리가 없으면 location.state의 courseTitle/professor 등 별칭을 폴백으로 읽는다", () => {
      const result = parseCourseReviewListParams(new URLSearchParams(), {
        courseTitle: "운영체제",
        professor: "박교수",
        year: 2026,
        term: "SUMMER",
        courseOfferingId: 77,
      });

      expect(result).toEqual({
        courseName: "운영체제",
        professorName: "박교수",
        year: 2026,
        term: 3,
        courseOfferingId: 77,
      });
    });
  });
});
