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
) {
  const pathname = isSwitchableBusInfoType(type)
    ? ROUTES.BUS.INFO_MAP
    : ROUTES.BUS.INFO;
  const searchParams = new URLSearchParams();

  if (type) searchParams.set("type", type);
  if (category) searchParams.set("category", category);

  const search = searchParams.toString();
  return search ? `${pathname}?${search}` : pathname;
}
