import { useCallback, useEffect, useRef } from "react";
import { useBlocker, useLocation, useNavigate } from "react-router-dom";
import { backHandler } from "@/utils/backHandler";

/**
 * 시간 맞추기 안에서 되돌아갈 화면들(마지막이 바로 앞 화면).
 * 화면끼리 replace로 이어져 히스토리에 앞 화면이 남지 않을 때만 싣는다. 비어 있으면
 * 히스토리(앱에서는 아래 깔린 웹뷰)가 앞 화면을 갖고 있으므로 기본 뒤로가기를 쓴다.
 */
export const pollBackState = (trail: string[]) => ({ pollBack: trail });

export const readPollBackTrail = (state: unknown): string[] => {
  const trail = (state as { pollBack?: unknown } | null)?.pollBack;
  return Array.isArray(trail)
    ? trail.filter((path): path is string => typeof path === "string")
    : [];
};

/** 앱의 시스템 뒤로가기를 화면이 처리한다. onBack이 없으면 기본 동작에 맡긴다. */
export const useSystemBack = (onBack: (() => void) | undefined) => {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  const enabled = onBack !== undefined;
  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      if (!onBackRef.current) return false;
      onBackRef.current();
      return true;
    };
    backHandler.pushHandler(handler);
    return () => backHandler.popHandler(handler);
  }, [enabled]);
};

/**
 * 브라우저 뒤로가기도 화면이 처리한다. 라우터 블로커는 한 번에 하나만 걸 수 있어
 * useLeaveConfirm을 쓰는 화면(일정 입력)에서는 쓰지 않는다.
 */
export const useBrowserBack = (onBack: (() => void) | undefined) => {
  const enabled = onBack !== undefined;
  const blocker = useBlocker(
    useCallback(
      ({
        currentLocation,
        nextLocation,
        historyAction,
      }: {
        currentLocation: { pathname: string };
        nextLocation: { pathname: string };
        historyAction: string;
      }) =>
        enabled &&
        historyAction === "POP" &&
        currentLocation.pathname !== nextLocation.pathname,
      [enabled],
    ),
  );

  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    blocker.reset();
    onBackRef.current?.();
  }, [blocker]);
};

/** 지나온 시간 맞추기 화면으로 되돌아가는 함수. 기록이 없으면 undefined. */
export const usePollTrailBack = () => {
  const navigate = useNavigate();
  const trail = readPollBackTrail(useLocation().state);
  const target = trail[trail.length - 1];
  const onBack = target
    ? () =>
        navigate(target, {
          replace: true,
          state: pollBackState(trail.slice(0, -1)),
        })
    : undefined;
  return { trail, onBack };
};
