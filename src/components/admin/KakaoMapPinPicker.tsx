import { useEffect, useRef } from "react";
import styled from "styled-components";

import { useKakaoMapLoader } from "@/hooks/useKakaoMapLoader";

const DEFAULT_LAT = 37.3751;
const DEFAULT_LNG = 126.6328;

interface KakaoMapPinPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number, lng: number) => void;
  height?: number;
}

interface KakaoLatLngLike {
  getLat: () => number;
  getLng: () => number;
}

interface KakaoMapLike {
  setCenter: (pos: unknown) => void;
  relayout: () => void;
}

interface KakaoMarkerLike {
  setPosition: (pos: unknown) => void;
  getPosition: () => KakaoLatLngLike;
  setMap: (map: KakaoMapLike | null) => void;
}

function isValidCoord(lat: number | null, lng: number | null): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function roundCoord(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export default function KakaoMapPinPicker({
  latitude,
  longitude,
  onChange,
  height = 220,
}: KakaoMapPinPickerProps) {
  const { loading, error, retry } = useKakaoMapLoader();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<KakaoMapLike | null>(null);
  const markerRef = useRef<KakaoMarkerLike | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (loading || error) return;
    const container = containerRef.current;
    const maps = window.kakao?.maps;
    if (!container || !maps) return;

    const initialLat = isValidCoord(latitude, longitude) ? latitude! : DEFAULT_LAT;
    const initialLng = isValidCoord(latitude, longitude) ? longitude! : DEFAULT_LNG;
    const initialPos = new maps.LatLng(initialLat, initialLng);

    const map = new maps.Map(container, {
      center: initialPos,
      level: 3,
    }) as unknown as KakaoMapLike;
    mapRef.current = map;

    const marker = new maps.Marker({
      position: initialPos,
      draggable: true,
    }) as unknown as KakaoMarkerLike;
    marker.setMap(isValidCoord(latitude, longitude) ? map : null);
    markerRef.current = marker;

    const handleMapClick = (mouseEvent: { latLng?: KakaoLatLngLike }) => {
      const pos = mouseEvent?.latLng;
      if (!pos) return;
      const nextLat = roundCoord(pos.getLat());
      const nextLng = roundCoord(pos.getLng());
      marker.setPosition(pos);
      marker.setMap(map);
      onChangeRef.current(nextLat, nextLng);
    };

    const handleMarkerDragEnd = () => {
      const pos = marker.getPosition();
      const nextLat = roundCoord(pos.getLat());
      const nextLng = roundCoord(pos.getLng());
      onChangeRef.current(nextLat, nextLng);
    };

    maps.event.addListener(map, "click", handleMapClick);
    maps.event.addListener(marker, "dragend", handleMarkerDragEnd);

    const timer = window.setTimeout(() => {
      map.relayout();
    }, 100);

    return () => {
      window.clearTimeout(timer);
      maps.event.removeListener(map, "click", handleMapClick);
      maps.event.removeListener(marker, "dragend", handleMarkerDragEnd);
      marker.setMap(null);
      markerRef.current = null;
      mapRef.current = null;
    };
    // 지도 인스턴스는 SDK 로드 완료 시 1회만 생성하고, 이후 좌표 변경은 아래 effect에서 동기화한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error]);

  useEffect(() => {
    const maps = window.kakao?.maps;
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!maps || !map || !marker) return;

    if (isValidCoord(latitude, longitude)) {
      const pos = new maps.LatLng(latitude!, longitude!);
      marker.setPosition(pos);
      marker.setMap(map);
      map.setCenter(pos);
    } else {
      marker.setMap(null);
    }
  }, [latitude, longitude]);

  if (loading) {
    return (
      <PickerPlaceholder $height={height}>
        지도를 불러오는 중이에요...
      </PickerPlaceholder>
    );
  }

  if (error) {
    return (
      <PickerErrorBox $height={height}>
        <span>지도를 불러오지 못했어요.</span>
        <RetryButton type="button" onClick={retry}>
          다시 시도하기
        </RetryButton>
      </PickerErrorBox>
    );
  }

  return (
    <Wrapper>
      <MapFrame ref={containerRef} $height={height} aria-label="위치 선택 지도" />
      <HelperText>
        지도를 클릭하거나 핀을 드래그해 좌표를 지정할 수 있어요.
      </HelperText>
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const MapFrame = styled.div<{ $height: number }>`
  width: 100%;
  height: ${({ $height }) => `${$height}px`};
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
`;

const HelperText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const PickerPlaceholder = styled.div<{ $height: number }>`
  width: 100%;
  height: ${({ $height }) => `${$height}px`};
  border-radius: 12px;
  background: var(--bg-subtle);
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
`;

const PickerErrorBox = styled.div<{ $height: number }>`
  width: 100%;
  height: ${({ $height }) => `${$height}px`};
  border-radius: 12px;
  background: var(--red-50);
  color: var(--text-error);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
`;

const RetryButton = styled.button`
  min-height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--border-error-subtle);
  background: var(--bg-base);
  color: var(--text-error);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
`;
