import { describe, expect, it } from "vitest";

import {
  computeProposalDiff,
  isSafeHttpUrl,
  normalizeDataProposal,
} from "../dataVerify";

describe("dataVerify utils", () => {
  it("allows only http/https URLs", () => {
    expect(isSafeHttpUrl("https://www.inu.ac.kr/inu/642/subview.do")).toBe(true);
    expect(isSafeHttpUrl("http://localhost:8080/page")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<h1>x</h1>")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
    expect(isSafeHttpUrl(null)).toBe(false);
  });

  it("normalizes missing or null proposal fields safely", () => {
    const item = normalizeDataProposal({
      id: 42,
      domain: "CAMPUS_MAP",
      action: "unknown_action",
      evidence: null,
      proposedValue: null,
    });

    expect(item.id).toBe(42);
    expect(item.action).toBe("UPDATE");
    expect(item.status).toBe("PENDING");
    expect(item.confidence).toBe("MEDIUM");
    expect(item.evidence.sourceUrl).toBe("");
    expect(item.evidence.quoteVerified).toBe(false);
    expect(item.previousValue).toBeNull();
    expect(item.proposedValue).toBeNull();
  });

  it("computes diff entries in domain field order", () => {
    const diff = computeProposalDiff(
      {
        id: 53,
        category: "CAFE",
        name: "Café Dream 도서관",
        locationLabel: "6호관",
        roomNumber: null,
      },
      {
        category: "CAFE",
        name: "카페ING 도서관점",
        locationLabel: "6호관 도서관",
        roomNumber: "104호",
        phone: "032-835-1234",
      },
    );

    expect(diff.map((d) => d.key)).toEqual([
      "category",
      "name",
      "locationLabel",
      "roomNumber",
      "phone",
    ]);
    expect(diff.find((d) => d.key === "category")?.changed).toBe(false);
    expect(diff.find((d) => d.key === "name")).toMatchObject({
      label: "이름",
      beforeText: "Café Dream 도서관",
      afterText: "카페ING 도서관점",
      changed: true,
    });
    expect(diff.find((d) => d.key === "phone")).toMatchObject({
      beforeText: "없음",
      afterText: "032-835-1234",
      changed: true,
    });
  });

  it("formats category, campus, and recommendation enum values in Korean", () => {
    const diff = computeProposalDiff(
      { category: "CAFE", campus: "SONGDO" },
      {
        category: "RESTAURANT",
        campus: "MICHUHOL",
        recommendation: "APPLY_PROPOSED",
      },
    );

    expect(diff.find((d) => d.key === "category")).toMatchObject({
      beforeText: "카페",
      afterText: "식당",
      changed: true,
    });
    expect(diff.find((d) => d.key === "campus")).toMatchObject({
      beforeText: "송도캠퍼스",
      afterText: "미추홀캠퍼스",
      changed: true,
    });
    expect(diff.find((d) => d.key === "recommendation")).toMatchObject({
      label: "권장 조치",
      beforeText: "없음",
      afterText: "반영 권장",
      changed: true,
    });
  });
});
