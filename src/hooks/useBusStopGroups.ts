import { useMemo } from "react";
import { useDynamicBusRoutes } from "@/hooks/useDynamicBusRoutes";
import { getBusTabDisplayLabel } from "@/components/mobile/bus/data/busTabLabels";
import type { BusData } from "@/types/bus";

export interface BusStopGroup {
  key: string;
  /** 관리자 탭 이름. URL category 값으로 쓴다. */
  tabLabel: string;
  /** 화면에 보일 이름("인입런" → "인천대입구역"). */
  displayLabel: string;
  /** 탭의 첫 정류장 이름. */
  sectionLabel: string;
  bstopId: string;
  busList: BusData[];
}

/**
 * 방향(등교/하교)의 노선 탭을 "탭 하나 = 정류장 카드 하나"로 묶는다.
 * 탭에 정류장이 여럿이면 첫 정류장의 도착 정보를 쓰고, 노선은 중복 없이 모은다.
 * 인입런 허브·홈 버스 위젯·Daily Brief가 같이 쓴다.
 */
export function useBusStopGroups(direction: string | null) {
  const { tabs, stops, isLoading } = useDynamicBusRoutes(direction);

  const groups = useMemo<BusStopGroup[]>(() => {
    if (!tabs.length || !stops.length) {
      return [];
    }

    return tabs.map((tab) => {
      const tabStops = stops.filter((stop) => tab.stopIds.includes(stop.id));
      const firstStop = tabStops[0];
      const uniqueBuses = Array.from(
        new Map(
          tabStops.flatMap((stop) => stop.buses).map((bus) => [bus.routeId || bus.id, bus]),
        ).values(),
      );

      return {
        key: `${direction}-${tab.label}`,
        tabLabel: tab.label,
        displayLabel: getBusTabDisplayLabel(tab.label),
        sectionLabel: firstStop?.stopName || tab.label,
        bstopId: firstStop?.bstopId || "",
        busList: uniqueBuses,
      };
    });
  }, [direction, tabs, stops]);

  return { groups, isLoading };
}
