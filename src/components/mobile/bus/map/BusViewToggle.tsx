import styled from "styled-components";
import { List, Map } from "lucide-react";
import { DESKTOP_MEDIA } from "@/styles/responsive";

export type BusViewMode = "map" | "list";

interface BusViewToggleProps {
  value: BusViewMode;
  onChange: (value: BusViewMode) => void;
}

const OPTIONS = [
  { key: "map", label: "지도", Icon: Map },
  { key: "list", label: "목록", Icon: List },
] as const;

/** 모바일 노선 화면의 지도 | 목록 전환. 데스크톱은 둘을 나란히 보여서 숨긴다. */
export default function BusViewToggle({ value, onChange }: BusViewToggleProps) {
  return (
    <Group role="radiogroup" aria-label="보기 방식">
      {OPTIONS.map(({ key, label, Icon }) => {
        const isSelected = value === key;
        return (
          <Option
            key={key}
            type="button"
            role="radio"
            aria-checked={isSelected}
            $selected={isSelected}
            onClick={() => onChange(key)}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </Option>
        );
      })}
    </Group>
  );
}

const Group = styled.div`
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: var(--bg-muted);

  @media ${DESKTOP_MEDIA} {
    display: none;
  }
`;

const Option = styled.button<{ $selected: boolean }>`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: ${({ $selected }) =>
    $selected ? "var(--bg-base)" : "transparent"};
  box-shadow: ${({ $selected }) =>
    $selected ? "0 1px 2px rgba(0, 0, 0, 0.08)" : "none"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-primary)" : "var(--gray-700)"};
  font-size: 13px;
  font-weight: ${({ $selected }) => ($selected ? 700 : 500)};
  cursor: pointer;

  /* 보이는 높이 32px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
