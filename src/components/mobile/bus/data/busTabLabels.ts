/**
 * 노선 탭 이름(관리자 페이지에서 정하는 tabName)을 화면에 보일 이름으로 바꾼다.
 * "인입런"은 서비스 이름이기도 해서 등교 탭 이름으로 쓰면 어느 정류장인지 알 수 없다.
 * URL의 category 값과 서버 데이터는 원래 이름을 그대로 쓰고, 보이는 글자만 바꾼다.
 */
const BUS_TAB_DISPLAY_LABEL: Record<string, string> = {
  인입런: "인천대입구역",
  지정단런: "지식정보단지역",
};

export function getBusTabDisplayLabel(label: string) {
  return BUS_TAB_DISPLAY_LABEL[label] ?? label;
}
