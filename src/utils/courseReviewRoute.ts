import { ROUTES } from "@/constants/routes";
import type { Term } from "@/types/timetables";

export interface CourseReviewWriteParams {
  courseTitle?: string;
  professor?: string;
  year?: number;
  term?: number | Term | string;
  courseOfferingId?: number;
}

export interface ParsedCourseReviewWriteParams {
  courseTitle: string;
  professor: string;
  year?: number;
  term?: number;
  courseOfferingId?: number;
}

export interface CourseReviewListParams {
  courseName?: string;
  professorName?: string;
  year?: number;
  term?: number | Term | string;
  courseOfferingId?: number;
}

export interface ParsedCourseReviewListParams {
  courseName: string;
  professorName: string;
  year?: number;
  term?: number;
  courseOfferingId?: number;
}

function sanitizeProfessor(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed && trimmed !== "-" ? trimmed : "";
}

function parsePositiveInt(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  }
  return undefined;
}

export function normalizeCourseReviewTerm(term: unknown): number | undefined {
  if (term === 1 || term === "1" || term === "FIRST") return 1;
  if (term === 2 || term === "2" || term === "SECOND") return 2;
  if (term === 3 || term === "3" || term === "SUMMER") return 3;
  if (term === 4 || term === "4" || term === "WINTER") return 4;
  if (typeof term === "string") {
    const trimmed = term.trim();
    if (trimmed === "1학기") return 1;
    if (trimmed === "2학기") return 2;
    if (
      trimmed === "여름학기" ||
      trimmed === "하계" ||
      trimmed === "하계계절학기"
    ) {
      return 3;
    }
    if (
      trimmed === "겨울학기" ||
      trimmed === "동계" ||
      trimmed === "동계계절학기"
    ) {
      return 4;
    }
  }
  return undefined;
}

export function termNumberToTerm(term: number): Term {
  if (term === 2) return "SECOND";
  if (term === 3) return "SUMMER";
  if (term === 4) return "WINTER";
  return "FIRST";
}

export function buildCourseReviewWriteUrl(
  courseId: number | string,
  params?: CourseReviewWriteParams,
): string {
  const basePath = ROUTES.COURSE.REVIEW_WRITE(courseId);
  if (!params) return basePath;

  const search = new URLSearchParams();

  const professor = sanitizeProfessor(params.professor);
  if (professor) {
    search.set("professor", professor);
  }

  const courseTitle =
    typeof params.courseTitle === "string" ? params.courseTitle.trim() : "";
  if (courseTitle) {
    search.set("courseTitle", courseTitle);
  }

  const year = parsePositiveInt(params.year);
  if (year !== undefined) {
    search.set("year", String(year));
  }

  const term = normalizeCourseReviewTerm(params.term);
  if (term !== undefined) {
    search.set("term", String(term));
  }

  const courseOfferingId = parsePositiveInt(params.courseOfferingId);
  if (courseOfferingId !== undefined) {
    search.set("courseOfferingId", String(courseOfferingId));
  }

  const queryString = search.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

export function parseCourseReviewWriteParams(
  searchParams: URLSearchParams,
  locationState?: unknown,
): ParsedCourseReviewWriteParams {
  const state =
    locationState && typeof locationState === "object"
      ? (locationState as Record<string, unknown>)
      : undefined;

  const queryTitle = searchParams.get("courseTitle")?.trim();
  const stateTitle =
    typeof state?.courseTitle === "string" ? state.courseTitle.trim() : "";
  const courseTitle = queryTitle || stateTitle || "";

  const professor =
    sanitizeProfessor(searchParams.get("professor")) ||
    sanitizeProfessor(state?.professor) ||
    sanitizeProfessor(state?.professorName);

  const year =
    parsePositiveInt(searchParams.get("year")) ?? parsePositiveInt(state?.year);

  const term =
    normalizeCourseReviewTerm(searchParams.get("term")) ??
    normalizeCourseReviewTerm(state?.term);

  const courseOfferingId =
    parsePositiveInt(searchParams.get("courseOfferingId")) ??
    parsePositiveInt(state?.courseOfferingId);

  return {
    courseTitle,
    professor,
    year,
    term,
    courseOfferingId,
  };
}

export function buildCourseReviewListUrl(
  courseId: number | string,
  params?: CourseReviewListParams,
): string {
  const basePath = ROUTES.COURSE.REVIEW(courseId);
  if (!params) return basePath;

  const search = new URLSearchParams();

  const professor = sanitizeProfessor(params.professorName);
  if (professor) {
    search.set("professor", professor);
  }

  const courseName =
    typeof params.courseName === "string" ? params.courseName.trim() : "";
  if (courseName) {
    search.set("courseName", courseName);
  }

  const year = parsePositiveInt(params.year);
  if (year !== undefined) {
    search.set("year", String(year));
  }

  const term = normalizeCourseReviewTerm(params.term);
  if (term !== undefined) {
    search.set("term", String(term));
  }

  const courseOfferingId = parsePositiveInt(params.courseOfferingId);
  if (courseOfferingId !== undefined) {
    search.set("courseOfferingId", String(courseOfferingId));
  }

  const queryString = search.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

export function parseCourseReviewListParams(
  searchParams: URLSearchParams,
  locationState?: unknown,
): ParsedCourseReviewListParams {
  const state =
    locationState && typeof locationState === "object"
      ? (locationState as Record<string, unknown>)
      : undefined;

  const queryName =
    searchParams.get("courseName")?.trim() ||
    searchParams.get("courseTitle")?.trim();
  const stateName =
    typeof state?.courseName === "string"
      ? state.courseName.trim()
      : typeof state?.courseTitle === "string"
        ? state.courseTitle.trim()
        : "";
  const courseName = queryName || stateName || "";

  const professorName =
    sanitizeProfessor(searchParams.get("professor")) ||
    sanitizeProfessor(searchParams.get("professorName")) ||
    sanitizeProfessor(state?.professorName) ||
    sanitizeProfessor(state?.professor);

  const year =
    parsePositiveInt(searchParams.get("year")) ?? parsePositiveInt(state?.year);

  const term =
    normalizeCourseReviewTerm(searchParams.get("term")) ??
    normalizeCourseReviewTerm(state?.term);

  const courseOfferingId =
    parsePositiveInt(searchParams.get("courseOfferingId")) ??
    parsePositiveInt(state?.courseOfferingId);

  return {
    courseName,
    professorName,
    year,
    term,
    courseOfferingId,
  };
}
