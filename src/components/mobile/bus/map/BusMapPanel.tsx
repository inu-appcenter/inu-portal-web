import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import styled, { css, keyframes } from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { useNavigate } from "react-router-dom";
import { Drawer } from "vaul";
import { RotateCw } from "lucide-react";
import { FiChevronRight } from "react-icons/fi";
import BusRouteBar from "@/components/mobile/bus/BusRouteBar";
import BusHistoryModal from "@/components/mobile/bus/BusHistoryModal";
import { BUS_MAP_BOTTOM_SHEET_HEIGHT } from "@/components/mobile/bus/map/busMapSheetConfig";

import BusStopSwitcher, {
  type BusStopSwitcherOption,
} from "@/components/mobile/bus/map/BusStopSwitcher";
import Skeleton from "@/components/common/Skeleton";
import useBusArrival from "@/hooks/useBusArrival";
import { ROUTES } from "@/constants/routes";
import type { BusData } from "@/types/bus";
import type { BusMapStop } from "@/components/mobile/bus/data/busMapConfig";
import {
  formatArrivalTime,
  getArrivalBadgeKind,
  getArrivalStationText,
  isEstimatedArrival,
  isImminentArrival,
  isMissingArrivalTime,
} from "@/components/mobile/bus/busArrivalDisplay";
import ArrivalBadge from "@/components/mobile/bus/ArrivalBadge";
import { sortBusesByArrival } from "@/components/mobile/bus/busArrivalSort";
import { getBusToneColor } from "@/components/mobile/bus/busCircleTone";
import {
  getHeadwayText,
  getServiceSummary,
} from "@/components/mobile/bus/busNoticeText";
import { typography } from "@/styles/typography";
import {
  getBusDestination,
  getBusViaText,
} from "@/components/mobile/bus/busRouteText";
import { mixpanelTrack } from "@/utils/mixpanel";

interface BusMapPanelProps {
  isDesktop?: boolean;
  selectedStop: BusMapStop | null;
  selectedBusId: number | null;
  onSelectBus: (busId: number) => void;
  stopOptions?: BusStopSwitcherOption[];
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
  isSkyview?: boolean;
  onToggleSkyview?: () => void;
  snap: string | number | null;
  setSnap: (snap: string | number | null) => void;
}

/** 손으로 새로고침한 뒤 다시 누를 수 있을 때까지(ms). 자동 갱신은 따로 돈다. */
const MANUAL_REFRESH_COOLDOWN_MS = 10_000;
const SKELETON_ROW_COUNT = 3;

