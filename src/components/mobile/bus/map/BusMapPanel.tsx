import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled, { css, keyframes } from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { useNavigate } from "react-router-dom";
import { Drawer } from "vaul";
import { RotateCw, Calendar } from "lucide-react";
import Icon from "@/components/common/Icon";
import { FiChevronRight } from "react-icons/fi";
import BusCircle from "@/components/mobile/bus/BusCircle";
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
  getArrivalBadgeKind,
  getArrivalStationText,
  isEstimatedArrival,
  isImminentArrival,
  isMissingArrivalTime,
} from "@/components/mobile/bus/busArrivalDisplay";
import ArrivalBadge from "@/components/mobile/bus/ArrivalBadge";
import { getBusCircleTone } from "@/components/mobile/bus/busCircleTone";
import { isRedBusSectionLabel } from "@/components/mobile/bus/busCircleTone";

interface BusMapPanelProps {
  isDesktop?: boolean;
  selectedStop: BusMapStop | null;
  selectedBusId: number | null;
  onSelectBus: (busId: number) => void;
  stopOptions?: BusStopSwitcherOption[];
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
  snap: string | number | null;
  setSnap: (snap: string | number | null) => void;
}

type BusSortMode = "arrival" | "default";

export default function BusMapPanel({
  isDesktop = false,
  selectedStop,
  selectedBusId,
  onSelectBus,
  stopOptions = [],
  selectedStopId = null,
  onSelectStop,
  snap,
  setSnap,
}: BusMapPanelProps) {
  const navigate = useNavigate();
  const busListRef = useRef<HTMLDivElement | null>(null);
  const busItemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const previousSnapRef = useRef<string | number | null>(snap);
  const refreshCooldownTimeoutsRef = useRef<Record<string, number>>({});
  const liveBuses = selectedStop?.supportsLiveArrival ? selectedStop.buses : [];
  const { busArrivalList, isLoading, isFetching, isError, refetch, lastUpdated } =
    useBusArrival(selectedStop?.bstopId ?? "", liveBuses);
  const [cooldownsByStopKey, setCooldownsByStopKey] = useState<
    Record<string, boolean>
  >({});
  const [sortMode, setSortMode] = useState<BusSortMode>("arrival");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyTargetRouteNo, setHistoryTargetRouteNo] = useState<string | undefined>(undefined);

  const selectedStopCooldownKey =
    selectedStop?.bstopId ?? selectedStop?.id ?? "";
  const isSelectedStopCooldown = selectedStopCooldownKey
    ? Boolean(cooldownsByStopKey[selectedStopCooldownKey])
    : false;


  const displayedBuses = useMemo(() => {
    if (!selectedStop) {
      return [];
    }

    return selectedStop.supportsLiveArrival
      ? busArrivalList
      : selectedStop.buses;
  }, [busArrivalList, selectedStop]);
  const displayedBusSections = useMemo(() => {
    if (!selectedStop) {
      return [];
    }

    const busLookup = new Map(displayedBuses.map((bus) => [bus.id, bus]));

    return selectedStop.busSections
      .map((section) => {
        const sectionBusOrder = new Map(
          section.buses.map((bus, index) => [bus.id, index]),
        );
        const sectionBuses = section.buses
          .map((bus) => busLookup.get(bus.id) ?? bus)
          .filter((bus): bus is BusData => Boolean(bus));

        return {
          ...section,
          buses:
            sortMode === "arrival" && selectedStop.supportsLiveArrival
              ? [...sectionBuses].sort((left, right) =>
                  compareBusesByArrival(left, right, sectionBusOrder),
                )
              : sectionBuses,
        };
      })
      .filter((section) => section.buses.length > 0);
  }, [displayedBuses, selectedStop, sortMode]);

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
    }, 10000);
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
    (busId: number) => (node: HTMLDivElement | null) => {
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
            listElement.scrollTop + (itemRect.top - listRect.top),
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
  }, [isDesktop, selectedBusId, selectedStop?.id, sortMode]);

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

    const listElement = busListRef.current;

    if (!listElement) {
      return;
    }

    listElement.scrollTo({
      top: 0,
      behavior: "auto",
    });
  }, [selectedBusId, selectedStop?.id, sortMode]);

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
                <SortSelectWrapper data-vaul-no-drag={isDesktop ? undefined : ""}>
                  <SortSelect
                    data-vaul-no-drag={isDesktop ? undefined : ""}
                    aria-label={`${selectedStop.stopName} 버스 정렬`}
                    value={sortMode}
                    onChange={(event) =>
                      setSortMode(event.target.value as BusSortMode)
                    }
                  >
                    <option value="arrival">도착임박순</option>
                    <option value="default">기본</option>
                  </SortSelect>
                  <SortChevron name="chevron-down" size={14} />
                </SortSelectWrapper>
              </PanelHeaderTopRow>
              <PanelDescription>{selectedStop.stopNotice}</PanelDescription>
            </PanelHeader>

            <RefreshRow>
              <LastUpdatedText>
                업데이트: {formatTime(lastUpdated)}
              </LastUpdatedText>
              <RightHeaderActionRow>
                <TimetableTriggerBtn
                  type="button"
                  onClick={() => {
                    setHistoryTargetRouteNo(undefined);
                    setHistoryModalOpen(true);
                  }}
                >
                  <Calendar size={14} aria-hidden="true" /> 시간표 / 과거 이력
                </TimetableTriggerBtn>
                <RefreshButton
                  type="button"
                  onClick={handleRefresh}
                  $isFetching={isFetching}
                  $isCooldown={isSelectedStopCooldown}
                  disabled={isSelectedStopCooldown || isFetching}
                  aria-label="도착 정보 새로고침"
                >
                  <RotateCw size={16} aria-hidden="true" />
                </RefreshButton>
              </RightHeaderActionRow>
            </RefreshRow>

            <ListViewport
              $isDesktop={isDesktop}
              $snap={snap}
              data-vaul-no-drag={isDesktop ? undefined : ""}
            >
              <BusList
                ref={busListRef}
                data-vaul-no-drag={isDesktop ? undefined : ""}
              >
                {isError && (
                  <ErrorNoticeCard>
                    <ErrorNoticeText>실시간 버스 정보를 불러오지 못했어요</ErrorNoticeText>
                    <ErrorRetryButton
                      type="button"
                      onClick={handleRefresh}
                      disabled={isSelectedStopCooldown || isFetching}
                    >
                      다시 시도
                    </ErrorRetryButton>
                  </ErrorNoticeCard>
                )}
                {isLoading
                  ? selectedStop.busSections.map((section) => (
                      <BusSection key={section.id}>
                        {section.label ? (
                          <BusSectionHeading
                            $isRed={isRedBusSectionLabel(section.label)}
                          >
                            {section.label}
                          </BusSectionHeading>
                        ) : null}
                        {Array.from({
                          length: Math.max(section.buses.length, 1),
                        }).map((_, index) => (
                          <BusCardSkeleton
                            key={`${section.id}-skeleton-${index}`}
                          />
                        ))}
                      </BusSection>
                    ))
                  : displayedBusSections.map((section) => (
                      <BusSection key={section.id}>
                        {section.label ? (
                          <BusSectionHeading
                            $isRed={isRedBusSectionLabel(section.label)}
                          >
                            {section.label}
                          </BusSectionHeading>
                        ) : null}
                        {section.buses.map((bus) => {
                          const isSelected = selectedBusId === bus.id;
                          const isEstimated = isEstimatedArrival(bus.arrivalInfo);
                          const statusContent = renderBusStatus(
                            bus,
                            selectedStop.supportsLiveArrival,
                          );
                          const badgeKind = getArrivalBadgeKind(bus.arrivalInfo, {
                            supportsLiveArrival: selectedStop.supportsLiveArrival,
                          });
                          const showBusNotice =
                            isSelected && Boolean(bus.busNotice);
                          const canShowRouteProgress =
                            isSelected &&
                            selectedStop.supportsLiveArrival &&
                            Boolean(selectedStop.bstopId && bus.lastStopId);

                          return (
                            <BusCardItem
                              key={bus.id}
                              ref={setBusItemRef(bus.id)}
                              $selected={isSelected}
                            >
                              <BusCardButton
                                type="button"
                                onClick={() => handleBusClick(bus)}
                              >
                                <BusCardButtonInnerWrapper>
                                  <RouteDescription>
                                    {formatRouteText(bus)}
                                  </RouteDescription>
                                  <BusMainRow>
                                    <BusCircle
                                      number={bus.number}
                                      tone={getBusCircleTone(bus.number)}
                                    />
                                    <ArrivalInfo>
                                      <ArrivalWrapper>
                                        <ArrivalTime
                                          $isEstimated={isEstimated}
                                          $isImminent={
                                            selectedStop.supportsLiveArrival &&
                                            isImminentArrival(bus.arrivalInfo)
                                          }
                                        >
                                          {getBusDisplayTime(
                                            bus,
                                            selectedStop.supportsLiveArrival,
                                          )}
                                        </ArrivalTime>
                                        {statusContent ? (
                                          <StatusBadge>
                                            {statusContent}
                                          </StatusBadge>
                                        ) : null}
                                        {badgeKind ? (
                                          <ArrivalBadge kind={badgeKind} />
                                        ) : null}
                                      </ArrivalWrapper>
                                    </ArrivalInfo>
                                  </BusMainRow>
                                </BusCardButtonInnerWrapper>
                                <ChevronIcon $selected={isSelected}>
                                  <FiChevronRight strokeWidth={3} />
                                </ChevronIcon>
                              </BusCardButton>

                              {isSelected && (
                                <CardTimetableActionRow>
                                  <CardTimetableBtn
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setHistoryTargetRouteNo(bus.number);
                                      setHistoryModalOpen(true);
                                    }}
                                  >
                                    <Calendar size={14} aria-hidden="true" /> {bus.number}번 과거 도착 시간표 조회
                                  </CardTimetableBtn>
                                </CardTimetableActionRow>
                              )}

                              {showBusNotice ? (
                                <BusNoticeText
                                  $hasRouteProgress={canShowRouteProgress}
                                >
                                  {bus.busNotice}
                                </BusNoticeText>
                              ) : null}

                              {canShowRouteProgress ? (
                                <BusRouteBar
                                  embedded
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
                            </BusCardItem>
                          );
                        })}
                      </BusSection>
                    ))}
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
            <StopSwitcherDock data-vaul-no-drag="">
              <BusStopSwitcher
                options={stopOptions}
                selectedStopId={selectedStopId}
                onSelectStop={onSelectStop}
                preventDrawerDrag
              />
            </StopSwitcherDock>

            {panelContent}
          </MobileSheetShell>
        </DrawerContent>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function cleanRouteStopName(name: string): string {
  if (!name) return "";
  return name
    .replace(/인천대학교/g, "")
    .replace(/^인천대(?!(?:입구|교))/g, "")
    .trim();
}

