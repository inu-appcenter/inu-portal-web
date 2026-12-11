import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import CategorySelectorNew from "@/components/mobile/common/CategorySelectorNew";
import BusHubNowCard from "@/components/mobile/bus/hub/BusHubNowCard";
import BusHubShuttlePanel from "@/components/mobile/bus/hub/BusHubShuttlePanel";
import { useHeader } from "@/context/HeaderContext";
import { useRecommendedBusDirection } from "@/hooks/useBusDirection";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";

const BUS_PAGE_TABLET_MEDIA = "(min-width: 760px)";

type HubTab = "go-school" | "go-home" | "shuttle";

const HUB_TABS: Array<{ label: string; value: HubTab }> = [
  { label: "학교 갈래요", value: "go-school" },
  { label: "집 갈래요", value: "go-home" },
  { label: "셔틀버스", value: "shuttle" },
];

function isHubTab(value: string | null): value is HubTab {
  return HUB_TABS.some((tab) => tab.value === value);
}

export default function MobileBusPage() {
  const [searchParams] = useSearchParams();
  const recommended = useRecommendedBusDirection();
  // 사용자가 고른 탭은 URL에 남기고(뒤로 가기·새로고침 유지), 없으면 시간표·시각 기준 추천 방향을 연다.
  const tabParam = searchParams.get("tab");
  const tab = isHubTab(tabParam) ? tabParam : recommended;

  // 헤더 설정은 참조가 바뀔 때마다 다시 그려지므로 요소를 메모해 둔다.
  const subHeader = useMemo(
    () => (
      <CategorySelectorNew
        categories={HUB_TABS}
        selectedCategory={tab}
        queryParam="tab"
        paramsToReset={[]}
      />
    ),
    [tab],
  );

  useHeader({
    title: "인입런",
    subHeader,
    floatingSubHeader: true,
    hasback: false,
  });

  return (
    <MobileBusPageWrapper>
      {tab === "shuttle" ? (
        <BusHubShuttlePanel />
      ) : (
        <BusHubNowCard direction={tab} />
      )}
    </MobileBusPageWrapper>
  );
}

const MobileBusPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  /* 화면이 충분하면 카드가 남은 높이를 채워 스크롤 없이 한 화면에 끝난다. */
  min-height: 100dvh;
  padding: calc(var(--header-height, 56px) + 10px) ${MOBILE_PAGE_GUTTER}
    calc(var(--nav-height, 100px) + 12px);
  box-sizing: border-box;

  @media ${BUS_PAGE_TABLET_MEDIA} {
    width: min(100%, 980px);
    margin: 0 auto;
    padding-bottom: calc(var(--nav-height, 100px) + 36px);
  }

  @media ${DESKTOP_MEDIA} {
    width: min(100%, 720px);
    min-height: 0;
    padding: calc(var(--header-height, 56px) + 12px) 0 40px;
  }
`;
