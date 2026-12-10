import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";
import { postApiLogs } from "@/apis/members";
import CategorySelectorNew from "@/components/mobile/common/CategorySelectorNew";
import BusInteractiveMap from "@/components/mobile/bus/map/BusInteractiveMap";
import BusMapPanel from "@/components/mobile/bus/map/BusMapPanel";
import BusStopSwitcher from "@/components/mobile/bus/map/BusStopSwitcher";
import BusDirectionTitle from "@/components/mobile/bus/map/BusDirectionTitle";
import { type BusViewMode } from "@/components/mobile/bus/map/BusViewToggle";
import { BUS_MAP_BOTTOM_SHEET_HEIGHT } from "@/components/mobile/bus/map/busMapSheetConfig";
import {
  BUS_MAP_FALLBACK_COORD,
  getBusMapPageConfig,
} from "@/components/mobile/bus/data/busMapConfig";
import { getBusTabDisplayLabel } from "@/components/mobile/bus/data/busTabLabels";
import { useHeader } from "@/context/HeaderContext";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

import { useDynamicBusRoutes } from "@/hooks/useDynamicBusRoutes";

const MOBILE_MAP_HEADER_HEIGHT = 100;

const MOBILE_SUBHEADER_OFFSET = 50;
const MOBILE_FULL_HEADER_OFFSET =
  MOBILE_MAP_HEADER_HEIGHT + MOBILE_SUBHEADER_OFFSET;
const MOBILE_HEADER_SAFE_TOP = 16;
const MOBILE_HEADER_OVERLAY_OFFSET =
  MOBILE_FULL_HEADER_OFFSET - MOBILE_HEADER_SAFE_TOP;
const MOBILE_ROUTE_TOP_PADDING = 190;

const STOP_SWITCHER_LABELS: Record<string, string> = {
  "go-school-INU2": "2번 출구",
  "go-school-INU1": "1번 출구",
  "go-school-BIT3": "3번 출구",
  "go-home-main-out": "정문(길 건너)",
  "go-home-main-in": "정문(앞)",
  "go-home-science": "자연대",
  "go-home-engineering": "공과대",
  "go-home-dorm": "기숙사",
};

