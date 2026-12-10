import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled, { css } from "styled-components";
import { FiChevronRight } from "react-icons/fi";
import { RotateCw } from "lucide-react";
import SegmentedTabs from "@/components/common/SegmentedTabs";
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
import useBusArrival from "@/hooks/useBusArrival";
import { type BusDirection, useBusDirection } from "@/hooks/useBusDirection";
import { type BusStopGroup, useBusStopGroups } from "@/hooks/useBusStopGroups";
import { typography } from "@/styles/typography";
import { getPreferredBusUiRoute } from "@/utils/busUiPreference";
import {
  getRecentBusStop,
  setRecentBusStop,
} from "@/utils/busRecentStop";
import { mixpanelTrack } from "@/utils/mixpanel";
import { useNow } from "@/hooks/useNow";
import {
  formatMinutesLeft,
  getCommuteShuttleStatus,
} from "@/components/mobile/bus/shuttle/shuttleSchedule";

const DIRECTION_OPTIONS = [
  { key: "go-school", label: "학교 갈래요" },
  { key: "go-home", label: "집 갈래요" },
] as const;

const VISIBLE_BUS_COUNT = 3;

/**
 * 인입런 허브 맨 위 카드. 지금 갈 방향(시간표·시각으로 추천)과 최근 본 정류장의
 * 도착 정보를 바로 보여 줘서, 대부분은 허브에서 끝나고 필요할 때만 지도로 들어간다.
 */
export default function BusHubNowCard() {
  const navigate = useNavigate();
  const { direction, setDirection, recommended } = useBusDirection();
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

  const openStop = (group: BusStopGroup) => {
    mixpanelTrack.busChecked(direction, "N/A", group.tabLabel, "hub");
    navigate(getPreferredBusUiRoute(direction, group.tabLabel));
  };

  return (
    <Card aria-labelledby="bus-hub-now-title">
      <CardHeader>
        <CardTitle id="bus-hub-now-title">지금 타기 좋은 버스</CardTitle>
        {direction === recommended ? (
          <RecommendNote>지금 시간 기준 추천</RecommendNote>
        ) : null}
      </CardHeader>

      <SegmentedTabs<BusDirection>
        ariaLabel="갈 방향"
        options={DIRECTION_OPTIONS}
        value={direction}
        onChange={setDirection}
      />

      {isRoutesLoading ? (
        <>
          <ChipRow aria-hidden="true">
            <Skeleton width={96} height={36} />
            <Skeleton width={110} height={36} />
          </ChipRow>
          <ArrivalSkeleton />
        </>
      ) : !selectedGroup ? (
        <StateBox>
          <StateTitle>이 방향에 등록된 정류장이 없어요</StateTitle>
          <StateHint>다른 방향을 골라 보세요.</StateHint>
        </StateBox>
      ) : (
        <>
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
          {recentStop === null && groups.length > 1 ? (
            <FirstVisitHint>
              정류장을 고르면 다음에도 그 정류장부터 보여 드려요.
            </FirstVisitHint>
          ) : null}

          <StopArrivals
            key={selectedGroup.key}
            group={selectedGroup}
            onOpen={() => openStop(selectedGroup)}
          />
        </>
      )}

      <ShuttleLine direction={direction} />
    </Card>
  );
}

function StopArrivals({
  group,
  onOpen,
}: {
  group: BusStopGroup;
  onOpen: () => void;
}) {
  const { busArrivalList, isLoading, isError, isFetching, refetch, lastUpdated } =
    useBusArrival(group.bstopId, group.busList, Boolean(group.bstopId));

  const sortedBuses = useMemo(
    () =>
      sortBusesByArrival(
        busArrivalList.filter((bus) => bus.number !== "셔틀"),
        group.busList,
      ),
    [busArrivalList, group.busList],
  );
  const visibleBuses = sortedBuses.slice(0, VISIBLE_BUS_COUNT);
  const hasArrivalData = busArrivalList.some((bus) => bus.arrivalInfo);
  const hasUpcomingBus = sortedBuses.some(
    (bus) => !isMissingArrivalTime(bus.arrivalInfo?.time),
  );
  const isStale = isError && hasArrivalData;
  const updatedText = formatClock(lastUpdated);

  if (isLoading && !hasArrivalData) {
    return <ArrivalSkeleton />;
  }

  if (isError && !hasArrivalData) {
    return (
      <StateBox role="alert">
        <StateTitle>도착 정보를 불러오지 못했어요</StateTitle>
        <StateHint>인터넷 연결을 확인하고 다시 시도해 주세요.</StateHint>
        <StateActions>
          <SecondaryButton
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RotateCw size={14} aria-hidden="true" /> 다시 시도
          </SecondaryButton>
          <TextLinkButton type="button" onClick={onOpen}>
            노선 지도 보기
          </TextLinkButton>
        </StateActions>
      </StateBox>
    );
  }

  if (!hasUpcomingBus) {
    return (
      <StateBox>
        <StateTitle>지금은 도착 예정인 버스가 없어요</StateTitle>
        <StateHint>
          운행이 끝났거나 첫차 전이에요. 노선 지도에서 과거 도착 시간표를 볼 수
          있어요.
        </StateHint>
        <StateActions>
          <TextLinkButton type="button" onClick={onOpen}>
            노선·시간표 보기
          </TextLinkButton>
        </StateActions>
      </StateBox>
    );
  }

  return (
    <>
      {isStale ? (
        <StaleNotice role="status">
          연결이 불안정해서 {updatedText} 기준 정보를 보여 드려요.
          <InlineRetry
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            다시 시도
          </InlineRetry>
        </StaleNotice>
      ) : null}

      <ArrivalList $stale={isStale} aria-label={`${group.displayLabel} 도착 정보`}>
        {visibleBuses.map((bus) => {
          const arrivalInfo = bus.arrivalInfo;
          const badgeKind = getArrivalBadgeKind(arrivalInfo);
          const stationText =
            arrivalInfo && !isEstimatedArrival(arrivalInfo)
              ? getArrivalStationText(arrivalInfo)
              : "";

          return (
            <li key={`${bus.routeId ?? bus.id}-${bus.number}`}>
              <ArrivalRow type="button" onClick={onOpen}>
                <RouteNumber style={{ color: getBusToneColor(bus.number) }}>
                  {bus.number}
                </RouteNumber>
                <ArrivalText>
                  <ArrivalTime
                    $imminent={isImminentArrival(arrivalInfo)}
                    $muted={
                      isMissingArrivalTime(arrivalInfo?.time) ||
                      isEstimatedArrival(arrivalInfo)
                    }
                  >
                    {formatArrivalTime(arrivalInfo)}
                  </ArrivalTime>
                  {stationText ? <StationText>{stationText}</StationText> : null}
                </ArrivalText>
                {badgeKind ? <ArrivalBadge kind={badgeKind} /> : null}
              </ArrivalRow>
            </li>
          );
        })}
      </ArrivalList>

      <CardFooter>
        <UpdatedText>
          {updatedText} 업데이트 · 30초마다 자동 갱신
        </UpdatedText>
        <TextLinkButton type="button" onClick={onOpen}>
          {group.displayLabel} 전체 노선
          <FiChevronRight size={16} aria-hidden="true" />
        </TextLinkButton>
      </CardFooter>
    </>
  );
}

