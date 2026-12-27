export type MapSheetSnap = "min" | "default" | "max";

export interface SheetSnapOptions {
  peekHeightPx: number;
  defaultRatio: number;
  topClearancePx: number;
}

export interface SheetSnapMetrics {
  sheetHeight: number;
  maxY: number;
  defaultY: number;
  minY: number;
  visibleHeights: Record<MapSheetSnap, number>;
}

const FLICK_VELOCITY_THRESHOLD = 0.38; // px/ms
const STRONG_FLICK_VELOCITY_THRESHOLD = 1.2; // px/ms
const MIN_SHEET_HEIGHT = 320;
const MIN_DEFAULT_EXTRA_OVER_PEEK = 120;
const MIN_MAX_EXTRA_OVER_DEFAULT = 100;

/**
 * 뷰포트 높이와 설정값을 기준으로 바텀시트 고정 높이와 3단계 스냅 translateY 좌표를 계산한다.
 * maxY가 0(최대 확장)이며, 값이 클수록 시트가 아래로 내려간다.
 */
export function computeSheetSnapMetrics(
  viewportHeight: number,
  options: SheetSnapOptions,
): SheetSnapMetrics {
  const safeViewport = Math.max(400, Math.round(viewportHeight));
  const sheetHeight = Math.max(
    MIN_SHEET_HEIGHT,
    Math.round(safeViewport - options.topClearancePx),
  );
  const minVisible = Math.min(
    Math.max(48, Math.round(options.peekHeightPx)),
    Math.round(sheetHeight * 0.3),
  );
  const defaultVisible = Math.max(
    minVisible + MIN_DEFAULT_EXTRA_OVER_PEEK,
    Math.min(
      sheetHeight - MIN_MAX_EXTRA_OVER_DEFAULT,
      Math.round(safeViewport * options.defaultRatio),
    ),
  );

  const maxY = 0;
  const defaultY = sheetHeight - defaultVisible;
  const minY = sheetHeight - minVisible;

  return {
    sheetHeight,
    maxY,
    defaultY,
    minY,
    visibleHeights: {
      min: minVisible,
      default: defaultVisible,
      max: sheetHeight,
    },
  };
}

export function getSnapOffsetY(snap: MapSheetSnap, metrics: SheetSnapMetrics): number {
  switch (snap) {
    case "min":
      return metrics.minY;
    case "default":
      return metrics.defaultY;
    case "max":
      return metrics.maxY;
  }
}

/**
 * 상·하단 경계를 벗어난 드래그 위치에 감쇠(러버밴딩)를 적용한다.
 */
export function applySheetRubberBand(
  rawY: number,
  minBoundY: number,
  maxBoundY: number,
  factor = 0.22,
): number {
  if (rawY < minBoundY) {
    return minBoundY + (rawY - minBoundY) * factor;
  }
  if (rawY > maxBoundY) {
    return maxBoundY + (rawY - maxBoundY) * factor;
  }
  return rawY;
}

const SNAP_ORDER: readonly MapSheetSnap[] = ["min", "default", "max"];

/**
 * 드래그 종료 시 현재 위치(currentY)와 속도(velocityY, px/ms)를 기준으로 목표 스냅 단계를 결정한다.
 * velocityY < 0: 위로 올리는 플릭(확장), velocityY > 0: 아래로 내리는 플릭(축소).
 */
export function resolveTargetSnap(params: {
  currentY: number;
  velocityY: number;
  metrics: SheetSnapMetrics;
  startSnap: MapSheetSnap;
}): MapSheetSnap {
  const { currentY, velocityY, metrics, startSnap } = params;
  const startIndex = SNAP_ORDER.indexOf(startSnap);

  if (velocityY <= -STRONG_FLICK_VELOCITY_THRESHOLD) {
    return "max";
  }
  if (velocityY >= STRONG_FLICK_VELOCITY_THRESHOLD) {
    return "min";
  }
  if (velocityY <= -FLICK_VELOCITY_THRESHOLD) {
    return SNAP_ORDER[Math.min(SNAP_ORDER.length - 1, startIndex + 1)];
  }
  if (velocityY >= FLICK_VELOCITY_THRESHOLD) {
    return SNAP_ORDER[Math.max(0, startIndex - 1)];
  }

  const candidates: Array<{ snap: MapSheetSnap; distance: number }> = [
    { snap: "max", distance: Math.abs(currentY - metrics.maxY) },
    { snap: "default", distance: Math.abs(currentY - metrics.defaultY) },
    { snap: "min", distance: Math.abs(currentY - metrics.minY) },
  ];

  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0].snap;
}

/**
 * 핸들이나 피크 바를 탭했을 때의 순환 스냅 단계를 반환한다.
 */
export function getNextTapSnap(current: MapSheetSnap): MapSheetSnap {
  switch (current) {
    case "min":
      return "default";
    case "default":
      return "max";
    case "max":
      return "default";
  }
}

/**
 * 지도 위 플로팅 컨트롤이 시트 상단 경계 바로 위에서 이동할 수 있도록
 * 현재 시트 가시 높이를 defaultVisible 이하로 클램프해 반환한다.
 */
export function computeControlsLiftPx(
  currentY: number,
  metrics: SheetSnapMetrics,
): number {
  const rawVisibleHeight = metrics.sheetHeight - currentY;
  return Math.max(
    metrics.visibleHeights.min,
    Math.min(metrics.visibleHeights.default, rawVisibleHeight),
  );
}