export default function MobileBusMapPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );
  const type = searchParams.get("type");
  const requestedCategory = searchParams.get("category");
  const viewMode: BusViewMode =
    searchParams.get("view") === "list" ? "list" : "map";

  const pageConfig = useMemo(() => getBusMapPageConfig(type), [type]);
  const { tabs: dynamicTabs, stops: dynamicStops } = useDynamicBusRoutes(type);

  const tabs = dynamicTabs;
  const defaultCategory = tabs[0]?.label ?? "";
  const selectedCategory = tabs.some((tab) => tab.label === requestedCategory)
    ? (requestedCategory ?? defaultCategory)
    : defaultCategory;
  const activeTab =
    tabs.find((tab) => tab.label === selectedCategory) ?? tabs[0] ?? null;

  const visibleStops = dynamicStops;
  const activeStops = useMemo(() => {
    if (!activeTab) return dynamicStops;
    return dynamicStops.filter((stop) => activeTab.stopIds.includes(stop.id));
  }, [activeTab, dynamicStops]);

  const defaultStop = useMemo(() => {
    if (!activeTab) return activeStops[0] ?? null;
    return activeStops.find((s) => s.id === activeTab.defaultStopId) ?? activeStops[0] ?? null;
  }, [activeTab, activeStops]);

  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [selectedBusId, setSelectedBusId] = useState<number | null>(null);
  const [snap, setSnap] = useState<string | number | null>(
    BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT,
  );
  const [mapFocusTrigger, setMapFocusTrigger] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(DESKTOP_MEDIA).matches
      : false,
  );

  const selectedStop =
    visibleStops.find((stop) => stop.id === selectedStopId) ??
    defaultStop ??
    activeStops[0] ??
    visibleStops[0] ??
    null;

  const stopSwitcherOptions = useMemo(
    () =>
      activeStops.map((stop) => ({
        id: stop.id,
        label: STOP_SWITCHER_LABELS[stop.id] ?? stop.stopName,
      })),
    [activeStops],
  );
  const selectedBus =
    selectedStop?.buses.find((bus) => bus.id === selectedBusId) ?? null;

  const tabCategories = useMemo(
    () =>
      tabs.map((tab) => ({
        label: getBusTabDisplayLabel(tab.label),
        value: tab.label,
      })),
    [tabs],
  );

  const subHeader = useMemo(() => {
    if (tabCategories.length === 0) return null;
    return (
      <CategorySelectorNew
        categories={tabCategories}
        selectedCategory={selectedCategory}
      />
    );
  }, [selectedCategory, tabCategories]);


  const handleSwitchDirection = useCallback(
    (next: "go-school" | "go-home") => {
      // 방향이 바뀌면 정류장 탭도 달라지므로 category는 버리고 보기 방식만 유지한다.
      const params = new URLSearchParams();
      params.set("type", next);
      if (viewMode === "list") params.set("view", "list");
      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    },
    [location.pathname, navigate, viewMode],
  );

  const handleChangeView = useCallback(
    (next: BusViewMode) => {
      const params = new URLSearchParams(location.search);
      if (next === "list") {
        params.set("view", "list");
      } else {
        params.delete("view");
      }
      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    },
    [location.pathname, location.search, navigate],
  );

  // 헤더 설정은 참조가 바뀔 때마다 다시 그려지므로 요소를 메모해 둔다.
  const headerTitle = useMemo(
    () =>
      type === "go-school" || type === "go-home" ? (
        <BusDirectionTitle direction={type} onSwitch={handleSwitchDirection} />
      ) : (
        (pageConfig?.title ?? "버스 지도")
      ),
    [handleSwitchDirection, pageConfig?.title, type],
  );

  useHeader({
    title: headerTitle,
    subHeader: pageConfig ? subHeader : null,
    floatingSubHeader: true,
    noBlur: true,
  });

  useEffect(() => {
    if (pageConfig && type) {
      mixpanelTrack.busChecked(type, "N/A", selectedCategory, "new");
    }
  }, [pageConfig, type, selectedCategory]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA);
    const updateDesktopState = (matches: boolean) => {
      setIsDesktop(matches);
    };

    updateDesktopState(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      updateDesktopState(event.matches);
    };

    mediaQuery.addEventListener("change", handleChange);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    if (!pageConfig || !type) {
      return;
    }

    const logApi = async () => {
      await postApiLogs(`/api/buses/${type}/map`);
    };

    void logApi();
  }, [pageConfig, type]);

  // 카테고리(탭)가 변경되었을 때만 정류장 및 버스 선택 리셋
  useEffect(() => {
    setSelectedStopId(defaultStop?.id ?? activeStops[0]?.id ?? null);
    setSelectedBusId(null);
    setSnap(BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT);
    setMapFocusTrigger((prev) => prev + 1);
  }, [selectedCategory]);

  // 선택된 정류장이 현재 탭의 정류장 목록에 없으면 기본 정류장으로 보정
  useEffect(() => {
    if (!selectedStopId) return;
    const isSelectedStopVisible = activeStops.some(
      (stop) => stop.id === selectedStopId,
    );
    if (!isSelectedStopVisible && activeStops.length > 0) {
      setSelectedStopId(defaultStop?.id ?? activeStops[0]?.id ?? null);
      setSelectedBusId(null);
    }
  }, [activeStops, defaultStop?.id, selectedStopId]);


  useLayoutEffect(() => {
    if (!pageConfig || typeof window === "undefined") {
      return;
    }

    const html = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY;
    const previousStyles = {
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      htmlHeight: html.style.height,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyHeight: body.style.height,
    };

    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    html.style.height = "100%";

    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.height = "100%";

    return () => {
      html.style.overflow = previousStyles.htmlOverflow;
      html.style.overscrollBehavior = previousStyles.htmlOverscrollBehavior;
      html.style.height = previousStyles.htmlHeight;

      body.style.overflow = previousStyles.bodyOverflow;
      body.style.overscrollBehavior = previousStyles.bodyOverscrollBehavior;
      body.style.position = previousStyles.bodyPosition;
      body.style.top = previousStyles.bodyTop;
      body.style.left = previousStyles.bodyLeft;
      body.style.right = previousStyles.bodyRight;
      body.style.width = previousStyles.bodyWidth;
      body.style.height = previousStyles.bodyHeight;

      window.scrollTo(0, scrollY);
    };
  }, [pageConfig]);

  const center = useMemo(() => {
    if (!selectedStop) {
      return BUS_MAP_FALLBACK_COORD;
    }

    return {
      lat: selectedStop.lat,
      lng: selectedStop.lng,
    };
  }, [selectedStop]);

  const routeViewportPadding = useMemo(() => {
    if (typeof window === "undefined") {
      return {
        top: 40,
        right: 28,
        bottom: 180,
        left: 28,
      };
    }

    if (isDesktop) {
      return {
        top: 52,
        right: 52,
        bottom: 52,
        left: 52,
      };
    }

    const activeSnap =
      typeof snap === "number" ? snap : BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT;
    const mapHeight = Math.max(window.innerHeight, 320);
    // 바텀시트 실제 높이(activeSnap)보다 약 15% 정도 여백을 더 주어
    // 노선 하단부 핀이 바텀시트 상단선 위로 온전히 드러나도록 보정합니다.
    const bottomPadding = Math.round(
      Math.min(
        mapHeight * 0.85,
        Math.max(84, mapHeight * (activeSnap + 0.15)),
      ),
    );

    return {
      top: MOBILE_ROUTE_TOP_PADDING,
      right: 28,
      bottom: bottomPadding,
      left: 28,
    };
  }, [isDesktop, snap]);

  const handleSelectStop = (stopId: string) => {
    const nextTab = tabs.find((tab) => tab.stopIds.includes(stopId));

    if (nextTab && nextTab.label !== selectedCategory) {
      const params = new URLSearchParams(location.search);
      params.set("category", nextTab.label);
      navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    }

    setSelectedStopId(stopId);
    setSelectedBusId(null);
    setMapFocusTrigger((prev) => prev + 1);
  };

  const handleSelectBus = (busId: number) => {
    setSelectedBusId((prev) => (prev === busId ? null : busId));
    setSnap(BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT);
  };

  if (!pageConfig) {
    return (
      <FallbackWrapper>
        <FallbackCard>
          신버전 지도 UI는 학교 갈래요와 집 갈래요에서 먼저 제공돼요.
        </FallbackCard>
      </FallbackWrapper>
    );
  }

  if (!selectedStop) {
    return (
      <FallbackWrapper>
        <FallbackCard>
          현재 등록된 버스 노선 정보가 없습니다. 관리자 페이지에서 노선 자동 동기화를 진행해주세요.
        </FallbackCard>
      </FallbackWrapper>
    );
  }

  if (!isDesktop && viewMode === "list") {
    return (
      <ListPageWrapper>
        <BusStopSwitcher
          options={stopSwitcherOptions}
          selectedStopId={selectedStop.id}
          onSelectStop={handleSelectStop}
        />
        <ListPanelArea>
          {/* 목록 보기는 지도 없이 시트 내용을 화면 전체로 보여 준다(데스크톱 패널과 같은 배치). */}
          <BusMapPanel
            key={selectedCategory}
            isDesktop
            selectedStop={selectedStop}
            selectedBusId={selectedBusId}
            onSelectBus={handleSelectBus}
            snap={snap}
            setSnap={setSnap}
            viewMode={viewMode}
            onChangeViewMode={handleChangeView}
          />
        </ListPanelArea>
      </ListPageWrapper>
    );
  }

  return (
    <>
      <PageWrapper>
        {isDesktop ? (
          <BusMapPanel
            key={selectedCategory}
            isDesktop
            selectedStop={selectedStop}
            selectedBusId={selectedBusId}
            onSelectBus={handleSelectBus}
            snap={snap}
            setSnap={setSnap}
          />
        ) : null}

        <MapArea>
          {isDesktop ? (
            <DesktopStopSwitcherDock>
              <BusStopSwitcher
                options={stopSwitcherOptions}
                selectedStopId={selectedStop.id}
                onSelectStop={handleSelectStop}
              />
            </DesktopStopSwitcherDock>
          ) : null}

          <BusInteractiveMap
            activeStops={visibleStops}
            selectedStopId={selectedStop.id}
            selectedBus={selectedBus}
            center={center}
            routeViewportPadding={routeViewportPadding}
            onSelectStop={handleSelectStop}
            mapFocusTrigger={mapFocusTrigger}
          />
        </MapArea>

        {!isDesktop ? (
          <BusMapPanel
            key={selectedCategory}
            selectedStop={selectedStop}
            selectedBusId={selectedBusId}
            onSelectBus={handleSelectBus}
            stopOptions={stopSwitcherOptions}
            selectedStopId={selectedStop.id}
            onSelectStop={handleSelectStop}
            snap={snap}
            setSnap={setSnap}
            viewMode={viewMode}
            onChangeViewMode={handleChangeView}
          />
        ) : null}
      </PageWrapper>
    </>
  );
}

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  height: calc(100dvh - ${MOBILE_HEADER_SAFE_TOP}px);
  margin-top: -${MOBILE_HEADER_OVERLAY_OFFSET}px;
  position: relative;
  overflow: hidden;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: clamp(340px, 28vw, 410px) minmax(0, 1fr);
    gap: 20px;
    height: 100%;
    min-height: 0;
    margin-top: 0;
    padding-bottom: 0;
    overflow: hidden;
  }
