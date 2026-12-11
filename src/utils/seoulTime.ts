const SEOUL_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const WEEKDAYS = new Set(["Mon", "Tue", "Wed", "Thu", "Fri"]);

/** 기기 시간대와 무관하게 한국 시각 기준 요일·분(0시부터)을 구한다. */
export function getSeoulClock(date: Date) {
  const parts = SEOUL_TIME_FORMATTER.formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  // hour12:false 에서 자정이 "24"로 나오는 브라우저가 있어 24로 나눈 나머지를 쓴다.
  const hour = Number(parts.find((part) => part.type === "hour")?.value) % 24;
  const minute = Number(parts.find((part) => part.type === "minute")?.value);

  return {
    isWeekday: WEEKDAYS.has(weekday),
    minutes: hour * 60 + minute,
  };
}

/** "08:30" → 510 */
export function toMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}
