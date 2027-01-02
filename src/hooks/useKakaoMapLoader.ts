import { useCallback, useEffect, useState } from "react";

const KAKAO_MAP_SCRIPT_ID = "kakao-map-script";
const APP_KEY = "2c47e11928ed2d4c2829fa7dfabb59f8";

export function useKakaoMapLoader() {
  const [loading, setLoading] = useState<boolean>(
    () => typeof window !== "undefined" && !window.kakao?.maps,
  );
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    const existingScript = document.getElementById(KAKAO_MAP_SCRIPT_ID);
    if (existingScript) {
      existingScript.remove();
    }
    setError(false);
    setLoading(true);
    setAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (window.kakao?.maps) {
      window.kakao.maps.load(() => {
        setError(false);
        setLoading(false);
      });
      return;
    }

    let script = document.getElementById(KAKAO_MAP_SCRIPT_ID) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement("script");
      script.id = KAKAO_MAP_SCRIPT_ID;
      script.type = "text/javascript";
      script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${APP_KEY}&libraries=services,clusterer,drawing&autoload=false`;
      script.async = true;
      document.head.appendChild(script);
    }

    const onLoad = () => {
      if (window.kakao?.maps) {
        window.kakao.maps.load(() => {
          setError(false);
          setLoading(false);
        });
      } else {
        setError(true);
        setLoading(false);
      }
    };

    const onError = () => {
      setError(true);
      setLoading(false);
    };

    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);

    return () => {
      script?.removeEventListener("load", onLoad);
      script?.removeEventListener("error", onError);
    };
  }, [attempt]);

  return { loading, error, retry };
}