function formatRouteText(bus: BusData) {
  if (bus.routeNotice) {
    return bus.routeNotice.replace(/->/g, "→").replace(/\.\.\./g, "…");
  }

  const rawRoute = (bus.route || []).filter(Boolean);
  if (rawRoute.length === 0) {
    return "";
  }

  const cleanedRoute = rawRoute.map(cleanRouteStopName);

  if (cleanedRoute.length <= 4) {
    return cleanedRoute.join(" → ");
  }

  const firstTwo = cleanedRoute.slice(0, 2);
  const lastTwo = cleanedRoute.slice(-2);

  return `${firstTwo.join(" → ")} → … → ${lastTwo.join(" → ")}`;
}

function compareBusesByArrival(
  left: BusData,
  right: BusData,
  orderLookup: Map<number, number>,
) {
  const leftPriority = getBusArrivalPriority(left);
  const rightPriority = getBusArrivalPriority(right);

  if (leftPriority.bucket !== rightPriority.bucket) {
    return leftPriority.bucket - rightPriority.bucket;
  }

  if (leftPriority.seconds !== rightPriority.seconds) {
    return leftPriority.seconds - rightPriority.seconds;
  }

  return (
    (orderLookup.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
    (orderLookup.get(right.id) ?? Number.MAX_SAFE_INTEGER)
  );
}

function getBusArrivalPriority(bus: BusData) {
  const arrivalInfo = bus.arrivalInfo;

  if (
    arrivalInfo &&
    typeof arrivalInfo.seconds === "number" &&
    typeof arrivalInfo.restCount === "number"
  ) {
    return {
      bucket: 0,
      seconds: arrivalInfo.seconds,
    };
  }

  if (arrivalInfo) {
    return {
      bucket: 1,
      seconds: Number.MAX_SAFE_INTEGER,
    };
  }

  return {
    bucket: 2,
    seconds: Number.MAX_SAFE_INTEGER,
  };
}

function getBusDisplayTime(bus: BusData, supportsLiveArrival: boolean) {
  if (bus.arrivalInfo?.time) {
    if (isEstimatedArrival(bus.arrivalInfo)) {
      const seconds = bus.arrivalInfo.seconds;
      if (typeof seconds === "number") {
        const minutes = Math.max(1, Math.round(seconds / 60));
        return `약 ${minutes}분`;
      }
      return bus.arrivalInfo.time.replace(/\s*\d+초$/, "");
    }
    return bus.arrivalInfo.time;
  }

  return supportsLiveArrival ? "정보 확인" : "노선 보기";
}

/** 실시간 행의 보조 문구(남은 정류장·혼잡도). 추정·막차·미지원은 ArrivalBadge가 맡는다. */
function renderBusStatus(bus: BusData, supportsLiveArrival: boolean) {
  if (!supportsLiveArrival || !bus.arrivalInfo) {
    return null;
  }

  const { status, isLastBus, time } = bus.arrivalInfo;

  if (isMissingArrivalTime(time) || isEstimatedArrival(bus.arrivalInfo)) {
    return null;
  }

  const stationText = getArrivalStationText(bus.arrivalInfo);
  const showStatus = Boolean(status) && !isLastBus;

  if (!stationText && !showStatus) {
    return null;
  }

  return (
    <>
      {stationText ? `${stationText} ` : ""}
      {showStatus ? <StatusText $status={status}>{status}</StatusText> : null}
    </>
  );
}

function formatTime(date: Date) {
  return `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}:${date.getSeconds().toString().padStart(2, "0")}`;
}

function BusCardSkeleton() {
  return (
    <SkeletonCard>
      <Skeleton width="62%" height={12} />
      <SkeletonMainRow>
        <Skeleton width={42} height={42} circle />
        <SkeletonInfo>
          <Skeleton width={84} height={18} />
          <Skeleton width="70%" height={12} />
        </SkeletonInfo>
        <Skeleton width={62} height={26} />
      </SkeletonMainRow>
    </SkeletonCard>
  );
}

const rotate = keyframes`
  from { transform: rotate(0deg); }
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

const StopSwitcherDock = styled.div`
  position: absolute;
  top: -8px;
  left: 16px;
  right: 16px;
  z-index: 1;
  display: flex;
  justify-content: flex-start;
  pointer-events: none;
  transform: translateY(-100%);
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
        border: 1px solid rgba(64, 113, 185, 0.1);
      `
      : `
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
      `}
`;

const PanelInner = styled.div<{ $isDesktop: boolean }>`
  width: 100%;
  padding: ${({ $isDesktop }) => ($isDesktop ? "24px 24px 20px" : "0 16px")};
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
  //margin-bottom: 8px;
`;

const HandleBar = styled.div`
  width: 42px;
  height: 4px;
  border-radius: 999px;
  background: var(--blue-100);
`;

const PanelHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
`;

const PanelHeaderTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const PanelTitle = styled.h2`
  margin: 0;
  font-size: 20px;
  line-height: 1.2;
  color: var(--text-primary);
  word-break: keep-all;
  min-width: 0;
`;

const PanelDescription = styled.p`
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: keep-all;
`;

const SortSelectWrapper = styled.div`
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
`;

const SortSelect = styled.select`
  appearance: none;
  -webkit-appearance: none;
  border: 1px solid rgba(133, 164, 210, 0.45);
  border-radius: 999px;
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  padding: 8px 30px 8px 12px;
  cursor: pointer;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
  }
