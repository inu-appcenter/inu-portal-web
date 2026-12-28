import styled from "styled-components";

import { SAFE_AREA } from "@/styles/safeArea";

interface MapTopScrimProps {
  isSkyview?: boolean;
}

/**
 * 투명 상단 헤더(noBlur: true) 아래에 놓이는 경량 가독성 스크림.
 * 일반 지도·위성 스카이뷰 위에서도 뒤로가기 버튼과 페이지 제목 대비를 유지한다.
 */
const MapTopScrim = ({ isSkyview = false }: MapTopScrimProps) => {
  return <Scrim $isSkyview={isSkyview} aria-hidden="true" />;
};

export default MapTopScrim;

const Scrim = styled.div<{ $isSkyview: boolean }>`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: calc(72px + ${SAFE_AREA.TOP});
  z-index: 15;
  pointer-events: none;
  background: ${({ $isSkyview }) =>
    $isSkyview
      ? "linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.62) 56%, rgba(255, 255, 255, 0) 100%)"
      : "linear-gradient(180deg, rgba(255, 255, 255, 0.82) 0%, rgba(255, 255, 255, 0.36) 62%, rgba(255, 255, 255, 0) 100%)"};
`;
