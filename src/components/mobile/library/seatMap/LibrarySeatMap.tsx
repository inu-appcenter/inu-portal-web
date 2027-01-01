import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Maximize2, Star } from "lucide-react";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
  useTransformEffect,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import type { LibrarySeat } from "@/apis/library";
import Icon from "@/components/common/Icon";
import { typography } from "@/styles/typography";
import {
  FLOOR_PLAN_IMAGES,
  getSeatClusters,
  getSeatZones,
  type SeatCluster,
} from "./seatMapLayout";
import type { LibraryRoomLayout, SeatMapShape } from "./seatMapTypes";
import type { FloorGuide, MapLandmark } from "./floorGuides";
import { FloorGuideButton, FloorGuideOverlay } from "./FloorGuidePanel";

interface LibrarySeatMapProps {
  layout: LibraryRoomLayout;
  seats: LibrarySeat[];
  selectedSeatId: number | null;
  favoriteSeatIds: Set<number>;
  onSelectSeat: (seat: LibrarySeat) => void;
  /** 처음 열 때 이 좌석으로 확대한다(검색 결과·내 자리 보기) */
  focusSeatCode?: string | null;
  /** "내 자리"로 표시할 좌석 */
  mySeatCode?: string | null;
  /** 이 열람실의 층 안내도(화장실·엘리베이터·계단 위치) */
  floorGuide?: FloorGuide | null;
  /** 배치도 안에 또렷하게 올릴 시설(계단·엘리베이터) */
  landmarks?: MapLandmark[];
  /** 배치도 영역 높이(px) */
  height?: number;
}

/** 좌석이 이 크기(화면 px)보다 작게 보이면 전체 보기로 본다: 좌석 대신 묶음을 누른다 */
const MIN_TAPPABLE_SEAT_PX = 36;
/** 확대했을 때 좌석이 보이는 너비(화면 px) */
const FOCUS_SEAT_PX = 56;
const MAX_SCALE = 1.6;
const ZOOM_MS = 280;

/** 전체 보기에서 계단·엘리베이터 아이콘 크기(화면 px) */
const LANDMARK_ICON_PX = 24;
/** 전체 보기에서 책상 라벨을 달 최소 크기(화면 px) */
const MIN_LABELED_TABLE_PX = 40;
/** 전체 보기의 구역 라벨 높이(화면 px) */
const ZONE_LABEL_PX = 24;
/** 책상 카드를 좌석 묶음 바깥으로 이만큼 넓힌다(배치 px) */
const TABLE_PADDING = 6;

type SeatState = "avail" | "occ" | "disabled";

/** "3FB-011"~"3FB-020" → "3FB-011~020" */
function formatSeatRange(codes: string[]): string {
  if (codes.length === 1) return codes[0];
  const sorted = [...codes].sort((a, b) =>
    a.localeCompare(b, "ko", { numeric: true }),
  );
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const cut = first.lastIndexOf("-");
  if (cut > 0 && last.startsWith(first.slice(0, cut + 1))) {
    return `${first}~${last.slice(cut + 1)}`;
  }
  return `${first}~${last}`;
}

/** 확대 배율의 역수를 CSS 변수로 둔다: 라벨이 확대돼도 같은 크기로 보이게 */
function InverseScaleVar({
  target,
}: {
  target: React.RefObject<HTMLDivElement>;
}) {
  useTransformEffect(({ state }) => {
    target.current?.style.setProperty(
      "--seatmap-inv-scale",
      String(1 / state.scale),
    );
  });
  return null;
}

function getSeatState(seat: LibrarySeat | undefined): SeatState {
  if (!seat || seat.isActive === false) return "disabled";
  return seat.isOccupied ? "occ" : "avail";
}

/**
 * 도서관 홈페이지와 같은 실제 배치로 좌석을 보여준다.
 *
 * - 처음엔 열람실 전체를 보여준다(전체 보기). 이때 좌석은 색으로 상태만 보이고,
 *   붙어 있는 좌석 묶음(책상)을 누르면 그 묶음으로 확대한다.
 * - 확대된 상태에서는 좌석을 눌러 선택한다. 두 손가락·더블탭·버튼으로도 확대한다.
 * - focusSeatCode가 있으면 처음부터 그 좌석으로 확대해 보여준다.
 */
