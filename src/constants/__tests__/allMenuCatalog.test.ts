import { describe, expect, it } from "vitest";
import {
  ALL_MENU_SERVICES,
  filterMenuServices,
  getActiveMenuServices,
} from "../allMenuCatalog";

describe("allMenuCatalog", () => {
  it("모든 피처 플래그가 켜져 있으면 전체 서비스를 반환한다", () => {
    const active = getActiveMenuServices({
      festival: true,
      labs: true,
      schedulePoll: true,
      library: true,
      lms: true,
      council: true,
      util: true,
    });
    expect(active).toHaveLength(ALL_MENU_SERVICES.length);
  });

  it("피처 플래그가 꺼져 있으면 해당 조건부 서비스를 제외한다", () => {
    const active = getActiveMenuServices({
      festival: false,
      labs: false,
      schedulePoll: false,
      library: false,
      lms: false,
      council: false,
      util: false,
    });
    const ids = active.map((item) => item.id);
    expect(ids).not.toContain("festival2026");
    expect(ids).not.toContain("labs");
    expect(ids).not.toContain("schedule-poll");
    expect(ids).not.toContain("library");
    expect(ids).not.toContain("lms");
    expect(ids).not.toContain("council");
    expect(ids).not.toContain("util");
    expect(ids).toContain("campus-map");
  });

  it("새로 추가된 피처 플래그 중 켜진 항목만 활성화한다", () => {
    const active = getActiveMenuServices({
      festival: false,
      labs: false,
      schedulePoll: false,
      library: true,
      lms: false,
      council: true,
      util: false,
    });
    const ids = active.map((item) => item.id);
    expect(ids).toContain("library");
    expect(ids).toContain("council");
    expect(ids).not.toContain("lms");
    expect(ids).not.toContain("util");
  });

  it("검색어가 비어 있으면 입력 목록 그대로 반환한다", () => {
    expect(filterMenuServices(ALL_MENU_SERVICES, "   ")).toHaveLength(
      ALL_MENU_SERVICES.length,
    );
  });

  it("제목·동의어·대소문자·공백을 무시하고 부분 일치 검색을 수행한다", () => {
    const foodResults = filterMenuServices(ALL_MENU_SERVICES, "밥");
    expect(foodResults.map((item) => item.id)).toContain("cafeteria");

    const lmsResults = filterMenuServices(ALL_MENU_SERVICES, "LMS");
    expect(lmsResults.map((item) => item.id)).toContain("lms");

    const spaceResults = filterMenuServices(ALL_MENU_SERVICES, "학점 계산");
    expect(spaceResults.map((item) => item.id)).toContain("grade-calculator");
  });
});
