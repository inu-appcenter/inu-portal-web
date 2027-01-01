import { describe, expect, it } from "vitest";
import {
  applySheetRubberBand,
  computeControlsLiftPx,
  computeSheetSnapMetrics,
  getNextTapSnap,
  getSnapOffsetY,
  resolveTargetSnap,
} from "../mapSheetPhysics";

const DEFAULT_OPTIONS = {
  peekHeightPx: 88,
  defaultRatio: 0.46,
  topClearancePx: 68,
};

describe("mapSheetPhysics", () => {
  it("다양한 모바일 뷰포트 높이에서 maxY = 0 < defaultY < minY 순서를 보장한다", () => {
    for (const viewportHeight of [667, 844, 915]) {
      const metrics = computeSheetSnapMetrics(viewportHeight, DEFAULT_OPTIONS);
      expect(metrics.maxY).toBe(0);
      expect(metrics.defaultY).toBeGreaterThan(metrics.maxY);
      expect(metrics.minY).toBeGreaterThan(metrics.defaultY);
      expect(metrics.visibleHeights.min).toBeGreaterThanOrEqual(48);
      expect(metrics.visibleHeights.default).toBeGreaterThan(metrics.visibleHeights.min);
      expect(metrics.visibleHeights.max).toBe(metrics.sheetHeight);
    }
  });

  it("아주 작은 뷰포트에서도 최소 높이와 단계 간격이 무너지지 않는다", () => {
    const metrics = computeSheetSnapMetrics(320, {
      peekHeightPx: 140,
      defaultRatio: 0.5,
      topClearancePx: 68,
    });
    expect(metrics.sheetHeight).toBeGreaterThanOrEqual(320);
    expect(metrics.maxY).toBe(0);
    expect(metrics.defaultY).toBeLessThan(metrics.minY);
  });

  it("getSnapOffsetY는 각 스냅 단계의 정확한 translateY를 반환한다", () => {
    const metrics = computeSheetSnapMetrics(844, DEFAULT_OPTIONS);
    expect(getSnapOffsetY("max", metrics)).toBe(metrics.maxY);
    expect(getSnapOffsetY("default", metrics)).toBe(metrics.defaultY);
    expect(getSnapOffsetY("min", metrics)).toBe(metrics.minY);
  });

  it("applySheetRubberBand는 범위 내부를 유지하고 상·하단 경계 초과분을 감쇠한다", () => {
    expect(applySheetRubberBand(120, 0, 500)).toBe(120);
    expect(applySheetRubberBand(-100, 0, 500, 0.25)).toBe(-25);
    expect(applySheetRubberBand(600, 0, 500, 0.25)).toBe(525);
  });

  it("resolveTargetSnap은 플릭 속도와 거리 임계치에 따라 목표 스냅을 계산한다", () => {
    const metrics = computeSheetSnapMetrics(844, DEFAULT_OPTIONS);

    // 위로 빠른 플릭: default -> max
    expect(
      resolveTargetSnap({
        currentY: metrics.defaultY - 20,
        velocityY: -0.6,
        metrics,
        startSnap: "default",
      }),
    ).toBe("max");

    // 아래로 빠른 플릭: default -> min
    expect(
      resolveTargetSnap({
        currentY: metrics.defaultY + 20,
        velocityY: 0.6,
        metrics,
        startSnap: "default",
      }),
    ).toBe("min");

    // 매우 강한 상향 플릭: min -> max 직행
    expect(
      resolveTargetSnap({
        currentY: metrics.minY - 40,
        velocityY: -1.5,
        metrics,
        startSnap: "min",
      }),
    ).toBe("max");

    // 매우 강한 하향 플릭: max -> min 직행
    expect(
      resolveTargetSnap({
        currentY: metrics.maxY + 40,
        velocityY: 1.5,
        metrics,
        startSnap: "max",
      }),
    ).toBe("min");

    // 느린 드래그: 가장 가까운 스냅으로 안착
    expect(
      resolveTargetSnap({
        currentY: metrics.minY - 10,
        velocityY: 0,
        metrics,
        startSnap: "default",
      }),
    ).toBe("min");
  });

  it("getNextTapSnap은 min -> default -> max -> default 순으로 순환한다", () => {
    expect(getNextTapSnap("min")).toBe("default");
    expect(getNextTapSnap("default")).toBe("max");
    expect(getNextTapSnap("max")).toBe("default");
  });

  it("computeControlsLiftPx는 컨트롤 상승 높이를 min~default 사이로 클램프한다", () => {
    const metrics = computeSheetSnapMetrics(844, DEFAULT_OPTIONS);
    expect(computeControlsLiftPx(metrics.minY + 40, metrics)).toBe(
      metrics.visibleHeights.min,
    );
    expect(computeControlsLiftPx(metrics.defaultY, metrics)).toBe(
      metrics.visibleHeights.default,
    );
    // max로 확장될 때는 default 높이에 고정되어 시트 뒤로 자연스럽게 가려진다
    expect(computeControlsLiftPx(metrics.maxY, metrics)).toBe(
      metrics.visibleHeights.default,
    );
  });
});