export default function LibrarySeatMap({
  layout,
  seats,
  selectedSeatId,
  favoriteSeatIds,
  onSelectSeat,
  focusSeatCode = null,
  mySeatCode = null,
  floorGuide = null,
  landmarks = [],
  height = 360,
}: LibrarySeatMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [isOverview, setIsOverview] = useState(true);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setViewportWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setViewportWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const seatByCode = useMemo(
    () => new Map(seats.map((seat) => [seat.code, seat])),
    [seats],
  );
  const clusters = useMemo(() => getSeatClusters(layout), [layout]);
  const zones = useMemo(() => getSeatZones(layout), [layout]);

  const fitScale = viewportWidth
    ? Math.min(viewportWidth / layout.width, height / layout.height)
    : 0;
  /** 좌석이 충분히 크게 보이는 배율 */
  const focusScale = Math.min(MAX_SCALE, FOCUS_SEAT_PX / layout.seatWidth);
  /** 전체 보기에서도 좌석이 누를 만큼 크면 묶음 단계를 건너뛴다 */
  const fitIsTappable = fitScale * layout.seatWidth >= MIN_TAPPABLE_SEAT_PX;

  const updateOverview = useCallback(
    (scale: number) => {
      setIsOverview(scale * layout.seatWidth < MIN_TAPPABLE_SEAT_PX);
    },
    [layout.seatWidth],
  );

  /**
   * 배치 좌표(px)의 사각형을 화면 가운데에 두는 위치·배율.
   * DOM 위치 대신 배치 좌표로 계산해서 애니메이션·초기화 순서와 상관없이 맞는다.
   */
  const getRectTransform = useCallback(
    (rect: { x: number; y: number; w: number; h: number }, scale: number) => {
      // 초기화 직후엔 래퍼 크기가 0으로 읽혀서, 이미 아는 크기를 쓴다
      const vw = viewportWidth;
      const vh = height;
      const s = Math.min(MAX_SCALE, Math.max(fitScale, scale));
      // 배치도가 화면보다 크면 가장자리가 비지 않게, 작으면 가운데에 둔다
      const clamp = (value: number, min: number) =>
        min > 0 ? min / 2 : Math.min(0, Math.max(min, value));
      return {
        x: clamp(vw / 2 - (rect.x + rect.w / 2) * s, vw - layout.width * s),
        y: clamp(vh / 2 - (rect.y + rect.h / 2) * s, vh - layout.height * s),
        scale: s,
      };
    },
    [fitScale, height, layout.height, layout.width, viewportWidth],
  );

  const zoomToRect = useCallback(
    (
      rect: { x: number; y: number; w: number; h: number },
      scale: number,
      animationMs: number,
    ) => {
      const t = getRectTransform(rect, scale);
      transformRef.current?.setTransform(
        t.x,
        t.y,
        t.scale,
        animationMs,
        "easeOut",
      );
    },
    [getRectTransform],
  );

  // 검색·내 자리 보기로 열면 처음부터 그 좌석을 가운데에 크게 보여준다
  const focusPosition = focusSeatCode
    ? layout.seats.find((s) => s.code === focusSeatCode)
    : undefined;
  const initialTransform =
    fitScale > 0 && focusPosition
      ? getRectTransform(focusPosition, focusScale)
      : null;

  const handleClusterClick = useCallback(
    (cluster: { x: number; y: number; w: number; h: number }) => {
      // 묶음이 화면에 다 들어오되 좌석이 충분히 크게 보이는 배율
      const fitCluster = Math.min(
        (viewportWidth * 0.9) / cluster.w,
        (height * 0.9) / cluster.h,
      );
      zoomToRect(cluster, Math.min(focusScale, fitCluster), ZOOM_MS);
    },
    [focusScale, height, viewportWidth, zoomToRect],
  );

  const handleSeatClick = useCallback(
    (seat: LibrarySeat) => {
      onSelectSeat(seat);
    },
    [onSelectSeat],
  );

  const floorPlan = layout.floorPlan;
  const showClusters = isOverview && !fitIsTappable;

  // 전체 보기의 라벨 배치(화면 px로 계산).
  // 구역 라벨을 먼저 책상·시설 아이콘을 피해 놓고, 책상 라벨은 남은 자리에 큰 책상부터 단다.
  const { labeledTables, zoneLabels } = useMemo(() => {
    const labeled = new Set<string>();
    const zoneResult: {
      name: string;
      compact: boolean;
      left: number;
      top: number;
    }[] = [];
    if (!fitScale) return { labeledTables: labeled, zoneLabels: zoneResult };
    type Box = { x: number; y: number; w: number; h: number };
    const overlapArea = (a: Box, b: Box) =>
      Math.max(0, Math.min(a.x + a.w + 4, b.x + b.w + 4) - Math.max(a.x, b.x)) *
      Math.max(0, Math.min(a.y + a.h + 4, b.y + b.h + 4) - Math.max(a.y, b.y));
    const overlaps = (a: Box, b: Box) => overlapArea(a, b) > 0;
    const canvasW = layout.width * fitScale;
    const canvasH = layout.height * fitScale;
    // 배치도는 뷰포트 세로 가운데에 놓이므로 위아래 빈 공간까지 라벨을 둘 수 있다
    const slackY = Math.max(0, (height - canvasH) / 2);

    const placed: Box[] = landmarks.map((l) => ({
      x: l.x * fitScale - LANDMARK_ICON_PX / 2,
      y: l.y * fitScale - LANDMARK_ICON_PX / 2,
      w: LANDMARK_ICON_PX,
      h: LANDMARK_ICON_PX,
    }));
    const tableBoxes: Box[] = clusters.map((c) => ({
      x: (c.x - TABLE_PADDING) * fitScale,
      y: (c.y - TABLE_PADDING) * fitScale,
      w: (c.w + TABLE_PADDING * 2) * fitScale,
      h: (c.h + TABLE_PADDING * 2) * fitScale,
    }));

    for (const zone of zones) {
      const zx = (zone.x - TABLE_PADDING * 2) * fitScale;
      const zy = (zone.y - TABLE_PADDING * 2) * fitScale;
      const zw = (zone.w + TABLE_PADDING * 4) * fitScale;
      const zh = (zone.h + TABLE_PADDING * 4) * fitScale;
      const fullW = zone.name.length * 8 + 46;
      // 구역이 좁으면(열 하나짜리 등) 글자만 담은 동그라미로
      const compact = zw < fullW + 8;
      const w = compact ? ZONE_LABEL_PX : fullW;
      const h = ZONE_LABEL_PX;
      const gap = 6;
      const spots: Box[] = [
        { x: zx, y: zy - h - gap, w, h },
        { x: zx + zw / 2 - w / 2, y: zy - h - gap, w, h },
        { x: zx - w - gap, y: zy + zh / 2 - h / 2, w, h },
        { x: zx + zw + gap, y: zy + zh / 2 - h / 2, w, h },
        { x: zx, y: zy + zh + gap, w, h },
        { x: zx + zw - w, y: zy - h - gap, w, h },
      ].map((box) => ({
        ...box,
        x: Math.min(Math.max(box.x, 0), canvasW - w),
        y: Math.min(Math.max(box.y, -slackY), canvasH + slackY - h),
      }));
      const cost = (box: Box) =>
        [...tableBoxes, ...placed].reduce(
          (sum, other) => sum + overlapArea(box, other),
          0,
        );
      let best = spots[0];
      let bestCost = cost(best);
      for (const spot of spots.slice(1)) {
        if (bestCost === 0) break;
        const c = cost(spot);
        if (c < bestCost) {
          best = spot;
          bestCost = c;
        }
      }
      placed.push(best);
      zoneResult.push({
        name: zone.name,
        compact,
        left: best.x / fitScale,
        top: best.y / fitScale,
      });
    }

    const candidates = clusters
      .filter(
        (c) => c.codes.length > 1 && c.w * fitScale >= MIN_LABELED_TABLE_PX,
      )
      .sort((a, b) => b.codes.length - a.codes.length);
    for (const c of candidates) {
      const text = formatSeatRange(c.codes);
      const w = text.length * 7 + 48;
      const h = 22;
      const box = {
        x: (c.x + c.w / 2) * fitScale - w / 2,
        y: (c.y - TABLE_PADDING) * fitScale - 4 - h,
        w,
        h,
      };
      const outside = box.x < 0 || box.x + box.w > canvasW;
      if (outside || placed.some((p) => overlaps(p, box))) continue;
      placed.push(box);
      labeled.add(c.codes[0]);
    }
    return { labeledTables: labeled, zoneLabels: zoneResult };
  }, [
    clusters,
    fitScale,
    height,
    landmarks,
    layout.height,
    layout.width,
    zones,
  ]);

  return (
    <Container ref={containerRef}>
      {fitScale > 0 && (
        <TransformWrapper
          // 열람실·화면 폭·확대할 좌석이 바뀌면 처음 위치부터 다시 잡는다
          key={`${layout.width}x${layout.height}@${viewportWidth}:${focusSeatCode ?? ""}`}
          ref={transformRef}
          initialScale={initialTransform?.scale ?? fitScale}
          initialPositionX={initialTransform?.x}
          initialPositionY={initialTransform?.y}
          minScale={fitScale}
          maxScale={MAX_SCALE}
          centerOnInit={!initialTransform}
          limitToBounds
          doubleClick={{ mode: "zoomIn", step: 0.8 }}
          wheel={{ step: 0.15 }}
          panning={{ velocityDisabled: true }}
          onInit={(ref) => updateOverview(ref.state.scale)}
          onTransform={(_, state) => updateOverview(state.scale)}
        >
          <InverseScaleVar target={canvasRef} />
          <Toolbar>
            {floorGuide ? (
              <FloorGuideButton
                guide={floorGuide}
                onClick={() => setIsGuideOpen(true)}
              />
            ) : (
              <span />
            )}
            <ZoomControls />
          </Toolbar>

          <Viewport $height={height} data-vaul-no-drag>
            <TransformComponent
              wrapperStyle={{ width: "100%", height: "100%" }}
            >
              <Canvas
                ref={canvasRef}
                style={
                  {
                    width: layout.width,
                    height: layout.height,
                    "--seatmap-inv-scale": String(
                      1 / (initialTransform?.scale ?? fitScale),
                    ),
                  } as React.CSSProperties
                }
                role="group"
                aria-label="좌석 배치도"
              >
                {floorPlan && (
                  <FloorPlan
                    src={FLOOR_PLAN_IMAGES[floorPlan.key]}
                    alt=""
                    draggable={false}
                    style={{ left: floorPlan.x, top: floorPlan.y }}
                  />
                )}

                {layout.shapes.map((shape, index) => (
                  <Shape key={index} shape={shape} />
                ))}

                {/* 좌석 묶음마다 흰 책상 카드를 깐다 */}
                {clusters.map((cluster) => (
                  <TableCard
                    key={`table-${cluster.codes[0]}`}
                    aria-hidden
                    style={{
                      left: cluster.x - TABLE_PADDING,
                      top: cluster.y - TABLE_PADDING,
                      width: cluster.w + TABLE_PADDING * 2,
                      height: cluster.h + TABLE_PADDING * 2,
                    }}
                  />
                ))}

                {landmarks.map((landmark, index) => (
                  <LandmarkPin
                    key={`landmark-${index}`}
                    aria-label={
                      landmark.kind === "elevator" ? "엘리베이터" : "계단"
                    }
                    style={{ left: landmark.x, top: landmark.y }}
                  >
                    <LandmarkBadge>
                      {landmark.kind === "elevator" ? (
                        <ElevatorGlyph />
                      ) : (
                        <StairsGlyph />
                      )}
                    </LandmarkBadge>
                  </LandmarkPin>
                ))}

                {layout.seats.map((position) => {
                  const seat = seatByCode.get(position.code);
                  const state = getSeatState(seat);
                  const isSelected = seat ? seat.id === selectedSeatId : false;
                  const isFav = seat ? favoriteSeatIds.has(seat.id) : false;
                  const isMine = position.code === mySeatCode;

                  return (
                    <MapSeat
                      key={position.code}
                      type="button"
                      data-seat-code={position.code}
                      $state={state}
                      $selected={isSelected}
                      $mine={isMine}
                      $overview={showClusters}
                      disabled={!seat || (state === "disabled" && !isMine)}
                      tabIndex={showClusters ? -1 : undefined}
                      aria-pressed={isSelected}
                      aria-label={`${position.code}번 ${
                        isMine
                          ? "내 자리"
                          : state === "avail"
                            ? "배정 가능"
                            : state === "occ"
                              ? "이용 중"
                              : "이용 불가"
                      }`}
                      style={{
                        left: position.x,
                        top: position.y,
                        width: position.w,
                        height: position.h,
                        transform: position.rotate
                          ? `rotate(${position.rotate}deg)`
                          : undefined,
                      }}
                      onClick={() => {
                        if (seat) handleSeatClick(seat);
                      }}
                    >
                      {position.code}
                      {isFav && (
                        <FavMark aria-hidden>
                          <Star
                            size={10}
                            fill="var(--orange-500)"
                            color="var(--orange-500)"
                          />
                        </FavMark>
                      )}
                      {isMine && <MineTag aria-hidden>내 자리</MineTag>}
                    </MapSeat>
                  );
                })}

                {isOverview &&
                  zoneLabels.map((zone) => (
                    <ZoneLabel
                      key={`zone-${zone.name}`}
                      aria-hidden
                      $compact={zone.compact}
                      style={{ left: zone.left, top: zone.top }}
                    >
                      {zone.compact ? zone.name : `${zone.name}구역`}
                    </ZoneLabel>
                  ))}

                {showClusters &&
                  clusters.map((cluster) => (
                    <TableButton
                      key={cluster.codes[0]}
                      cluster={cluster}
                      available={
                        cluster.codes.filter(
                          (code) =>
                            getSeatState(seatByCode.get(code)) === "avail",
                        ).length
                      }
                      showLabel={labeledTables.has(cluster.codes[0])}
                      onClick={() => handleClusterClick(cluster)}
                    />
                  ))}
              </Canvas>
            </TransformComponent>
            {isGuideOpen && floorGuide && (
              <FloorGuideOverlay
                guide={floorGuide}
                onClose={() => setIsGuideOpen(false)}
              />
            )}
          </Viewport>
          <HintRow>
            <ToolbarHint>
              {showClusters
                ? "자리를 보려면 책상을 눌러 확대하세요"
                : "좌석을 눌러 선택하세요"}
            </ToolbarHint>
            {landmarks.length > 0 && (
              <LandmarkLegend>
                {landmarks.some((l) => l.kind === "stairs") && (
                  <span>
                    <LegendGlyph>
                      <StairsGlyph />
                    </LegendGlyph>
                    계단
                  </span>
                )}
                {landmarks.some((l) => l.kind === "elevator") && (
                  <span>
                    <LegendGlyph>
                      <ElevatorGlyph />
                    </LegendGlyph>
                    엘리베이터
                  </span>
                )}
              </LandmarkLegend>
            )}
          </HintRow>
        </TransformWrapper>
      )}
    </Container>
  );
}

