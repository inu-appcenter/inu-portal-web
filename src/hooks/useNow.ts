import { useEffect, useState } from "react";

/** intervalMs마다 갱신되는 현재 시각. 시간표의 "지난 회차/다음 출발" 표시에 쓴다. */
export function useNow(intervalMs = 30 * 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}