/** 방향에 맞는 인천대입구 셔틀 안내 한 줄. 해당 시간이 아니면 보이지 않는다. */
function ShuttleLine({ direction }: { direction: BusDirection }) {
  const navigate = useNavigate();
  const now = useNow();
  const status = getCommuteShuttleStatus(now);

  let text: string | null = null;
  if (direction === "go-school") {
    if (status.kind === "to-school-running") {
      text = `인천대입구역 셔틀 수시 운행 중 (${status.end}까지)`;
    } else if (status.kind === "to-school-later") {
      text = `인천대입구역 셔틀 ${status.start}부터 수시 운행`;
    }
  } else if (status.kind === "to-home-next") {
    text = `하교 셔틀 ${status.departure} 생활원 출발 (${formatMinutesLeft(status.minutesLeft)})`;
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
      <ShuttleTag>셔틀</ShuttleTag>
      <span>{text}</span>
      <FiChevronRight size={16} aria-hidden="true" />
    </ShuttleLineButton>
  );
}

function ArrivalSkeleton() {
  return (
    <SkeletonList aria-label="도착 정보를 불러오는 중" role="status">
      {Array.from({ length: VISIBLE_BUS_COUNT }).map((_, index) => (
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

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  padding: 20px;
  border: 1px solid var(--border-default);
  border-radius: 16px;
  background: var(--bg-base);
  box-sizing: border-box;
`;

const CardHeader = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
`;

const CardTitle = styled.h2`
  ${typography.title3}
  margin: 0;
  color: var(--text-primary);
`;

const RecommendNote = styled.span`
  ${typography.caption1}
  color: var(--gray-600);
`;

const ChipRow = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin: 0 -20px;
  padding: 4px 20px;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const StopChip = styled.button<{ $selected: boolean }>`
  ${typography.label2}
  position: relative;
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 14px;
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

const FirstVisitHint = styled.p`
  ${typography.caption1}
  margin: -6px 0 0;
  color: var(--gray-600);
`;

const ArrivalList = styled.ul<{ $stale: boolean }>`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  opacity: ${({ $stale }) => ($stale ? 0.55 : 1)};

  li + li {
    border-top: 1px solid var(--border-default);
  }
`;

const ArrivalRow = styled.button`
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 6px 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;

  ${focusRing}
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
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
`;

const ArrivalTime = styled.span<{ $imminent: boolean; $muted: boolean }>`
  ${typography.label1}
  font-variant-numeric: tabular-nums;
  font-weight: ${({ $imminent }) => ($imminent ? 700 : 500)};
  color: ${({ $imminent, $muted }) =>
    $imminent
      ? "var(--interactive-primary)"
      : $muted
        ? "var(--gray-600)"
        : "var(--text-primary)"};
`;

const StationText = styled.span`
  ${typography.caption1}
  color: var(--gray-600);
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 4px;
`;

const UpdatedText = styled.span`
  ${typography.caption1}
  color: var(--gray-600);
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

const StateBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border-radius: 12px;
  background: var(--bg-subtle);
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
  color: var(--gray-600);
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
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  text-align: left;
  cursor: pointer;

  span:nth-child(2) {
    flex: 1;
    min-width: 0;
  }

  ${focusRing}
`;

const ShuttleTag = styled.span`
  ${typography.label3}
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--bg-muted);
  color: var(--gray-700);
  font-weight: 700;
`;

const SkeletonList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
