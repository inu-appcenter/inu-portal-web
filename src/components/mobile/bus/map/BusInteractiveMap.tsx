import { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import styled from "styled-components";
import type { BusData, LatLng } from "@/types/bus";
import type { BusMapStop } from "@/components/mobile/bus/data/busMapConfig";
import { useKakaoMapLoader } from "@/hooks/useKakaoMapLoader";



function getAdjustedCenterFromPadding(
  map: kakao.maps.Map | null,
  target: LatLng,
  padding: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  },
) {
  if (!map || !window.kakao?.maps) {
    return target;
  }

  const projection = map.getProjection();

  if (!projection?.pointFromCoords || !projection.coordsFromPoint) {
    return target;
  }

  const targetPoint = projection.pointFromCoords(
    new window.kakao.maps.LatLng(target.lat, target.lng),
  );
  const shiftedPoint = new window.kakao.maps.Point(
    targetPoint.x + (padding.right - padding.left) / 2,
    targetPoint.y + (padding.bottom - padding.top) / 2,
  );
  const adjustedCenter = projection.coordsFromPoint(shiftedPoint);

  return {
    lat: adjustedCenter.getLat(),
    lng: adjustedCenter.getLng(),
  };
}

interface BusInteractiveMapProps {
  activeStops: BusMapStop[];
  selectedStopId: string | null;
  selectedBus: BusData | null;
  center: LatLng;
  routeViewportPadding?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  onSelectStop: (stopId: string) => void;
  mapFocusTrigger?: number;
  /** 스카이뷰 버튼은 지도 밖(시트 위)에 있어서 지도 종류를 밖에서 받는다. */
  isSkyview?: boolean;
}

const STOP_MARKER_LIFT = 26;

const DEFAULT_MARKER_IMAGE = "/Bus/marker/횃불이마커.png";