`;

const ListPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  height: calc(100dvh - ${MOBILE_HEADER_SAFE_TOP}px);
  margin-top: -${MOBILE_HEADER_OVERLAY_OFFSET}px;
  padding: ${MOBILE_FULL_HEADER_OFFSET}px ${MOBILE_PAGE_GUTTER} 16px;
  box-sizing: border-box;
  overflow: hidden;
`;

const ListPanelArea = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  > * {
    flex: 1;
  }
`;

const MapArea = styled.div`
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;

  @media ${DESKTOP_MEDIA} {
    position: relative;
    min-width: 0;
    border-radius: 28px;
    overflow: hidden;
    background: var(--bg-base);
    border: 1px solid rgba(64, 113, 185, 0.1);
  }
`;

const DesktopStopSwitcherDock = styled.div`
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 2;
  display: flex;
  max-width: min(calc(100% - 40px), 420px);
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;

const FallbackWrapper = styled.div`
  padding: 0 16px;
  box-sizing: border-box;
`;

const FallbackCard = styled.div`
  width: 100%;
  padding: 20px;
  border-radius: 24px;
  background: var(--bg-base);
  box-shadow: 0 12px 24px rgba(20, 35, 67, 0.08);
  color: rgb(53, 80, 109);
  font-size: 14px;
  line-height: 1.6;
  word-break: keep-all;
`;