`;

const SortChevron = styled(Icon)`
  position: absolute;
  right: 10px;
  color: var(--text-tertiary);
  pointer-events: none;
`;

const RefreshRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
`;

const RightHeaderActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const TimetableTriggerBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  background-color: var(--bg-success);
  color: var(--green-700);
  border: 1px solid var(--green-200);
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s;
  position: relative;
  min-height: 32px;

  /* 보이는 크기는 32px, 터치 영역은 위아래로 늘려 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  &:hover {
    background-color: rgba(16, 185, 129, 0.2);
  }
`;

const CardTimetableActionRow = styled.div`
  display: flex;
  justify-content: flex-end;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-default);
`;

const CardTimetableBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  background-color: var(--bg-brand);
  color: var(--text-brand);
  border: 1px solid var(--border-brand-subtle);
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  position: relative;
  min-height: 32px;

  /* 보이는 크기는 32px, 터치 영역은 위아래로 늘려 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  &:hover {
    background-color: var(--blue-100);
  }
`;

const LastUpdatedText = styled.span`
  font-size: 12px;
  color: var(--gray-600);
`;

const RefreshButton = styled.button<{
  $isFetching: boolean;
  $isCooldown: boolean;
}>`
  /* 터치 영역 44px, 음수 여백으로 행 높이는 그대로 둔다 */
  width: 44px;
  height: 44px;
  margin: -11px -11px -11px -6px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--gray-600);
  cursor: pointer;
  padding: 0;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -6px;
  }

  ${({ $isFetching }) =>
    $isFetching &&
    css`
      animation: ${rotate} 1s linear infinite;
    `}

  &:disabled {
    cursor: not-allowed;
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
  margin-top: ${({ $isDesktop }) => ($isDesktop ? "12px" : "4px")};
  max-height: ${({ $isDesktop, $snap }) =>
    $isDesktop
      ? "none"
      : typeof $snap === "number"
        ? `clamp(0px, calc(${$snap * 100}dvh - 130px), 100dvh)`
        : "none"};
  transition: ${({ $isDesktop }) =>
    $isDesktop ? "none" : "max-height 0.5s cubic-bezier(0.32, 0.72, 0, 1)"};
`;

const BusList = styled.div`
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  padding-bottom: calc(64px + ${SAFE_AREA.BOTTOM});
  box-sizing: border-box;

  & > * {
    flex-shrink: 0;
  }
`;

const BusSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const BusSectionHeading = styled.div<{ $isRed: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  color: ${({ $isRed }) => ($isRed ? "var(--red-500)" : "var(--interactive-primary)")};
  font-size: 14px;
  font-weight: 700;
  line-height: 1.2;
  word-break: keep-all;

  &::after {
    content: "";
    flex: 1;
    min-width: 24px;
    height: 1px;
    background: ${({ $isRed }) =>
      $isRed ? "rgba(214, 74, 58, 0.24)" : "rgba(31, 95, 188, 0.18)"};
  }
`;

const BusCardItem = styled.div<{ $selected: boolean }>`
  width: 100%;
  flex-shrink: 0;
  border-radius: 20px;
  background: var(--bg-base);
  overflow: hidden;
  box-shadow: inset 0 0 0 ${({ $selected }) => ($selected ? "2px" : "1px")}
    ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "rgba(14, 77, 157, 0.08)")};
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease;
  padding: 20px;
`;

const BusCardButton = styled.button`
  width: 100%;
  border: 0;
  background: transparent;
  //padding: 20px 20px 12px;
  box-sizing: border-box;
  text-align: left;
  cursor: pointer;

  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: center;

  &:active {
    transform: scale(0.99);
  }
`;

const BusCardButtonInnerWrapper = styled.div`
  width: 100%;
`;

const RouteDescription = styled.div`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-brand);
  word-break: keep-all;
`;

const BusMainRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-top: 4px;
`;

const ArrivalInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
`;

const ArrivalWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding-left: 32px;
  min-width: 0;
`;

const ArrivalTime = styled.span<{
  $isEstimated?: boolean;
  $isImminent?: boolean;
}>`
  font-weight: ${({ $isImminent }) => ($isImminent ? 700 : 500)};
  font-size: 15px;
  line-height: 1.2;
  color: ${({ $isEstimated, $isImminent }) =>
    $isImminent
      ? "var(--interactive-primary)"
      : $isEstimated
        ? "var(--gray-600)"
        : "var(--text-primary)"};
  white-space: nowrap;
`;

const StatusBadge = styled.span`
  font-size: 12px;
  color: var(--gray-600);
  font-weight: 400;
  border-radius: 2px;
  border: 0.5px solid var(--border-strong);
  padding: 2px 4px;
  word-break: keep-all;
  min-width: 0;
`;

const ChevronIcon = styled.span<{ $selected: boolean }>`
  margin-left: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "var(--border-strong)")};
