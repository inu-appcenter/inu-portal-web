import { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import styled, { keyframes } from "styled-components";
import { motion, useTransform, type MotionValue } from "motion/react";
import { Layers, Minus, Navigation, Plus } from "lucide-react";

import { useKakaoMapLoader } from "@/hooks/useKakaoMapLoader";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";
import { CAMPUS_SHEET_CONFIG, MAP_TAB_CONFIG } from "../constants/mapConfig";
import { CampusPlaceEntry } from "../utils/campusSearch";

type HeadingSource = "gps" | "compass" | null;
type LocationIssue = "denied" | "unavailable" | null;

const GPS_HEADING_MIN_SPEED = 0.8;
const GPS_HEADING_HOLD_MS = 2500;
const GPS_HEADING_SMOOTHING = 0.35;
const COMPASS_HEADING_SMOOTHING = 0.18;
const MOBILE_TOP_CHROME_PX = 164;

const normalizeAngle = (angle: number) => ((angle % 360) + 360) % 360;

const getShortestAngleDelta = (from: number, to: number) =>
  ((to - from + 540) % 360) - 180;

const smoothHeading = (
  previous: number | null,
  next: number,
  smoothingFactor: number,
) => {
  if (previous === null) {
    return normalizeAngle(next);
  }

  return normalizeAngle(
    previous + getShortestAngleDelta(previous, next) * smoothingFactor,
  );
};

const getScreenOrientationAngle = () => {
  if (typeof window === "undefined") {
    return 0;
  }

  if (
    window.screen?.orientation &&
    typeof window.screen.orientation.angle === "number"
  ) {
    return window.screen.orientation.angle;
  }

  const legacyOrientation = (window as Window & { orientation?: number }).orientation;
  return typeof legacyOrientation === "number" ? legacyOrientation : 0;
};

const getCompassHeading = (event: DeviceOrientationEvent) => {
  const iosEvent = event as DeviceOrientationEvent & {
    webkitCompassHeading?: number;
  };

  if (
    typeof iosEvent.webkitCompassHeading === "number" &&
    !Number.isNaN(iosEvent.webkitCompassHeading)
  ) {
    return normalizeAngle(iosEvent.webkitCompassHeading);
  }

  if (typeof event.alpha !== "number" || Number.isNaN(event.alpha)) {
    return null;
  }

  return normalizeAngle(360 - event.alpha + getScreenOrientationAngle());
};

const getGpsHeading = (coords: GeolocationCoordinates) => {
  if (typeof coords.heading !== "number" || Number.isNaN(coords.heading)) {
    return null;
  }

  if (typeof coords.speed === "number" && coords.speed < GPS_HEADING_MIN_SPEED) {
    return null;
  }

  return normalizeAngle(coords.heading);
};

function computeOffsetLatLng(
  map: kakao.maps.Map,
  coord: { X: number; Y: number },
  offsetPx: { x: number; y: number },
): kakao.maps.LatLng {
  const target = new window.kakao.maps.LatLng(coord.X, coord.Y);
  if (offsetPx.x === 0 && offsetPx.y === 0) {
    return target;
  }
  const projection = map.getProjection();
  if (!projection || typeof projection.pointFromCoords !== "function") {
    return target;
  }
  const point = projection.pointFromCoords(target);
  const shifted = new window.kakao.maps.Point(
    point.x + offsetPx.x,
    point.y + offsetPx.y,
  );
  return projection.coordsFromPoint(shifted);
}

interface Props {
  isDesktop: boolean;
  desktopPanelCollapsed?: boolean;
  entries: CampusPlaceEntry[];
  selectedEntryId: string | null;
  hoveredEntryId?: string | null;
  onSelectEntry: (entry: CampusPlaceEntry, source: "Marker") => void;
  viewXY: { X: number; Y: number };
  mapMoveTrigger: number;
  offsetEnabled: boolean;
  mobileSettledSheetHeightPx: number;
  setMap: (map: kakao.maps.Map | null) => void;
  setSelectedCoord: (coord: { X: number; Y: number }, enableOffset?: boolean) => void;
  onUserDragStart?: () => void;
  isTracking: boolean;
  setIsTracking: (isTracking: boolean) => void;
  isSkyview: boolean;
  onToggleSkyview: () => void;
  onLocationNotice?: (message: string) => void;
  mobileControlsOffsetY: MotionValue<number>;
  onStartAddPlace?: () => void;
  isPickingLocation?: boolean;
}

interface MarkerRecord {
  entry: CampusPlaceEntry;
  marker: kakao.maps.Marker;
  iconUrl: string;
}

const KakaoMap = ({
  isDesktop,
  desktopPanelCollapsed = false,
  entries,
  selectedEntryId,
  hoveredEntryId = null,
  onSelectEntry,
  viewXY,
  mapMoveTrigger,
  offsetEnabled,
  mobileSettledSheetHeightPx,
  setMap,
  setSelectedCoord,
  onUserDragStart,
  isTracking,
  setIsTracking,
  isSkyview,
  onToggleSkyview,
  onLocationNotice,
  mobileControlsOffsetY,
  onStartAddPlace,
  isPickingLocation = false,
}: Props) => {
  const { loading, error, retry } = useKakaoMapLoader();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const [mapInstance, setInternalMap] = useState<kakao.maps.Map | null>(null);

  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationIssue, setLocationIssue] = useState<LocationIssue>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [headingSource, setHeadingSource] = useState<HeadingSource>(null);
  const [showHeadingHint, setShowHeadingHint] = useState(false);

  const lastGpsHeadingAtRef = useRef(0);
  const hasShownHeadingHintRef = useRef(false);
  const isDraggingRef = useRef(false);
  const isTrackingRef = useRef(isTracking);
  const onSelectEntryRef = useRef(onSelectEntry);
  const onUserDragStartRef = useRef(onUserDragStart);

  const mobileControlsY = useTransform(mobileControlsOffsetY, (h) => -(h + 12));

  useEffect(() => {
    isTrackingRef.current = isTracking;
  }, [isTracking]);

  useEffect(() => {
    onSelectEntryRef.current = onSelectEntry;
  }, [onSelectEntry]);

  useEffect(() => {
    onUserDragStartRef.current = onUserDragStart;
  }, [onUserDragStart]);

  const computeCenterOffsetPx = useMemo(() => {
    if (!offsetEnabled) {
      return { x: 0, y: 0 };
    }
    if (isDesktop) {
      if (desktopPanelCollapsed) {
        return { x: 0, y: 0 };
      }
      // 좌측 플로팅 시트(left 16 + width 380 = 396px)의 절반만큼 지도 중심을 왼쪽으로 이동해 핀이 가시 영역 중앙에 오게 한다.
      return { x: -Math.round((CAMPUS_SHEET_CONFIG.DESKTOP_WIDTH_PX + 16) / 2), y: 0 };
    }
    // 모바일: 상단 검색 크롬(~164px)과 하단 시트 사이 가시 영역의 세로 중앙에 핀 배치
    const shiftY = Math.round((mobileSettledSheetHeightPx - MOBILE_TOP_CHROME_PX) / 2);
    return { x: 0, y: shiftY };
  }, [offsetEnabled, isDesktop, desktopPanelCollapsed, mobileSettledSheetHeightPx]);

  // 1. 지도 초기화 및 드래그·리사이즈 이벤트 등록
  useEffect(() => {
    if (loading || error || !containerRef.current || mapRef.current) return;
    if (!window.kakao?.maps) return;

    const options = {
      center: new window.kakao.maps.LatLng(viewXY.X, viewXY.Y),
      level: 4,
    };

    const map = new window.kakao.maps.Map(containerRef.current, options);
    mapRef.current = map;
    setInternalMap(map);
    setMap(map);

    const timerId = window.setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.relayout();
        const center = computeOffsetLatLng(mapRef.current, viewXY, computeCenterOffsetPx);
        mapRef.current.setCenter(center);
      }
    }, 100);

    window.kakao.maps.event.addListener(map, "dragstart", () => {
      isDraggingRef.current = true;
      onUserDragStartRef.current?.();
      if (isTrackingRef.current) {
        setIsTracking(false);
      }
    });

    window.kakao.maps.event.addListener(map, "dragend", () => {
      isDraggingRef.current = false;
    });

    window.kakao.maps.event.addListener(map, "idle", () => {
      isDraggingRef.current = false;
    });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      resizeObserver = new ResizeObserver(() => {
        mapRef.current?.relayout();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(timerId);
      resizeObserver?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error]);

  // 2. 외부 스카이뷰 상태 반영
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.kakao?.maps) return;
    map.setMapTypeId(
      isSkyview
        ? window.kakao.maps.MapTypeId.HYBRID
        : window.kakao.maps.MapTypeId.ROADMAP,
    );
  }, [isSkyview, mapInstance]);

  // 3. 외부 이동 트리거 감지 시 픽셀 투영 오프셋 적용 panTo
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mapMoveTrigger === 0 || !window.kakao?.maps) return;

    const targetLatLng = computeOffsetLatLng(map, viewXY, computeCenterOffsetPx);
    map.panTo(targetLatLng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapMoveTrigger]);

  // 4. 실시간 위치 추적
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationIssue("unavailable");
      return;
    }

    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    };

    const handlePositionSuccess = (pos: GeolocationPosition) => {
      const { latitude, longitude, speed } = pos.coords;
      setLocationIssue(null);
      setMyLocation((prev) =>
        prev &&
        Math.abs(prev.lat - latitude) < 0.0000001 &&
        Math.abs(prev.lng - longitude) < 0.0000001
          ? prev
          : { lat: latitude, lng: longitude },
      );

      if (!isTrackingRef.current || isDraggingRef.current) {
        return;
      }

      const gpsHeading = getGpsHeading(pos.coords);
      if (gpsHeading !== null) {
        lastGpsHeadingAtRef.current = Date.now();
        setHeading((prev) =>
          smoothHeading(prev, gpsHeading, GPS_HEADING_SMOOTHING),
        );
        setHeadingSource("gps");
      } else if (typeof speed === "number" && speed < GPS_HEADING_MIN_SPEED) {
        lastGpsHeadingAtRef.current = 0;
      }
    };

    const handlePositionError = (err: GeolocationPositionError) => {
      if (err.code === err.PERMISSION_DENIED) {
        setLocationIssue("denied");
      }
    };

    navigator.geolocation.getCurrentPosition(
      handlePositionSuccess,
      handlePositionError,
      options,
    );

    const watchId = navigator.geolocation.watchPosition(
      handlePositionSuccess,
      handlePositionError,
      options,
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isTracking]);

  // 5. 기기 방향 감지
  useEffect(() => {
    if (!isTracking) {
      return;
    }

    const orientationEventName =
      "ondeviceorientationabsolute" in window
        ? "deviceorientationabsolute"
        : "deviceorientation";

    const handleOrientation = (event: Event) => {
      if (isDraggingRef.current) {
        return;
      }

      const compassHeading = getCompassHeading(event as DeviceOrientationEvent);
      if (compassHeading === null) {
        return;
      }

      if (Date.now() - lastGpsHeadingAtRef.current < GPS_HEADING_HOLD_MS) {
        return;
      }

      setHeading((prev) =>
        smoothHeading(prev, compassHeading, COMPASS_HEADING_SMOOTHING),
      );
      setHeadingSource("compass");
    };

    window.addEventListener(orientationEventName, handleOrientation, true);

    return () => {
      window.removeEventListener(orientationEventName, handleOrientation, true);
    };
  }, [isTracking]);

  useEffect(() => {
    if (!isTracking) {
      hasShownHeadingHintRef.current = false;
      setShowHeadingHint(false);
      return;
    }

    if (headingSource !== "compass") {
      setShowHeadingHint(false);
      return;
    }

    if (hasShownHeadingHintRef.current) {
      return;
    }

    hasShownHeadingHintRef.current = true;
    setShowHeadingHint(true);

    const timeoutId = window.setTimeout(() => {
      setShowHeadingHint(false);
    }, 4200);

    return () => window.clearTimeout(timeoutId);
  }, [headingSource, isTracking]);

  const handleZoom = (delta: -1 | 1) => {
    const map = mapRef.current;
    if (!map) return;
    const nextLevel = Math.max(1, Math.min(14, map.getLevel() + delta));
    map.setLevel(nextLevel, { animate: true });
  };

  // 6. 내 위치 버튼 클릭
  const handleMyLocationClick = async () => {
    const orientationCtor = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };

    if (typeof orientationCtor.requestPermission === "function") {
      try {
        await orientationCtor.requestPermission();
      } catch {
        // 권한 요청 거절 또는 미지원 기기에서는 나침반 콘 없이 위치만 표시
      }
    }

    if (locationIssue === "unavailable" || !navigator.geolocation) {
      onLocationNotice?.("이 환경에서는 위치 기능을 사용할 수 없어요");
      return;
    }

    if (locationIssue === "denied") {
      onLocationNotice?.("위치 권한을 허용하면 현재 위치를 볼 수 있어요");
      return;
    }

    if (!myLocation) {
      onLocationNotice?.("현재 위치를 확인하고 있어요");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          setMyLocation({ lat: latitude, lng: longitude });
          setLocationIssue(null);
          if (mapRef.current && window.kakao?.maps) {
            mapRef.current.setLevel(3);
            mapRef.current.panTo(new window.kakao.maps.LatLng(latitude, longitude));
          }
          setSelectedCoord({ X: latitude, Y: longitude }, false);
          setIsTracking(true);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setLocationIssue("denied");
            onLocationNotice?.("위치 권한을 허용하면 현재 위치를 볼 수 있어요");
          } else {
            onLocationNotice?.("현재 위치를 불러오지 못했어요");
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      );
      return;
    }

    mixpanelTrack.campusMapTrackingToggled(!isTracking);

    if (mapRef.current && window.kakao?.maps) {
      mapRef.current.setLevel(3);
      mapRef.current.panTo(new window.kakao.maps.LatLng(myLocation.lat, myLocation.lng));
    }

    setSelectedCoord({ X: myLocation.lat, Y: myLocation.lng }, false);
    setIsTracking(true);
  };

  // 7. 마커 동기화
  const markerRecordsRef = useRef<MarkerRecord[]>([]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.kakao?.maps) return;

    markerRecordsRef.current.forEach(({ marker }) => marker.setMap(null));
    markerRecordsRef.current = [];

    const records: MarkerRecord[] = entries.map((entry) => {
      const config = MAP_TAB_CONFIG[entry.tab];
      const iconUrl = config.getIcon(entry.place);
      const isSelected = entry.id === selectedEntryId;
      const isHovered = entry.id === hoveredEntryId;
      const size = isSelected
        ? new window.kakao.maps.Size(34, 48)
        : isHovered
          ? new window.kakao.maps.Size(30, 43)
          : new window.kakao.maps.Size(24, 35);
      const offset = isSelected
        ? new window.kakao.maps.Point(17, 48)
        : isHovered
          ? new window.kakao.maps.Point(15, 43)
          : new window.kakao.maps.Point(12, 35);

      const marker = new window.kakao.maps.Marker({
        position: new window.kakao.maps.LatLng(
          Number(entry.place.latitude),
          Number(entry.place.longitude),
        ),
        image: new window.kakao.maps.MarkerImage(iconUrl, size, { offset }),
        clickable: true,
        zIndex: isSelected ? 15 : isHovered ? 12 : 1,
      });

      marker.setMap(map);

      window.kakao.maps.event.addListener(marker, "click", () => {
        mixpanelTrack.campusMapPlaceSelected(
          entry.title,
          entry.place.category ?? "",
          "Marker",
        );
        setIsTracking(false);
        onSelectEntryRef.current(entry, "Marker");
      });

      return { entry, marker, iconUrl };
    });

    markerRecordsRef.current = records;

    return () => {
      records.forEach(({ marker }) => marker.setMap(null));
      markerRecordsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, mapInstance]);

  // 8. 선택·호버 마커 강조 및 라벨 오버레이
  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedEntryId) ?? null,
    [entries, selectedEntryId],
  );
  const hoveredEntry = useMemo(
    () =>
      hoveredEntryId && hoveredEntryId !== selectedEntryId
        ? (entries.find((entry) => entry.id === hoveredEntryId) ?? null)
        : null,
    [entries, hoveredEntryId, selectedEntryId],
  );

  const selectedLabelOverlayRef = useRef<kakao.maps.CustomOverlay | null>(null);
  const [selectedLabelContainer] = useState(() => document.createElement("div"));

  const hoverLabelOverlayRef = useRef<kakao.maps.CustomOverlay | null>(null);
  const [hoverLabelContainer] = useState(() => document.createElement("div"));

  useEffect(() => {
    if (!window.kakao?.maps) return;

    markerRecordsRef.current.forEach(({ entry, marker, iconUrl }) => {
      const isSelected = entry.id === selectedEntryId;
      const isHovered = entry.id === hoveredEntryId;
      const size = isSelected
        ? new window.kakao.maps.Size(34, 48)
        : isHovered
          ? new window.kakao.maps.Size(30, 43)
          : new window.kakao.maps.Size(24, 35);
      const offset = isSelected
        ? new window.kakao.maps.Point(17, 48)
        : isHovered
          ? new window.kakao.maps.Point(15, 43)
          : new window.kakao.maps.Point(12, 35);

      marker.setImage(new window.kakao.maps.MarkerImage(iconUrl, size, { offset }));
      marker.setZIndex(isSelected ? 15 : isHovered ? 12 : 1);
    });

    const map = mapRef.current;
    if (!map || !selectedEntry) {
      if (selectedLabelOverlayRef.current) {
        selectedLabelOverlayRef.current.setMap(null);
        selectedLabelOverlayRef.current = null;
      }
    } else {
      const position = new window.kakao.maps.LatLng(
        Number(selectedEntry.place.latitude),
        Number(selectedEntry.place.longitude),
      );
      if (!selectedLabelOverlayRef.current) {
        const overlay = new window.kakao.maps.CustomOverlay({
          position,
          content: selectedLabelContainer,
          yAnchor: 2.35,
          zIndex: 20,
        });
        overlay.setMap(map);
        selectedLabelOverlayRef.current = overlay;
      } else {
        selectedLabelOverlayRef.current.setPosition(position);
        selectedLabelOverlayRef.current.setMap(map);
      }
    }

    if (!map || !hoveredEntry) {
      if (hoverLabelOverlayRef.current) {
        hoverLabelOverlayRef.current.setMap(null);
        hoverLabelOverlayRef.current = null;
      }
    } else {
      const position = new window.kakao.maps.LatLng(
        Number(hoveredEntry.place.latitude),
        Number(hoveredEntry.place.longitude),
      );
      if (!hoverLabelOverlayRef.current) {
        const overlay = new window.kakao.maps.CustomOverlay({
          position,
          content: hoverLabelContainer,
          yAnchor: 2.2,
          zIndex: 18,
        });
        overlay.setMap(map);
        hoverLabelOverlayRef.current = overlay;
      } else {
        hoverLabelOverlayRef.current.setPosition(position);
        hoverLabelOverlayRef.current.setMap(map);
      }
    }
  }, [
    selectedEntryId,
    selectedEntry,
    selectedLabelContainer,
    hoveredEntryId,
    hoveredEntry,
    hoverLabelContainer,
    mapInstance,
  ]);

  useEffect(() => {
    return () => {
      selectedLabelOverlayRef.current?.setMap(null);
      hoverLabelOverlayRef.current?.setMap(null);
    };
  }, []);

  // 9. 내 위치 오버레이 관리
  const myLocationOverlayRef = useRef<kakao.maps.CustomOverlay | null>(null);
  const [myLocationContainer] = useState(() => document.createElement("div"));

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.kakao?.maps) return;

    if (!myLocation) {
      if (myLocationOverlayRef.current) {
        myLocationOverlayRef.current.setMap(null);
        myLocationOverlayRef.current = null;
      }
      return;
    }

    const position = new window.kakao.maps.LatLng(myLocation.lat, myLocation.lng);

    if (!myLocationOverlayRef.current) {
      const overlay = new window.kakao.maps.CustomOverlay({
        position,
        content: myLocationContainer,
        zIndex: 10,
      });
      overlay.setMap(map);
      myLocationOverlayRef.current = overlay;
    } else {
      myLocationOverlayRef.current.setPosition(position);
    }
  }, [myLocation, myLocationContainer, mapInstance]);

  useEffect(() => {
    return () => {
      myLocationOverlayRef.current?.setMap(null);
    };
  }, []);

  if (loading) {
    return (
      <StateContainer aria-busy="true" aria-label="캠퍼스 지도를 불러오는 중">
        <SkeletonMapGrid />
        <SkeletonPill>지도를 불러오는 중…</SkeletonPill>
      </StateContainer>
    );
  }

  if (error) {
    return (
      <StateContainer role="alert">
        <ErrorTitle>지도를 불러오지 못했어요</ErrorTitle>
        <ErrorDescription>네트워크 연결을 확인한 뒤 다시 시도해주세요</ErrorDescription>
        <RetryButton type="button" onClick={retry}>
          다시 시도하기
        </RetryButton>
      </StateContainer>
    );
  }

  return (
    <Container>
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {selectedEntry &&
        ReactDOM.createPortal(
          <SelectedPinLabel>{selectedEntry.title}</SelectedPinLabel>,
          selectedLabelContainer,
        )}

      {hoveredEntry &&
        ReactDOM.createPortal(
          <HoverPinLabel>{hoveredEntry.title}</HoverPinLabel>,
          hoverLabelContainer,
        )}

      {myLocation &&
        ReactDOM.createPortal(
          <MyLocationMarker>
            <DirectionShadow
              style={{
                transform: `rotate(${heading || 0}deg)`,
                opacity: isTracking && heading !== null ? 1 : 0,
                visibility: isTracking && heading !== null ? "visible" : "hidden",
                transition: "opacity 200ms ease-out",
              }}
            />
            <PulseDot />
            <MainDot />
          </MyLocationMarker>,
          myLocationContainer,
        )}

      {isDesktop ? (
        <>
          <DesktopTopRightControls>
            {!isPickingLocation && onStartAddPlace && (
              <AddPlacePill type="button" onClick={onStartAddPlace}>
                <Plus size={16} aria-hidden="true" />
                <span>장소 등록</span>
              </AddPlacePill>
            )}
            <SkyviewButton
              type="button"
              onClick={onToggleSkyview}
              $active={isSkyview}
              aria-pressed={isSkyview}
              aria-label={isSkyview ? "일반 지도로 보기" : "스카이뷰로 보기"}
            >
              <Layers size={16} aria-hidden="true" />
              <span>{isSkyview ? "지도" : "스카이뷰"}</span>
            </SkyviewButton>
          </DesktopTopRightControls>

          <DesktopBottomRightControls>
            <ZoomControlGroup role="group" aria-label="지도 확대 축소">
              <ZoomButton
                type="button"
                onClick={() => handleZoom(-1)}
                aria-label="지도 확대"
              >
                <Plus size={18} aria-hidden="true" />
              </ZoomButton>
              <ZoomDivider aria-hidden="true" />
              <ZoomButton
                type="button"
                onClick={() => handleZoom(1)}
                aria-label="지도 축소"
              >
                <Minus size={18} aria-hidden="true" />
              </ZoomButton>
            </ZoomControlGroup>

            <MyLocationButton
              type="button"
              onClick={() => void handleMyLocationClick()}
              $active={isTracking}
              aria-pressed={isTracking}
              aria-label="현재 위치로 이동"
            >
              <Navigation
                size={18}
                aria-hidden="true"
                fill={isTracking ? "var(--interactive-primary)" : "none"}
              />
            </MyLocationButton>
          </DesktopBottomRightControls>
        </>
      ) : (
        <MobileControlsBar style={{ y: mobileControlsY }}>
          <div>
            {!isPickingLocation && onStartAddPlace && (
              <AddPlacePill type="button" onClick={onStartAddPlace}>
                <Plus size={16} aria-hidden="true" />
                <span>장소 등록</span>
              </AddPlacePill>
            )}
          </div>
          <MobileRightStack>
            <SkyviewButton
              type="button"
              onClick={onToggleSkyview}
              $active={isSkyview}
              aria-pressed={isSkyview}
              aria-label={isSkyview ? "일반 지도로 보기" : "스카이뷰로 보기"}
            >
              <Layers size={16} aria-hidden="true" />
              <span>{isSkyview ? "지도" : "스카이뷰"}</span>
            </SkyviewButton>
            <MyLocationButton
              type="button"
              onClick={() => void handleMyLocationClick()}
              $active={isTracking}
              aria-pressed={isTracking}
              aria-label="현재 위치로 이동"
            >
              <Navigation
                size={18}
                aria-hidden="true"
                fill={isTracking ? "var(--interactive-primary)" : "none"}
              />
            </MyLocationButton>
          </MobileRightStack>
        </MobileControlsBar>
      )}

      {showHeadingHint && (
        <HeadingHint $isDesktop={isDesktop}>
          방향이 어긋나면 휴대폰을 8자 모양으로 천천히 움직여 보정해보세요
        </HeadingHint>
      )}
    </Container>
  );
};

