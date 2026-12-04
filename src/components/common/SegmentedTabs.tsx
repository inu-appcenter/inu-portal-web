import styled from "styled-components";
import { typography } from "@/styles/typography";

export interface SegmentedTabOption<T extends string> {
  key: T;
  label: string;
  count?: number;
  showDot?: boolean;
  dotTone?: "brand" | "error";
}

interface SegmentedTabsProps<T extends string> {
  options: ReadonlyArray<SegmentedTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export default function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedTabsProps<T>) {
  return (
    <TabBar role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => {
        const isActive = value === opt.key;
        return (
          <TabButton
            key={opt.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            $active={isActive}
            onClick={() => onChange(opt.key)}
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" && opt.count > 0 && (
              <CountBadge $active={isActive}>{opt.count}</CountBadge>
            )}
            {opt.showDot && (
              <IndicatorDot
                $tone={opt.dotTone ?? "brand"}
                aria-hidden="true"
              />
            )}
          </TabButton>
        );
      })}
    </TabBar>
  );
}

const TabBar = styled.div`
  display: flex;
  background: var(--bg-muted);
  padding: 4px;
  border-radius: var(--radius-lg);
  gap: 4px;
  width: 100%;
  box-sizing: border-box;
`;

const TabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 8px;
  ${typography.label2}
  font-weight: ${({ $active }) => ($active ? "700" : "500")};
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  background: ${({ $active }) => ($active ? "var(--bg-base)" : "transparent")};
  border-radius: var(--radius-md);
  border: none;
  cursor: pointer;
  box-shadow: ${({ $active }) =>
    $active ? "0 2px 6px rgba(0, 0, 0, 0.06)" : "none"};
  transition: background-color 0.15s ease, color 0.15s ease;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CountBadge = styled.span<{ $active: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
  padding: 1px 6px;
  border-radius: var(--radius-full);
`;

const IndicatorDot = styled.span<{ $tone: "brand" | "error" }>`
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background: ${({ $tone }) =>
    $tone === "error" ? "var(--text-error)" : "var(--interactive-primary)"};
  flex-shrink: 0;
`;