export default function BusMapPanel({
  isDesktop = false,
  selectedStop,
  selectedBusId,
  onSelectBus,
  stopOptions = [],
  selectedStopId = null,
  onSelectStop,
  isSkyview = false,
  onToggleSkyview,
  snap,
  setSnap,
}: BusMapPanelProps) {
  const navigate = useNavigate();
  const busListRef = useRef<HTMLUListElement | null>(null);
  const busItemRefs = useRef<Record<number, HTMLLIElement | null>>({});
  const previousSnapRef = useRef<string | number | null>(snap);
  const refreshCooldownTimeoutsRef = useRef<Record<string, number>>({});
  const liveBuses = selectedStop?.supportsLiveArrival ? selectedStop.buses : [];
  const { busArrivalList, isLoading, isFetching, isError, refetch, lastUpdated } =
    useBusArrival(selectedStop?.bstopId ?? "", liveBuses);
  useEffect(() => {
    if (selectedStop?.stopName) {
      mixpanelTrack.busChecked("버스 지도", "전체", selectedStop.stopName, "지도 패널");
    }
  }, [selectedStop?.stopName]);
  const [cooldownsByStopKey, setCooldownsByStopKey] = useState<
    Record<string, boolean>
  >({});
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyTargetRouteNo, setHistoryTargetRouteNo] = useState<string | undefined>(undefined);

  const selectedStopCooldownKey =
    selectedStop?.bstopId ?? selectedStop?.id ?? "";
  const isSelectedStopCooldown = selectedStopCooldownKey
    ? Boolean(cooldownsByStopKey[selectedStopCooldownKey])
    : false;

  // 정류장마다 노선 묶음이 하나뿐이라(이름도 정류장 이름) 묶음 제목 없이 한 목록으로 보인다.
  // 허브와 같은 순서: 빨리 오는 순, 정보 없는 노선은 맨 아래.
  const displayedBuses = useMemo(() => {
    if (!selectedStop) {
      return [];
    }

    if (!selectedStop.supportsLiveArrival) {
      return selectedStop.buses;
    }

    const arrivalLookup = new Map(busArrivalList.map((bus) => [bus.id, bus]));
    const merged = selectedStop.buses.map(
      (bus) => arrivalLookup.get(bus.id) ?? bus,
    );

    return sortBusesByArrival(merged, selectedStop.buses);
  }, [busArrivalList, selectedStop]);

  const startRefreshCooldown = useCallback((stopKey: string) => {
    if (!stopKey) {
      return;
    }

    const existingTimeout = refreshCooldownTimeoutsRef.current[stopKey];
    if (existingTimeout) {
      window.clearTimeout(existingTimeout);
    }

    setCooldownsByStopKey((prev) => ({
      ...prev,
      [stopKey]: true,
    }));

    refreshCooldownTimeoutsRef.current[stopKey] = window.setTimeout(() => {
      setCooldownsByStopKey((prev) => ({
        ...prev,
        [stopKey]: false,
      }));
      delete refreshCooldownTimeoutsRef.current[stopKey];
    }, MANUAL_REFRESH_COOLDOWN_MS);
  }, []);

  const handleRefresh = useCallback(() => {
    if (
      !selectedStop?.supportsLiveArrival ||
      isSelectedStopCooldown ||
      isFetching
    ) {
      return;
    }

    refetch();
    startRefreshCooldown(selectedStopCooldownKey);
  }, [
    isFetching,
    isSelectedStopCooldown,
    refetch,
    selectedStop?.supportsLiveArrival,
    selectedStopCooldownKey,
    startRefreshCooldown,
  ]);

  const handleBusClick = useCallback(
    (bus: BusData) => {
      if (bus.number === "셔틀") {
        navigate(`${ROUTES.BUS.INFO}?type=shuttle&category=인천대입구 셔틀`);
        return;
      }

      onSelectBus(bus.id);
    },
    [navigate, onSelectBus],
  );

  const setBusItemRef = useCallback(
    (busId: number) => (node: HTMLLIElement | null) => {
      busItemRefs.current[busId] = node;
    },
    [],
  );

  useEffect(() => {
    if (isDesktop || selectedBusId === null) {
      return;
    }

    const listElement = busListRef.current;
    const itemElement = busItemRefs.current[selectedBusId];

    if (!listElement || !itemElement) {
      return;
    }

    const shouldWaitForSheetResize =
      typeof previousSnapRef.current === "number" &&
      previousSnapRef.current !== BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT;

    let nestedFrameId = 0;
    let frameId = 0;
    let timeoutId = 0;
    const scrollSelectedBusIntoView = () => {
      frameId = window.requestAnimationFrame(() => {
        nestedFrameId = window.requestAnimationFrame(() => {
          const listRect = listElement.getBoundingClientRect();
          const itemRect = itemElement.getBoundingClientRect();
          const nextTop = Math.max(
            0,
            listElement.scrollTop + (itemRect.top - listRect.top) - 8,
          );

          listElement.scrollTo({
            top: nextTop,
            behavior: "smooth",
          });
        });
      });
    };

    if (shouldWaitForSheetResize) {
      timeoutId = window.setTimeout(scrollSelectedBusIntoView, 520);
    } else {
      scrollSelectedBusIntoView();
    }

    return () => {
      window.clearTimeout(timeoutId);
      window.cancelAnimationFrame(frameId);
      window.cancelAnimationFrame(nestedFrameId);
    };
  }, [isDesktop, selectedBusId, selectedStop?.id, isLoading]);

  useEffect(() => {
    previousSnapRef.current = snap;
  }, [snap]);

  useEffect(() => {
    return () => {
      Object.values(refreshCooldownTimeoutsRef.current).forEach((timeoutId) => {
        window.clearTimeout(timeoutId);
      });
    };
  }, []);

  useEffect(() => {
    if (selectedBusId !== null) {
      return;
    }

    busListRef.current?.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }, [selectedBusId, selectedStop?.id]);

  const stopNotice = cleanStopNotice(selectedStop?.stopNotice);

  const panelContent = (
    <PanelSurface $isDesktop={isDesktop}>
      <PanelInner $isDesktop={isDesktop}>
        {!isDesktop ? (
          <DragHeader>
            <HandleBar />
          </DragHeader>
        ) : null}

        {selectedStop ? (
          <>
            <PanelHeader>
              <PanelHeaderTopRow>
                <PanelTitle>{selectedStop.stopName}</PanelTitle>
                {selectedStop.supportsLiveArrival ? (
                  <UpdatedRow data-vaul-no-drag={isDesktop ? undefined : ""}>
                    <UpdatedText>{formatClock(lastUpdated)}</UpdatedText>
                    <RefreshButton
                      type="button"
                      onClick={handleRefresh}
                      disabled={isSelectedStopCooldown || isFetching}
                      aria-label={
                        isFetching
                          ? "도착 정보 새로고침 중"
                          : `${formatClock(lastUpdated)} 기준 도착 정보 새로고침`
                      }
                    >
                      <RefreshIcon
                        size={16}
                        aria-hidden="true"
                        $spinning={isFetching}
                      />
                    </RefreshButton>
                  </UpdatedRow>
                ) : null}
              </PanelHeaderTopRow>
              {stopNotice ? (
                <PanelDescription>{stopNotice}</PanelDescription>
              ) : null}
            </PanelHeader>

            <ListViewport
              $isDesktop={isDesktop}
              $snap={snap}
              data-vaul-no-drag={isDesktop ? undefined : ""}
            >
              <BusList
                ref={busListRef}
                aria-label={`${selectedStop.stopName} 도착 정보`}
                data-vaul-no-drag={isDesktop ? undefined : ""}
              >
                {isError ? (
                  <ErrorNotice role="alert">
                    <ErrorNoticeText>
                      실시간 버스 정보를 불러오지 못했어요
                    </ErrorNoticeText>
                    <ErrorRetryButton
                      type="button"
                      onClick={handleRefresh}
                      disabled={isSelectedStopCooldown || isFetching}
                    >
                      다시 시도
                    </ErrorRetryButton>
                  </ErrorNotice>
                ) : null}

                {isLoading
                  ? Array.from({
                      length: Math.max(
                        Math.min(selectedStop.buses.length, SKELETON_ROW_COUNT),
                        1,
                      ),
                    }).map((_, index) => (
                      <SkeletonRow key={index} aria-hidden="true">
                        <Skeleton width={36} height={20} />
                        <SkeletonText>
                          <Skeleton width={120} height={22} />
                          <Skeleton width="70%" height={12} />
                        </SkeletonText>
                      </SkeletonRow>
                    ))
                  : displayedBuses.map((bus) => {
                      const isSelected = selectedBusId === bus.id;

                      return (
                        <BusItem
                          key={bus.id}
                          ref={setBusItemRef(bus.id)}
                          $selected={isSelected}
                          data-selected={isSelected}
                        >
                          <BusRow
                            bus={bus}
                            supportsLiveArrival={selectedStop.supportsLiveArrival}
                            isSelected={isSelected}
                            onClick={() => handleBusClick(bus)}
                          />

                          <Collapsible open={isSelected}>
                            {() => {
                              const canShowRouteProgress =
                                selectedStop.supportsLiveArrival &&
                                Boolean(selectedStop.bstopId && bus.lastStopId);
                              // 도착 정보가 없는 행은 이미 배차를 보이므로 아래 줄에서는 운행시간만.
                              const service = getServiceSummary(bus.busNotice, {
                                omitHeadway:
                                  selectedStop.supportsLiveArrival &&
                                  isMissingArrivalTime(bus.arrivalInfo?.time),
                              });

                              return (
                                <ExpandedBody>
                                  {canShowRouteProgress ? (
                                    <BusRouteBar
                                      bare
                                      bus={bus}
                                      bstopId={selectedStop.bstopId ?? ""}
                                      currentArrival={{
                                        arrivalInfo: bus.arrivalInfo,
                                        isFetching,
                                        lastUpdated,
                                        refetch,
                                        isCooldown: isSelectedStopCooldown,
                                        startCooldown: () =>
                                          startRefreshCooldown(
                                            selectedStopCooldownKey,
                                          ),
                                      }}
                                    />
                                  ) : null}

                                  {service.extra.length ? (
                                    <BusNoticeText>
                                      {service.extra.join("\n")}
                                    </BusNoticeText>
                                  ) : null}

                                  <ExpandedFooter>
                                    <ServiceText>{service.summary}</ServiceText>
                                    {selectedStop.bstopId ? (
                                      <HistoryLink
                                        type="button"
                                        tabIndex={isSelected ? undefined : -1}
                                        onClick={() => {
                                          setHistoryTargetRouteNo(bus.number);
                                          setHistoryModalOpen(true);
                                        }}
                                        aria-label={`${bus.number}번 지난 도착 시간 보기`}
                                      >
                                        지난 도착 시간
                                        <FiChevronRight size={14} aria-hidden="true" />
                                      </HistoryLink>
                                    ) : null}
                                  </ExpandedFooter>
                                </ExpandedBody>
                              );
                            }}
                          </Collapsible>
                        </BusItem>
                      );
                    })}
              </BusList>
            </ListViewport>

            {/* 정류장별 실측 도착 시간표 & n주 전 이력 모달 */}
            <BusHistoryModal
              isOpen={historyModalOpen}
              onClose={() => setHistoryModalOpen(false)}
              bstopId={selectedStop.bstopId ?? ""}
              stopName={selectedStop.stopName}
              defaultRouteNo={historyTargetRouteNo}
              availableRoutes={Array.from(
                new Set(selectedStop.buses.map((b) => b.number)),
              )}
              routeNextStopMap={selectedStop.buses.reduce(
                (acc: Record<string, string>, bus) => {
                  if (bus.route && bus.route.length > 0) {
                    const idx = bus.route.findIndex(
                      (name) =>
                        selectedStop.stopName.includes(name) ||
                        name.includes(selectedStop.stopName),
                    );
                    if (idx !== -1 && idx + 1 < bus.route.length) {
                      acc[bus.number] = bus.route[idx + 1];
                    } else if (bus.route.length > 1) {
                      acc[bus.number] = bus.route[bus.route.length - 1];
                    }
                  }
                  return acc;
                },
                {},
              )}
            />
          </>
        ) : (
          <EmptyPanelMessage>
            지도 위에서 정류장을 눌러 버스 정보를 확인해 주세요.
          </EmptyPanelMessage>
        )}
      </PanelInner>
    </PanelSurface>
  );

  if (isDesktop) {
    return <DesktopPanelShell>{panelContent}</DesktopPanelShell>;
  }

  return (
    <Drawer.Root
      open={true}
      dismissible={false}
      modal={false}
      snapPoints={[
        BUS_MAP_BOTTOM_SHEET_HEIGHT.MIN,
        BUS_MAP_BOTTOM_SHEET_HEIGHT.DEFAULT,
        BUS_MAP_BOTTOM_SHEET_HEIGHT.MAX,
      ]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
    >
      <Drawer.Portal>
        <DrawerContent>
          <MobileSheetShell>
            {/* 시트 바로 위: 왼쪽 정류장 고르기, 오른쪽 스카이뷰 */}
            <SheetTopDock data-vaul-no-drag="">
              <BusStopSwitcher
                options={stopOptions}
                selectedStopId={selectedStopId}
                onSelectStop={onSelectStop}
                preventDrawerDrag
              />
              {onToggleSkyview ? (
                <SkyviewButton
                  isSkyview={isSkyview}
                  onToggle={onToggleSkyview}
                />
              ) : null}
            </SheetTopDock>

            {panelContent}
          </MobileSheetShell>
        </DrawerContent>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export function SkyviewButton({
  isSkyview,
  onToggle,
}: {
  isSkyview: boolean;
  onToggle: () => void;
}) {
  return (
    <SkyviewPill
      type="button"
      aria-pressed={isSkyview}
      $pressed={isSkyview}
      onClick={onToggle}
      data-vaul-no-drag=""
    >
      스카이뷰
    </SkyviewPill>
  );
}

const COLLAPSE_MS = 240;

/**
 * 높이 0 ↔ 내용 높이를 grid-template-rows(0fr ↔ 1fr)로 부드럽게 바꾼다.
 * 닫히는 동안에는 내용을 남겨 두고, 다 닫힌 뒤에 빼서 접힌 버스의 위치 조회가 돌지 않게 한다.
 */
function Collapsible({
  open,
  children,
}: {
  open: boolean;
  children: () => ReactNode;
}) {
  const [isRendered, setIsRendered] = useState(open);
  const outerRef = useRef<HTMLDivElement | null>(null);

  if (open && !isRendered) {
    setIsRendered(true);
  }

  // 펼칠 때: 닫힌 높이(0fr)에서 시작하도록 한 번 그 값으로 그린 뒤 인라인 값을 지워 1fr로 넘긴다.
  // requestAnimationFrame은 웹뷰가 잠깐 멈추면 늦게 와서 쓰지 않는다.
  useLayoutEffect(() => {
    const element = outerRef.current;
    if (!open || !element) return;

    element.style.gridTemplateRows = "0fr";
    element.style.opacity = "0";
    void element.offsetHeight;
    element.style.gridTemplateRows = "";
    element.style.opacity = "";
  }, [open, isRendered]);

  // 닫힐 때: 접히는 동안은 내용을 남겨 두고, 다 접힌 뒤에 빼서 위치 조회가 돌지 않게 한다.
  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setIsRendered(false), COLLAPSE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!isRendered) {
    return null;
  }

  return (
    <CollapseOuter ref={outerRef} $expanded={open} aria-hidden={!open}>
      <CollapseInner>{children()}</CollapseInner>
    </CollapseOuter>
  );
}

/** 메인 화면의 도착 행과 같은 모양: 번호 · 남은 시간 · 남은 정류장, 아래 줄에 가는 길. */
function BusRow({
  bus,
  supportsLiveArrival,
  isSelected,
  onClick,
}: {
  bus: BusData;
  supportsLiveArrival: boolean;
  isSelected: boolean;
  onClick: () => void;
}) {
  const arrivalInfo = bus.arrivalInfo;
  const isMissing =
    supportsLiveArrival && (!arrivalInfo || isMissingArrivalTime(arrivalInfo.time));
  const isEstimated = isEstimatedArrival(arrivalInfo);
  const badgeKind = getArrivalBadgeKind(arrivalInfo, { supportsLiveArrival });
  const timeText = !supportsLiveArrival
    ? "노선 보기"
    : isMissing
      ? "도착 정보 없음"
      : formatArrivalTime(arrivalInfo);
  const stationText = isMissing
    ? getHeadwayText(bus.busNotice)
    : arrivalInfo && !isEstimated
      ? getArrivalStationText(arrivalInfo)
      : "";
  const showStatus =
    !isMissing && !isEstimated && Boolean(arrivalInfo?.status) && !arrivalInfo?.isLastBus;
  const destination = getBusDestination(bus);
  const viaText = getBusViaText(bus);

  return (
    <BusRowButton
      type="button"
      onClick={onClick}
      aria-expanded={isSelected}
      aria-label={`${bus.number}번${destination ? ` ${destination}행` : ""} ${timeText}${stationText ? `, ${stationText}` : ""}${
        showStatus ? ` ${arrivalInfo?.status}` : ""
      }`}
    >
      <RouteNumber style={{ color: getBusToneColor(bus.number) }}>
        {bus.number}
      </RouteNumber>
      <RowText>
        <RowMainLine>
          <ArrivalTime
            $missing={isMissing || !supportsLiveArrival}
            $imminent={supportsLiveArrival && isImminentArrival(arrivalInfo)}
            $muted={isEstimated}
            $large={isSelected}
          >
            {timeText}
          </ArrivalTime>
          {stationText || showStatus ? (
            <StationText>
              {stationText}
              {stationText && showStatus ? " · " : ""}
              {showStatus ? (
                <StatusText $status={arrivalInfo?.status}>
                  {arrivalInfo?.status}
                </StatusText>
              ) : null}
            </StationText>
          ) : null}
        </RowMainLine>
        {destination || viaText ? (
          <RouteText>
            {destination ? <Destination>{destination}행</Destination> : null}
            {destination && viaText ? " · " : ""}
            {viaText}
          </RouteText>
        ) : null}
      </RowText>
      {badgeKind ? <ArrivalBadge kind={badgeKind} /> : null}
      <RowChevron
        size={16}
        aria-hidden="true"
        $open={isSelected}
      />
    </BusRowButton>
  );
}

/** 관리자 안내문 앞의 "※"는 떼고 보인다. */
function cleanStopNotice(notice?: string) {
  return (notice ?? "").replace(/^\s*※\s*/, "").trim();
}

function formatClock(date: Date) {
  return `${date.getHours().toString().padStart(2, "0")}:${date
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
}

const focusRing = css`
  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const DesktopPanelShell = styled.aside`
  min-width: 0;
  height: 100%;
  min-height: 0;
`;

const DrawerContent = styled(Drawer.Content)`
  height: 100%;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  max-height: 96%;
  outline: none;
  margin-left: auto;
  margin-right: auto;
  overflow: visible;
`;

const MobileSheetShell = styled.div`
  position: relative;
  height: 100%;
`;

const SheetTopDock = styled.div`
  position: absolute;
  top: -8px;
  left: 16px;
  right: 16px;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
  transform: translateY(-100%);

  > * {
    pointer-events: auto;
  }
`;

const SkyviewPill = styled.button<{ $pressed: boolean }>`
  ${typography.label3}
  position: relative;
  flex-shrink: 0;
  margin-left: auto;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid
    ${({ $pressed }) => ($pressed ? "var(--border-brand)" : "transparent")};
  background: var(--bg-base);
  color: ${({ $pressed }) =>
    $pressed ? "var(--text-brand)" : "var(--text-secondary)"};
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(20, 35, 67, 0.16);
  cursor: pointer;

  /* 보이는 높이 36px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }

  ${focusRing}
`;

const PanelSurface = styled.div<{ $isDesktop: boolean }>`
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;

  ${({ $isDesktop }) =>
    $isDesktop
      ? `
        border-radius: 28px;
        border: 1px solid var(--border-default);
      `
      : `
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
        box-shadow: 0 -2px 12px rgba(20, 35, 67, 0.08);
      `}
`;

const PanelInner = styled.div<{ $isDesktop: boolean }>`
  width: 100%;
  padding: ${({ $isDesktop }) => ($isDesktop ? "24px 24px 20px" : "0 20px")};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
`;

const DragHeader = styled.div`
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const HandleBar = styled.div`
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: var(--gray-300);
`;

const PanelHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
`;

const PanelHeaderTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const PanelTitle = styled.h2`
  ${typography.heading1}
  min-width: 0;
  margin: 0;
  color: var(--text-primary);
  word-break: keep-all;
`;

const PanelDescription = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: keep-all;
`;

const UpdatedRow = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-right: -12px;
`;

const UpdatedText = styled.span`
  ${typography.caption1}
  color: var(--gray-700);
  font-variant-numeric: tabular-nums;
`;

/* 보이는 아이콘 16px, 터치 영역 44px. 누른 뒤 잠깐은 비활성으로 연타를 막는다. */
const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: -12px 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--gray-700);
  cursor: pointer;

  &:active:not(:disabled) {
    background: var(--bg-subtle);
  }

  &:disabled {
    color: var(--gray-400);
    cursor: default;
  }

  ${focusRing}
`;

const RefreshIcon = styled(RotateCw)<{ $spinning: boolean }>`
  animation: ${({ $spinning }) =>
    $spinning
      ? css`
          ${spin} 800ms linear infinite
        `
      : "none"};

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const ListViewport = styled.div<{
  $isDesktop: boolean;
  $snap: string | number | null;
}>`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  /* 펼친 버스 상자가 글자 폭보다 좌우 12px 넓어서, 목록 칸을 그만큼 넓히고 안쪽 여백으로 되돌린다. */
  margin: ${({ $isDesktop }) => ($isDesktop ? "12px" : "6px")} -12px 0;
  max-height: ${({ $isDesktop, $snap }) =>
    $isDesktop
      ? "none"
      : typeof $snap === "number"
        ? `clamp(0px, calc(${$snap * 100}dvh - 110px), 100dvh)`
        : "none"};
  transition: ${({ $isDesktop }) =>
    $isDesktop ? "none" : "max-height 0.5s cubic-bezier(0.32, 0.72, 0, 1)"};
`;

const BusList = styled.ul`
  width: 100%;
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0 12px calc(64px + ${SAFE_AREA.BOTTOM});
  list-style: none;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  box-sizing: border-box;

  & > * {
    flex-shrink: 0;
  }

  /* 행 사이 구분선은 상자 안쪽(글자 폭)에만 긋고, 펼친 버스(파란 상자) 앞뒤에는 긋지 않는다. */
  & > li + li::before {
    content: "";
    position: absolute;
    top: 0;
    left: 12px;
    right: 12px;
    height: 1px;
    background: var(--border-default);
  }

  & > li[data-selected="true"]::before,
  & > li[data-selected="true"] + li::before {
    display: none;
  }
`;

/*
 * 모든 행이 같은 상자(좌우 12px 바깥으로)를 갖고, 펼친 행만 배경을 칠한다.
 * 상자 크기가 그대로라 펼칠 때 번호·화살표가 옆으로 움직이지 않는다.
 */
const BusItem = styled.li<{ $selected: boolean }>`
  position: relative;
  margin: 0 -12px;
  padding: 0 4px;
  border-radius: 16px;
  background: ${({ $selected }) =>
    $selected ? "var(--bg-brand)" : "transparent"};
  transition: background-color ${COLLAPSE_MS}ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CollapseOuter = styled.div<{ $expanded: boolean }>`
  display: grid;
  grid-template-rows: ${({ $expanded }) => ($expanded ? "1fr" : "0fr")};
  opacity: ${({ $expanded }) => ($expanded ? 1 : 0)};
  transition:
    grid-template-rows ${COLLAPSE_MS}ms cubic-bezier(0.2, 0, 0, 1),
    opacity ${COLLAPSE_MS}ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CollapseInner = styled.div`
  min-height: 0;
  overflow: hidden;
`;

const BusRowButton = styled.button`
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) auto 16px;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 66px;
  margin: 0;
  padding: 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease-out;

  &:active {
    background: var(--bg-subtle);
  }

  ${focusRing}
`;

const RouteNumber = styled.span`
  ${typography.heading2}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const RowText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const RowMainLine = styled.span`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 8px;
  min-width: 0;
`;

/* 화면의 답은 남은 시간이다. 정보가 없으면 한 단계 작고 흐리게. */
const ArrivalTime = styled.span<{
  $missing: boolean;
  $imminent: boolean;
  $muted: boolean;
  $large: boolean;
}>`
  ${({ $missing, $large }) =>
    $missing ? typography.label1 : $large ? typography.title2 : typography.title3}
  font-variant-numeric: tabular-nums;
  font-weight: ${({ $missing }) => ($missing ? 600 : 700)};
  white-space: nowrap;
  color: ${({ $imminent, $muted, $missing }) =>
    $missing
      ? "var(--gray-700)"
      : $imminent
        ? "var(--interactive-primary)"
        : $muted
          ? "var(--gray-600)"
          : "var(--text-primary)"};
`;

const StationText = styled.span`
  ${typography.caption1}
  color: var(--gray-700);
  white-space: nowrap;
`;

const StatusText = styled.span<{ $status?: string }>`
  font-weight: 600;
  color: ${({ $status }) => {
    switch ($status) {
      case "여유":
        return "var(--green-700)";
      case "보통":
        return "var(--text-brand)";
      case "혼잡":
        return "var(--red-600)";
      default:
        return "inherit";
    }
  }};
`;

const RouteText = styled.span`
  ${typography.caption1}
  color: var(--gray-600);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/* 배지가 없는 행에서도 화살표가 배지 칸으로 밀려 들어오지 않게 마지막 칸에 고정한다. */
const Destination = styled.span`
  color: var(--text-secondary);
  font-weight: 600;
`;

const RowChevron = styled(FiChevronRight)<{ $open: boolean }>`
  grid-column: 4;
  color: var(--gray-500);
  transform: rotate(${({ $open }) => ($open ? "90deg" : "0deg")});
  transition: transform 160ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const ExpandedBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 8px 12px;
`;

const BusNoticeText = styled.p`
  ${typography.caption1}
  margin: 0;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: keep-all;
`;

const ExpandedFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
`;

const ServiceText = styled.span`
  ${typography.caption1}
  min-width: 0;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
  word-break: keep-all;
`;

const HistoryLink = styled.button`
  ${typography.label3}
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 32px;
  padding: 0 4px;
  margin-right: -4px;
  border: 0;
  background: transparent;
  color: var(--text-brand);
  font-weight: 600;
  cursor: pointer;

  /* 보이는 높이 32px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  ${focusRing}
`;

const SkeletonRow = styled.li`
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  min-height: 66px;
`;

const SkeletonText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const EmptyPanelMessage = styled.div`
  height: 100%;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 14px;
  line-height: 1.6;
  word-break: keep-all;
`;

const ErrorNotice = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 4px 0 8px;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
`;

const ErrorNoticeText = styled.span`
  ${typography.caption1}
  color: var(--text-secondary);
`;

const ErrorRetryButton = styled.button`
  ${typography.label3}
  position: relative;
  flex-shrink: 0;
  min-height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--text-brand);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  /* 보이는 높이 32px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  &:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  ${focusRing}
`;