export default KakaoMap;

const shimmer = keyframes`
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
`;

const Container = styled.div`
  width: 100%;
  height: 100%;
  position: relative;
`;

const StateContainer = styled.div`
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  box-sizing: border-box;
  background: var(--bg-subtle);
  text-align: center;
`;

const SkeletonMapGrid = styled.div`
  width: 120px;
  height: 12px;
  border-radius: 999px;
  background: var(--border-default);
  animation: ${shimmer} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const SkeletonPill = styled.p`
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-tertiary);
`;

const ErrorTitle = styled.p`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
`;

const ErrorDescription = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--text-tertiary);
`;

const RetryButton = styled.button`
  min-height: 44px;
  padding: 0 20px;
  border-radius: 12px;
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  &:active {
    transform: scale(0.97);
    background: var(--interactive-primary-pressed);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SelectedPinLabel = styled.div`
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 4px 14px rgba(25, 31, 40, 0.16);
`;

const HoverPinLabel = styled.div`
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(25, 31, 40, 0.18);
`;

const DesktopTopRightControls = styled.div`
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const DesktopBottomRightControls = styled.div`
  position: absolute;
  right: 20px;
  bottom: 20px;
  z-index: 25;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
`;

const MobileControlsBar = styled(motion.div)`
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: 0;
  z-index: 25;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  pointer-events: none;
  will-change: transform;

  button {
    pointer-events: auto;
  }
`;

