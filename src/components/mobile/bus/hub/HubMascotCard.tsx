import type { ReactNode } from "react";
import styled from "styled-components";

const MASCOT_WIDTH = 60;

/**
 * 인입런 허브의 주인공 카드. 카드 머리줄 오른쪽에 탭별 횃불이가 서 있고,
 * 머리만 카드 위로 살짝 내민다. 카드 위 여백을 크게 비우지 않아 카드가 떠 보이지 않는다.
 */
export default function HubMascotCard({
  mascot,
  label,
  header,
  tone = "base",
  fill = false,
  children,
}: {
  mascot: string;
  label: string;
  header: ReactNode;
  tone?: "base" | "brand";
  /** 페이지의 남은 높이를 채운다(스크롤 없이 한 화면). */
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <Card aria-label={label} $tone={tone} $fill={fill}>
      <HeaderRow>
        <HeaderContent>{header}</HeaderContent>
        <Mascot src={mascot} alt="" aria-hidden="true" draggable={false} />
      </HeaderRow>
      {children}
    </Card>
  );
}

const Card = styled.section<{ $tone: "base" | "brand"; $fill: boolean }>`
  position: relative;
  flex: ${({ $fill }) => ($fill ? "1 0 auto" : "0 0 auto")};
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
  padding: 20px;
  border: 1px solid
    ${({ $tone }) =>
      $tone === "brand" ? "var(--border-brand)" : "var(--border-default)"};
  border-radius: 16px;
  background: ${({ $tone }) =>
    $tone === "brand" ? "var(--bg-brand)" : "var(--bg-base)"};
`;

/* 머리줄이 두 줄이 되어도 횃불이는 위에 붙어서 항상 같은 높이로 머리를 내민다. */
const HeaderRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;
`;

const HeaderContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 0;
`;

/* 머리줄보다 44px 위로 올라가서 카드 위 테두리 너머로 머리만 보인다. */
const Mascot = styled.img`
  flex-shrink: 0;
  width: ${MASCOT_WIDTH}px;
  height: auto;
  margin: -44px -12px 0 0;
  pointer-events: none;
  user-select: none;
`;
