import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import styled from "styled-components";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DRAG_THRESHOLD_PX = 5;
const LEFT_FADE_PX = 28;
const RIGHT_FADE_PX = 36;

interface HorizontalScrollStripProps {
  children: ReactNode;
  ariaLabel?: string;
  role?: string;
  stepPx?: number;
  className?: string;
  gap?: number;
  /** 콘텐츠 길이가 바뀔 수 있는 키(선택). 변경 시 스크롤 화살표/페이드 상태를 재계산한다. */
  refreshKey?: string | number;
}

function buildMaskImage(canLeft: boolean, canRight: boolean): string {
  if (canLeft && canRight) {
    return `linear-gradient(to right, transparent 0, #000 ${LEFT_FADE_PX}px, #000 calc(100% - ${RIGHT_FADE_PX}px), transparent 100%)`;
  }
  if (!canLeft && canRight) {
    return `linear-gradient(to right, #000 0, #000 calc(100% - ${RIGHT_FADE_PX}px), transparent 100%)`;
  }
  if (canLeft && !canRight) {
    return `linear-gradient(to right, transparent 0, #000 ${LEFT_FADE_PX}px, #000 100%)`;
  }
  return "none";
}

/**
 * PC·모바일 공용 가로 스크롤 칩/탭 트랙.
 * - 터치 기기: 네이티브 관성 가로 스크롤
 * - PC 마우스: 포인터 드래그 스크롤(5px 이상 이동 시 합성 클릭 억제) + 좌우 플로팅 화살표
 * - 양측 끝부분: 배경색에 의존하지 않는 투명 CSS mask-image 그라디언트 페이드
 */
const HorizontalScrollStrip = ({
  children,
  ariaLabel,
  role,
  stepPx = 160,
  className,
  gap = 6,
  refreshKey,
}: HorizontalScrollStripProps) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    dragging: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
  });
  const suppressClickRef = useRef(false);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(maxScroll - el.scrollLeft > 1);
  }, []);

  useLayoutEffect(() => {
    updateScrollState();
  }, [updateScrollState, refreshKey]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const handleScroll = () => updateScrollState();
    el.addEventListener("scroll", handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => updateScrollState());
      resizeObserver.observe(el);
    }

    const rafId = window.requestAnimationFrame(updateScrollState);
    window.addEventListener("resize", updateScrollState);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", updateScrollState);
      resizeObserver?.disconnect();
    };
  }, [updateScrollState]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    // 스크롤할 여유가 없으면 드래그 추적을 시작하지 않는다.
    if (el.scrollWidth <= el.clientWidth + 1) return;

    dragStateRef.current = {
      active: true,
      dragging: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
    };
    suppressClickRef.current = false;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    const el = trackRef.current;
    if (!el) return;

    const dx = e.clientX - state.startX;
    if (!state.dragging) {
      if (Math.abs(dx) <= DRAG_THRESHOLD_PX) return;
      state.dragging = true;
      setIsDragging(true);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // 일부 브라우저에서 캡처 실패 시에도 드래그 계산은 계속 진행
      }
    }

    el.scrollLeft = state.startScrollLeft - dx;
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const el = trackRef.current;
    const wasDragging = state.dragging;
    state.active = false;
    state.dragging = false;
    state.pointerId = -1;

    if (wasDragging) {
      setIsDragging(false);
      suppressClickRef.current = true;
      if (el && el.hasPointerCapture(e.pointerId)) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // 이미 해제된 포인터 캡처 무시
        }
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClickRef.current = false;
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * stepPx,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

  const maskValue = buildMaskImage(canScrollLeft, canScrollRight);

  return (
    <StripWrapper className={className} data-horizontal-scroll="">
      <ScrollTrack
        ref={trackRef}
        role={role}
        aria-label={ariaLabel}
        $gap={gap}
        $maskImage={maskValue}
        $isDragging={isDragging}
        $hasOverflow={canScrollLeft || canScrollRight}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onClickCapture={handleClickCapture}
      >
        {children}
      </ScrollTrack>

      {canScrollLeft && (
        <ArrowButton
          type="button"
          $side="left"
          aria-label="이전 항목 보기"
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </ArrowButton>
      )}

      {canScrollRight && (
        <ArrowButton
          type="button"
          $side="right"
          aria-label="다음 항목 보기"
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </ArrowButton>
      )}
    </StripWrapper>
  );
};

export default HorizontalScrollStrip;

const StripWrapper = styled.div`
  display: block;
  position: relative;
  width: 100%;
  min-width: 0;
  flex: 1;
`;

const ScrollTrack = styled.div<{
  $gap: number;
  $maskImage: string;
  $isDragging: boolean;
  $hasOverflow: boolean;
}>`
  display: flex;
  align-items: center;
  gap: ${({ $gap }) => `${$gap}px`};
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  /* 칩 그림자가 스크롤 경계에 잘리지 않도록 대칭 여유 패딩을 두고 음수 마진으로 레이아웃 좌표를 상쇄한다. */
  padding: 10px 8px;
  margin: -10px -8px;
  mask-image: ${({ $maskImage }) => $maskImage};
  -webkit-mask-image: ${({ $maskImage }) => $maskImage};
  cursor: ${({ $hasOverflow, $isDragging }) =>
    $isDragging ? "grabbing" : $hasOverflow ? "grab" : "default"};
  user-select: ${({ $isDragging }) => ($isDragging ? "none" : "auto")};

  &::-webkit-scrollbar {
    display: none;
  }

  & > * {
    flex-shrink: 0;
  }
`;

const ArrowButton = styled.button<{ $side: "left" | "right" }>`
  display: none;
  position: absolute;
  top: 50%;
  ${({ $side }) => ($side === "left" ? "left: 0;" : "right: 0;")}
  transform: translateY(-50%);
  z-index: 2;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  box-shadow: 0 2px 8px rgba(25, 31, 40, 0.14);
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 140ms ease-out, transform 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    display: inline-flex;

    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:active {
    transform: translateY(-50%) scale(0.94);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
