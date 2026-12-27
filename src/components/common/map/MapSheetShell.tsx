import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import styled from "styled-components";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { SAFE_AREA } from "@/styles/safeArea";
import {
  applySheetRubberBand,
  computeControlsLiftPx,
  computeSheetSnapMetrics,
  getNextTapSnap,
  getSnapOffsetY,
  resolveTargetSnap,
  type MapSheetSnap,
} from "./mapSheetPhysics";

export type { MapSheetSnap };

interface MapSheetShellProps {
  isDesktop: boolean;
  snap: MapSheetSnap;
  onSnapChange: (next: MapSheetSnap) => void;
  desktopCollapsed?: boolean;
  onToggleDesktopCollapse?: () => void;
  desktopWidth?: string;
  peekHeightPx?: number;
  defaultRatio?: number;
  topClearancePx?: number;
  /** 모바일 지도 플로팅 컨트롤을 시트 상단 경계와 1:1 GPU translateY로 동기화하기 위한 외부 MotionValue */
  sheetVisibleHeightMv?: MotionValue<number>;
  /** 최소(피크) 상태에서 표시할 요약 바 */
  peekContent?: ReactNode;
  /** 모바일 드래그 핸들 아래 고정 헤더 영역(항상 드래그 가능) */
  mobileHeaderContent?: ReactNode;
  /** PC 시트 상단 고정 영역(검색·칩 등; 상세 모드에서는 생략 가능) */
  desktopHeaderContent?: ReactNode;
  /** 시트 좌상단 등에 레이아웃 높이 없이 띄우는 오버레이(상세 뒤로가기 등) */
  floatingTopOverlay?: ReactNode;
  /** 시트 하단에 그라디언트와 함께 띄우는 오버레이(상세 플로팅 CTA 등) */
  floatingBottomOverlay?: ReactNode;
  /** 와이드 히어로가 시트 상단 라운드에 빈틈없이 맞닿는 경우 true */
  fullBleedTop?: boolean;
  /** 내부 스크롤 DOM 노드 연결 콜백(제스처·스크롤 중재 및 목록 스크롤 복원용) */
  onScrollNodeChange?: (node: HTMLDivElement | null) => void;
  onBodyScroll?: (scrollTop: number) => void;
  /** 플로팅 CTA 등 하단에 겹치는 고정 요소 높이(px) */
  bodyBottomPaddingPx?: number;
  children: ReactNode;
}

const DRAG_ACTIVATION_PX = 6;
const SHEET_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 40,
  mass: 0.9,
};

type GestureMode = "undecided" | "drag" | "scroll" | "horizontal";

