import styled from "styled-components";
import BusCardSection from "@/components/mobile/bus/goHomeSchool/BusCardSection.tsx";
import BusHubNowCard from "@/components/mobile/bus/hub/BusHubNowCard";
import { useHeader } from "@/context/HeaderContext";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { typography } from "@/styles/typography";

const BUS_PAGE_TABLET_MEDIA = "(min-width: 760px)";
const BUS_PAGE_DESKTOP_MAX_WIDTH = "1180px";

export default function MobileBusPage() {
  useHeader({
    title: "인입런",
    subHeader: null,
    hasback: false,
  });

  return (
    <MobileBusPageWrapper>
      <NowArea>
        <BusHubNowCard />
      </NowArea>

      <BusCardArea aria-labelledby="bus-hub-browse-title">
        <SectionTitle id="bus-hub-browse-title">노선 전체 보기</SectionTitle>
        <BusCardSection />
      </BusCardArea>
    </MobileBusPageWrapper>
  );
}

const MobileBusPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  padding: calc(var(--header-height, 56px) + 10px) ${MOBILE_PAGE_GUTTER}
    calc(var(--nav-height, 100px) + 32px);
  box-sizing: border-box;

  @media ${BUS_PAGE_TABLET_MEDIA} {
    width: min(100%, 980px);
    margin: 0 auto;
    padding-bottom: calc(var(--nav-height, 100px) + 36px);
  }

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
    gap: 24px;
    align-items: start;
    width: min(100%, ${BUS_PAGE_DESKTOP_MAX_WIDTH});
    padding: calc(var(--header-height, 56px) + 12px) 0 40px;
  }
`;

const NowArea = styled.div`
  width: 100%;
  min-width: 0;
`;

const BusCardArea = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;
`;

const SectionTitle = styled.h2`
  ${typography.title4}
  margin: 0;
  color: var(--text-secondary);
`;
