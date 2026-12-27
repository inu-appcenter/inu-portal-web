import { describe, expect, it } from "vitest";
import { adaptCampusPlaceDto } from "../../../../apis/campusMap";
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

  it("휴게실·카페·식당 등 비-학교 탭에서도 캠퍼스 필터가 일관되게 동작한다", () => {
    const songdoRest = getEntriesByTab("휴게실", "송도캠퍼스");
    const michuholRest = getEntriesByTab("휴게실", "미추홀캠퍼스");
    const jemulpoCafe = getEntriesByTab("카페", "제물포캠퍼스");
    const michuholRestaurant = getEntriesByTab("식당", "미추홀캠퍼스");
    const songdoCafe = getEntriesByTab("카페", "송도캠퍼스");

    expect(songdoRest.length).toBeGreaterThan(0);
    expect(songdoRest.every((e) => e.campus === "송도캠퍼스")).toBe(true);
    expect(michuholRest.length).toBeGreaterThan(0);
    expect(michuholRest.every((e) => e.campus === "미추홀캠퍼스")).toBe(true);
    expect(michuholRestaurant.length).toBeGreaterThan(0);
    expect(michuholRestaurant.every((e) => e.campus === "미추홀캠퍼스")).toBe(true);
    expect(songdoCafe.length).toBeGreaterThan(0);
    expect(songdoCafe.every((e) => e.campus === "송도캠퍼스")).toBe(true);
    expect(jemulpoCafe).toEqual([]);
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

  it("adaptCampusPlaceDto는 서버 DTO를 CampusPlaceEntry로 변환한다", () => {
    const entry = adaptCampusPlaceDto({
      id: 101,
      category: "RESTROOM",
      campus: "SONGDO",
      subCategory: "여자휴게실",
      name: "공과대학 휴게실",
      locationLabel: "8호관",
      roomNumber: "8-204",
      latitude: 37.375,
      longitude: 126.633,
      attributes: {
        hasFemaleProducts: true,
        bedCount: 3,
        hasChangingRoom: false,
        hasShowerRoom: "미확인",
      },
      note: "학생증 태그 필요",
      imageUrls: ["/api/campus-map/places/101/images/999"],
      currentVersion: 4,
      lastEditorNickname: "횃불이",
    });

    expect(entry.id).toBe("server:101");
    expect(entry.placeId).toBe(101);
    expect(entry.tab).toBe("휴게실");
    expect(entry.currentVersion).toBe(4);
    expect(entry.lastEditorNickname).toBe("횃불이");
    expect(entry.place.restareaInfo).toEqual({
      roomNumber: "8-204",
      hasFemaleProducts: true,
      bedCount: 3,
      hasChangingRoom: false,
      hasShowerRoom: "미확인",
    });
    expect(entry.imageUrls?.[0]).toContain("/api/campus-map/places/101/images/999");
  });

  it("adaptCampusPlaceDto는 일부 필드가 비어 있어도 기본값으로 안전하게 폴백한다", () => {
    const entry = adaptCampusPlaceDto({
      id: 202,
      name: "신규 공간",
    });

    expect(entry.id).toBe("server:202");
    expect(entry.tab).toBe("학교");
    expect(entry.place.place_name).toBe("신규 공간");
    expect(entry.currentVersion).toBe(1);
    expect(entry.place.note).toBe("");
    expect(entry.imageUrls).toEqual([]);
  });

  it("동적 sourceEntries를 전달하면 해당 목록 기준으로 검색 및 필터링한다", () => {
    const dynamicEntries = [
      adaptCampusPlaceDto({
        id: 301,
        category: "BUILDING",
        campus: "SONGDO",
        name: "미래관",
        locationLabel: "99호관",
        latitude: 37.376,
        longitude: 126.635,
        attributes: { departments: ["인공지능학과"] },
      }),
    ];

    expect(getEntriesByTab("학교", "송도캠퍼스", dynamicEntries)).toHaveLength(1);
    expect(findSchoolEntryByRoom("99-101", dynamicEntries)?.placeId).toBe(301);
    expect(searchCampusPlaces("인공지능", dynamicEntries)).toHaveLength(1);
  });

  it("adaptCampusPlaceDto는 공식 departments를 우선 사용하고 example.com 링크를 제거한다", () => {
    const resolvedEntry = adaptCampusPlaceDto({
      id: 401,
      category: "BUILDING",
      campus: "SONGDO",
      name: "정보기술대학",
      locationLabel: "7호관",
      latitude: 37.374,
      longitude: 126.634,
      attributes: {
        departments: [{ name: "컴퓨터공학부", link: "https://www.example.com/컴퓨터공학부" }],
      },
      departments: [
        {
          code: "0000077",
          name: "컴퓨터공학부",
          homepageUrl: "https://cse.inu.ac.kr",
          noticeUrl: "https://cse.inu.ac.kr/isis/3519/subview.do",
          noticeAvailable: true,
        },
      ],
    });

    expect(resolvedEntry.place.schoolPlaceInfo).toEqual([
      {
        code: "0000077",
        name: "컴퓨터공학부",
        link: "https://cse.inu.ac.kr",
      },
    ]);

    const legacyExampleEntry = adaptCampusPlaceDto({
      id: 402,
      category: "BUILDING",
      campus: "SONGDO",
      name: "자연과학대학",
      locationLabel: "5호관",
      latitude: 37.374,
      longitude: 126.634,
      attributes: {
        departments: [{ name: "수학과", link: "https://www.example.com/수학과" }],
      },
    });

    expect(legacyExampleEntry.place.schoolPlaceInfo).toEqual([
      {
        code: undefined,
        name: "수학과",
        link: "",
      },
    ]);
  });
});
