import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled, { css } from "styled-components";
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
import useBusArrival from "@/hooks/useBusArrival";
import type { BusDirection } from "@/hooks/useBusDirection";
import { type BusStopGroup, useBusStopGroups } from "@/hooks/useBusStopGroups";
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

const VISIBLE_BUS_COUNT = 3;

/**
 * 인입런 허브 맨 위 카드. 지금 갈 방향(시간표·시각으로 추천)과 최근 본 정류장의
 * 도착 정보를 바로 보여 줘서, 대부분은 허브에서 끝나고 필요할 때만 지도로 들어간다.
 */
export default function BusHubNowCard({
  direction,
}: {
  direction: BusDirection;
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

  const openStop = (group: BusStopGroup) => {
    mixpanelTrack.busChecked(direction, "N/A", group.tabLabel, "hub");
    navigate(getPreferredBusUiRoute(direction, group.tabLabel));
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
    >
      {isRoutesLoading ? (
        <ArrivalSkeleton />
      ) : !selectedGroup ? (
        <StateBox>
          <StateTitle>이 방향에 등록된 정류장이 없어요</StateTitle>
          <StateHint>다른 탭을 골라 보세요.</StateHint>
        </StateBox>
      ) : (
        <>
          {recentStop === null && groups.length > 1 ? (
            <FirstVisitHint>고른 정류장은 다음에도 먼저 보여 드려요.</FirstVisitHint>
          ) : null}
          <StopArrivals
            key={selectedGroup.key}
            group={selectedGroup}
            onOpen={() => openStop(selectedGroup)}
          />
        </>
      )}

      <ShuttleLine direction={direction} />
    </HubMascotCard>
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

      <ArrivalList aria-label={`${group.displayLabel} 도착 정보`}>
        {visibleBuses.map((bus, index) => {
          const arrivalInfo = bus.arrivalInfo;
          const badgeKind = getArrivalBadgeKind(arrivalInfo);
          const stationText =
            arrivalInfo && !isEstimatedArrival(arrivalInfo)
              ? getArrivalStationText(arrivalInfo)
              : "";

          return (
            <li key={`${bus.routeId ?? bus.id}-${bus.number}`}>
              <ArrivalRow
                type="button"
                onClick={onOpen}
                aria-label={`${bus.number}번 ${formatArrivalTime(arrivalInfo)}${stationText ? `, ${stationText}` : ""}. 노선 지도 열기`}
              >
                <RouteNumber style={{ color: getBusToneColor(bus.number) }}>
                  {bus.number}
                </RouteNumber>
                <ArrivalText>
                  <ArrivalTime
                    $lead={index === 0}
                    $imminent={isImminentArrival(arrivalInfo)}
                    $muted={
                      isStale ||
                      isMissingArrivalTime(arrivalInfo?.time) ||
                      isEstimatedArrival(arrivalInfo)
                    }
                  >
                    {formatArrivalTime(arrivalInfo)}
                  </ArrivalTime>
                  {stationText ? <StationText>{stationText}</StationText> : null}
                </ArrivalText>
                {badgeKind ? <ArrivalBadge kind={badgeKind} /> : null}
                <RowChevron size={16} aria-hidden="true" />
              </ArrivalRow>
            </li>
          );
        })}
      </ArrivalList>

      <CardFooter>
        <UpdatedText>
          {updatedText} 업데이트 · 30초마다 갱신
        </UpdatedText>
        <TextLinkButton
          type="button"
          onClick={onOpen}
          aria-label={`${group.displayLabel} 전체 노선 보기`}
        >
          전체 노선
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

const FirstVisitHint = styled.p`
  ${typography.caption1}
  margin: 0;
  color: var(--gray-700);
`;

const ArrivalList = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;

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
  min-height: 56px;
  margin: 0 -8px;
  padding: 8px;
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

const RowChevron = styled(FiChevronRight)`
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
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
`;

/* 화면의 답은 남은 시간이다. 가장 빨리 오는 버스를 가장 크게 둔다. */
const ArrivalTime = styled.span<{
  $lead: boolean;
  $imminent: boolean;
  $muted: boolean;
}>`
  ${({ $lead }) => ($lead ? typography.title2 : typography.title3)}
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: ${({ $imminent, $muted }) =>
    $imminent
      ? "var(--interactive-primary)"
      : $muted
        ? "var(--gray-600)"
        : "var(--text-primary)"};
`;

const StationText = styled.span`
  ${typography.caption1}
  color: var(--gray-700);
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: -8px;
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
