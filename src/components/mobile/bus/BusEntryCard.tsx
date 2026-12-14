import styled, { css } from "styled-components";
import { FiChevronRight } from "react-icons/fi";
import { squishActive } from "@/styles/motion";
import { typography } from "@/styles/typography";
import { DESKTOP_MEDIA } from "@/styles/responsive";

export type BusEntryCardTone = "brand" | "success" | "warn" | "neutral";

interface BusEntryCardProps {
  title: string;
  description: string;
  tone?: BusEntryCardTone;
  /** 오른쪽 아래 캐릭터 이미지. 장식이라 alt는 비운다. */
  illustration?: string;
  featured?: boolean;
  onClick: () => void;
}

/**
 * 인입런 진입 카드. 예전에는 글자까지 구운 이미지 버튼이었는데,
 * 글자 크기 조절·스크린리더·문구 수정이 안 돼서 텍스트 카드로 바꿨다.
 */
export default function BusEntryCard({
  title,
  description,
  tone = "neutral",
  illustration,
  featured = false,
  onClick,
}: BusEntryCardProps) {
  return (
    <Card
      type="button"
      onClick={onClick}
      $tone={tone}
      $featured={featured}
      $hasIllustration={Boolean(illustration)}
    >
      <TextBlock $padded={Boolean(illustration)}>
        <Title $featured={featured}>{title}</Title>
        <Description>{description}</Description>
      </TextBlock>
      {illustration ? (
        <Illustration
          src={illustration}
          alt=""
          aria-hidden="true"
          $featured={featured}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <Chevron aria-hidden="true">
          <FiChevronRight size={20} strokeWidth={2.5} />
        </Chevron>
      )}
    </Card>
  );
}

const TONE_BG: Record<BusEntryCardTone, string> = {
  brand: "var(--bg-brand)",
  success: "var(--bg-success)",
  warn: "var(--bg-warn)",
  neutral: "var(--bg-base)",
};

const TONE_BORDER: Record<BusEntryCardTone, string> = {
  brand: "var(--border-brand-subtle)",
  success: "var(--green-200)",
  warn: "var(--border-warn)",
  neutral: "var(--border-default)",
};

const Card = styled.button<{
  $tone: BusEntryCardTone;
  $featured: boolean;
  $hasIllustration: boolean;
}>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: ${({ $featured, $hasIllustration }) =>
    $featured ? "148px" : $hasIllustration ? "112px" : "72px"};
  padding: ${({ $hasIllustration }) =>
    $hasIllustration ? "20px 0 0 20px" : "16px 16px 16px 20px"};
  overflow: hidden;
  border: 1px solid ${({ $tone }) => TONE_BORDER[$tone]};
  border-radius: 16px;
  background: ${({ $tone }) => TONE_BG[$tone]};
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  appearance: none;
  ${squishActive}

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media ${DESKTOP_MEDIA} {
    ${({ $featured }) =>
      $featured &&
      css`
        min-height: 188px;
      `}

    &:hover {
      border-color: var(--border-strong);
    }
  }
`;

const TextBlock = styled.span<{ $padded: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  align-self: ${({ $padded }) => ($padded ? "flex-start" : "center")};
  padding-bottom: ${({ $padded }) => ($padded ? "20px" : "0")};
`;

const Title = styled.span<{ $featured: boolean }>`
  ${({ $featured }) => ($featured ? typography.title2 : typography.title3)}
  color: var(--text-primary);
`;

const Description = styled.span`
  ${typography.body2}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const Illustration = styled.img<{ $featured: boolean }>`
  flex-shrink: 0;
  align-self: flex-end;
  width: auto;
  height: ${({ $featured }) => ($featured ? "128px" : "92px")};
  margin-right: 12px;
  object-fit: contain;
  pointer-events: none;

  @media ${DESKTOP_MEDIA} {
    height: ${({ $featured }) => ($featured ? "164px" : "92px")};
  }
`;

const Chevron = styled.span`
  display: inline-flex;
  flex-shrink: 0;
  color: var(--gray-500);
`;
