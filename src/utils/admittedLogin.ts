import type { SearchNotice } from "@/types/notices";
import { getAcademicYear } from "@/utils/academicYear";

/**
 * 학사과가 매년 2월에 올리는 학번 조회 공지를 찾는 검색어.
 * "학번 조회"와 "학번조회"처럼 띄어쓰기가 해마다 달라 공통 부분만 쓴다.
 */
export const STUDENT_NUMBER_NOTICE_QUERY = "편입생 학번";
export const STUDENT_NUMBER_NOTICE_CATEGORY = "학사";

/**
 * - visible: 공지가 올라올 시기가 아니라 바로 노출 (11월 ~ 1월)
 * - checkNotice: 학번 조회 공지가 올라왔는지 확인 필요 (2월)
 * - hidden: 개강 이후라 공지와 무관하게 숨김 (3월 ~ 10월)
 */
export type AdmittedLoginPhase = "visible" | "checkNotice" | "hidden";

export function getAdmittedLoginPhase(date = new Date()): AdmittedLoginPhase {
  const month = date.getMonth() + 1;
  if (month >= 11 || month === 1) return "visible";
  return month === 2 ? "checkNotice" : "hidden";
}

/**
 * 올해 학번 조회 공지에 따라 학번을 조회할 수 있는 상태인지 판단한다.
 * "2025 신, 편입생 학번조회(2월 21일 이후)"처럼 제목에 시작일이 있으면 그날부터로 본다.
 */
export function isStudentNumberAvailable(
  notices: Pick<SearchNotice, "title">[],
  date = new Date(),
): boolean {
  const year = getAcademicYear(date);

  return notices.some(({ title }) => {
    if (!title.includes(String(year)) || !/편입생\s*학번\s*조회/.test(title)) {
      return false;
    }
    const start = title.match(/(\d{1,2})월\s*(\d{1,2})일\s*(?:이후|부터)/);
    if (!start) return true;
    return date >= new Date(year, Number(start[1]) - 1, Number(start[2]));
  });
}
