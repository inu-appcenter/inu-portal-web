import type { LocationResultPayload } from "../../packages/intip-bridge/src/messages";
import { whenCapabilities } from "./bridgeCapabilities";
import { bridgeChannel } from "./bridgeChannel";
import { mixpanelTrack } from "./mixpanel";

/**
 * 앱이 이미 허용받은 위치 권한으로 현재 위치를 읽는다. 권한을 새로 묻지 않는다.
 *
 * iOS 웹뷰에서 `navigator.geolocation`을 쓰면 앱 권한과 별개로 확인창이 또 뜨므로,
 * 사용자가 직접 요청하지 않은 위치 조회에는 이 함수를 쓴다. 브라우저, 구버전 앱,
 * 권한 없음, 조회 실패는 모두 null이다.
 */
export async function getNativeLocation(): Promise<
  LocationResultPayload["coords"]
> {
  if (!bridgeChannel) return null;
  if (!(await whenCapabilities()).has("getLocation")) return null;
  const startedAt = Date.now();
  try {
    const reply = await bridgeChannel.request("getLocation");
    if (reply.event === "locationResult" && reply.value.coords) {
      return reply.value.coords;
    }
    mixpanelTrack.nativeUtilFailed("위치 조회 실패", {
      bridgeAction: "getLocation",
      stage: "브릿지_호출",
      errorCode: "NO_COORDS",
      durationMs: Date.now() - startedAt,
      isBridgeAvailable: true,
    });
    return null;
  } catch (err) {
    mixpanelTrack.nativeUtilFailed("위치 조회 예외", {
      bridgeAction: "getLocation",
      stage: "타임아웃",
      errorMessage: err,
      durationMs: Date.now() - startedAt,
      isBridgeAvailable: true,
    });
    return null;
  }
}
