/**
 * busNotice는 관리자가 "운행시간 | 04:40 ~ 22:30\n배차간격 | 16 ~ 22분"처럼 적는다.
 * 목록 한 줄에 들어가게 짧게 바꾼다.
 */
function parseNoticeLines(busNotice?: string) {
  const fields: Record<string, string> = {};
  const rest: string[] = [];

  (busNotice ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      const match = line.match(/^([^|]+)\|\s*(.+)$/);
      if (match) {
        fields[match[1].trim()] = tightenRange(match[2]);
      } else {
        rest.push(line);
      }
    });

  return { fields, rest };
}

function tightenRange(value: string) {
  return value.replace(/\s*~\s*/g, "~").trim();
}

/** "배차 16~22분". 배차 간격이 없으면 빈 문자열. */
export function getHeadwayText(busNotice?: string) {
  const headway = parseNoticeLines(busNotice).fields["배차간격"];
  return headway ? `배차 ${headway}` : "";
}

/**
 * 펼친 버스 아래 한 줄: "04:40~22:30 운행 · 배차 16~22분".
 * 형식에 맞지 않는 나머지 줄은 extra로 따로 돌려준다.
 */
export function getServiceSummary(
  busNotice?: string,
  { omitHeadway = false }: { omitHeadway?: boolean } = {},
) {
  const { fields, rest } = parseNoticeLines(busNotice);
  const parts: string[] = [];
  const extra = [...rest];

  Object.entries(fields).forEach(([key, value]) => {
    if (key === "운행시간") {
      parts.push(`${value} 운행`);
    } else if (key === "배차간격") {
      if (!omitHeadway) parts.push(`배차 ${value}`);
    } else {
      extra.push(`${key} ${value}`);
    }
  });

  return { summary: parts.join(" · "), extra };
}
