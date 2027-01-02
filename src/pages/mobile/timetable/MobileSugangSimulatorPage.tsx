import { useState } from "react";
import styled, { keyframes } from "styled-components";

import { SUGANG_SIMULATOR_URL } from "@/constants/externalUrls";

export default function MobileSugangSimulatorPage() {
  const [isLoading, setIsLoading] = useState(true);

  return (
    <PageWrapper>
      {isLoading && (
        <LoadingOverlay>
          <Spinner />
          <LoadingText>시뮬레이터를 불러오는 중입니다...</LoadingText>
        </LoadingOverlay>
      )}
      <StyledIframe
        src={SUGANG_SIMULATOR_URL}
        title="모의 수강 신청 시뮬레이터"
        allow="fullscreen"
        onLoad={() => setIsLoading(false)}
      />
    </PageWrapper>
  );
}

const PageWrapper = styled.div`
  width: 100%;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--bg-base);
  position: relative;
  /* This page has no MobileHeader (FullscreenSubLayout), so unlike most
     sub-pages it must pad its own top inset directly — the native shell no
     longer reserves it. */
  padding-top: var(--native-safe-area-inset-top);
`;

const StyledIframe = styled.iframe`
  flex: 1;
  width: 100%;
  height: 100%;
  border: none;
`;

const LoadingOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-base);
  z-index: 10;
`;

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const Spinner = styled.div`
  width: 48px;
  height: 48px;
  border: 4px solid var(--gray-100);
  border-top: 4px solid var(--blue-600);
  border-radius: 50%;
  animation: ${spin} 1s linear infinite;
`;

const LoadingText = styled.p`
  margin-top: 16px;
  font-size: 15px;
  color: var(--text-secondary);
  font-weight: 500;
`;
