import styled from "styled-components";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import { typography } from "@/styles/typography";

/** 원본 안내 이미지. 시간표 데이터의 출처라 지우지 않고 접어서 보조로 둔다. */
export default function ShuttleOriginalImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  return (
    <Details>
      <Summary>원본 안내 이미지 보기</Summary>
      <ImageArea>
        <ImageWithSkeleton src={src} alt={alt} skeletonHeight="60vh" />
      </ImageArea>
    </Details>
  );
}

const Details = styled.details`
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--bg-base);
`;

const Summary = styled.summary`
  ${typography.label2}
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 16px;
  color: var(--text-secondary);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
    border-radius: 12px;
  }
`;

const ImageArea = styled.div`
  padding: 0 12px 12px;
`;
