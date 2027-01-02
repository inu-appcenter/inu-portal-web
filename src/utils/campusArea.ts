/**
 * 인천대 송도캠퍼스 영역. 캠퍼스 지도 건물 좌표의 외곽선을 약 150m 넓혀 잡았다.
 * 정문·공과대학 버스 정류장과 운동장까지 들어간다. [위도, 경도] 순서.
 */
export const SONGDO_CAMPUS_POLYGON: ReadonlyArray<readonly [number, number]> = [
  [37.37444, 126.62744],
  [37.37272, 126.62801],
  [37.37121, 126.63061],
  [37.37037, 126.63289],
  [37.373, 126.63623],
  [37.37545, 126.63771],
  [37.37664, 126.63735],
  [37.37734, 126.63694],
  [37.37878, 126.63451],
  [37.37945, 126.63241],
  [37.37537, 126.62801],
];

/** 좌표가 다각형 안에 있는지(ray casting). 캠퍼스 크기에선 평면으로 봐도 된다. */
export function isInsidePolygon(
  latitude: number,
  longitude: number,
  polygon: ReadonlyArray<readonly [number, number]>,
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lngI] = polygon[i];
    const [latJ, lngJ] = polygon[j];
    const crosses =
      latI > latitude !== latJ > latitude &&
      longitude < ((lngJ - lngI) * (latitude - latI)) / (latJ - latI) + lngI;
    if (crosses) {
      inside = !inside;
    }
  }
  return inside;
}

export function isOnSongdoCampus(latitude: number, longitude: number) {
  return isInsidePolygon(latitude, longitude, SONGDO_CAMPUS_POLYGON);
}