function TableButton({
  cluster,
  available,
  showLabel,
  onClick,
}: {
  cluster: SeatCluster;
  available: number;
  showLabel: boolean;
  onClick: () => void;
}) {
  const range = formatSeatRange(cluster.codes);
  return (
    <ClusterButton
      type="button"
      aria-label={`${range} 책상, 빈자리 ${available}석. 눌러서 확대`}
      style={{
        left: cluster.x - TABLE_PADDING,
        top: cluster.y - TABLE_PADDING,
        width: cluster.w + TABLE_PADDING * 2,
        height: cluster.h + TABLE_PADDING * 2,
      }}
      onClick={onClick}
    >
      {showLabel && (
        <TableLabel aria-hidden>
          {range}
          <TableLabelCount $empty={available === 0}>
            {available === 0 ? "만석" : `빈 ${available}`}
          </TableLabelCount>
        </TableLabel>
      )}
    </ClusterButton>
  );
}

function StairsGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
      <path
        d="M2 13h3v-3h3V7h3V4h3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ElevatorGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
      <rect
        x="2.5"
        y="1.5"
        width="11"
        height="13"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M8 4l2 2.5H6zM8 12l-2-2.5h4z" fill="currentColor" />
    </svg>
  );
}

function ZoomControls() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <Controls>
      <ControlButton
        type="button"
        aria-label="확대"
        onClick={() => zoomIn(0.6, ZOOM_MS)}
      >
        <Icon name="add-plus-sm" size={18} />
      </ControlButton>
      <ControlButton
        type="button"
        aria-label="축소"
        onClick={() => zoomOut(0.6, ZOOM_MS)}
      >
        <Icon name="remove-minus" size={18} />
      </ControlButton>
      <ControlButton
        type="button"
        aria-label="전체 보기"
        onClick={() => resetTransform(ZOOM_MS)}
      >
        {/* 전체 보기 글리프가 Fontello에 없어 lucide를 쓴다 */}
        <Maximize2 size={16} />
      </ControlButton>
    </Controls>
  );
}