function readSafeAreaTopPx(): number {
  if (typeof window === "undefined") return 0;
  const raw = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--native-safe-area-inset-top")
    .trim();
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * PC 좌측 플로팅 시트(접기/펼치기 탭 포함) + 모바일 3단 스냅 바텀시트 공용 셸.
 *
 * 모바일에서는 height를 애니메이션하지 않고 sheetHeight를 고정한 채 GPU transform(translateY)만
 * 이동시킨다. 본문 스크롤과 시트 드래그는 6px 임계치에서 한 번만 판정해 내부 스크롤을 방해하지 않는다.
 */
const MapSheetShell = ({
  isDesktop,
  snap,
  onSnapChange,
  desktopCollapsed = false,
  onToggleDesktopCollapse,
  desktopWidth = "380px",
  peekHeightPx = 88,
  defaultRatio = 0.46,
  topClearancePx = 68,
  sheetVisibleHeightMv,
  peekContent,
  mobileHeaderContent,
  desktopHeaderContent,
  floatingTopOverlay,
  floatingBottomOverlay,
  fullBleedTop = false,
  onScrollNodeChange,
  onBodyScroll,
  bodyBottomPaddingPx = 0,
  children,
}: MapSheetShellProps) => {
  const prefersReducedMotion = useReducedMotion();
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight : 844,
  );
  const [safeTopPx, setSafeTopPx] = useState(() => readSafeAreaTopPx());

  const internalScrollRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const snapRef = useRef<MapSheetSnap>(snap);
  const onSnapChangeRef = useRef(onSnapChange);

  useEffect(() => {
    snapRef.current = snap;
  }, [snap]);

  useEffect(() => {
    onSnapChangeRef.current = onSnapChange;
  }, [onSnapChange]);

  const setCombinedScrollRef = useCallback(
    (node: HTMLDivElement | null) => {
      internalScrollRef.current = node;
      onScrollNodeChange?.(node);
    },
    [onScrollNodeChange],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      setViewportHeight(window.innerHeight);
      setSafeTopPx(readSafeAreaTopPx());
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  const metrics = useMemo(
    () =>
      computeSheetSnapMetrics(viewportHeight, {
        peekHeightPx,
        defaultRatio,
        topClearancePx: topClearancePx + safeTopPx,
      }),
    [viewportHeight, peekHeightPx, defaultRatio, topClearancePx, safeTopPx],
  );

  const metricsRef = useRef(metrics);
  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  const sheetY = useMotionValue(getSnapOffsetY(snap, metrics));

  // 외부 지도 컨트롤 동기화: y가 바뀔 때마다 가시 높이를 클램프해 전달
  useLayoutEffect(() => {
    if (isDesktop || !sheetVisibleHeightMv) return;
    const sync = (currentY: number) => {
      sheetVisibleHeightMv.set(computeControlsLiftPx(currentY, metrics));
    };
    sync(sheetY.get());
    const unsubscribe = sheetY.on("change", sync);
    return () => unsubscribe();
  }, [isDesktop, sheetY, sheetVisibleHeightMv, metrics]);

  // snap prop 변경 또는 리사이즈 시 목표 위치로 스프링 이동
  const isFirstLayoutRef = useRef(true);
  useLayoutEffect(() => {
    if (isDesktop) return;
    const targetY = getSnapOffsetY(snap, metrics);
    if (isFirstLayoutRef.current || prefersReducedMotion) {
      isFirstLayoutRef.current = false;
      sheetY.set(targetY);
      return;
    }
    const controls = animate(sheetY, targetY, SHEET_SPRING);
    return () => controls.stop();
  }, [isDesktop, snap, metrics, sheetY, prefersReducedMotion]);

  const scrimOpacity = useTransform(
    sheetY,
    [metrics.defaultY, metrics.maxY],
    [0, 0.24],
    { clamp: true },
  );
  // MobileSheetRoot가 y만큼 아래로 이동해 있으므로, 하단 플로팅 오버레이를 -y만큼 올려 뷰포트 하단에 고정한다.
  const floatingBottomShiftY = useTransform(sheetY, (value) => -value);

  const settleToSnap = useCallback(
    (nextSnap: MapSheetSnap) => {
      const targetY = getSnapOffsetY(nextSnap, metricsRef.current);
      if (prefersReducedMotion) {
        sheetY.set(targetY);
      } else {
        animate(sheetY, targetY, SHEET_SPRING);
      }
      if (nextSnap !== snapRef.current) {
        onSnapChangeRef.current(nextSnap);
      }
    },
    [prefersReducedMotion, sheetY],
  );

  const suppressTapRef = useRef(false);

  // 모바일 터치 제스처 & 내부 스크롤 중재
  useEffect(() => {
    if (isDesktop) return;
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    let activeTouchId: number | null = null;
    let startX = 0;
    let startY = 0;
    let dragOriginY = 0;
    let startSheetY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocityY = 0;
    let mode: GestureMode = "undecided";
    let startedInHandle = false;
    let startedInHorizontal = false;
    let startedInScroll = false;
    let activeSnapAtStart: MapSheetSnap = snapRef.current;

    const reset = () => {
      activeTouchId = null;
      mode = "undecided";
      startedInHandle = false;
      startedInHorizontal = false;
      startedInScroll = false;
      velocityY = 0;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-sheet-no-drag]")) return;
      if (target.closest("input, textarea, select")) return;

      const touch = e.touches[0];
      activeTouchId = touch.identifier;
      startX = touch.clientX;
      startY = touch.clientY;
      dragOriginY = touch.clientY;
      startSheetY = sheetY.get();
      lastY = touch.clientY;
      lastTime = performance.now();
      velocityY = 0;
      activeSnapAtStart = snapRef.current;
      startedInHandle = Boolean(target.closest("[data-sheet-drag-handle]"));
      startedInHorizontal = Boolean(target.closest("[data-horizontal-scroll]"));
      startedInScroll = Boolean(internalScrollRef.current?.contains(target));
      mode = "undecided";
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      const touch = Array.from(e.touches).find((t) => t.identifier === activeTouchId);
      if (!touch) return;

      const now = performance.now();
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (mode === "undecided") {
        if (Math.hypot(dx, dy) < DRAG_ACTIVATION_PX) {
          return;
        }

        if (startedInHorizontal && Math.abs(dx) > Math.abs(dy)) {
          mode = "horizontal";
          return;
        }

        if (startedInHandle || activeSnapAtStart === "min") {
          mode = "drag";
          dragOriginY = touch.clientY;
          startSheetY = sheetY.get();
          suppressTapRef.current = true;
        } else if (startedInScroll) {
          if (Math.abs(dx) > Math.abs(dy)) {
            mode = "horizontal";
            return;
          }
          const scrollEl = internalScrollRef.current;
          const scrollTop = scrollEl?.scrollTop ?? 0;
          // 위로 스와이프(dy < 0)는 항상 본문 스크롤 우선, 아래로 당길 때만 scrollTop === 0에서 시트 하강
          if (dy > 0 && scrollTop <= 1) {
            mode = "drag";
            dragOriginY = touch.clientY;
            startSheetY = sheetY.get();
          } else {
            mode = "scroll";
            return;
          }
        } else {
          mode = Math.abs(dy) >= Math.abs(dx) ? "drag" : "horizontal";
          if (mode === "drag") {
            dragOriginY = touch.clientY;
            startSheetY = sheetY.get();
          }
        }
      }

      if (mode !== "drag") {
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const dt = now - lastTime;
      if (dt > 0) {
        const instantVelocity = (touch.clientY - lastY) / dt;
        velocityY = velocityY * 0.4 + instantVelocity * 0.6;
        lastY = touch.clientY;
        lastTime = now;
      }

      const currentMetrics = metricsRef.current;
      const rawY = startSheetY + (touch.clientY - dragOriginY);
      sheetY.set(applySheetRubberBand(rawY, currentMetrics.maxY, currentMetrics.minY));
    };

    const handleTouchEnd = () => {
      if (activeTouchId === null) return;
      if (mode === "drag") {
        const nextSnap = resolveTargetSnap({
          currentY: sheetY.get(),
          velocityY,
          metrics: metricsRef.current,
          startSnap: activeSnapAtStart,
        });
        settleToSnap(nextSnap);
        window.setTimeout(() => {
          suppressTapRef.current = false;
        }, 50);
      }
      reset();
    };

    sheetEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    sheetEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    sheetEl.addEventListener("touchend", handleTouchEnd, { passive: true });
    sheetEl.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      sheetEl.removeEventListener("touchstart", handleTouchStart);
      sheetEl.removeEventListener("touchmove", handleTouchMove);
      sheetEl.removeEventListener("touchend", handleTouchEnd);
      sheetEl.removeEventListener("touchcancel", handleTouchEnd);
    };
  }, [isDesktop, sheetY, settleToSnap]);

  // 데스크톱 브라우저에서 모바일 폭으로 확인 시 핸들 마우스 드래그 지원
  const mouseDragRef = useRef({
    active: false,
    moved: false,
    pointerId: -1,
    startY: 0,
    startSheetY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    startSnap: snap,
  });

  const handleMouseHandlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isDesktop || e.pointerType !== "mouse" || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;

    mouseDragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startY: e.clientY,
      startSheetY: sheetY.get(),
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      startSnap: snapRef.current,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMouseHandlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = mouseDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dy = e.clientY - state.startY;
    if (!state.moved && Math.abs(dy) < DRAG_ACTIVATION_PX) return;
    state.moved = true;
    suppressTapRef.current = true;

    const now = performance.now();
    const dt = now - state.lastTime;
    if (dt > 0) {
      const instantVelocity = (e.clientY - state.lastY) / dt;
      state.velocityY = state.velocityY * 0.4 + instantVelocity * 0.6;
      state.lastY = e.clientY;
      state.lastTime = now;
    }

    const currentMetrics = metricsRef.current;
    sheetY.set(
      applySheetRubberBand(state.startSheetY + dy, currentMetrics.maxY, currentMetrics.minY),
    );
  };

  const handleMouseHandlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = mouseDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (state.moved) {
      const nextSnap = resolveTargetSnap({
        currentY: sheetY.get(),
        velocityY: state.velocityY,
        metrics: metricsRef.current,
        startSnap: state.startSnap,
      });
      settleToSnap(nextSnap);
      window.setTimeout(() => {
        suppressTapRef.current = false;
      }, 50);
    }
  };

  const handleHandleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (suppressTapRef.current) {
      suppressTapRef.current = false;
      return;
    }
    settleToSnap(getNextTapSnap(snapRef.current));
  };

  const handleHandleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      settleToSnap(snapRef.current === "min" ? "default" : "max");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      settleToSnap(snapRef.current === "max" ? "default" : "min");
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      settleToSnap(getNextTapSnap(snapRef.current));
    }
  };

  if (isDesktop) {
    return (
      <DesktopSheetHost $width={desktopWidth} $collapsed={desktopCollapsed}>
        <DesktopCardSurface>
          {floatingTopOverlay && <TopOverlaySlot>{floatingTopOverlay}</TopOverlaySlot>}
          {desktopHeaderContent && <DesktopHeaderSlot>{desktopHeaderContent}</DesktopHeaderSlot>}
          <ScrollBody
            ref={setCombinedScrollRef}
            $bottomPaddingPx={bodyBottomPaddingPx}
            $isDesktop
            onScroll={(e) => onBodyScroll?.(e.currentTarget.scrollTop)}
          >
            {children}
          </ScrollBody>
          {floatingBottomOverlay && (
            <BottomOverlaySlot $isDesktop>{floatingBottomOverlay}</BottomOverlaySlot>
          )}
        </DesktopCardSurface>

        {onToggleDesktopCollapse && (
          <CollapseTab
            type="button"
            onClick={onToggleDesktopCollapse}
            aria-expanded={!desktopCollapsed}
            aria-label={desktopCollapsed ? "장소 목록 펼치기" : "장소 목록 접기"}
          >
            {desktopCollapsed ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <ChevronLeft size={16} aria-hidden="true" />
            )}
          </CollapseTab>
        )}
      </DesktopSheetHost>
    );
  }

  const isPeek = snap === "min";
  const currentSnapY = getSnapOffsetY(snap, metrics);
  const mobileBottomPadding = currentSnapY + bodyBottomPaddingPx;

  return (
    <>
      <BackdropScrim
        style={{
          opacity: scrimOpacity,
          pointerEvents: snap === "max" ? "auto" : "none",
        }}
        onClick={() => settleToSnap("default")}
        aria-hidden="true"
      />

      <MobileSheetRoot
        ref={sheetRef}
        style={{
          height: metrics.sheetHeight,
          y: sheetY,
        }}
        data-sheet-snap={snap}
      >
        {isPeek ? (
          <PeekHandleZone
            data-sheet-drag-handle=""
            role="button"
            tabIndex={0}
            aria-label="장소 목록 펼치기"
            onPointerDown={handleMouseHandlePointerDown}
            onPointerMove={handleMouseHandlePointerMove}
            onPointerUp={handleMouseHandlePointerUp}
            onPointerCancel={handleMouseHandlePointerUp}
            onClick={handleHandleClick}
            onKeyDown={handleHandleKeyDown}
          >
            <HandleBar />
            {peekContent}
          </PeekHandleZone>
        ) : fullBleedTop ? (
          <OverlayHandleZone
            data-sheet-drag-handle=""
            role="button"
            tabIndex={0}
            aria-label={snap === "max" ? "시트 높이 줄이기" : "시트 최대 확장"}
            onPointerDown={handleMouseHandlePointerDown}
            onPointerMove={handleMouseHandlePointerMove}
            onPointerUp={handleMouseHandlePointerUp}
            onPointerCancel={handleMouseHandlePointerUp}
            onClick={handleHandleClick}
            onKeyDown={handleHandleKeyDown}
          >
            <OverlayHandleBar />
          </OverlayHandleZone>
        ) : (
          <DragHeader
            data-sheet-drag-handle=""
            role="button"
            tabIndex={0}
            aria-label={snap === "max" ? "시트 높이 줄이기" : "시트 최대 확장"}
            onPointerDown={handleMouseHandlePointerDown}
            onPointerMove={handleMouseHandlePointerMove}
            onPointerUp={handleMouseHandlePointerUp}
            onPointerCancel={handleMouseHandlePointerUp}
            onClick={handleHandleClick}
            onKeyDown={handleHandleKeyDown}
          >
            <HandleBar />
            {mobileHeaderContent}
          </DragHeader>
        )}

        {!isPeek && floatingTopOverlay && (
          <TopOverlaySlot>{floatingTopOverlay}</TopOverlaySlot>
        )}

        <MobileBodyHost $hidden={isPeek}>
          <ScrollBody
            ref={setCombinedScrollRef}
            $bottomPaddingPx={mobileBottomPadding}
            $isDesktop={false}
            onScroll={(e) => onBodyScroll?.(e.currentTarget.scrollTop)}
          >
            {children}
          </ScrollBody>
        </MobileBodyHost>

        {!isPeek && floatingBottomOverlay && (
          <MobileBottomOverlaySlot style={{ y: floatingBottomShiftY }}>
            {floatingBottomOverlay}
          </MobileBottomOverlaySlot>
        )}
      </MobileSheetRoot>
    </>
  );
};