const MobileRightStack = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
`;

const AddPlacePill = styled.button`
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(25, 31, 40, 0.12);
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SkyviewButton = styled.button<{ $active: boolean }>`
  min-height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-on-brand)" : "var(--text-primary)")};
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(25, 31, 40, 0.12);
  transition: transform 140ms ease-out, background-color 140ms ease-out, color 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${({ $active }) =>
        $active ? "var(--interactive-primary-pressed)" : "var(--bg-subtle)"};
    }
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const ZoomControlGroup = styled.div`
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 4px 12px rgba(25, 31, 40, 0.12);
  overflow: hidden;
`;

const ZoomButton = styled.button`
  width: 44px;
  height: 40px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 120ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const ZoomDivider = styled.div`
  height: 1px;
  background: var(--border-default);
`;

const MyLocationButton = styled.button<{ $active: boolean }>`
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: var(--bg-base);
  color: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--text-secondary)"};
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(25, 31, 40, 0.12);
  transition: transform 140ms ease-out, background-color 140ms ease-out, color 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:active {
    transform: scale(0.96);
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const HeadingHint = styled.div<{ $isDesktop: boolean }>`
  position: absolute;
  right: 16px;
  top: ${({ $isDesktop }) => ($isDesktop ? "72px" : "calc(var(--header-height, 76px) + 104px)")};
  z-index: 26;
  max-width: 240px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 12px;
  line-height: 1.45;
  box-shadow: 0 8px 20px rgba(25, 31, 40, 0.2);

  @media ${DESKTOP_MEDIA} {
    right: 20px;
  }
