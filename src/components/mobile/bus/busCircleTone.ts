const GREEN_BUS_NUMBERS = new Set(["41", "42", "43", "46", "47", "순환41", "순환42", "순환43", "순환46", "순환47"]);
const RED_BUS_NUMBERS = new Set(["1301", "3002", "303-1", "6405", "M6405", "M6464", "6724", "6777", "9200", "9201"]);
const RED_SECTION_LABELS = new Set(["광역버스", "직행좌석"]);

export type BusCircleTone = "default" | "green" | "red" | "shuttle";

/**
 * 노선 번호 색. 인입런 페이지·홈 버스 위젯·Daily Brief가 모두 이 값을 쓴다.
 * Figma에 노선 색 시맨틱 토큰이 없어서 원시 토큰을 역할 이름으로 묶어 둔다.
 * tokens/에 새 변수를 넣으면 Figma 동기화 때 지워지므로 여기서 관리한다.
 * 흰 바탕 대비: default 7.0, green 5.0, red 4.8, shuttle 7.1 (모두 4.5 이상).
 */
export const BUS_TONE_COLOR: Record<BusCircleTone, string> = {
  default: "var(--blue-700)",
  green: "var(--green-700)",
  red: "var(--red-600)",
  shuttle: "var(--gray-700)",
};

export function getBusCircleTone(number: string): BusCircleTone {
  if (!number) return "default";

  if (number === "셔틀") {
    return "shuttle";
  }

  if (number.startsWith("순환") || GREEN_BUS_NUMBERS.has(number)) {
    return "green";
  }

  if (number.startsWith("M") || RED_BUS_NUMBERS.has(number)) {
    return "red";
  }

  return "default";
}

export function getBusToneColor(number: string): string {
  return BUS_TONE_COLOR[getBusCircleTone(number)];
}

export function isRedBusSectionLabel(label: string) {
  return RED_SECTION_LABELS.has(label);
}