export default MapSheetShell;

const DesktopSheetHost = styled.aside<{ $width: string; $collapsed: boolean }>`
  position: absolute;
  top: calc(var(--header-height, 76px) - 10px);
  left: 16px;
  bottom: 16px;
  width: ${({ $width }) => $width};
  max-width: calc(100vw - 64px);
  z-index: 35;
  transform: ${({ $collapsed }) =>
    $collapsed ? "translateX(calc(-100% - 16px))" : "translateX(0)"};
  transition: transform 280ms cubic-bezier(0.23, 1, 0.32, 1);

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const DesktopCardSurface = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 20px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 8px 32px rgba(25, 31, 40, 0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const CollapseTab = styled.button`
  position: absolute;
  top: 50%;
  left: 100%;
  transform: translateY(-50%);
  width: 24px;
  height: 56px;
  padding: 0;
  border: 1px solid var(--border-default);
  border-left: none;
  border-radius: 0 12px 12px 0;
  background: var(--bg-base);
  color: var(--text-secondary);
  box-shadow: 4px 0 12px rgba(25, 31, 40, 0.08);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 150ms ease-out, color 150ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
      color: var(--text-primary);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const DesktopHeaderSlot = styled.div`
  flex-shrink: 0;
  position: relative;
  z-index: 4;
`;

