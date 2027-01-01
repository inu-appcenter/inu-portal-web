import React from "react";
import styled from "styled-components";
import { useHeader } from "@/context/HeaderContext";

const MobileUnidormPage: React.FC = () => {
  // 헤더 설정 주입 (SubLayout이 공통 헤더를 렌더링하므로 페이지 내부 중복 렌더링 제거)
  useHeader({
    title: "유니돔",
  });

  return (
    <MobileUnidormPageWrapper>
      <Iframe src="https://unidorm.inuappcenter.kr" title="unidorm" />
    </MobileUnidormPageWrapper>
  );
};

const MobileUnidormPageWrapper = styled.div`
  flex: 1;
  width: 100%;
  box-sizing: border-box;
`;

const Iframe = styled.iframe`
  display: block;
  width: 100%;
  border: none;
  height: calc(100dvh - var(--header-height, 56px));
`;

export default MobileUnidormPage;