`;

const MyLocationMarker = styled.div`
  position: relative;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translate(-50%, -50%);
`;

const MainDot = styled.div`
  width: 14px;
  height: 14px;
  background: var(--text-error);
  border: 2px solid var(--bg-base);
  border-radius: 50%;
  z-index: 2;
  box-shadow: 0 0 5px rgba(0, 0, 0, 0.3);
  position: relative;
`;

const PulseDot = styled.div`
  position: absolute;
  width: 30px;
  height: 30px;
  background: rgba(239, 68, 68, 0.2);
  border-radius: 50%;
  z-index: 1;
  animation: pulse 2s infinite;

  @keyframes pulse {
    0% {
      transform: scale(0.5);
      opacity: 1;
    }
    100% {
      transform: scale(1.5);
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const DirectionShadow = styled.div`
  position: absolute;
  bottom: 50%;
  left: 50%;
  width: 100px;
  height: 100px;
  background: radial-gradient(
    circle at 50% 100%,
    rgba(239, 68, 68, 0.36) 0%,
    rgba(239, 68, 68, 0) 70%
  );
  clip-path: polygon(50% 100%, 15% 0%, 85% 0%);
  z-index: 0;
  transform-origin: 50% 100%;
  margin-left: -50px;
  pointer-events: none;
`;
