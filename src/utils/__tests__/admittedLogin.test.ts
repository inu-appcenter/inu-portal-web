import { describe, expect, it } from "vitest";
import {
  getAdmittedLoginPhase,
  isStudentNumberAvailable,
} from "../admittedLogin";

describe("getAdmittedLoginPhase", () => {
  it.each([
    [new Date(2026, 9, 31), "hidden"],
    [new Date(2026, 10, 1), "visible"],
    [new Date(2027, 0, 31), "visible"],
    [new Date(2027, 1, 1), "checkNotice"],
    [new Date(2027, 1, 28), "checkNotice"],
    [new Date(2027, 2, 1), "hidden"],
  ])("%s → %s", (date, phase) => {
    expect(getAdmittedLoginPhase(date)).toBe(phase);
  });
});

describe("isStudentNumberAvailable", () => {
  it("올해 공지가 있으면 학번이 나온 것으로 본다", () => {
    const notices = [{ title: "2026학년도 신.편입생 학번 조회 안내" }];
    expect(isStudentNumberAvailable(notices, new Date(2026, 1, 23))).toBe(true);
  });

  it("제목에 시작일이 있으면 그날부터 학번이 나온 것으로 본다", () => {
    const notices = [{ title: "2025 신, 편입생 학번조회(2월 21일 이후)" }];
    expect(isStudentNumberAvailable(notices, new Date(2025, 1, 20, 23))).toBe(false);
    expect(isStudentNumberAvailable(notices, new Date(2025, 1, 21))).toBe(true);
  });

  it("지난해 공지나 다른 공지는 무시한다", () => {
    const notices = [
      { title: "2026학년도 신.편입생 학번 조회 안내" },
      { title: "2027학년도 신.편입생 학번 부여 일정 안내" },
    ];
    expect(isStudentNumberAvailable(notices, new Date(2027, 1, 10))).toBe(false);
    expect(isStudentNumberAvailable([], new Date(2027, 1, 10))).toBe(false);
  });
});