`;

const BusNoticeText = styled.div<{ $hasRouteProgress: boolean }>`
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: keep-all;
`;

const StatusText = styled.span<{ $status?: string }>`
  color: ${({ $status }) => {
    switch ($status) {
      case "여유":
        return "var(--border-success)";
      case "보통":
        return "var(--text-brand)";
      case "혼잡":
        return "var(--text-error)";
      default:
        return "inherit";
    }
  }};
`;

const SkeletonCard = styled.div`
  border-radius: 20px;
  background: var(--bg-base);
  flex-shrink: 0;
  padding: 20px;
  box-sizing: border-box;
  box-shadow: inset 0 0 0 1px rgba(14, 77, 157, 0.08);
`;

const SkeletonMainRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-top: 4px;
`;

const SkeletonInfo = styled.div`
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-left: 32px;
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

const ErrorNoticeCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  margin: 0 0 10px 0;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  gap: 8px;
`;

const ErrorNoticeText = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
`;

const ErrorRetryButton = styled.button`
  font-size: 12px;
  font-weight: 600;
  color: var(--interactive-primary);
  background: none;
  border: none;
  padding: 0 10px;
  cursor: pointer;
  border-radius: 6px;
  white-space: nowrap;

  &:hover {
    background: var(--blue-50);
  }
  position: relative;
  min-height: 32px;

  /* 보이는 크기는 32px, 터치 영역은 위아래로 늘려 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
