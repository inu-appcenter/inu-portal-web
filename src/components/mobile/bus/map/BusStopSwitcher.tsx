import styled from "styled-components";
import { typography } from "@/styles/typography";

export interface BusStopSwitcherOption {
  id: string;
  label: string;
}

interface BusStopSwitcherProps {
  className?: string;
  options: BusStopSwitcherOption[];
  selectedStopId: string | null;
  onSelectStop?: (stopId: string) => void;
  preventDrawerDrag?: boolean;
}

export function shouldShowBusStopSwitcher(
  options: BusStopSwitcherOption[],
  onSelectStop?: (stopId: string) => void,
) {
  return (
    Boolean(onSelectStop) &&
    (options.length > 1 ||
      (options.length === 1 && options[0]?.label.includes("출구")))
  );
}

export default function BusStopSwitcher({
  className,
  options,
  selectedStopId,
  onSelectStop,
  preventDrawerDrag = false,
}: BusStopSwitcherProps) {
  if (!shouldShowBusStopSwitcher(options, onSelectStop)) {
    return null;
  }

  const nonDragProps = preventDrawerDrag ? { "data-vaul-no-drag": "" } : {};

  return (
    <StopSwitcherRail className={className} {...nonDragProps}>
      {options.map((stop) => {
        const isSelected = stop.id === selectedStopId;

        return (
          <StopSwitcherButton
            key={stop.id}
            type="button"
            $selected={isSelected}
            aria-pressed={isSelected}
            onClick={() => onSelectStop?.(stop.id)}
            {...nonDragProps}
          >
            {stop.label}
          </StopSwitcherButton>
        );
      })}
    </StopSwitcherRail>
  );
}

/* 지도 위에 떠 있는 흰 알약. 고른 정류장만 파랗게 채운다. */
const StopSwitcherRail = styled.div`
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 4px;
  box-sizing: border-box;
  border-radius: 999px;
  background: var(--bg-base);
  box-shadow: 0 2px 8px rgba(20, 35, 67, 0.16);
  overflow-x: auto;
  pointer-events: auto;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const StopSwitcherButton = styled.button<{ $selected: boolean }>`
  ${typography.label2}
  border: 0;
  flex-shrink: 0;
  min-width: 0;
  height: 36px;
  border-radius: 999px;
  padding: 0 14px;
  font-weight: ${({ $selected }) => ($selected ? 700 : 500)};
  white-space: nowrap;
  cursor: pointer;
  color: ${({ $selected }) =>
    $selected ? "var(--text-on-brand)" : "var(--text-secondary)"};
  background: ${({ $selected }) =>
    $selected ? "var(--interactive-primary)" : "transparent"};
  transition:
    background-color 160ms ease-out,
    color 160ms ease-out;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
