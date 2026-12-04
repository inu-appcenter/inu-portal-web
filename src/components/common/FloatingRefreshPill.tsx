import { useEffect, useState } from "react";
import styled, { css, keyframes } from "styled-components";
import { RefreshCw } from "lucide-react";
import { effects } from "@/styles/effects";
import { SAFE_AREA } from "@/styles/safeArea";
import { typography } from "@/styles/typography";
import { formatLastUpdatedLabel } from "@/utils/syncTime";

export type RefreshSyncStatus = "synced" | "syncing" | "partial" | "error";

interface FloatingRefreshPillProps {
  status: RefreshSyncStatus;
  lastUpdatedAt: number | null;
  onRefresh: () => void;
  visible?: boolean;
}

export default function FloatingRefreshPill({
  status,
  lastUpdatedAt,
  onRefresh,
  visible = true,
}: FloatingRefreshPillProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!visible || lastUpdatedAt === null) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [visible, lastUpdatedAt]);

  if (!visible) {
    return null;
  }

  const label =
    status === "syncing"
      ? "불러오는 중..."
      : status === "error"
        ? "새로고침 실패 · 다시 시도"
        : status === "partial"
          ? "일부 항목 불러오기 실패 · 다시 시도"
          : formatLastUpdatedLabel(lastUpdatedAt, nowMs) || "새로고침";

  return (
    <FixedWrapper>
      <PillButton
        type="button"
        $status={status}
        disabled={status === "syncing"}
        onClick={onRefresh}
        aria-label={label}
      >
        <StatusDot $status={status} aria-hidden="true" />
        <LabelText>{label}</LabelText>
        <IconWrap $spinning={status === "syncing"} aria-hidden="true">
          <RefreshCw size={14} />
        </IconWrap>
      </PillButton>
    </FixedWrapper>
  );
}

const spin = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

const FixedWrapper = styled.div`
  position: fixed;
  left: 50%;
  bottom: calc(20px + ${SAFE_AREA.BOTTOM});
  transform: translateX(-50%);
  z-index: 100;
  pointer-events: none;
  display: flex;
  justify-content: center;
  max-width: calc(100vw - 32px);
`;

const PillButton = styled.button<{ $status: RefreshSyncStatus }>`
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--radius-full);
  background: var(--bg-blur);
  background: color-mix(in srgb, var(--bg-base) 86%, transparent);
  ${effects.floatingButton}
  border: 1px solid
    ${({ $status }) => {
      if ($status === "partial") return "var(--border-warn-strong)";
      if ($status === "error") return "var(--border-error-subtle)";
      return "var(--border-default)";
    }};
  color: ${({ $status }) =>
    $status === "error" ? "var(--text-error)" : "var(--text-primary)"};
  ${typography.label3}
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:active:not(:disabled) {
    transform: scale(0.97);
    background: var(--bg-base);
  }

  &:disabled {
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const StatusDot = styled.span<{ $status: RefreshSyncStatus }>`
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
  background: ${({ $status }) => {
    switch ($status) {
      case "syncing":
        return "var(--interactive-primary)";
      case "partial":
        return "var(--orange-500)";
      case "error":
        return "var(--text-error)";
      case "synced":
      default:
        return "var(--border-success)";
    }
  }};
`;

const LabelText = styled.span`
  font-variant-numeric: tabular-nums;
`;

const IconWrap = styled.span<{ $spinning: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  flex-shrink: 0;

  ${({ $spinning }) =>
    $spinning &&
    css`
      animation: ${spin} 0.9s linear infinite;

      @media (prefers-reduced-motion: reduce) {
        animation: none;
      }
    `}
`;
