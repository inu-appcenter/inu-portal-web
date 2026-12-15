import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import type { Swiper as SwiperClass } from "swiper";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import CategorySelectorNew from "@/components/mobile/common/CategorySelectorNew";
import BusHubNowCard from "@/components/mobile/bus/hub/BusHubNowCard";
import BusHubShuttlePanel from "@/components/mobile/bus/hub/BusHubShuttlePanel";
import { useHeader } from "@/context/HeaderContext";
import { useRecommendedBusDirection } from "@/hooks/useBusDirection";
import { useIsOnCampus } from "@/hooks/useIsOnCampus";
import { useSwiperAutoHeight } from "@/hooks/useSwiperAutoHeight";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { resetScrollToTop } from "@/utils/scroll";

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [swiper, setSwiper] = useState<SwiperClass | null>(null);
  const recommended = useRecommendedBusDirection();
  const isOnCampus = useIsOnCampus();
  // 사용자가 고른 탭은 URL에 남기고(뒤로 가기·새로고침 유지), 없으면 캠퍼스 안에서는 하교를,
  // 밖에서는 시간표·시각 기준 추천 방향을 연다.
  const tabParam = searchParams.get("tab");
  const tab = isHubTab(tabParam)
    ? tabParam
    : isOnCampus
      ? "go-home"
      : recommended;
  const tabIndex = HUB_TABS.findIndex(({ value }) => value === tab);

  // 탭을 누르거나 추천 방향이 바뀌면 슬라이드가 따라간다.
  useEffect(() => {
    if (swiper && !swiper.destroyed && swiper.activeIndex !== tabIndex) {
      swiper.slideTo(tabIndex);
    }
  }, [swiper, tabIndex]);

  useSwiperAutoHeight(swiper, HUB_TABS.length);

  // 손으로 넘기면 탭과 URL이 따라간다.
  const handleSlideChange = ({ activeIndex }: SwiperClass) => {
    const nextTab = HUB_TABS[activeIndex]?.value;
    if (!nextTab || nextTab === tab) {
      return;
    }
    resetScrollToTop();
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", nextTab);
        return next;
      },
      { replace: true },
    );
  };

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
    <HubSwiper
      onSwiper={setSwiper}
      initialSlide={tabIndex}
      onSlideChange={handleSlideChange}
      speed={320}
      // 천천히 끌어도 화면 1/4쯤이면 넘어간다(기본값은 절반).
      longSwipesRatio={0.25}
      autoHeight
    >
      {HUB_TABS.map(({ value }) => {
        const isActive = value === tab;
        return (
          <SwiperSlide key={value} style={{ height: "auto" }}>
            <SlideContent
              // 옆으로 숨은 탭은 키보드·스크린리더가 들어가지 못하게 막는다.
              ref={(element) => {
                if (element) {
                  element.inert = !isActive;
                }
              }}
            >
              {value === "shuttle" ? (
                <BusHubShuttlePanel />
              ) : (
                <BusHubNowCard direction={value} isActive={isActive} />
              )}
            </SlideContent>
          </SwiperSlide>
        );
      })}
    </HubSwiper>
  );
}

const HubSwiper = styled(Swiper)`
  width: 100%;

  /* 높이는 바로 맞춘다. 늘어나는 동안 카드 아래가 잘려 보이지 않게. */
  &.swiper-autoheight,
  &.swiper-autoheight .swiper-wrapper {
    transition-property: transform;
  }
`;

/* 카드 위로 나온 횃불이가 스와이퍼에 잘리지 않도록 페이지 여백을 슬라이드 안에 둔다. */
const SlideContent = styled.div`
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
