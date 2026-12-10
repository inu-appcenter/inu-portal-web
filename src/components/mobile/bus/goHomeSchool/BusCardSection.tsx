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

export default function BusCardSection() {
  const navigate = useNavigate();
  const [featuredCard, ...stackCards] = BUS_CARDS;
  const handleCardClick = (type: (typeof BUS_CARDS)[number]["type"]) => {
    mixpanelTrack.busChecked(type, "N/A", "Category Select");
    navigate(getPreferredBusUiRoute(type));
  };

  return (
    <Wrapper>
      <FeatureColumn>
        <BusEntryCard
          featured
          title={featuredCard.title}
          description={featuredCard.description}
          tone={featuredCard.tone}
          illustration={featuredCard.illustration}
          onClick={() => handleCardClick(featuredCard.type)}
        />
      </FeatureColumn>

      <StackColumn>
        {stackCards.map((card) => (
          <BusEntryCard
            key={card.type}
            title={card.title}
            description={card.description}
            tone={card.tone}
            illustration={card.illustration}
            onClick={() => handleCardClick(card.type)}
          />
        ))}
      </StackColumn>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;

  @media ${BUS_PAGE_TABLET_MEDIA} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(260px, 0.86fr);
    gap: 14px;
    align-items: start;
  }

  @media ${DESKTOP_MEDIA} {
    grid-template-columns:
      var(--bus-feature-column, minmax(0, 1.04fr))
      var(--bus-stack-column, minmax(300px, 0.88fr));
    gap: var(--bus-desktop-column-gap, 16px);
    align-items: start;
  }
`;

const FeatureColumn = styled.div`
  width: 100%;
  min-width: 0;
`;

const StackColumn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;

  @media ${BUS_PAGE_TABLET_MEDIA} {
    gap: 14px;
  }

  @media ${DESKTOP_MEDIA} {
    gap: var(--bus-desktop-column-gap, 16px);
  }
`;
