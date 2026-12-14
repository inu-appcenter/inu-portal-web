import styled, { css } from "styled-components";
import type { ArrivalBadgeKind } from "@/components/mobile/bus/busArrivalDisplay";

const BADGE_LABEL: Record<ArrivalBadgeKind, string> = {
  live: "실시간",
  estimated: "예측",
  last: "막차",
  unsupported: "실시간 미지원",
};

interface ArrivalBadgeProps {
  kind: ArrivalBadgeKind;
  className?: string;
}

/** 도착 정보 상태 배지. 인입런 목록·지도 시트가 같은 모양과 문구를 쓴다. */
export default function ArrivalBadge({ kind, className }: ArrivalBadgeProps) {
  return (
    <Badge $kind={kind} className={className}>
      {BADGE_LABEL[kind]}
    </Badge>
  );
}

// 색 대비(배지 배경 위 글자): live 4.6, estimated·unsupported 6.4, last 6.5
const KIND_STYLE: Record<ArrivalBadgeKind, ReturnType<typeof css>> = {
  live: css`
    background: var(--bg-brand);
    color: var(--text-brand);
  `,
  estimated: css`
    background: var(--bg-muted);
    color: var(--gray-700);
  `,
  last: css`
    background: var(--bg-warn);
    color: var(--yellow-700);
    box-shadow: inset 0 0 0 1px var(--border-warn);
  `,
  unsupported: css`
    background: var(--bg-muted);
    color: var(--gray-700);
  `,
};

const Badge = styled.span<{ $kind: ArrivalBadgeKind }>`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  ${({ $kind }) => KIND_STYLE[$kind]}
`;