const BackdropScrim = styled(motion.div)`
  position: fixed;
  inset: 0;
  z-index: 48;
  background: #191f28;
`;

const MobileSheetRoot = styled(motion.section)`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 50;
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  background: var(--bg-base);
  box-shadow: 0 -6px 24px rgba(25, 31, 40, 0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  will-change: transform;
  outline: none;
`;

const PeekHandleZone = styled.div`
  flex-shrink: 0;
  padding: 10px 20px calc(12px + ${SAFE_AREA.BOTTOM});
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: grab;
  touch-action: none;
  outline: none;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const DragHeader = styled.div`
  flex-shrink: 0;
  min-height: 44px;
  padding: 10px 20px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: grab;
  touch-action: none;
  outline: none;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const OverlayHandleZone = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 36px;
  z-index: 5;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 10px;
  cursor: grab;
  touch-action: none;
  outline: none;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const HandleBar = styled.div`
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: var(--gray-300);
  flex-shrink: 0;
`;

const OverlayHandleBar = styled.div`
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 1px 4px rgba(25, 31, 40, 0.35);
  flex-shrink: 0;
`;

const MobileBodyHost = styled.div<{ $hidden: boolean }>`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  visibility: ${({ $hidden }) => ($hidden ? "hidden" : "visible")};
  pointer-events: ${({ $hidden }) => ($hidden ? "none" : "auto")};
`;

const ScrollBody = styled.div<{ $bottomPaddingPx: number; $isDesktop: boolean }>`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-bottom: ${({ $bottomPaddingPx, $isDesktop }) =>
    $isDesktop
      ? `${Math.max(16, $bottomPaddingPx)}px`
      : `calc(${Math.max(16, $bottomPaddingPx)}px + ${SAFE_AREA.BOTTOM})`};
  box-sizing: border-box;
`;

const TopOverlaySlot = styled.div`
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 6;
  pointer-events: none;

  & > * {
    pointer-events: auto;
  }
`;

const BottomOverlaySlot = styled.div<{ $isDesktop: boolean }>`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  pointer-events: none;

  & > * {
    pointer-events: auto;
  }
`;

const MobileBottomOverlaySlot = styled(motion.div)`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  pointer-events: none;
  will-change: transform;

  & > * {
    pointer-events: auto;
  }
`;
