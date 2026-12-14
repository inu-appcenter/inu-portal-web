import { getDepartmentNotices, getSchoolDepartmentNotices } from "../apis/notices";
import { navBarList } from "../resources/strings/navBarList";
import { ApiResponse, Pagination } from "../types/common";
import { DepartmentNotice } from "../types/notices";
import findTitleOrCode from "./findTitleOrCode";

type NavBarItem = {
  title?: string;
  code?: string;
  child?: NavBarItem[];
  subItems?: NavBarItem[];
};

export type DeptNoticeTarget =
  | {
      mode: "schoolDepartment";
      departmentCode: string;
      fallbackDepartment?: string;
    }
  | {
      mode: "department";
      department: string;
    };

const findMatchingDepartmentCode = (
  items: NavBarItem[],
  normalizedValue: string,
): string => {
  for (const item of items) {
    if (
      item.code &&
      (item.code === normalizedValue || item.title === normalizedValue)
    ) {
      return item.code;
    }

    if (item.child) {
      const found = findMatchingDepartmentCode(item.child, normalizedValue);
      if (found) return found;
    }

    if (item.subItems) {
      const found = findMatchingDepartmentCode(item.subItems, normalizedValue);
      if (found) return found;
    }
  }

  return "";
};

/**
 * 한글 학과명 또는 Enum 코드를 받아 단방향으로 Department Enum 코드를 반환한다.
 * (findTitleOrCode는 Enum 코드를 넣으면 한글명을 반환하므로 쿼리 파라미터 정규화에는 사용하지 않는다.)
 */
export const resolveDepartmentEnumCode = (
  value: string | null | undefined,
): string => {
  const normalizedValue = typeof value === "string" ? value.trim() : "";
  if (!normalizedValue) return "";

  return findMatchingDepartmentCode(
    navBarList as NavBarItem[],
    normalizedValue,
  );
};

/**
 * Enum 코드가 들어온 경우 한글 학과명으로 변환하고, 이미 한글 학과명이면 그대로 반환한다.
 */
export const resolveDepartmentDisplayName = (
  value: string | null | undefined,
): string => {
  const normalizedValue = typeof value === "string" ? value.trim() : "";
  if (!normalizedValue) return "";

  const enumCode = resolveDepartmentEnumCode(normalizedValue);
  if (enumCode && enumCode === normalizedValue) {
    return findTitleOrCode(enumCode) || normalizedValue;
  }

  return normalizedValue;
};

export const resolveDeptNoticeTarget = (params: {
  deptParam?: string | null;
  userDepartment?: string | null;
  userDepartmentCode?: string | null;
}): DeptNoticeTarget | null => {
  const normalizedDeptParam =
    typeof params.deptParam === "string" ? params.deptParam.trim() : "";
  const normalizedUserDept =
    typeof params.userDepartment === "string"
      ? params.userDepartment.trim()
      : "";
  const normalizedUserDeptCode =
    typeof params.userDepartmentCode === "string"
      ? params.userDepartmentCode.trim()
      : "";

  const userEnumCode = resolveDepartmentEnumCode(normalizedUserDept);

  if (normalizedDeptParam) {
    const paramEnumCode = resolveDepartmentEnumCode(normalizedDeptParam);
    const isSameAsUserDept =
      normalizedDeptParam === normalizedUserDept ||
      (!!paramEnumCode && paramEnumCode === userEnumCode);

    if (!isSameAsUserDept) {
      return paramEnumCode
        ? { mode: "department", department: paramEnumCode }
        : null;
    }
  }

  if (normalizedUserDeptCode) {
    return {
      mode: "schoolDepartment",
      departmentCode: normalizedUserDeptCode,
      ...(userEnumCode ? { fallbackDepartment: userEnumCode } : {}),
    };
  }

  if (userEnumCode) {
    return { mode: "department", department: userEnumCode };
  }

  return null;
};

export const getDeptNoticeTargetKey = (
  target: DeptNoticeTarget | null,
): string => {
  if (!target) return "";
  return target.mode === "schoolDepartment"
    ? `school:${target.departmentCode}`
    : `dept:${target.department}`;
};

export const fetchDepartmentNoticesByTarget = async (
  target: DeptNoticeTarget,
  sort: "date" | "view" = "date",
  page: number = 1,
): Promise<ApiResponse<Pagination<DepartmentNotice[]>>> => {
  if (target.mode === "schoolDepartment") {
    try {
      return await getSchoolDepartmentNotices(
        target.departmentCode,
        sort,
        page,
      );
    } catch (error) {
      if (target.fallbackDepartment) {
        return getDepartmentNotices(target.fallbackDepartment, sort, page);
      }
      throw error;
    }
  }

  return getDepartmentNotices(target.department, sort, page);
};
