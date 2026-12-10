import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import BusEntryCard, {
  type BusEntryCardTone,
} from "@/components/mobile/bus/BusEntryCard";
import {
  busMascotGoHome,
  busMascotGoSchool,
  busMascotShuttle,
} from "@/resources/assets/illustrations/bus";
import { getPreferredBusUiRoute } from "@/utils/busUiPreference";
import { mixpanelTrack } from "@/utils/mixpanel";

const BUS_PAGE_TABLET_MEDIA = "(min-width: 760px)";

const BUS_CARDS: ReadonlyArray<{
  type: "go-school" | "go-home" | "shuttle";
  title: string;
  description: string;
  tone: BusEntryCardTone;
  illustration: string;
}> = [
  {
    type: "go-school",
    title: "학교 갈래요",
    description: "인천대입구역·지식정보단지역에서 학교로 가는 버스",
    tone: "brand",
    illustration: busMascotGoSchool,
  },
  {
    type: "go-home",
    title: "집 갈래요",
    description: "학교에서 인천대입구역·지식정보단지역으로 가는 버스",
    tone: "success",
    illustration: busMascotGoHome,
  },
  {
    type: "shuttle",
    title: "셔틀버스",
    description: "사범대·인천대입구역 셔틀과 통학버스 시간표",
    tone: "warn",
    illustration: busMascotShuttle,
  },
];

/** 인입런 허브의 방향별 진입 카드. 노선 지도·셔틀 화면으로 들어간다. */
export default function BusCardSection() {
  const navigate = useNavigate();
  const handleCardClick = (type: (typeof BUS_CARDS)[number]["type"]) => {
    mixpanelTrack.busChecked(type, "N/A", "Category Select");
    navigate(getPreferredBusUiRoute(type));
  };

  return (
    <Wrapper>
      {BUS_CARDS.map((card) => (
        <BusEntryCard
          key={card.type}
          title={card.title}
          description={card.description}
          tone={card.tone}
          illustration={card.illustration}
          onClick={() => handleCardClick(card.type)}
        />
      ))}
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  width: 100%;

  @media ${BUS_PAGE_TABLET_MEDIA} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  @media ${DESKTOP_MEDIA} {
    grid-template-columns: 1fr;
  }
`;
