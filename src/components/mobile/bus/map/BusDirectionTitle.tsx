import styled from "styled-components";
import { ArrowLeftRight } from "lucide-react";

const DIRECTION_LABEL = {
  "go-school": "학교 갈래요",
  "go-home": "집 갈래요",
} as const;

type Direction = keyof typeof DIRECTION_LABEL;

interface BusDirectionTitleProps {
  direction: Direction;
  onSwitch: (next: Direction) => void;
}

/** 노선 화면 제목. 누르면 반대 방향(학교 갈래요 ↔ 집 갈래요)으로 바뀐다. */
export default function BusDirectionTitle({
  direction,
  onSwitch,
}: BusDirectionTitleProps) {
  const next: Direction = direction === "go-school" ? "go-home" : "go-school";

  return (
    <TitleButton
      type="button"
      onClick={() => onSwitch(next)}
      aria-label={`${DIRECTION_LABEL[direction]}, ${DIRECTION_LABEL[next]}로 바꾸기`}
    >
      <span>{DIRECTION_LABEL[direction]}</span>
      <SwapIcon aria-hidden="true">
        <ArrowLeftRight size={14} strokeWidth={2.4} />
      </SwapIcon>
    </TitleButton>
  );
}

const TitleButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  margin: -8px 0;
  padding: 0 4px;
  border: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  cursor: pointer;
  /* 헤더는 지도 위에 겹쳐 있어 터치를 통과시키므로 이 버튼만 받는다. */
  pointer-events: auto;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
    border-radius: 8px;
  }
`;

const SwapIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: var(--bg-muted);
  color: var(--gray-700);
`;
