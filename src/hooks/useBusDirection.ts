import { useEffect, useMemo, useState } from "react";
import useUserStore from "@/stores/useUserStore";
import { useTimetableStore } from "@/stores/useTimetableStore";
import { useTimeTables, useTimeTableDetail } from "@/hooks/useTimeTables";

export type BusDirection = "go-school" | "go-home";

/** 시간표가 없을 때 등교/하교를 가르는 기준 시각(시). */
const CLOCK_SPLIT_HOUR = 14;
/** 마지막 수업 시작 몇 분 전부터 하교를 추천할지. */
const GO_HOME_LEAD_MINUTES = 15;

/**
 * 지금 추천할 버스 방향. 로그인했고 오늘 수업이 있으면 마지막 수업 시작 15분 전부터
 * 하교를, 그 전에는 등교를 추천한다. 시간표가 없으면 14시를 기준으로 나눈다.
 * 인입런 허브와 Daily Brief가 같은 값을 쓴다.
 */
export function useRecommendedBusDirection(): BusDirection {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const todayDayOfWeek = (now.getDay() + 6) % 7;
  const currentHour = now.getHours();

  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo?.accessToken);
  const { timetables, selectedSemester } = useTimetableStore();

  useTimeTables(undefined, undefined, {
    enabled: isLoggedIn,
  });

  // 대표 시간표 조회
  const representativeTimetableId = useMemo(() => {
    if (!isLoggedIn) return null;
    const targetSemester =
      selectedSemester ||
      (timetables.find((t) => t.isRepresentative)?.semester ??
        timetables[0]?.semester);
    const inSemester = targetSemester
      ? timetables.filter((t) => t.semester === targetSemester)
      : timetables;
    return (
      inSemester.find((t) => t.isRepresentative)?.id ??
      inSemester[0]?.id ??
      timetables.find((t) => t.isRepresentative)?.id ??
      timetables[0]?.id ??
      null
    );
  }, [isLoggedIn, selectedSemester, timetables]);

  useTimeTableDetail(representativeTimetableId, {
    enabled: isLoggedIn && representativeTimetableId != null,
  });

  const activeTimetable = useMemo(
    () =>
      timetables.find((timetable) => timetable.id === representativeTimetableId),
    [representativeTimetableId, timetables],
  );

  return useMemo<BusDirection>(() => {
    const todayClasses =
      activeTimetable?.events?.filter((cls) => cls.day === todayDayOfWeek) ??
      [];

    if (todayClasses.length > 0) {
      const lastClass = todayClasses.reduce((prev, curr) =>
        curr.endTime > prev.endTime ? curr : prev,
      );
      const lastClassStartMins = Math.round(lastClass.startTime * 60);

      return currentMinutes >= lastClassStartMins - GO_HOME_LEAD_MINUTES
        ? "go-home"
        : "go-school";
    }

    return currentHour < CLOCK_SPLIT_HOUR ? "go-school" : "go-home";
  }, [activeTimetable, todayDayOfWeek, currentMinutes, currentHour]);
}

/**
 * 추천 방향을 기본값으로 두고 사용자가 바꿀 수 있는 방향 상태.
 * 추천이 바뀌면(시간이 지나 하교 시각이 되면) 다시 추천값을 따른다.
 */
export function useBusDirection() {
  const recommended = useRecommendedBusDirection();
  const [direction, setDirection] = useState<BusDirection>(recommended);

  useEffect(() => {
    setDirection(recommended);
  }, [recommended]);

  return { direction, setDirection, recommended };
}
