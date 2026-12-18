import { describe, expect, it } from "vitest";
import { isOnSongdoCampus } from "../campusArea";

describe("isOnSongdoCampus", () => {
  it.each([
    ["캠퍼스 중심", 37.37469, 126.6327],
    ["복지회관", 37.37172123, 126.6319453],
    ["서쪽 끝 건물", 37.374520860124846, 126.62912947432747],
    ["동쪽 끝 건물", 37.37519558100987, 126.63604418331869],
    ["북쪽 끝 건물", 37.378099391695, 126.63249055733908],
  ])("%s는 캠퍼스 안", (_, lat, lng) => {
    expect(isOnSongdoCampus(lat, lng)).toBe(true);
  });

  it.each([
    ["인천대입구역", 37.3863, 126.6393],
    ["송도 센트럴파크", 37.3925, 126.6390],
    ["서울역", 37.5547, 126.9707],
    ["캠퍼스 남동쪽 바깥", 37.3695, 126.6385],
  ])("%s는 캠퍼스 밖", (_, lat, lng) => {
    expect(isOnSongdoCampus(lat, lng)).toBe(false);
  });
});
