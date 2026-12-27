import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { motion, useMotionValue, useTransform } from "motion/react";

import { postApiLogs } from "@/apis/members";
import MapTopScrim from "@/components/common/map/MapTopScrim";
import {
  computeSheetSnapMetrics,
  type MapSheetSnap,
} from "@/components/common/map/mapSheetPhysics";
import Map from "@/components/map/components/KakaoMap";
import CampusHeaderTitle from "@/components/map/components/CampusHeaderTitle";
import MapSearchHeader from "@/components/map/components/MapSearchHeader";
import PlaceCreateSheet from "@/components/map/components/PlaceCreateSheet";
import PlaceEditSheet from "@/components/map/components/PlaceEditSheet";
import PlaceListPanel from "@/components/map/components/PlaceListPanel";
import PlaceReportModal from "@/components/map/components/PlaceReportModal";
import PlaceRevisionSheet from "@/components/map/components/PlaceRevisionSheet";
import ImageModal from "@/components/mobile/chat/ImageModal";
import {
  CAMPUS_SHEET_CONFIG,
  TabType,
} from "@/components/map/constants/mapConfig";
import {
  CampusCoord,
  CampusFilterType,
  CampusPlaceEntry,
  JEMULPO_COORD,
  MICHUHOL_COORD,
  SONGDO_COORD,
  findSchoolEntryByRoom,
  getEntriesByTab,
} from "@/components/map/utils/campusSearch";
import { mapTabToServerCategory } from "@/components/map/utils/placeForm";
import { useHeader } from "@/context/HeaderContext";
import { useCampusPlacesQuery } from "@/hooks/useCampusPlaces";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import useUserStore from "@/stores/useUserStore";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileCampusPage() {
  const [selectedTab, setSelectedTab] = useState<TabType>("학교");
  const [campusFilter, setCampusFilter] = useState<CampusFilterType>("전체");
  const [searchQuery, setSearchQuery] = useState("");
  const [map, setMap] = useState<kakao.maps.Map | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<CampusPlaceEntry | null>(null);
  const [hoveredEntryId, setHoveredEntryId] = useState<string | null>(null);
  const [snap, setSnap] = useState<MapSheetSnap>("default");
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [isSkyview, setIsSkyview] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(DESKTOP_MEDIA).matches
      : false,
  );
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight : 844,
  );
  const [selectedCoord, setSelectedCoord] = useState<CampusCoord>(SONGDO_COORD);
  const [isOffsetEnabled, setIsOffsetEnabled] = useState(true);
  const [mapMoveTrigger, setMapMoveTrigger] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [editingEntry, setEditingEntry] = useState<CampusPlaceEntry | null>(null);
  const [revisionEntry, setRevisionEntry] = useState<CampusPlaceEntry | null>(null);
  const [reportingEntry, setReportingEntry] = useState<CampusPlaceEntry | null>(null);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedCoord, setPickedCoord] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  const preDetailSnapRef = useRef<MapSheetSnap>("default");

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const roomSearchQuery = searchParams.get("search");
  const isAuthenticated = useUserStore((state) =>
    Boolean(state.tokenInfo.accessToken),
  );
  const {
    entries: allEntries,
    isLoading: isPlacesLoading,
    refetch: refetchPlaces,
  } = useCampusPlacesQuery();

  const isCampus = useMemo(
    () => location.pathname.includes("/campus"),
    [location.pathname],
  );

  const entries = useMemo(
    () => getEntriesByTab(selectedTab, campusFilter, allEntries),
    [selectedTab, campusFilter, allEntries],
  );

  const activeSelectedEntry = useMemo(() => {
    if (!selectedEntry) return null;
    return allEntries.find((entry) => entry.id === selectedEntry.id) ?? selectedEntry;
  }, [selectedEntry, allEntries]);

  const sheetMetrics = useMemo(
    () =>
      computeSheetSnapMetrics(viewportHeight, {
        peekHeightPx: CAMPUS_SHEET_CONFIG.PEEK_HEIGHT_PX,
        defaultRatio: CAMPUS_SHEET_CONFIG.DEFAULT_RATIO,
        topClearancePx: CAMPUS_SHEET_CONFIG.TOP_CLEARANCE_PX,
      }),
    [viewportHeight],
  );

  const sheetVisibleHeightMv = useMotionValue(sheetMetrics.visibleHeights.default);
  const mobilePickBarY = useTransform(sheetVisibleHeightMv, (h) => -(h + 12));

  const mobileSettledSheetHeightPx =
    snap === "min"
      ? sheetMetrics.visibleHeights.min
      : sheetMetrics.visibleHeights.default;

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

  useEffect(() => {
    const handleResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  const handleSearchFocus = useCallback(() => {
    if (!isDesktop && snap === "max") {
      setSnap("default");
    }
  }, [isDesktop, snap]);

  const moveToCoord = useCallback(
    (coord: CampusCoord, enableOffset = true) => {
      setIsOffsetEnabled(enableOffset);
      setSelectedCoord(coord);
      setMapMoveTrigger((prev) => prev + 1);
    },
    [],
  );

  const handleUserDragStart = useCallback(() => {
    setIsOffsetEnabled(false);
  }, []);

  const focusEntry = useCallback(
    (entry: CampusPlaceEntry, source: "List" | "Marker" | "Search") => {
      if (!selectedEntry) {
        preDetailSnapRef.current = snap;
      }

      if (entry.tab !== selectedTab) {
        setSelectedTab(entry.tab);
      }
      if (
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
      setHoveredEntryId(null);
      setIsTracking(false);

      if (isDesktop) {
        if (desktopCollapsed) {
          setDesktopCollapsed(false);
        }
      } else {
        setSnap("default");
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
    [selectedEntry, snap, selectedTab, campusFilter, isDesktop, desktopCollapsed, map, moveToCoord],
  );

  const handleSelectTab = useCallback(
    (tab: TabType) => {
      mixpanelTrack.campusMapTabSwitched(tab);
      setSelectedTab(tab);
      setSelectedEntry(null);
      setHoveredEntryId(null);
      setIsTracking(false);

      if (!isDesktop) {
        setSnap("default");
      }

      if (map) {
        map.setLevel(4);
      }

      const targetCoord =
        campusFilter === "제물포캠퍼스"
          ? JEMULPO_COORD
          : campusFilter === "미추홀캠퍼스"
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
      setHoveredEntryId(null);
      setIsTracking(false);

      if (map) {
        map.setLevel(4);
      }

      moveToCoord(
        filter === "제물포캠퍼스"
          ? JEMULPO_COORD
          : filter === "미추홀캠퍼스"
            ? MICHUHOL_COORD
            : SONGDO_COORD,
        true,
      );
    },
    [map, moveToCoord],
  );

  // 뒤로가기 스택 핸들러가 히스토리를 정리하므로 여기서는 상태만 직전 목록으로 복원한다.
  const handleBackToList = useCallback(() => {
    setSelectedEntry(null);
    if (!isDesktop) {
      const restoreSnap = preDetailSnapRef.current;
      setSnap(restoreSnap === "min" ? "default" : restoreSnap);
    }
  }, [isDesktop]);

  const handleCancelPinPick = useCallback(() => {
    setIsPickingLocation(false);
  }, []);

  // LIFO 뒤로가기 스택: 장소 상세 / 위치 선택 → 직전 목록으로 복귀
  useSheetBackHandler(Boolean(activeSelectedEntry), handleBackToList);
  useSheetBackHandler(isPickingLocation, handleCancelPinPick);

  // 상위 모달/시트가 열려 있지 않을 때 Escape 키로 위치 선택 취소 또는 상세→목록 복귀
  useEffect(() => {
    const hasChildOverlay = Boolean(
      previewImage || editingEntry || revisionEntry || reportingEntry || pickedCoord,
    );
    if (hasChildOverlay) return;
    if (!isPickingLocation && !activeSelectedEntry) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isPickingLocation) {
        handleCancelPinPick();
      } else if (activeSelectedEntry) {
        handleBackToList();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    previewImage,
    editingEntry,
    revisionEntry,
    reportingEntry,
    pickedCoord,
    isPickingLocation,
    activeSelectedEntry,
    handleCancelPinPick,
    handleBackToList,
  ]);

  const headerTitle = useMemo(
    () => (
      <CampusHeaderTitle
        campusFilter={campusFilter}
        onSelectCampusFilter={handleSelectCampusFilter}
      />
    ),
    [campusFilter, handleSelectCampusFilter],
  );

  useHeader(
    isCampus
      ? {
          title: headerTitle,
          immersive: true,
          noBlur: true,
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

    const entry = findSchoolEntryByRoom(roomSearchQuery, allEntries);
    if (!entry) {
      showToast("해당 강의실의 건물 정보를 찾지 못했어요");
      return;
    }

    setSelectedTab("학교");
    setCampusFilter("전체");
    setSelectedEntry(entry);
    setIsTracking(false);
    if (isDesktop) {
      setDesktopCollapsed(false);
    } else {
      setSnap("default");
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

  const handleStartAddPlace = useCallback(() => {
    if (!isAuthenticated) {
      showToast("로그인 후 새 장소를 등록할 수 있어요");
      return;
    }
    setSelectedEntry(null);
    setIsPickingLocation(true);
    if (!isDesktop) {
      setSnap("min");
    }
  }, [isAuthenticated, isDesktop, showToast]);

  const handleConfirmPickedLocation = useCallback(() => {
    const center = map?.getCenter();
    const latitude = center ? center.getLat() : selectedCoord.X;
    const longitude = center ? center.getLng() : selectedCoord.Y;
    setPickedCoord({ latitude, longitude });
    setIsPickingLocation(false);
  }, [map, selectedCoord]);

  const handleEditPlace = useCallback(
    (entry: CampusPlaceEntry) => {
      if (!isAuthenticated) {
        showToast("로그인 후 장소 정보를 수정할 수 있어요");
        return;
      }
      setEditingEntry(entry);
    },
    [isAuthenticated, showToast],
  );

  const handleReportPlace = useCallback(
    (entry: CampusPlaceEntry) => {
      if (!isAuthenticated) {
        showToast("로그인 후 신고할 수 있어요");
        return;
      }
      setReportingEntry(entry);
    },
    [isAuthenticated, showToast],
  );

  return (
    <CampusViewportRoot>
      <MapTopScrim isSkyview={isSkyview} />

      {!isDesktop && (
        <MapSearchHeader
          isDesktop={false}
          selectedTab={selectedTab}
          onSelectTab={handleSelectTab}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          onSelectSearchResult={(entry) => focusEntry(entry, "Search")}
          onSearchFocus={handleSearchFocus}
          allEntries={allEntries}
        />
      )}

      <Map
        isDesktop={isDesktop}
        desktopPanelCollapsed={desktopCollapsed}
        entries={entries}
        selectedEntryId={activeSelectedEntry?.id ?? null}
        hoveredEntryId={hoveredEntryId}
        onSelectEntry={(entry) => focusEntry(entry, "Marker")}
        viewXY={selectedCoord}
        mapMoveTrigger={mapMoveTrigger}
        offsetEnabled={isOffsetEnabled}
        mobileSettledSheetHeightPx={mobileSettledSheetHeightPx}
        setMap={setMap}
        setSelectedCoord={moveToCoord}
        onUserDragStart={handleUserDragStart}
        isTracking={isTracking}
        setIsTracking={setIsTracking}
        isSkyview={isSkyview}
        onToggleSkyview={() => setIsSkyview((prev) => !prev)}
        onLocationNotice={showToast}
        mobileControlsOffsetY={sheetVisibleHeightMv}
        onStartAddPlace={handleStartAddPlace}
        isPickingLocation={isPickingLocation}
      />

      {isPickingLocation && (
        <>
          <PinCrosshair aria-hidden="true">
            <PinCrosshairInner />
          </PinCrosshair>
          {isDesktop ? (
            <DesktopPinPickBar>
              <PinPickHint>지도를 움직여 등록할 위치를 맞춰주세요</PinPickHint>
              <PinPickActions>
                <PinPickCancelButton type="button" onClick={handleCancelPinPick}>
                  취소
                </PinPickCancelButton>
                <PinPickConfirmButton
                  type="button"
                  onClick={handleConfirmPickedLocation}
                >
                  이 위치에 등록하기
                </PinPickConfirmButton>
              </PinPickActions>
            </DesktopPinPickBar>
          ) : (
            <MobilePinPickBar style={{ y: mobilePickBarY }}>
              <PinPickHint>지도를 움직여 등록할 위치를 맞춰주세요</PinPickHint>
              <PinPickActions>
                <PinPickCancelButton type="button" onClick={handleCancelPinPick}>
                  취소
                </PinPickCancelButton>
                <PinPickConfirmButton
                  type="button"
                  onClick={handleConfirmPickedLocation}
                >
                  이 위치에 등록하기
                </PinPickConfirmButton>
              </PinPickActions>
            </MobilePinPickBar>
          )}
        </>
      )}

      {toastMessage && (
        <ToastBanner role="status" aria-live="polite">
          {toastMessage}
        </ToastBanner>
      )}

      <PlaceListPanel
        isDesktop={isDesktop}
        desktopCollapsed={desktopCollapsed}
        onToggleDesktopCollapse={() => setDesktopCollapsed((prev) => !prev)}
        entries={entries}
        allEntries={allEntries}
        isLoading={isPlacesLoading}
        selectedTab={selectedTab}
        onSelectTab={handleSelectTab}
        campusFilter={campusFilter}
        onResetCampusFilter={() => handleSelectCampusFilter("전체")}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        onSelectSearchResult={(entry) => focusEntry(entry, "Search")}
        onSearchFocus={handleSearchFocus}
        selectedEntry={activeSelectedEntry}
        onSelectEntry={(entry) => focusEntry(entry, "List")}
        onHoverEntry={setHoveredEntryId}
        onBackToList={handleBackToList}
        onPreviewImage={(url, title) => setPreviewImage({ url, title })}
        onEditPlace={handleEditPlace}
        onOpenRevisions={(entry) => setRevisionEntry(entry)}
        onReportPlace={handleReportPlace}
        snap={snap}
        setSnap={setSnap}
        sheetVisibleHeightMv={sheetVisibleHeightMv}
      />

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

      {editingEntry && editingEntry.placeId != null && (
        <PlaceEditSheet
          key={`${editingEntry.id}-${editingEntry.currentVersion ?? 1}`}
          entry={editingEntry}
          onClose={() => setEditingEntry(null)}
          onSuccess={showToast}
          onReloadLatest={async () => {
            await refetchPlaces();
          }}
        />
      )}

      {revisionEntry && revisionEntry.placeId != null && (
        <PlaceRevisionSheet
          key={`rev-${revisionEntry.id}`}
          entry={
            allEntries.find((entry) => entry.id === revisionEntry.id) ?? revisionEntry
          }
          isAuthenticated={isAuthenticated}
          onRequireAuth={() => showToast("로그인 후 되돌리기를 이용할 수 있어요")}
          onClose={() => setRevisionEntry(null)}
          onSuccess={showToast}
        />
      )}

      {pickedCoord && (
        <PlaceCreateSheet
          key={`create-${pickedCoord.latitude}-${pickedCoord.longitude}`}
          initialCoord={pickedCoord}
          initialCategory={mapTabToServerCategory(selectedTab)}
          onRepickLocation={() => {
            setPickedCoord(null);
            setIsPickingLocation(true);
            if (!isDesktop) {
              setSnap("min");
            }
          }}
          onClose={() => setPickedCoord(null)}
          onSuccess={showToast}
        />
      )}

      {reportingEntry && reportingEntry.placeId != null && (
        <PlaceReportModal
          key={`report-${reportingEntry.id}`}
          entry={reportingEntry}
          onClose={() => setReportingEntry(null)}
          onSuccess={showToast}
        />
      )}
    </CampusViewportRoot>
  );
}

const CampusViewportRoot = styled.div`
  position: relative;
  width: 100%;
  height: 100dvh;
  flex: 1;
  min-height: 0;
  overflow: hidden;
`;

const ToastBanner = styled.div`
  position: fixed;
  top: calc(var(--header-height, 76px) + 96px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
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
    top: 20px;
  }
`;

const PinCrosshair = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 20;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid var(--interactive-primary);
  background: rgba(0, 97, 255, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
`;

const PinCrosshairInner = styled.div`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--interactive-primary);
`;

const pinPickCardStyles = `
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 8px 24px rgba(25, 31, 40, 0.14);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const DesktopPinPickBar = styled.div`
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 40;
  width: 360px;
  ${pinPickCardStyles}
`;

const MobilePinPickBar = styled(motion.div)`
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: 0;
  z-index: 40;
  will-change: transform;
  ${pinPickCardStyles}
`;

const PinPickHint = styled.p`
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  text-align: center;
`;

const PinPickActions = styled.div`
  display: flex;
  gap: 8px;
`;

const PinPickCancelButton = styled.button`
  height: 42px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const PinPickConfirmButton = styled.button`
  flex: 1;
  height: 42px;
  border-radius: 12px;
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
