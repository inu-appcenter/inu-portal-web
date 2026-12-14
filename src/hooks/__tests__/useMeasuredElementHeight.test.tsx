import { describe, expect, it, vi, beforeEach } from "vitest";
import type { RefObject } from "react";

let stateIndex = 0;
const states: unknown[] = [];
let pendingLayoutEffect: (() => void | (() => void)) | null = null;
let prevDeps: unknown[] | undefined;

function resetRenderCursor() {
  stateIndex = 0;
}

function flushLayoutEffect() {
  if (pendingLayoutEffect) {
    const effect = pendingLayoutEffect;
    pendingLayoutEffect = null;
    effect();
  }
}

vi.mock("react", () => ({
  useState: <T,>(initial: T) => {
    const idx = stateIndex++;
    if (!(idx in states)) {
      states[idx] = initial;
    }
    const setState = (next: T | ((prev: T) => T)) => {
      const prev = states[idx] as T;
      states[idx] =
        typeof next === "function" ? (next as (p: T) => T)(prev) : next;
    };
    return [states[idx] as T, setState] as const;
  },
  useLayoutEffect: (
    effect: () => void | (() => void),
    deps: unknown[],
  ) => {
    const changed =
      !prevDeps ||
      deps.length !== prevDeps.length ||
      deps.some((d, i) => !Object.is(d, prevDeps![i]));
    if (changed) {
      prevDeps = deps;
      pendingLayoutEffect = effect;
    }
  },
}));

import useMeasuredElementHeight from "../useMeasuredElementHeight";

function ProbeComponent({
  targetRef,
  enabled,
  initialHeight,
  resetKey,
}: {
  targetRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  initialHeight: number;
  resetKey: string;
}) {
  return useMeasuredElementHeight(targetRef, enabled, initialHeight, resetKey);
}

describe("useMeasuredElementHeight", () => {
  beforeEach(() => {
    stateIndex = 0;
    states.length = 0;
    pendingLayoutEffect = null;
    prevDeps = undefined;

    vi.stubGlobal("window", {
      requestAnimationFrame: vi.fn(() => 1),
      cancelAnimationFrame: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("ResizeObserver", undefined);
  });

  it("enabled가 false에서 true로 전환되고 resetKey가 바뀌면 요소 높이를 다시 측정한다", () => {
    const targetRef: RefObject<HTMLElement | null> = { current: null };

    // 1. 헤더가 숨겨진 탭(/mypage)에서 초기 렌더링 (enabled=false, ref.current=null)
    resetRenderCursor();
    const hiddenHeight = ProbeComponent({
      targetRef,
      enabled: false,
      initialHeight: 0,
      resetKey: "/mypage:0",
    });
    flushLayoutEffect();
    expect(hiddenHeight).toBe(0);

    // 2. 다른 탭(/chat/list)으로 이동하며 헤더가 마운트됨 (enabled=true, ref.current 존재)
    targetRef.current = {
      getBoundingClientRect: () => ({ height: 64 }),
    } as HTMLElement;

    resetRenderCursor();
    ProbeComponent({
      targetRef,
      enabled: true,
      initialHeight: 64,
      resetKey: "/chat/list:1",
    });
    flushLayoutEffect();

    resetRenderCursor();
    const visibleHeight = ProbeComponent({
      targetRef,
      enabled: true,
      initialHeight: 64,
      resetKey: "/chat/list:1",
    });
    expect(visibleHeight).toBe(64);
  });
});
