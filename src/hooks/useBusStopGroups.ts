import { useMemo } from "react";
import { useDynamicBusRoutes } from "@/hooks/useDynamicBusRoutes";
import { getBusTabDisplayLabel } from "@/components/mobile/bus/data/busTabLabels";
import type { BusData } from "@/types/bus";

export interface BusStopGroupStop {
  id: string;
  /** 정류장 이름(관리자 별칭). */
  stopName: string;
  bstopId: string;
  /** 이 정류장에 서는 노선만. 도착 정보는 정류장마다 따로 가져와야 맞는다. */
  busList: BusData[];
}

export interface BusStopGroup {
  key: string;
  /** 관리자 탭 이름. URL category 값으로 쓴다. */
  tabLabel: string;
  /** 화면에 보일 이름("인입런" → "인천대입구역"). */
  displayLabel: string;
  /** 탭의 첫 정류장 이름. */
  sectionLabel: string;
  bstopId: string;
  /** 탭 안 모든 정류장의 노선(중복 제거). 도착 정보는 첫 정류장 기준이라 위젯 요약용이다. */
  busList: BusData[];
  /** 탭 안 정류장들. 허브 카드는 정류장별로 묶어 각자 도착 정보를 가져온다. */
  stops: BusStopGroupStop[];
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
        stops: tabStops.map((stop) => ({
          id: stop.id,
          stopName: stop.stopName,
          bstopId: stop.bstopId ?? "",
          busList: stop.buses,
        })),
      };
    });
  }, [direction, tabs, stops]);

  return { groups, isLoading };
}
