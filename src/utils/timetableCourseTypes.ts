/** 시간표 과목 하나. 강의가 아닌 일정은 courseOfferingId가 없다. */
export interface TimetableCourseRef {
  name: string;
  courseOfferingId?: number;
}

export interface OfferingCourseType {
  id: number;
  isuName?: string | null;
  isuFldName?: string | null;
}

export interface ResolvedCourseType {
  isuName: string | null;
  isuFldName: string | null;
  isMajor: boolean;
}

/**
 * 시간표에서 불러온 과목의 이수구분·이수영역을 개설강의에서 찾는다.
 * 시간표 응답에는 이수구분이 없고, 같은 과목명도 학과마다 이수구분이 달라서
 * (운영체제: 전공핵심/전공심화) 과목명으로 검색한 뒤 courseOfferingId가 같은 분반을 고른다.
 * 못 찾으면 null — 전공 체크는 사용자가 직접 한다.
 */
export async function resolveTimetableCourseTypes(
  courses: TimetableCourseRef[],
  fetchOfferings: (keyword: string) => Promise<OfferingCourseType[]>,
): Promise<(ResolvedCourseType | null)[]> {
  return Promise.all(
    courses.map(async (course) => {
      if (!course.courseOfferingId || !course.name.trim()) return null;
      try {
        const offerings = await fetchOfferings(course.name.trim());
        const offering = offerings.find((o) => o.id === course.courseOfferingId);
        if (!offering) return null;
        const isuName = offering.isuName ?? null;
        return {
          isuName,
          isuFldName: offering.isuFldName ?? null,
          isMajor: Boolean(isuName?.includes("전공")),
        };
      } catch {
        return null;
      }
    }),
  );
}
