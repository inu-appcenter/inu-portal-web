import { afterEach, describe, expect, it } from "vitest";
import {
  openPortalAccountSheet,
  setPortalAccountSheetHostMounted,
  settlePortalAccountSheet,
  usePortalAccountSheetStore,
} from "../portalAccountSheet";

afterEach(() => setPortalAccountSheetHostMounted(false));

describe("portalAccountSheet", () => {
  it("호스트가 없으면 바로 false", async () => {
    await expect(openPortalAccountSheet()).resolves.toBe(false);
  });

  it("여러 번 불러도 시트는 하나고 결과를 함께 받는다", async () => {
    setPortalAccountSheetHostMounted(true);
    const a = openPortalAccountSheet({ description: "a" });
    const b = openPortalAccountSheet({ description: "b" });
    expect(usePortalAccountSheetStore.getState().request).toEqual({ description: "a" });
    settlePortalAccountSheet(true);
    await expect(Promise.all([a, b])).resolves.toEqual([true, true]);
    expect(usePortalAccountSheetStore.getState().request).toBeNull();
  });

  it("호스트가 사라지면 기다리던 쪽에 false", async () => {
    setPortalAccountSheetHostMounted(true);
    const result = openPortalAccountSheet();
    setPortalAccountSheetHostMounted(false);
    await expect(result).resolves.toBe(false);
  });
});