export default function BusInteractiveMap({
  activeStops,
  selectedStopId,
  selectedBus,
  center,
  routeViewportPadding,
  onSelectStop,
  mapFocusTrigger,
  isSkyview = false,
}: BusInteractiveMapProps) {
  const { loading, error } = useKakaoMapLoader();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const mapCreatedRef = useRef(false);
  const [mapInstance, setMapInstance] = useState<kakao.maps.Map | null>(null);

  const previousRouteKeyRef = useRef<string | null>(null);

  const selectedRoutePath = useMemo(
    () => selectedBus?.path ?? [],
    [selectedBus?.path],
  );

  const selectedRouteKey = useMemo(() => {
    if (selectedRoutePath.length === 0 || !selectedBus) {
      return null;
    }

    return `${selectedBus.id}-${selectedRoutePath.length}-${selectedBus.lastStopId ?? ""}`;
  }, [
    selectedBus,
    selectedBus?.id,
    selectedBus?.lastStopId,
    selectedRoutePath.length,
  ]);

  const routePadding = useMemo(() => {
    const defaultTop = routeViewportPadding?.top ?? 32;
    const defaultRight = routeViewportPadding?.right ?? 32;
    const defaultLeft = routeViewportPadding?.left ?? 32;
    let defaultBottom = routeViewportPadding?.bottom ?? 32;

    // 모바일 정류장 단독 뷰(selectedBus 없음): 마커는 기준점 위로 그려지므로
    // 기준점을 보이는 지도 가운데보다 조금(약 26px) 아래에 두어 마커 몸통이 가운데에 오게 한다.
    if (typeof window !== "undefined" && !selectedBus && routeViewportPadding) {
      const isDesktopView = window.matchMedia("(min-width: 1024px)").matches;
      if (!isDesktopView) {
        defaultBottom = Math.max(84, defaultBottom - STOP_MARKER_LIFT * 2);
      }
    }

    return {
      top: defaultTop,
      right: defaultRight,
      bottom: defaultBottom,
      left: defaultLeft,
    };
  }, [routeViewportPadding, selectedBus]);

  // 1. 지도 초기화 및 스카이뷰 컨트롤 추가
  useEffect(() => {
    if (loading || error || !containerRef.current || mapCreatedRef.current)
      return;
    if (!window.kakao?.maps) return;
    mapCreatedRef.current = true;

    const initialCenter = selectedRouteKey
      ? center
      : getAdjustedCenterFromPadding(null, center, routePadding);

    const options = {
      center: new window.kakao.maps.LatLng(initialCenter.lat, initialCenter.lng),
      level: 4,
    };

    const map = new window.kakao.maps.Map(containerRef.current, options);

    // 레이아웃 지연 보정 및 초기 중심 설정.
    // 지도를 밖에 알리는 것(mapRef·setMapInstance)은 이 보정이 끝난 뒤에 한다. 먼저 알리면 허브에서 버스를
    // 골라 들어왔을 때 노선 맞춤(setBounds)이 먼저 돌고, 이 보정의 setCenter가 그 결과를 정류장 중심으로 덮어썼다.
    window.setTimeout(() => {
      map.relayout();
      const finalCenter = getAdjustedCenterFromPadding(map, center, routePadding);
      map.setCenter(
        new window.kakao.maps.LatLng(finalCenter.lat, finalCenter.lng),
      );
      mapRef.current = map;
      setMapInstance(map);
    }, 100);
  }, [loading, error]);



  useEffect(() => {
    if (!mapInstance || !window.kakao?.maps) return;
    mapInstance.setMapTypeId(
      isSkyview
        ? window.kakao.maps.MapTypeId.HYBRID
        : window.kakao.maps.MapTypeId.ROADMAP,
    );
  }, [isSkyview, mapInstance]);

  // 2. 정류장 선택(selectedStopId 변경) 또는 포커스 트리거 발생 시 지도를 해당 정류장 위치로 레벨 3(가깝게) 이동
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedStopId) {
      return;
    }

    // 정류장을 탭하여 세부 조회 시 줌 레벨을 3(가깝게)으로 먼저 맞추어 축척을 바꿉니다.
    map.setLevel(3);

    // 변경된 레벨 3 축척을 기준으로 바텀시트 크기만큼 중심 Y축 좌표를 정확히 보정합니다.
    const adjustedCenter = getAdjustedCenterFromPadding(
      map,
      center,
      routePadding,
    );

    map.panTo(
      new window.kakao.maps.LatLng(adjustedCenter.lat, adjustedCenter.lng),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStopId, mapFocusTrigger, mapInstance]);

  // 3. 버스 노선 최초 선택(selectedRouteKey 변경) 시 경로선 영역에 맞춰 가시 영역 조정 (setBounds)
  useEffect(() => {
    const map = mapRef.current;

    if (!selectedRouteKey) {
      previousRouteKeyRef.current = null;
    }

    if (
      !map ||
      selectedRoutePath.length === 0 ||
      !selectedRouteKey
    ) {
      return;
    }

    const isSameRoute = previousRouteKeyRef.current === selectedRouteKey;
    previousRouteKeyRef.current = selectedRouteKey;

    // 이미 같은 버스 노선 화면 내에서 다른 정류장을 선택하거나 리렌더링된 것이라면 setBounds를 반복하지 않습니다.
    if (isSameRoute) {
      return;
    }

    const bounds = new window.kakao.maps.LatLngBounds();
    selectedRoutePath.forEach(({ lat, lng }) => {
      bounds.extend(new window.kakao.maps.LatLng(lat, lng));
    });

    const applyBounds = () => {
      if (mapRef.current) {
        // 위(제목·탭 줄)와 아래(시트·정류장 칩 줄)가 가리는 높이를 그대로 여백으로 줘서,
        // 노선 전체가 보이는 지도 안에 들어오는 가장 가까운 축척과 그 가운데 위치를 한 번에 정한다.
        // 전에는 아래 여백을 32px만 주고 한 단계 축소한 뒤 중심만 옮겨서, 세로로 긴 노선(자연대 8·8A번 등)은
        // 위아래가 탭 줄과 시트에 가려졌다.
        mapRef.current.setBounds(
          bounds,
          routePadding.top,
          routePadding.right,
          routePadding.bottom,
          routePadding.left,
        );
      }
    };

    applyBounds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRouteKey, mapInstance]);

  // 3-2. 바텀시트 높이(routePadding.bottom) 변경 시 지도의 중심점을 부드럽게 위/아래로 이동(panTo)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    let anchorLatLng: LatLng;

    if (selectedBus && selectedRoutePath.length > 0) {
      const bounds = new window.kakao.maps.LatLngBounds();
      selectedRoutePath.forEach(({ lat, lng }) => {
        bounds.extend(new window.kakao.maps.LatLng(lat, lng));
      });
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      anchorLatLng = {
        lat: (sw.getLat() + ne.getLat()) / 2,
        lng: (sw.getLng() + ne.getLng()) / 2,
      };
    } else if (selectedStopId) {
      anchorLatLng = center;
    } else {
      return;
    }

    const adjustedCenter = getAdjustedCenterFromPadding(
      map,
      anchorLatLng,
      routePadding,
    );

    map.panTo(
      new window.kakao.maps.LatLng(adjustedCenter.lat, adjustedCenter.lng),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routePadding.bottom, mapInstance]);

  // 4. activeStops 정류장 마커 관리
  const markersRef = useRef<kakao.maps.Marker[]>([]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // 기존 마커 전체 제거
    markersRef.current.forEach((marker) => marker.setMap(null));
    markersRef.current = [];

    // 새 마커 생성 및 지도 부착
    const newMarkers = activeStops.map((stop) => {
      const isSelected = stop.id === selectedStopId;
      const width = isSelected ? 46 : 38;
      const height = isSelected ? 56 : 48;

      const markerImage = new window.kakao.maps.MarkerImage(
        DEFAULT_MARKER_IMAGE,
        new window.kakao.maps.Size(width, height),
        {
          offset: new window.kakao.maps.Point(width / 2, height),
        }
      );

      const marker = new window.kakao.maps.Marker({
        position: new window.kakao.maps.LatLng(stop.lat, stop.lng),
        image: markerImage,
        clickable: true,
      });

      marker.setMap(map);

      window.kakao.maps.event.addListener(marker, "click", () => {
        onSelectStop(stop.id);
      });

      return marker;
    });

    markersRef.current = newMarkers;
  }, [activeStops, selectedStopId, mapInstance]);

  // 5. 선택된 정류장 말풍선 오버레이 관리 (SelectedStopBubble)
  const selectedStopBubbleOverlayRef = useRef<kakao.maps.CustomOverlay | null>(null);
  const [selectedStopBubbleContainer] = useState(() => document.createElement("div"));

  const currentSelectedStop = useMemo(
    () => activeStops.find((stop) => stop.id === selectedStopId),
    [activeStops, selectedStopId],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!currentSelectedStop) {
      if (selectedStopBubbleOverlayRef.current) {
        selectedStopBubbleOverlayRef.current.setMap(null);
        selectedStopBubbleOverlayRef.current = null;
      }
      return;
    }

    const position = new window.kakao.maps.LatLng(
      currentSelectedStop.lat,
      currentSelectedStop.lng,
    );

    if (!selectedStopBubbleOverlayRef.current) {
      const overlay = new window.kakao.maps.CustomOverlay({
        position,
        content: selectedStopBubbleContainer,
        xAnchor: 0.5,
        yAnchor: 0,
        zIndex: 15,
      });
      overlay.setMap(map);
      selectedStopBubbleOverlayRef.current = overlay;
    } else {
      selectedStopBubbleOverlayRef.current.setPosition(position);
    }
  }, [currentSelectedStop, mapInstance]);

  useEffect(() => {
    return () => {
      if (selectedStopBubbleOverlayRef.current) {
        selectedStopBubbleOverlayRef.current.setMap(null);
      }
    };
  }, []);

  // 6. 버스 경로선 (Polyline) 관리
  const polylineRef = useRef<kakao.maps.Polyline | null>(null);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (selectedRoutePath.length > 0) {
      const path = selectedRoutePath.map(
        (pt) => new window.kakao.maps.LatLng(pt.lat, pt.lng),
      );

      const polyline = new window.kakao.maps.Polyline({
        path,
        strokeWeight: 5,
        strokeColor: "rgb(47, 111, 228)",
        strokeOpacity: 0.92,
        strokeStyle: "solid",
      });

      polyline.setMap(map);
      polylineRef.current = polyline;
    }
  }, [selectedRoutePath, mapInstance]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
      }
    };
  }, []);

  // 7. 노선 정류장 마커 (RouteStopMarker) 관리
  const routeStopMarkersRef = useRef<kakao.maps.Marker[]>([]);

  const routeStopMarkersData = useMemo(
    () => selectedBus?.stopMarker ?? [],
    [selectedBus],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    routeStopMarkersRef.current.forEach((marker) => marker.setMap(null));
    routeStopMarkersRef.current = [];

    const newMarkers = routeStopMarkersData.map((stop) => {
      const width = 38;
      const height = 48;

      const markerImage = new window.kakao.maps.MarkerImage(
        DEFAULT_MARKER_IMAGE,
        new window.kakao.maps.Size(width, height),
        {
          offset: new window.kakao.maps.Point(width / 2, height),
        }
      );

      const marker = new window.kakao.maps.Marker({
        position: new window.kakao.maps.LatLng(stop.lat, stop.lng),
        image: markerImage,
        zIndex: 5,
      });

      marker.setMap(map);
      return marker;
    });

    routeStopMarkersRef.current = newMarkers;
  }, [routeStopMarkersData, mapInstance]);

  useEffect(() => {
    return () => {
      routeStopMarkersRef.current.forEach((marker) => marker.setMap(null));
    };
  }, []);

  if (loading) {
    return (
      <MapShell style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-subtle)", color: "var(--text-tertiary)", fontSize: "14px" }}>
        지도를 불러오는 중입니다...
      </MapShell>
    );
  }

  if (error) {
    return (
      <MapShell style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-subtle)", color: "var(--text-error)", fontSize: "14px" }}>
        지도를 불러오는 데 실패했습니다.
      </MapShell>
    );
  }

  return (
    <MapShell>
      {/* 바닐라 카카오 지도가 렌더링될 컨테이너 */}
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      {/* 선택된 정류장 말풍선 오버레이 Portal 주입 */}
      {currentSelectedStop && ReactDOM.createPortal(
        <SelectedStopBubble>{currentSelectedStop.stopName}</SelectedStopBubble>,
        selectedStopBubbleContainer
      )}
    </MapShell>
  );
}

const MapShell = styled.div`
  width: 100%;
  height: 100%;
  position: relative;
`;

const SelectedStopBubble = styled.div`
  padding: 9px 12px;
  border-radius: 999px;
  background: rgba(20, 36, 66, 0.92);
  color: var(--text-inverse);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  box-shadow: 0 14px 28px rgba(20, 36, 66, 0.16);
  pointer-events: none;
  
  transform: translateY(calc(-100% - 64px));
`;


