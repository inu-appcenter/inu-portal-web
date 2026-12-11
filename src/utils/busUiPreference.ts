import { ROUTES } from "@/constants/routes";

export type SwitchableBusInfoType = "go-school" | "go-home";

export function isSwitchableBusInfoType(
  type: string | null,
): type is SwitchableBusInfoType {
  return type === "go-school" || type === "go-home";
}

/**
 * 인입런 화면 주소. 등교·하교는 노선 지도 화면(구버전 목록은 제거됨), 셔틀은 셔틀 화면으로 간다.
 */
export function getPreferredBusUiRoute(
  type: string | null,
  category?: string | null,
  /** 노선 지도에서 바로 펼쳐 둘 버스(BusData.id). 그 버스가 서는 정류장이 열린다. */
  busId?: number | null,
) {
  const pathname = isSwitchableBusInfoType(type)
    ? ROUTES.BUS.INFO_MAP
    : ROUTES.BUS.INFO;
  const searchParams = new URLSearchParams();

  if (type) searchParams.set("type", type);
  if (category) searchParams.set("category", category);
  if (busId != null && isSwitchableBusInfoType(type)) {
    searchParams.set("bus", String(busId));
  }

  const search = searchParams.toString();
  return search ? `${pathname}?${search}` : pathname;
}
