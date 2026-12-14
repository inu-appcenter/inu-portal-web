import { describe, expect, it } from "vitest";

import {
  NOTIFICATION_ROUTE_EXCLUDED,
  NOTIFICATION_ROUTE_GROUPS,
  matchesNotificationRouteExclusion,
  resolveNotificationRoutePath,
} from "../../constants/notificationRoutes";
import {
  checkNotificationRouteCoverage,
} from "../../../scripts/check-notification-routes.mjs";

/**
 * 관리자 푸시 알림 '이동할 화면' 매니페스트가 실제 라우터(router.tsx)와
 * 어긋나지 않는지 검증한다. 새 페이지를 추가한 PR이 이 매니페스트를
 * 갱신하지 않으면 이 테스트가 실패한다 — 알림 선택기가 썰어지는 일을
 * CI에서 원천 차단하는 것이 이 테스트의 목적이다.
 */
describe("notificationRoutes 매니페스트", () => {
  it("라우터의 모든 사용자 경로가 매니페스트(선택기 또는 제외 목록)에 등록되어 있다", () => {
    const result = checkNotificationRouteCoverage();
    expect(result.missing).toEqual([]);
  });

  it("매니페스트에 중복 경로가 없다", () => {
    const result = checkNotificationRouteCoverage();
    expect(result.duplicates).toEqual([]);
  });

  it("모든 항목이 '/'로 시작하는 유효한 경로이고 라벨이 있다", () => {
    for (const group of NOTIFICATION_ROUTE_GROUPS) {
      expect(group.label.length, `그룹 ${group.key} 라벨`).toBeGreaterThan(0);
      for (const entry of group.entries) {
        expect(entry.path, `${group.key} 항목 경로`).toMatch(/^\/[a-zA-Z0-9\-:/]*$/);
        expect(entry.label.length, `${entry.path} 라벨`).toBeGreaterThan(0);
      }
    }
  });

  it("동적 세그먼트(:name)은 모두 대응하는 path 파라미터 선언이 있다", () => {
    for (const group of NOTIFICATION_ROUTE_GROUPS) {
      for (const entry of group.entries) {
        const segments = entry.path.split("/").filter((part) => part.startsWith(":"));
        const declared = (entry.params ?? []).filter((param) => param.in === "path");
        expect(
          declared.map((param) => `:${param.name}`).sort(),
          `${entry.path}의 path 파라미터 선언`,
        ).toEqual([...new Set(segments)].sort());
      }
    }
  });

  it("선언된 파라미터 이름은 경로에 실제로 쓰인다", () => {
    for (const group of NOTIFICATION_ROUTE_GROUPS) {
      for (const entry of group.entries) {
        for (const param of entry.params ?? []) {
          if (param.in === "path") {
            expect(entry.path).toContain(`:${param.name}`);
          } else {
            // 쿼리 파라미터는 경로에 없어야 정상이다.
            expect(entry.path).not.toContain(`?${param.name}`);
          }
        }
      }
    }
  });
});

describe("matchesNotificationRouteExclusion", () => {
  it("'/*' 패턴은 해당 경로와 하위 전부에 매칭된다", () => {
    expect(matchesNotificationRouteExclusion("/m", "/m/*")).toBe(true);
    expect(matchesNotificationRouteExclusion("/m/home", "/m/*")).toBe(true);
    expect(matchesNotificationRouteExclusion("/more-apps", "/m/*")).toBe(false);
  });

  it("와일드카드 없는 패턴은 정확히 일치할 때만 매칭된다", () => {
    expect(matchesNotificationRouteExclusion("/login", "/login")).toBe(true);
    expect(matchesNotificationRouteExclusion("/login/x", "/login")).toBe(false);
  });
});

describe("resolveNotificationRoutePath", () => {
  it("path 파라미터를 치환한다", () => {
    expect(
      resolveNotificationRoutePath(
        { path: "/home/notice/:id", params: [{ name: "id", in: "path", required: true, label: "번호" }] },
        { id: "12345" },
      ),
    ).toBe("/home/notice/12345");
  });

  it("query 파라미터를 붙인다", () => {
    expect(
      resolveNotificationRoutePath(
        {
          path: "/postdetail",
          params: [{ name: "id", in: "query", required: true, label: "번호" }],
        },
        { id: "123" },
      ),
    ).toBe("/postdetail?id=123");
  });

  it("같은 이름의 path 파라미터가 여러 세그먼트에 있으면 전부 치환한다", () => {
    expect(
      resolveNotificationRoutePath(
        {
          path: "/chat/:roomId/invite",
          params: [{ name: "roomId", in: "path", required: true, label: "방" }],
        },
        { roomId: "7" },
      ),
    ).toBe("/chat/7/invite");
  });

  it("필수 파라미터가 비어 있으면 null을 반환한다", () => {
    expect(
      resolveNotificationRoutePath(
        { path: "/home/notice/:id", params: [{ name: "id", in: "path", required: true, label: "번호" }] },
        {},
      ),
    ).toBeNull();
  });

  it("선택 파라미터가 비어 있으면 생략한다", () => {
    expect(
      resolveNotificationRoutePath(
        {
          path: "/home/deptnotice",
          params: [{ name: "dept", in: "query", required: false, label: "학과" }],
        },
        {},
      ),
    ).toBe("/home/deptnotice");
    expect(
      resolveNotificationRoutePath(
        {
          path: "/home/deptnotice",
          params: [{ name: "dept", in: "query", required: false, label: "학과" }],
        },
        { dept: "컴퓨터공학과" },
      ),
    ).toBe("/home/deptnotice?dept=%EC%BB%B4%ED%93%A8%ED%84%B0%EA%B3%B5%ED%95%99%EA%B3%BC");
  });
});

describe("NOTIFICATION_ROUTE_EXCLUDED", () => {
  it("제외 항목은 모두 이유를 적어두었다", () => {
    for (const excluded of NOTIFICATION_ROUTE_EXCLUDED) {
      expect(excluded.reason.length).toBeGreaterThan(0);
    }
  });
});
