import styled from "styled-components";
import { typography } from "@/styles/typography";

interface WatchManageHeaderButtonProps {
  activeCount?: number;
  onClick: () => void;
}

export default function WatchManageHeaderButton({
  activeCount = 0,
  onClick,
}: WatchManageHeaderButtonProps) {
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-label={
        activeCount > 0 ? `알림 관리, 진행 중 ${activeCount}건` : "알림 관리"
      }
    >
      <span>알림 관리</span>
      {activeCount > 0 && <CountBadge>{activeCount}</CountBadge>}
    </Button>
  );
}

const Button = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-full);
  background: var(--bg-base);
  color: var(--text-secondary);
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, transform 0.12s ease;

  &:active {
    transform: scale(0.97);
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CountBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--bg-brand);
  color: var(--text-brand);
  ${typography.caption1}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  box-sizing: border-box;
`;
