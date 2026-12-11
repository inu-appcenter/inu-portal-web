import type { BusData } from "@/types/bus";

/** "인천대학교공과대학" → "공과대학". 인천대입구역·인천대교는 그대로 둔다. */
export function cleanRouteStopName(name: string): string {
  if (!name) return "";
  return name
    .replace(/인천대학교/g, "")
    .replace(/^인천대(?!(?:입구|교))/g, "")
    .trim();
}

/** 이 버스가 어디까지 가는지: 노선의 마지막 정류장. "공과대학행"처럼 붙여 쓴다. */
export function getBusDestination(bus: BusData) {
  const route = (bus.route || []).filter(Boolean);
  if (route.length < 2) return "";
  return cleanRouteStopName(route[route.length - 1]);
}

/**
 * 지금 정류장과 종점 사이에 거치는 곳. 관리자 안내(routeNotice)가 있으면 그것을 쓴다.
 * 정류장 이름은 제목에, 종점은 "OO행"에 이미 있으니 둘 다 뺀다.
 */
export function getBusViaText(bus: BusData) {
  if (bus.routeNotice) {
    return bus.routeNotice.replace(/->/g, "→").replace(/\.\.\./g, "…");
  }

  const via = (bus.route || [])
    .filter(Boolean)
    .slice(1, -1)
    .map(cleanRouteStopName)
    .filter(Boolean);

  if (via.length === 0) return "";
  if (via.length <= 2) return `${via.join(" → ")} 경유`;
  return `${via[0]} → … → ${via[via.length - 1]} 경유`;
}

/**
 * 정류장 고르기·묶음 이름. 탭 이름이 이미 위에 있으니 정류장 이름 앞의 같은 말은 뗀다
 * ("인천대입구역.롯데몰" → "롯데몰"). 떼고 남는 게 없으면 원래 이름을 쓴다.
 */
export function getStopShortLabel(stopName: string, tabLabel: string) {
  if (!tabLabel || !stopName.startsWith(tabLabel)) return stopName;
  const rest = stopName.slice(tabLabel.length).replace(/^[\s.·/-]+/, "");
  return rest || stopName;
}
