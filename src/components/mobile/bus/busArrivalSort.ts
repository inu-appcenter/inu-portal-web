import type { BusData } from "@/types/bus";
import { isMissingArrivalTime } from "@/components/mobile/bus/busArrivalDisplay";

/**
 * 도착 순서 우선순위. 작을수록 앞에 온다.
 * -1 셔틀(운행 중일 때만 목록에 남으므로 맨 앞), 0 남은 초를 아는 버스,
 * 1 시각 문구만 있는 버스, 2 도착 정보 없음.
 */
function getBusArrivalPriority(bus: BusData) {
  if (bus.number === "셔틀") {
    return { bucket: -1, seconds: 0 };
  }

  const arrivalInfo = bus.arrivalInfo;

  // "도착정보 없음"도 seconds 0으로 내려오므로 먼저 걸러야 맨 앞에 서지 않는다.
  if (!arrivalInfo || isMissingArrivalTime(arrivalInfo.time)) {
    return { bucket: 2, seconds: Number.MAX_SAFE_INTEGER };
  }

  if (typeof arrivalInfo.seconds === "number" && arrivalInfo.seconds >= 0) {
    return { bucket: 0, seconds: arrivalInfo.seconds };
  }

  return { bucket: 1, seconds: Number.MAX_SAFE_INTEGER };
}

/**
 * 빨리 오는 순으로 정렬한다. 순위가 같으면 originalOrder(관리자가 정한 노선 순서)를 따른다.
 * 인입런 허브·홈 버스 위젯·Daily Brief가 같은 순서를 보여 주도록 이 함수를 같이 쓴다.
 */
export function sortBusesByArrival(buses: BusData[], originalOrder: BusData[]) {
  const orderLookup = new Map<number | string, number>(
    originalOrder.map((bus, index) => [bus.routeId ?? bus.id, index]),
  );

  return [...buses].sort((left, right) => {
    const leftPriority = getBusArrivalPriority(left);
    const rightPriority = getBusArrivalPriority(right);

    if (leftPriority.bucket !== rightPriority.bucket) {
      return leftPriority.bucket - rightPriority.bucket;
    }

    if (leftPriority.seconds !== rightPriority.seconds) {
      return leftPriority.seconds - rightPriority.seconds;
    }

    return (
      (orderLookup.get(left.routeId ?? left.id) ?? Number.MAX_SAFE_INTEGER) -
      (orderLookup.get(right.routeId ?? right.id) ?? Number.MAX_SAFE_INTEGER)
    );
  });
}

/**
 * 같은 노선이 탭 안 여러 정류장에 서면(순환46: 롯데몰·1번출구) 요약 위젯에는 한 줄만 보인다.
 * 정렬된 목록에서 노선마다 처음(가장 빨리 오는) 것만 남긴다.
 */
export function uniqueBusesByRoute(sortedBuses: BusData[]) {
  const seen = new Set<string>();
  return sortedBuses.filter((bus) => {
    const key = bus.routeId ?? bus.number;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
