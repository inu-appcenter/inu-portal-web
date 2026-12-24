import { useCallback, useEffect, useMemo, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import styled, { css, keyframes } from "styled-components";
import { FiChevronRight } from "react-icons/fi";
import { RotateCw } from "lucide-react";
import Skeleton from "@/components/common/Skeleton";
import ArrivalBadge from "@/components/mobile/bus/ArrivalBadge";
import {
  formatArrivalTime,
  getArrivalBadgeKind,
  getArrivalStationText,
  isEstimatedArrival,
  isImminentArrival,
  isMissingArrivalTime,
} from "@/components/mobile/bus/busArrivalDisplay";
import { sortBusesByArrival } from "@/components/mobile/bus/busArrivalSort";
import { getBusToneColor } from "@/components/mobile/bus/busCircleTone";
import { getHeadwayText } from "@/components/mobile/bus/busNoticeText";
import {
  getBusDestination,
  getStopShortLabel,
} from "@/components/mobile/bus/busRouteText";
import useBusArrival, { getBusArrivalErrorMessage } from "@/hooks/useBusArrival";
import type { BusDirection } from "@/hooks/useBusDirection";
import {
  type BusStopGroup,
  type BusStopGroupStop,
  useBusStopGroups,
} from "@/hooks/useBusStopGroups";
import { typography } from "@/styles/typography";
import HubMascotCard from "./HubMascotCard";
import { getPreferredBusUiRoute } from "@/utils/busUiPreference";
import {
  getRecentBusStop,
  setRecentBusStop,
} from "@/utils/busRecentStop";
import { mixpanelTrack } from "@/utils/mixpanel";
import { useNow } from "@/hooks/useNow";
import {
  busMascotGoHome,
  busMascotGoSchool,
} from "@/resources/assets/illustrations/bus";
import {
  formatMinutesLeft,
  getCommuteShuttleStatus,
} from "@/components/mobile/bus/shuttle/shuttleSchedule";

const SKELETON_ROW_COUNT = 3;
/** 손으로 새로고침한 뒤 다시 누를 수 있을 때까지(ms). 자동 갱신은 30초마다 따로 돈다. */
const MANUAL_REFRESH_COOLDOWN_MS = 10_000;
/** 노선이 이만큼 이상이면 카드가 화면 높이를 채우고 행이 그 높이를 나눠 갖는다. */
const FILL_ROUTE_COUNT = 3;

/**
 * 인입런 허브 맨 위 카드. 지금 갈 방향(시간표·시각으로 추천)과 최근 본 정류장의
 * 도착 정보를 바로 보여 줘서, 대부분은 허브에서 끝나고 필요할 때만 지도로 들어간다.
 */
export default function BusHubNowCard({
  direction,
  isActive = true,
}: {
  direction: BusDirection;
  /** 지금 보이는 탭인지. 옆으로 숨은 탭은 한 번만 불러오고 자동 갱신은 쉰다. */
  isActive?: boolean;
}) {
  const navigate = useNavigate();
  const { groups, isLoading: isRoutesLoading } = useBusStopGroups(direction);
  const [recentStop, setRecentStopState] = useState(() =>
    getRecentBusStop(direction),
  );

  useEffect(() => {
    setRecentStopState(getRecentBusStop(direction));
  }, [direction]);

  const selectedGroup =
    groups.find((group) => group.tabLabel === recentStop) ?? groups[0] ?? null;

  const handleSelectStop = (group: BusStopGroup) => {
    setRecentBusStop(direction, group.tabLabel);
    setRecentStopState(group.tabLabel);
  };

  const openStop = (group: BusStopGroup, busId?: number) => {
    mixpanelTrack.busChecked(direction, "N/A", group.tabLabel, "hub");
    navigate(getPreferredBusUiRoute(direction, group.tabLabel, busId));
  };

  const chipHeader = isRoutesLoading ? (
    <ChipRow aria-hidden="true">
      <Skeleton width={96} height={36} />
      <Skeleton width={110} height={36} />
    </ChipRow>
  ) : groups.length > 0 && selectedGroup ? (
    <ChipRow role="radiogroup" aria-label="정류장">
      {groups.map((group) => {
        const isSelected = group.key === selectedGroup.key;
        return (
          <StopChip
            key={group.key}
            type="button"
            role="radio"
            aria-checked={isSelected}
            $selected={isSelected}
            onClick={() => handleSelectStop(group)}
          >
            {group.displayLabel}
          </StopChip>
        );
      })}
    </ChipRow>
  ) : null;

  return (
    <HubMascotCard
      label="지금 오는 버스"
      mascot={direction === "go-home" ? busMascotGoHome : busMascotGoSchool}
      header={chipHeader}
      fill={
        isRoutesLoading ||
        (selectedGroup?.busList.length ?? 0) >= FILL_ROUTE_COUNT
      }
    >
      {isRoutesLoading ? (
        <ArrivalSkeleton />
      ) : !selectedGroup ? (
        <StateBox>
          <StateTitle>이 방향에 등록된 정류장이 없어요</StateTitle>
          <StateHint>다른 탭을 골라 보세요.</StateHint>
        </StateBox>
      ) : (
        <StopArrivals
          key={selectedGroup.key}
          group={selectedGroup}
          isActive={isActive}
          onOpen={(busId) => openStop(selectedGroup, busId)}
        />
      )}

      <ShuttleLine direction={direction} />
    </HubMascotCard>
  );
}

function StopArrivals({
  group,
  isActive,
  onOpen,
}: {
  group: BusStopGroup;
  isActive: boolean;
  /** busId를 주면 노선 지도에서 그 버스가 서는 정류장이 펼쳐진 채로 열린다. */
  onOpen: (busId?: number) => void;
}) {
  const [refreshToken, setRefreshToken] = useState(0);
  const [isCoolingDown, setIsCoolingDown] = useState(false);
  const [updatedByStop, setUpdatedByStop] = useState<Record<string, number>>({});
  const [statusByStop, setStatusByStop] = useState<
    Record<string, { isError: boolean; hasData: boolean; error: unknown }>
  >({});
  const isFetching = useIsFetching({ queryKey: ["busArrival"] }) > 0;
  const stops = group.stops.filter((stop) => stop.busList.length > 0);
  const showStopLabels = stops.length > 1;

  useEffect(() => {
    if (!isCoolingDown) {
      return;
    }
    const timer = window.setTimeout(
      () => setIsCoolingDown(false),
      MANUAL_REFRESH_COOLDOWN_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isCoolingDown]);

  const handleRefresh = () => {
    if (isFetching || isCoolingDown) {
      return;
    }
    setIsCoolingDown(true);
    setRefreshToken((prev) => prev + 1);
  };

  const handleUpdated = useCallback((stopId: string, time: number) => {
    setUpdatedByStop((prev) =>
      prev[stopId] === time ? prev : { ...prev, [stopId]: time },
    );
  }, []);

  const handleStatusChange = useCallback(
    (stopId: string, isError: boolean, hasData: boolean, error: unknown) => {
      setStatusByStop((prev) => {
        const cur = prev[stopId];
        if (cur && cur.isError === isError && cur.hasData === hasData && cur.error === error) {
          return prev;
        }
        return { ...prev, [stopId]: { isError, hasData, error } };
      });
    },
    [],
  );

  // 정류장이 여럿이면 가장 오래된 갱신 시각을 보여 준다(그보다 새 정보는 다 들어 있다).
  const updatedTimes = stops
    .map((stop) => updatedByStop[stop.id])
    .filter((time): time is number => typeof time === "number");
  const updatedText = updatedTimes.length
    ? `${formatClock(new Date(Math.min(...updatedTimes)))} 업데이트`
    : null;

  const allFailedWithoutData =
    stops.length > 0 &&
    stops.every((stop) => {
      const status = statusByStop[stop.id];
      return Boolean(status?.isError && !status.hasData);
    });
  const firstError = stops
    .map((stop) => statusByStop[stop.id]?.error)
    .find((err) => err !== undefined && err !== null);

  return (
    <>
      {allFailedWithoutData ? (
        <StateBox role="alert">
          <StateTitle>도착 정보를 불러오지 못했어요</StateTitle>
          <StateHint>{getBusArrivalErrorMessage(firstError)}</StateHint>
          <StateActions>
            <SecondaryButton
              type="button"
              onClick={handleRefresh}
              disabled={isFetching || isCoolingDown}
            >
              <RotateCw size={14} aria-hidden="true" /> 다시 시도
            </SecondaryButton>
            <TextLinkButton type="button" onClick={() => onOpen()}>
              노선 지도 보기
            </TextLinkButton>
          </StateActions>
        </StateBox>
      ) : null}

      <StopSections $hidden={allFailedWithoutData}>
        {stops.map((stop) => (
          <StopSection
            key={stop.id}
            stop={stop}
            label={
              showStopLabels
                ? getStopShortLabel(stop.stopName, group.displayLabel)
                : null
            }
            isActive={isActive}
            refreshToken={refreshToken}
            onUpdated={handleUpdated}
            onStatusChange={handleStatusChange}
            onOpen={onOpen}
          />
        ))}
      </StopSections>

      {allFailedWithoutData ? null : (
        <CardFooter>
          <UpdatedRow>
            {updatedText ? <UpdatedText>{updatedText}</UpdatedText> : null}
            <RefreshButton
              type="button"
              onClick={handleRefresh}
              disabled={isFetching || isCoolingDown}
              aria-label={
                isFetching ? "도착 정보 새로고침 중" : "도착 정보 새로고침"
              }
            >
              <RefreshIcon size={16} aria-hidden="true" $spinning={isFetching} />
            </RefreshButton>
          </UpdatedRow>
          <TextLinkButton
            type="button"
            onClick={() => onOpen()}
            aria-label={`${group.displayLabel} 전체 노선 보기`}
          >
            전체 노선
            <FiChevronRight size={16} aria-hidden="true" />
          </TextLinkButton>
        </CardFooter>
      )}
    </>
  );
}

/**
 * 탭 안 정류장 하나. 도착 정보는 정류장마다 따로 가져와야 맞는다
 * (예전에는 첫 정류장 것만 가져와서 다른 정류장 노선은 늘 "도착 정보 없음"이었다).
 */
function StopSection({
  stop,
  label,
  isActive,
  refreshToken,
  onUpdated,
  onStatusChange,
  onOpen,
}: {
  stop: BusStopGroupStop;
  /** 정류장이 하나뿐인 탭은 묶음 이름을 보이지 않는다. */
  label: string | null;
  isActive: boolean;
  refreshToken: number;
  onUpdated: (stopId: string, time: number) => void;
  onStatusChange: (
    stopId: string,
    isError: boolean,
    hasData: boolean,
    error: unknown,
  ) => void;
  onOpen: (busId?: number) => void;
}) {
  // 넘기는 순간 빈 카드가 보이지 않게 숨은 탭도 첫 조회는 한다.
  const [hasSettled, setHasSettled] = useState(false);
  const { busArrivalList, isLoading, isError, error, isFetching, refetch, lastUpdated } =
    useBusArrival(
      stop.bstopId,
      stop.busList,
      Boolean(stop.bstopId) && (isActive || !hasSettled),
    );

  const hasArrivalData = busArrivalList.some((bus) => bus.arrivalInfo);

  useEffect(() => {
    if (!hasSettled && (busArrivalList.length > 0 || isError)) {
      setHasSettled(true);
    }
  }, [hasSettled, busArrivalList.length, isError]);

  useEffect(() => {
    onStatusChange(stop.id, isError, hasArrivalData, error);
  }, [onStatusChange, stop.id, isError, hasArrivalData, error]);

  const lastUpdatedTime = lastUpdated.getTime();
  useEffect(() => {
    if (busArrivalList.length > 0) {
      onUpdated(stop.id, lastUpdatedTime);
    }
  }, [busArrivalList.length, lastUpdatedTime, onUpdated, stop.id]);

  useEffect(() => {
    if (refreshToken > 0) {
      void refetch();
    }
    // refetch는 렌더마다 새로 만들어져서 새로고침 버튼을 누를 때만 돈다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshToken]);

  const sortedBuses = useMemo(
    () =>
      sortBusesByArrival(
        busArrivalList.filter((bus) => bus.number !== "셔틀"),
        stop.busList,
      ),
    [busArrivalList, stop.busList],
  );
  const isStale = isError && hasArrivalData;
  const heading = label ? <StopLabel>{label}</StopLabel> : null;

  if (isLoading && !hasArrivalData) {
    return (
      <StopSectionBox>
        {heading}
        <ArrivalSkeleton count={Math.min(stop.busList.length, SKELETON_ROW_COUNT)} />
      </StopSectionBox>
    );
  }

  if (isError && !hasArrivalData) {
    return (
      <StopSectionBox>
        {heading}
        <StateBox role="alert">
          <StateTitle>도착 정보를 불러오지 못했어요</StateTitle>
          <StateHint>{getBusArrivalErrorMessage(error)}</StateHint>
          <StateActions>
            <SecondaryButton
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RotateCw size={14} aria-hidden="true" /> 다시 시도
            </SecondaryButton>
            <TextLinkButton type="button" onClick={() => onOpen()}>
              노선 지도 보기
            </TextLinkButton>
          </StateActions>
        </StateBox>
      </StopSectionBox>
    );
  }

  return (
    <StopSectionBox>
      {heading}
      {isStale ? (
        <StaleNotice role="status">
          연결이 불안정해서 {formatClock(lastUpdated)} 기준 정보를 보여 드려요.
          <InlineRetry
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            다시 시도
          </InlineRetry>
        </StaleNotice>
      ) : null}

      <ArrivalList aria-label={`${label ?? stop.stopName} 도착 정보`}>
        {/* 노선은 정보가 없어도 빠지지 않는다. 빨리 오는 순, 정보 없는 노선은 맨 아래. */}
        {sortedBuses.map((bus) => {
          const arrivalInfo = bus.arrivalInfo;
          const isMissing = isMissingArrivalTime(arrivalInfo?.time);
          const badgeKind = getArrivalBadgeKind(arrivalInfo);
          const stationText =
            !isMissing && arrivalInfo && !isEstimatedArrival(arrivalInfo)
              ? getArrivalStationText(arrivalInfo)
              : "";
          const destination = getBusDestination(bus);
          const subText = [
            destination ? `${destination}행` : "",
            isMissing ? getHeadwayText(bus.busNotice) : "",
          ]
            .filter(Boolean)
            .join(" · ");
          const timeText = isMissing
            ? "도착 정보 없음"
            : formatArrivalTime(arrivalInfo);

          return (
            <li key={`${bus.routeId ?? bus.id}-${bus.number}`}>
              <ArrivalRow
                type="button"
                onClick={() => onOpen(bus.id)}
                aria-label={`${bus.number}번${destination ? ` ${destination}행` : ""} ${timeText}${stationText ? `, ${stationText}` : ""}. 노선 지도 열기`}
              >
                <RouteNumber style={{ color: getBusToneColor(bus.number) }}>
                  {bus.number}
                </RouteNumber>
                <ArrivalText>
                  <ArrivalMainLine>
                    <ArrivalTime
                      $missing={isMissing}
                      $imminent={isImminentArrival(arrivalInfo)}
                      $muted={isStale || isEstimatedArrival(arrivalInfo)}
                    >
                      {timeText}
                    </ArrivalTime>
                    {stationText ? <StationText>{stationText}</StationText> : null}
                  </ArrivalMainLine>
                  {subText ? <SubText>{subText}</SubText> : null}
                </ArrivalText>
                {badgeKind ? <ArrivalBadge kind={badgeKind} /> : null}
                <RowChevron size={16} aria-hidden="true" />
              </ArrivalRow>
            </li>
          );
        })}
      </ArrivalList>
    </StopSectionBox>
  );
}

/** 방향에 맞는 인천대입구 셔틀 안내 한 줄. 해당 시간이 아니면 보이지 않는다. */
function ShuttleLine({ direction }: { direction: BusDirection }) {
  const navigate = useNavigate();
  const now = useNow();
  const status = getCommuteShuttleStatus(now);

  let text: string | null = null;
  let meta = "";
  if (direction === "go-school") {
    if (status.kind === "to-school-running") {
      text = "인천대입구역 셔틀 수시 운행 중";
      meta = `~${status.end}`;
    } else if (status.kind === "to-school-later") {
      text = "인천대입구역 셔틀 수시 운행";
      meta = `${status.start}부터`;
    }
  } else if (status.kind === "to-home-next") {
    text = `하교 셔틀 ${status.departure} 생활원 출발`;
    meta = formatMinutesLeft(status.minutesLeft);
  }

  if (!text) {
    return null;
  }

  return (
    <ShuttleLineButton
      type="button"
      onClick={() =>
        navigate(getPreferredBusUiRoute("shuttle", "인천대입구 셔틀"))
      }
    >
      <ShuttleText>{text}</ShuttleText>
      <ShuttleMeta>{meta}</ShuttleMeta>
      <FiChevronRight size={16} aria-hidden="true" />
    </ShuttleLineButton>
  );
}

function ArrivalSkeleton({ count = SKELETON_ROW_COUNT }: { count?: number }) {
  return (
    <SkeletonList aria-label="도착 정보를 불러오는 중" role="status">
      {Array.from({ length: Math.max(count, 1) }).map((_, index) => (
        <Skeleton key={index} width="100%" height={44} />
      ))}
    </SkeletonList>
  );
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

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const StopChip = styled.button<{ $selected: boolean }>`
  ${typography.label2}
  position: relative;
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 11px;
  white-space: nowrap;
  border-radius: 999px;
  border: 1px solid
    ${({ $selected }) =>
      $selected ? "var(--border-brand)" : "var(--border-default)"};
  background: ${({ $selected }) =>
    $selected ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-brand)" : "var(--gray-700)"};
  font-weight: ${({ $selected }) => ($selected ? 700 : 500)};
  cursor: pointer;

  /* 보이는 높이 36px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }

  ${focusRing}
`;

/* 카드가 화면을 채우면 남는 높이를 행이 나눠 가진다(행당 50~76px). */
const ArrivalList = styled.ul`
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    flex: 1 0 auto;
    max-height: 76px;
  }

  li + li {
    border-top: 1px solid var(--border-default);
  }
`;

const ArrivalRow = styled.button`
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) auto 16px;
  align-items: center;
  gap: 10px;
  width: calc(100% + 16px);
  min-height: 50px;
  align-self: stretch;
  margin: 0 -8px;
  padding: 4px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease-out;

  &:active {
    background: var(--bg-subtle);
  }

  ${focusRing}
`;

/* 배지가 없는 행에서도 화살표가 배지 칸으로 밀려 들어오지 않게 마지막 칸에 고정한다. */
const RowChevron = styled(FiChevronRight)`
  grid-column: 4;
  color: var(--gray-500);
`;

const RouteNumber = styled.span`
  ${typography.title3}
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ArrivalText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const ArrivalMainLine = styled.span`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0 8px;
  min-width: 0;
`;

/* 화면의 답은 남은 시간이다. 빨리 오는 순으로 정렬돼 있으니 크기는 모두 같게 둔다. */
const ArrivalTime = styled.span<{
  $missing: boolean;
  $imminent: boolean;
  $muted: boolean;
}>`
  ${({ $missing }) => ($missing ? typography.label1 : typography.title2)}
  font-variant-numeric: tabular-nums;
  font-weight: ${({ $missing }) => ($missing ? 600 : 700)};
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
`;

/* "공과대학행 · 배차 5~8분": 어디로 가는 버스인지는 모든 행에 붙는다. */
const SubText = styled.span`
  ${typography.caption1}
  color: var(--gray-700);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/* 정류장이 여럿인 탭: 정류장마다 묶고, 묶음은 남는 높이를 나눠 가진다. */
const StopSections = styled.div<{ $hidden?: boolean }>`
  display: ${({ $hidden }) => ($hidden ? "none" : "flex")};
  flex: 1 0 auto;
  flex-direction: column;
  gap: 12px;
`;

const StopSectionBox = styled.section`
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
`;

const StopLabel = styled.h3`
  ${typography.label3}
  margin: 0 0 2px;
  color: var(--gray-700);
  font-weight: 700;
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: -8px;
`;

const UpdatedRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
`;

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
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

const UpdatedText = styled.span`
  ${typography.caption1}
  color: var(--gray-700);
`;

const TextLinkButton = styled.button`
  ${typography.label2}
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 44px;
  padding: 0 4px;
  margin-right: -4px;
  border: 0;
  background: transparent;
  color: var(--text-brand);
  font-weight: 600;
  cursor: pointer;

  ${focusRing}
`;

/* 빈 상태·오류는 따로 상자를 두지 않고 카드 안 목록 자리에 그대로 들어간다. */
const StateBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 0 0;
  word-break: keep-all;
`;

const StateTitle = styled.p`
  ${typography.heading3}
  margin: 0;
  color: var(--text-secondary);
`;

const StateHint = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--gray-700);
`;

const StateActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
`;

const SecondaryButton = styled.button`
  ${typography.label2}
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--bg-base);
  color: var(--text-secondary);
  cursor: pointer;

  &:disabled {
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  ${focusRing}
`;

const StaleNotice = styled.p`
  ${typography.caption1}
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--bg-warn);
  color: var(--yellow-700);
`;

const InlineRetry = styled.button`
  ${typography.label3}
  flex-shrink: 0;
  min-height: 32px;
  padding: 0 8px;
  border: 0;
  background: transparent;
  color: var(--yellow-700);
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;

  ${focusRing}
`;

const ShuttleLineButton = styled.button`
  ${typography.body2}
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  margin: 0 -20px -20px;
  padding: 0 20px;
  border: 0;
  border-top: 1px solid var(--border-default);
  border-radius: 0 0 16px 16px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;

  svg {
    flex-shrink: 0;
    color: var(--gray-500);
  }

  ${focusRing}
`;

const ShuttleText = styled.span`
  flex: 1;
  min-width: 0;
  word-break: keep-all;
`;

const ShuttleMeta = styled.span`
  ${typography.caption1}
  flex-shrink: 0;
  color: var(--gray-700);
  font-variant-numeric: tabular-nums;
`;

const SkeletonList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
