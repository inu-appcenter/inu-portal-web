import { useEffect, useRef } from "react";
import styled from "styled-components";
import { educationCollegeShuttleSchedule } from "@/resources/assets/illustrations/bus";
import { EDUCATION_COLLEGE_SHUTTLE as TIMETABLE } from "@/constants/shuttleTimetable";
import { useNow } from "@/hooks/useNow";
import { getSeoulClock, toMinutes } from "@/utils/seoulTime";
import { typography } from "@/styles/typography";
import ShuttleOriginalImage from "./ShuttleOriginalImage";
import { getNextTripIndex, isTripPast } from "./shuttleSchedule";
import {
  NextBanner,
  ShuttleCard,
  ShuttleCardTitle,
  ShuttleMeta,
  ShuttleWrapper,
  StopList,
} from "./shuttleStyles";

/** 사범대 셔틀 시간표. 지난 회차는 흐리게, 다음 회차는 강조한다. */
const MichuholShuttle = () => {
  const now = useNow();
  const nextIndex = getNextTripIndex(TIMETABLE, now);
  const nextTrip = nextIndex >= 0 ? TIMETABLE.trips[nextIndex] : null;
  const nextRowRef = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    nextRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [nextIndex]);

  return (
    <ShuttleWrapper>
      <ShuttleCard aria-labelledby="michuhol-shuttle-title">
        <ShuttleCardTitle id="michuhol-shuttle-title">
          {TIMETABLE.title}
        </ShuttleCardTitle>
        <ShuttleMeta>운행 시간 {TIMETABLE.operatingHours}</ShuttleMeta>
        <StopList aria-label="운행 노선">
          {TIMETABLE.stops.map((stop, index) => (
            <li key={`${stop}-${index}`}>{stop}</li>
          ))}
        </StopList>

        <NextBanner $tone={nextTrip ? "brand" : "muted"} role="status">
          {getBannerText(nextTrip, now)}
        </NextBanner>

        <TableScroll>
          <Table>
            <caption className="visually-hidden">
              {TIMETABLE.title} 회차별 정류장 도착 시각
            </caption>
            <thead>
              <tr>
                <th scope="col">회차</th>
                {TIMETABLE.stops.map((stop, index) => (
                  <th scope="col" key={`${stop}-${index}`}>
                    {stop.replace("(미추홀캠)", "")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TIMETABLE.trips.map((trip, index) => {
                const isNext = index === nextIndex;
                const isPast = isTripPast(trip, now);
                return (
                  <Row
                    key={trip[0]}
                    ref={isNext ? nextRowRef : undefined}
                    $state={isNext ? "next" : isPast ? "past" : "upcoming"}
                    aria-current={isNext ? "true" : undefined}
                  >
                    <th scope="row">
                      {isNext ? <NextTag>다음</NextTag> : index + 1}
                    </th>
                    {trip.map((time, stopIndex) => (
                      <td key={stopIndex}>{time}</td>
                    ))}
                  </Row>
                );
              })}
            </tbody>
          </Table>
        </TableScroll>
      </ShuttleCard>

      <ShuttleOriginalImage
        src={educationCollegeShuttleSchedule}
        alt="사범대 셔틀버스 시간표 원본 안내"
      />
    </ShuttleWrapper>
  );
};

export default MichuholShuttle;

function getBannerText(nextTrip: string[] | null, now: Date) {
  if (!nextTrip) {
    return `오늘 운행이 끝났어요. 첫차는 ${TIMETABLE.trips[0][0]}에 출발해요.`;
  }
  const startStop = TIMETABLE.stops[0];
  return toMinutes(nextTrip[0]) < getSeoulClock(now).minutes
    ? `${startStop} ${nextTrip[0]}에 출발한 셔틀이 운행 중이에요.`
    : `다음 셔틀: ${startStop} ${nextTrip[0]} 출발`;
}

const TableScroll = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  ${typography.body2}
  font-variant-numeric: tabular-nums;
  text-align: center;

  th,
  td {
    padding: 8px 4px;
    border-bottom: 1px solid var(--border-default);
  }

  thead th {
    ${typography.label3}
    color: var(--gray-700);
    word-break: keep-all;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
`;

const Row = styled.tr<{ $state: "past" | "next" | "upcoming" }>`
  color: ${({ $state }) =>
    $state === "past" ? "var(--gray-600)" : "var(--text-primary)"};
  background: ${({ $state }) =>
    $state === "next" ? "var(--bg-brand)" : "transparent"};
  font-weight: ${({ $state }) => ($state === "next" ? 700 : 400)};

  th {
    font-weight: 500;
  }
`;

const NextTag = styled.span`
  ${typography.label3}
  display: inline-block;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
`;
