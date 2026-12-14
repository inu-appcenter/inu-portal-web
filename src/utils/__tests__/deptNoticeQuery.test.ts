import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDepartmentNotices, getSchoolDepartmentNotices } from "../../apis/notices";
import {
  fetchDepartmentNoticesByTarget,
  getDeptNoticeTargetKey,
  resolveDepartmentDisplayName,
  resolveDepartmentEnumCode,
  resolveDeptNoticeTarget,
} from "../deptNoticeQuery";

vi.mock("../../apis/notices", () => ({
  getSchoolDepartmentNotices: vi.fn(),
  getDepartmentNotices: vi.fn(),
}));

describe("deptNoticeQuery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("resolveDepartmentEnumCode", () => {
    it("한글 학과명을 Enum 코드로 변환한다", () => {
      expect(resolveDepartmentEnumCode("컴퓨터공학부")).toBe(
        "COMPUTER_ENGINEERING",
      );
      expect(resolveDepartmentEnumCode("  전자공학과  ")).toBe(
        "ELECTRONICS_ENGINEERING",
      );
    });

    it("이미 Enum 코드인 경우에도 동일한 Enum 코드를 반환한다", () => {
      expect(resolveDepartmentEnumCode("COMPUTER_ENGINEERING")).toBe(
        "COMPUTER_ENGINEERING",
      );
      expect(resolveDepartmentEnumCode("ELECTRONICS_ENGINEERING")).toBe(
        "ELECTRONICS_ENGINEERING",
      );
    });

    it("매칭되지 않거나 빈 값이면 빈 문자열을 반환한다", () => {
      expect(resolveDepartmentEnumCode("")).toBe("");
      expect(resolveDepartmentEnumCode("   ")).toBe("");
      expect(resolveDepartmentEnumCode("없는학과")).toBe("");
      expect(resolveDepartmentEnumCode(null)).toBe("");
      expect(resolveDepartmentEnumCode(undefined)).toBe("");
    });
  });

  describe("resolveDepartmentDisplayName", () => {
    it("Enum 코드는 한글 학과명으로 변환하고, 한글 학과명은 그대로 반환한다", () => {
      expect(resolveDepartmentDisplayName("COMPUTER_ENGINEERING")).toBe(
        "컴퓨터공학부",
      );
      expect(resolveDepartmentDisplayName("전자공학과")).toBe("전자공학과");
      expect(resolveDepartmentDisplayName(null)).toBe("");
    });
  });

  describe("resolveDeptNoticeTarget", () => {
    it("departmentCode가 없는 기존 회원은 department 모드로 폴백한다", () => {
      expect(
        resolveDeptNoticeTarget({
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "",
        }),
      ).toEqual({
        mode: "department",
        department: "COMPUTER_ENGINEERING",
      });
    });

    it("departmentCode가 있는 회원은 schoolDepartment 모드와 fallbackDepartment를 함께 반환한다", () => {
      expect(
        resolveDeptNoticeTarget({
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "0000077",
        }),
      ).toEqual({
        mode: "schoolDepartment",
        departmentCode: "0000077",
        fallbackDepartment: "COMPUTER_ENGINEERING",
      });
    });

    it("deptParam이 본인 학과와 같으면(한글명 또는 Enum 코드) 본인 학과 규칙을 유지한다", () => {
      expect(
        resolveDeptNoticeTarget({
          deptParam: "컴퓨터공학부",
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "0000077",
        }),
      ).toEqual({
        mode: "schoolDepartment",
        departmentCode: "0000077",
        fallbackDepartment: "COMPUTER_ENGINEERING",
      });

      expect(
        resolveDeptNoticeTarget({
          deptParam: "COMPUTER_ENGINEERING",
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "0000077",
        }),
      ).toEqual({
        mode: "schoolDepartment",
        departmentCode: "0000077",
        fallbackDepartment: "COMPUTER_ENGINEERING",
      });
    });

    it("deptParam이 타 학과면(한글명 또는 Enum 코드) 해당 학과의 department 모드를 반환한다", () => {
      expect(
        resolveDeptNoticeTarget({
          deptParam: "전자공학과",
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "0000077",
        }),
      ).toEqual({
        mode: "department",
        department: "ELECTRONICS_ENGINEERING",
      });

      expect(
        resolveDeptNoticeTarget({
          deptParam: "ELECTRONICS_ENGINEERING",
          userDepartment: "컴퓨터공학부",
          userDepartmentCode: "0000077",
        }),
      ).toEqual({
        mode: "department",
        department: "ELECTRONICS_ENGINEERING",
      });
    });

    it("학과 정보가 모두 비어 있으면 null을 반환한다", () => {
      expect(
        resolveDeptNoticeTarget({
          deptParam: "",
          userDepartment: "",
          userDepartmentCode: "",
        }),
      ).toBeNull();
    });
  });

  describe("getDeptNoticeTargetKey", () => {
    it("모드와 코드에 따른 캐시 키 문자열을 생성한다", () => {
      expect(
        getDeptNoticeTargetKey({
          mode: "schoolDepartment",
          departmentCode: "0000077",
          fallbackDepartment: "COMPUTER_ENGINEERING",
        }),
      ).toBe("school:0000077");

      expect(
        getDeptNoticeTargetKey({
          mode: "department",
          department: "COMPUTER_ENGINEERING",
        }),
      ).toBe("dept:COMPUTER_ENGINEERING");

      expect(getDeptNoticeTargetKey(null)).toBe("");
    });
  });

  describe("fetchDepartmentNoticesByTarget", () => {
    const mockResponse = {
      msg: "성공",
      data: { contents: [], pages: 1, total: 0 },
    };

    it("schoolDepartment 성공 시 getSchoolDepartmentNotices만 호출한다", async () => {
      vi.mocked(getSchoolDepartmentNotices).mockResolvedValueOnce(
        mockResponse as never,
      );

      const result = await fetchDepartmentNoticesByTarget(
        {
          mode: "schoolDepartment",
          departmentCode: "0000077",
          fallbackDepartment: "COMPUTER_ENGINEERING",
        },
        "date",
        1,
      );

      expect(result).toEqual(mockResponse);
      expect(getSchoolDepartmentNotices).toHaveBeenCalledWith(
        "0000077",
        "date",
        1,
      );
      expect(getDepartmentNotices).not.toHaveBeenCalled();
    });

    it("schoolDepartment 실패 시 fallbackDepartment가 있으면 getDepartmentNotices로 폴백한다", async () => {
      vi.mocked(getSchoolDepartmentNotices).mockRejectedValueOnce(
        new Error("SCHOOL_DEPARTMENT_NOT_FOUND"),
      );
      vi.mocked(getDepartmentNotices).mockResolvedValueOnce(
        mockResponse as never,
      );

      const result = await fetchDepartmentNoticesByTarget(
        {
          mode: "schoolDepartment",
          departmentCode: "0000077",
          fallbackDepartment: "COMPUTER_ENGINEERING",
        },
        "date",
        2,
      );

      expect(result).toEqual(mockResponse);
      expect(getSchoolDepartmentNotices).toHaveBeenCalledWith(
        "0000077",
        "date",
        2,
      );
      expect(getDepartmentNotices).toHaveBeenCalledWith(
        "COMPUTER_ENGINEERING",
        "date",
        2,
      );
    });

    it("schoolDepartment 실패 시 fallbackDepartment가 없으면 에러를 그대로 전파한다", async () => {
      const error = new Error("SCHOOL_DEPARTMENT_NOT_FOUND");
      vi.mocked(getSchoolDepartmentNotices).mockRejectedValueOnce(error);

      await expect(
        fetchDepartmentNoticesByTarget(
          {
            mode: "schoolDepartment",
            departmentCode: "0000999",
          },
          "date",
          1,
        ),
      ).rejects.toThrow("SCHOOL_DEPARTMENT_NOT_FOUND");
      expect(getDepartmentNotices).not.toHaveBeenCalled();
    });

    it("department 모드에서는 getDepartmentNotices만 호출한다", async () => {
      vi.mocked(getDepartmentNotices).mockResolvedValueOnce(
        mockResponse as never,
      );

      const result = await fetchDepartmentNoticesByTarget(
        {
          mode: "department",
          department: "COMPUTER_ENGINEERING",
        },
        "view",
        1,
      );

      expect(result).toEqual(mockResponse);
      expect(getDepartmentNotices).toHaveBeenCalledWith(
        "COMPUTER_ENGINEERING",
        "view",
        1,
      );
      expect(getSchoolDepartmentNotices).not.toHaveBeenCalled();
    });
  });
});
