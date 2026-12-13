import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import styled from "styled-components";

import { postApiLogs } from "@/apis/members";
import Map from "@/components/map/components/KakaoMap";
import MapSearchHeader from "@/components/map/components/MapSearchHeader";
import PlaceListPanel from "@/components/map/components/PlaceListPanel";
import ImageModal from "@/components/mobile/chat/ImageModal";
import {
  BOTTOM_SHEET_HEIGHT,
  TabType,
} from "@/components/map/constants/mapConfig";
import {
  CampusCoord,
  CampusFilterType,
  CampusPlaceEntry,
  MICHUHOL_COORD,
  SONGDO_COORD,
  findSchoolEntryByRoom,
  getEntriesByTab,
} from "@/components/map/utils/campusSearch";
import { useHeader } from "@/context/HeaderContext";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileCampusPage() {
  const [selectedTab, setSelectedTab] = useState<TabType>("학교");
  const [campusFilter, setCampusFilter] = useState<CampusFilterType>("전체");
  const [searchQuery, setSearchQuery] = useState("");
  const [map, setMap] = useState<kakao.maps.Map | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<CampusPlaceEntry | null>(null);
  const [snap, setSnap] = useState<string | number | null>(
    BOTTOM_SHEET_HEIGHT.DEFAULT,
  );
  const [isTracking, setIsTracking] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(DESKTOP_MEDIA).matches
      : false,
  );
  const [selectedCoord, setSelectedCoord] = useState<CampusCoord>(SONGDO_COORD);
  const [isOffsetEnabled, setIsOffsetEnabled] = useState(true);
  const [mapMoveTrigger, setMapMoveTrigger] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
  } | null>(null);

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const roomSearchQuery = searchParams.get("search");

  const isCampus = useMemo(
    () => location.pathname.includes("/campus"),
    [location.pathname],
  );

  const entries = useMemo(
    () => getEntriesByTab(selectedTab, campusFilter),
    [selectedTab, campusFilter],
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timerId = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => window.clearTimeout(timerId);
  }, [toastMessage]);

  useEffect(() => {
    if (!previewImage && document.body.style.pointerEvents === "none") {
      document.body.style.pointerEvents = "";
    }
  }, [previewImage]);

  const handleSearchFocus = useCallback(() => {
    if (!isDesktop && snap === BOTTOM_SHEET_HEIGHT.MAX) {
      setSnap(BOTTOM_SHEET_HEIGHT.DEFAULT);
    }
  }, [isDesktop, snap]);

  const moveToCoord = useCallback(
    (coord: CampusCoord, enableOffset = true) => {
      setIsOffsetEnabled(enableOffset);
      setSelectedCoord(coord);
      setMapMoveTrigger((prev) => prev + 1);

      if (map && window.kakao?.maps) {
        let lat = coord.X;
        const lng = coord.Y;
        if (!isDesktop && enableOffset) {
          const activeSnap =
            typeof snap === "number" ? snap : BOTTOM_SHEET_HEIGHT.DEFAULT;
          const offset = activeSnap * 0.0018;
          lat -= offset;
        }
        map.panTo(new window.kakao.maps.LatLng(lat, lng));
      }
    },
    [map, isDesktop, snap],
  );

  const focusEntry = useCallback(
    (entry: CampusPlaceEntry, source: "List" | "Marker" | "Search") => {
      if (entry.tab !== selectedTab) {
        setSelectedTab(entry.tab);
      }
      if (
        entry.tab === "학교" &&
        campusFilter !== "전체" &&
        entry.campus &&
        entry.campus !== campusFilter
      ) {
        setCampusFilter("전체");
      }

      if (source !== "Marker") {
        mixpanelTrack.campusMapPlaceSelected(
          entry.title,
          entry.place.category ?? "",
          "List",
        );
      }

      setSelectedEntry(entry);
      setIsTracking(false);

      if (!isDesktop) {
        setSnap(BOTTOM_SHEET_HEIGHT.DEFAULT);
      }

      if (map) {
        map.setLevel(3);
      }

      moveToCoord(
        {
          X: Number(entry.place.latitude),
          Y: Number(entry.place.longitude),
        },
        true,
      );
    },
    [selectedTab, campusFilter, isDesktop, map, moveToCoord],
  );

  const handleSelectTab = useCallback(
    (tab: TabType) => {
      mixpanelTrack.campusMapTabSwitched(tab);
      setSelectedTab(tab);
      setSelectedEntry(null);
      setIsTracking(false);

      if (!isDesktop) {
        setSnap(BOTTOM_SHEET_HEIGHT.DEFAULT);
      }

      if (map) {
        map.setLevel(4);
      }

      const targetCoord =
        tab === "학교" && campusFilter === "미추홀캠퍼스"
          ? MICHUHOL_COORD
          : SONGDO_COORD;
      moveToCoord(targetCoord, true);
    },
    [campusFilter, isDesktop, map, moveToCoord],
  );

  const handleSelectCampusFilter = useCallback(
    (filter: CampusFilterType) => {
      setCampusFilter(filter);
      setSelectedEntry(null);
      setIsTracking(false);

      if (map) {
        map.setLevel(4);
      }

      moveToCoord(
        filter === "미추홀캠퍼스" ? MICHUHOL_COORD : SONGDO_COORD,
        true,
      );
    },
    [map, moveToCoord],
  );

  const handleBackToList = useCallback(() => {
    setSelectedEntry(null);
    if (!isDesktop) {
      setSnap(BOTTOM_SHEET_HEIGHT.DEFAULT);
    }
  }, [isDesktop]);

  const handleCloseDetail = useCallback(() => {
    setSelectedEntry(null);
    if (!isDesktop) {
      setSnap(BOTTOM_SHEET_HEIGHT.MIN);
    }
  }, [isDesktop]);

  useHeader(
    isCampus
      ? {
          title: "캠퍼스맵",
          immersive: true,
        }
      : undefined,
  );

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
    if (!isCampus) {
      return;
    }

    const logApi = async () => {
      await postApiLogs("/api/campusmap");
    };

    void logApi();
  }, [isCampus]);

  // 강의 상세에서 "강의실 위치 보기"로 진입한 경우(?search=) 해당 건물을
  // 학교 탭에서 찾아 포커스한다.
  useEffect(() => {
    if (!isCampus || !roomSearchQuery) {
      return;
    }

    const entry = findSchoolEntryByRoom(roomSearchQuery);
    if (!entry) {
      showToast("해당 강의실의 건물 정보를 찾지 못했어요");
      return;
    }

    setSelectedTab("학교");
    setCampusFilter("전체");
    setSelectedEntry(entry);
    setIsTracking(false);
    if (!isDesktop) {
      setSnap(BOTTOM_SHEET_HEIGHT.DEFAULT);
    }
    if (map) {
      map.setLevel(3);
    }
    moveToCoord(
      {
        X: Number(entry.place.latitude),
        Y: Number(entry.place.longitude),
      },
      true,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCampus, roomSearchQuery]);

  useLayoutEffect(() => {
    if (!isCampus || typeof window === "undefined") {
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
  }, [isCampus]);

  const viewXY = useMemo(() => {
    if (isDesktop || !isOffsetEnabled) {
      return {
        X: selectedCoord.X,
        Y: selectedCoord.Y,
      };
    }

    const activeSnap =
      typeof snap === "number" ? snap : BOTTOM_SHEET_HEIGHT.DEFAULT;
    const offset = activeSnap * 0.0018;
    return {
      X: selectedCoord.X - offset,
      Y: selectedCoord.Y,
    };
  }, [selectedCoord, isDesktop, isOffsetEnabled, snap]);

  // 바텀시트 snap 높이 변경 시 지도를 위/아래로 연동 패닝
  useEffect(() => {
    if (!isDesktop && map && isOffsetEnabled && window.kakao?.maps) {
      let lat = selectedCoord.X;
      const lng = selectedCoord.Y;
      const activeSnap =
        typeof snap === "number" ? snap : BOTTOM_SHEET_HEIGHT.DEFAULT;
      const offset = activeSnap * 0.0018;
      lat -= offset;
      map.panTo(new window.kakao.maps.LatLng(lat, lng));
    }
  }, [snap, map, isDesktop, isOffsetEnabled, selectedCoord]);

  const bottomControlOffset = useMemo(() => {
    const activeSnap =
      typeof snap === "number" ? snap : BOTTOM_SHEET_HEIGHT.DEFAULT;
    const clampedSnap = Math.min(activeSnap, BOTTOM_SHEET_HEIGHT.DEFAULT);
    return `calc(${clampedSnap * 100}dvh + 16px)`;
  }, [snap]);

  return (
    <MobileCampusPageWrapper>
      {isDesktop && (
        <PlaceListPanel
          isOpen={isCampus}
          isDesktop
          entries={entries}
          selectedTab={selectedTab}
          onSelectTab={handleSelectTab}
          campusFilter={campusFilter}
          onSelectCampusFilter={handleSelectCampusFilter}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          onSelectSearchResult={(entry) => focusEntry(entry, "Search")}
          onSearchFocus={handleSearchFocus}
          selectedEntry={selectedEntry}
          onSelectEntry={(entry) => focusEntry(entry, "List")}
          onBackToList={handleBackToList}
          onCloseDetail={handleCloseDetail}
          onPreviewImage={(url, title) => setPreviewImage({ url, title })}
          snap={snap}
          setSnap={setSnap}
        />
      )}

      <MapWrapper>
        {!isDesktop && (
          <MapSearchHeader
            isDesktop={false}
            selectedTab={selectedTab}
            onSelectTab={handleSelectTab}
            campusFilter={campusFilter}
            onSelectCampusFilter={handleSelectCampusFilter}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            onSelectSearchResult={(entry) => focusEntry(entry, "Search")}
            onSearchFocus={handleSearchFocus}
          />
        )}

        <Map
          entries={entries}
          selectedEntryId={selectedEntry?.id ?? null}
          onSelectEntry={(entry) => focusEntry(entry, "Marker")}
          viewXY={viewXY}
          mapMoveTrigger={mapMoveTrigger}
          setMap={setMap}
          setSelectedCoord={moveToCoord}
          isTracking={isTracking}
          setIsTracking={setIsTracking}
          onLocationNotice={showToast}
          bottomControlOffset={bottomControlOffset}
        />

        {toastMessage && (
          <ToastBanner role="status" aria-live="polite">
            {toastMessage}
          </ToastBanner>
        )}
      </MapWrapper>

      {!isDesktop && (
        <PlaceListPanel
          isOpen={isCampus}
          isDesktop={false}
          entries={entries}
          selectedTab={selectedTab}
          onSelectTab={handleSelectTab}
          campusFilter={campusFilter}
          onSelectCampusFilter={handleSelectCampusFilter}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          onSelectSearchResult={(entry) => focusEntry(entry, "Search")}
          onSearchFocus={handleSearchFocus}
          selectedEntry={selectedEntry}
          onSelectEntry={(entry) => focusEntry(entry, "List")}
          onBackToList={handleBackToList}
          onCloseDetail={handleCloseDetail}
          onPreviewImage={(url, title) => setPreviewImage({ url, title })}
          snap={snap}
          setSnap={setSnap}
        />
      )}

      <ImageModal
        imageUrl={previewImage?.url ?? null}
        isOpen={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewImage(null);
          }
        }}
        senderName={previewImage?.title}
      />
    </MobileCampusPageWrapper>
  );
}

const MobileCampusPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  flex: 1;
  height: 100dvh;
  box-sizing: border-box;
  position: relative;
  overflow: hidden;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: clamp(340px, 27vw, 400px) minmax(0, 1fr);
    gap: 20px;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
`;

const MapWrapper = styled.div`
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  position: relative;

  @media ${DESKTOP_MEDIA} {
    min-width: 0;
    border-radius: 28px;
    overflow: hidden;
    background: var(--bg-base);
    border: 1px solid var(--border-default);
  }
`;

const ToastBanner = styled.div`
  position: fixed;
  top: calc(var(--header-height, 76px) + 104px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  max-width: calc(100vw - 32px);
  padding: 10px 16px;
  border-radius: 999px;
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  box-shadow: 0 8px 20px rgba(25, 31, 40, 0.2);
  pointer-events: none;

  @media ${DESKTOP_MEDIA} {
    position: absolute;
    top: 20px;
  }
`;