function Shape({ shape }: { shape: SeatMapShape }) {
  return (
    <ShapeBox
      $kind={shape.kind}
      style={{ left: shape.x, top: shape.y, width: shape.w, height: shape.h }}
      aria-hidden
    >
      {shape.label}
    </ShapeBox>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
`;

const Toolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const HintRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const LandmarkLegend = styled.span`
  display: inline-flex;
  gap: 10px;
  ${typography.caption1}
  color: var(--text-secondary);

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
`;

const LegendGlyph = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--gray-800);
  color: var(--text-inverse);

  svg {
    width: 11px;
    height: 11px;
  }
`;

const ToolbarHint = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const Viewport = styled.div<{ $height: number }>`
  position: relative;
  width: 100%;
  height: ${({ $height }) => $height}px;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--bg-subtle);
  touch-action: none;
`;

const Canvas = styled.div`
  position: relative;
  /* 평면도(흰 바탕 jpg)를 multiply로 섞으려면 같은 바탕이 캔버스 안에 있어야 한다 */
  background: var(--bg-subtle);
`;

const FloorPlan = styled.img`
  position: absolute;
  max-width: none;
  opacity: 0.55;
  mix-blend-mode: multiply;
  pointer-events: none;
  user-select: none;
`;

const ShapeBox = styled.div<{ $kind: SeatMapShape["kind"] }>`
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  ${typography.label1}
  color: var(--text-tertiary);
  ${({ $kind }) => {
    switch ($kind) {
      case "pillar":
        // 아랫면을 한 겹 더 그려 기둥이 바닥에서 솟은 것처럼 보이게
        return "background: var(--gray-300); border-radius: 6px; box-shadow: 0 3px 0 0 var(--gray-400);";
      case "wall":
        return "border: 2px solid var(--gray-300); border-radius: 12px;";
      case "zone":
        return "background: var(--bg-muted); border-radius: 20px;";
      case "round":
        return "border: 5px solid var(--gray-200); border-radius: 50%;";
      default:
        return "";
    }
  }}
`;

/** 흰 책상. 아랫면(두께)과 그림자로 바닥 위에 놓인 것처럼 보인다. 두께는 확대와 상관없이 화면에서 3px. */
const TableCard = styled.div`
  position: absolute;
  border-radius: 18px;
  background: var(--bg-base);
  box-shadow:
    0 calc(3px * var(--seatmap-inv-scale, 1)) 0 0 var(--gray-300),
    var(--elevation-1-shadow);
  pointer-events: none;
`;

const MapSeat = styled.button<{
  $state: SeatState;
  $selected: boolean;
  $mine: boolean;
  $overview: boolean;
}>`
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 10px;
  ${typography.caption1}
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    box-shadow 0.15s ease;

  ${({ $state, $selected, $mine }) => {
    if ($selected || $mine) {
      return `
        border: none;
        background: var(--interactive-primary);
        color: var(--text-on-brand);
        box-shadow:
          0 2px 0 0 var(--interactive-primary-pressed),
          0 4px 12px 0 color-mix(in srgb, var(--interactive-primary) 40%, transparent);
      `;
    }
    if ($state === "avail") {
      return `
        border: 1.5px solid var(--border-brand-subtle);
        background: var(--bg-brand);
        color: var(--text-brand);
        box-shadow: 0 2px 0 0 var(--border-brand-subtle);
      `;
    }
    if ($state === "occ") {
      return `
        border: none;
        background: var(--bg-muted);
        color: var(--text-tertiary);
        box-shadow: 0 2px 0 0 var(--gray-200);
      `;
    }
    return `
      border: 1.5px dashed var(--border-default);
      background: transparent;
      color: var(--text-disabled);
    `;
  }}

  /* 전체 보기: 좌석을 상태 색 점으로만 보여주고, 누르는 건 책상이 받는다 */
  ${({ $overview, $state, $selected, $mine }) =>
    $overview &&
    `
      pointer-events: none;
      border: none;
      box-shadow: none;
      background: transparent;
      color: transparent;
      &::after {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        height: 64%;
        aspect-ratio: 1;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        background: ${
          $selected || $mine
            ? "var(--interactive-primary)"
            : $state === "avail"
              ? "var(--interactive-primary)"
              : $state === "occ"
                ? "var(--gray-300)"
                : "var(--gray-200)"
        };
        opacity: ${$state === "avail" && !$selected && !$mine ? 0.85 : 1};
      }
    `}

  &:disabled {
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const FavMark = styled.span`
  position: absolute;
  top: 2px;
  right: 2px;
  display: flex;
  pointer-events: none;
`;

const MineTag = styled.span`
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%) scale(var(--seatmap-inv-scale, 1));
  transform-origin: bottom center;
  padding: 3px 8px;
  border-radius: 999px;
  ${typography.caption1}
  font-weight: 700;
  color: var(--text-on-brand);
  background: var(--interactive-primary);
  box-shadow: var(--elevation-1-shadow);
  pointer-events: none;
  z-index: 1;
`;

const ClusterButton = styled.button`
  position: absolute;
  padding: 0;
  border: none;
  border-radius: 18px;
  background: transparent;
  cursor: zoom-in;

  &:active {
    background: color-mix(in srgb, var(--interactive-primary) 10%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

/** 전체 보기의 책상 라벨. 확대 배율과 상관없이 같은 크기로 보인다. */
const TableLabel = styled.span`
  position: absolute;
  bottom: calc(100% + 4px);
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--bg-base);
  box-shadow: var(--elevation-1-shadow);
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%) scale(var(--seatmap-inv-scale, 1));
  transform-origin: bottom center;
  pointer-events: none;
`;

const TableLabelCount = styled.span<{ $empty: boolean }>`
  color: ${({ $empty }) =>
    $empty ? "var(--text-tertiary)" : "var(--text-brand)"};
`;

/** 전체 보기의 구역 라벨. 자리는 책상을 피해 계산하고, 확대해도 같은 크기다. */
const ZoneLabel = styled.span<{ $compact: boolean }>`
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: ${ZONE_LABEL_PX}px;
  ${({ $compact }) =>
    $compact ? `width: ${ZONE_LABEL_PX}px;` : "padding: 0 10px;"}
  border-radius: 999px;
  background: var(--gray-800);
  color: var(--text-inverse);
  ${typography.caption1}
  font-weight: 700;
  white-space: nowrap;
  transform: scale(var(--seatmap-inv-scale, 1));
  transform-origin: top left;
  pointer-events: none;
  z-index: 1;
`;

/** 배치도 안의 계단·엘리베이터. 좌표가 아이콘 가운데가 되고, 확대해도 같은 크기다. */
const LandmarkPin = styled.div`
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 1;
`;

const LandmarkBadge = styled.span`
  position: absolute;
  left: 0;
  top: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: ${LANDMARK_ICON_PX}px;
  height: ${LANDMARK_ICON_PX}px;
  border-radius: 999px;
  background: var(--gray-800);
  color: var(--text-inverse);
  ${typography.caption1}
  font-weight: 700;
  white-space: nowrap;
  box-shadow: var(--elevation-1-shadow);
  transform: translate(-50%, -50%) scale(var(--seatmap-inv-scale, 1));
`;

/** 확대·축소·전체 보기 버튼을 하나의 알약으로 묶는다 */
const Controls = styled.div`
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 999px;
  background: var(--bg-subtle);
`;

const ControlButton = styled.button`
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;

  &:active {
    background: var(--bg-base);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
