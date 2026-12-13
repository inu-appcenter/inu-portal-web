import { describe, expect, it } from "vitest";
import {
  findSchoolEntryByRoom,
  getAllCampusEntries,
  getEntriesByTab,
  getKakaoMapDirectionsUrl,
  searchCampusPlaces,
} from "../campusSearch";

describe("campusSearch", () => {
  it("모든 CampusPlaceEntry는 고유한 id를 가진다", () => {
    const entries = getAllCampusEntries();
    const ids = new Set(entries.map((entry) => entry.id));
    expect(entries.length).toBeGreaterThan(0);
    expect(ids.size).toBe(entries.length);
  });

  it("강의실 코드(07-407)와 예외 호관(18-1호관)을 학교 탭 건물로 매칭한다", () => {
    const entry7 = findSchoolEntryByRoom("07-407");
    expect(entry7).not.toBeNull();
    expect(entry7?.place.location).toBe("7호관");

    const entry18 = findSchoolEntryByRoom("18-1호관 201호");
    expect(entry18).not.toBeNull();
    expect(entry18?.place.location).toBe("18-1호관");
  });

  it("searchCampusPlaces는 강의실 코드를 검색할 때 해당 건물을 최상단에 반환한다", () => {
    const results = searchCampusPlaces("07-407");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].tab).toBe("학교");
    expect(results[0].place.location).toBe("7호관");
  });

  it("학과명, 카페, 식당, 휴게실 키워드로 통합 검색할 수 있다", () => {
    const deptResults = searchCampusPlaces("컴퓨터");
    expect(deptResults.some((e) => e.tab === "학교" && e.place.location === "7호관")).toBe(
      true,
    );

    const cafeResults = searchCampusPlaces("Café Dream");
    expect(cafeResults.some((e) => e.tab === "카페")).toBe(true);

    const restResults = searchCampusPlaces("학생식당");
    expect(restResults.some((e) => e.tab === "식당")).toBe(true);

    const loungeResults = searchCampusPlaces("여자휴게실");
    expect(loungeResults.some((e) => e.tab === "휴게실")).toBe(true);
  });

  it("빈 문자열이나 존재하지 않는 키워드는 빈 배열을 반환한다", () => {
    expect(searchCampusPlaces("")).toEqual([]);
    expect(searchCampusPlaces("   ")).toEqual([]);
    expect(searchCampusPlaces("존재하지않는캠퍼스장소xyz")).toEqual([]);
  });

  it("학교 탭 캠퍼스 필터로 송도/미추홀 캠퍼스를 구분한다", () => {
    const songdo = getEntriesByTab("학교", "송도캠퍼스");
    const michuhol = getEntriesByTab("학교", "미추홀캠퍼스");
    expect(songdo.length).toBeGreaterThan(0);
    expect(michuhol.length).toBeGreaterThan(0);
    expect(songdo.every((e) => e.campus === "송도캠퍼스")).toBe(true);
    expect(michuhol.every((e) => e.campus === "미추홀캠퍼스")).toBe(true);
  });

  it("카카오맵 길찾기 URL을 올바른 형식으로 생성한다", () => {
    const entry = findSchoolEntryByRoom("7호관");
    expect(entry).not.toBeNull();
    const url = getKakaoMapDirectionsUrl(entry!.place, entry!.title);
    expect(url).toContain("https://map.kakao.com/link/to/");
    expect(url).toContain(encodeURIComponent(entry!.title));
    expect(url).toContain(entry!.place.latitude);
    expect(url).toContain(entry!.place.longitude);
  });
});
