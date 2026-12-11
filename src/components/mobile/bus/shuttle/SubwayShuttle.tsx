import { commuteShuttleSchedule } from "@/resources/assets/illustrations/bus";
import { COMMUTE_SHUTTLE } from "@/constants/shuttleTimetable";
import { useNow } from "@/hooks/useNow";
import { toMinutes, getSeoulClock } from "@/utils/seoulTime";
import styled from "styled-components";
import { typography } from "@/styles/typography";
import ShuttleOriginalImage from "./ShuttleOriginalImage";
import {
  getCommuteShuttleStatus,
  getCommuteShuttleStatusText,
} from "./shuttleSchedule";
import {
  NextBanner,
  NoteList,
  ShuttleCard,
  ShuttleCardTitle,
  ShuttleMeta,
  ShuttleWrapper,
  StopList,
} from "./shuttleStyles";

/** 인천대입구역 등하교 셔틀. 등교는 수시 운행, 하교는 정해진 세 번 출발. */
const SubwayShuttle = () => {
  const now = useNow();
  const status = getCommuteShuttleStatus(now);
  const { minutes } = getSeoulClock(now);
  const { toSchool, toHome } = COMMUTE_SHUTTLE;

  return (
    <ShuttleWrapper>
      <NextBanner $tone={status.kind === "to-school-running" || status.kind === "to-home-next" ? "brand" : "muted"} role="status">
        {getCommuteShuttleStatusText(status)}
      </NextBanner>

      <ShuttleCard aria-labelledby="commute-to-school-title">
        <ShuttleCardTitle id="commute-to-school-title">
          {toSchool.label} 셔틀
        </ShuttleCardTitle>
        <ShuttleMeta>
          {toSchool.window.start} ~ {toSchool.window.end} 수시 운행
        </ShuttleMeta>
        <StopList aria-label="등교 경유 정류장">
          {toSchool.stops.map((stop) => (
            <li key={stop}>{stop}</li>
          ))}
        </StopList>
      </ShuttleCard>

      <ShuttleCard aria-labelledby="commute-to-home-title">
        <ShuttleCardTitle id="commute-to-home-title">
          {toHome.label} 셔틀
        </ShuttleCardTitle>
        <ShuttleMeta>{toHome.stops[0]} 출발 시각</ShuttleMeta>
        <DepartureList>
          {toHome.departures.map((departure) => {
            const isPast = toMinutes(departure) < minutes;
            const isNext =
              status.kind === "to-home-next" && status.departure === departure;
            return (
              <Departure
                key={departure}
                $state={isNext ? "next" : isPast ? "past" : "upcoming"}
                aria-current={isNext ? "true" : undefined}
              >
                {departure}
                {isNext ? <span className="tag">다음</span> : null}
              </Departure>
            );
          })}
        </DepartureList>
        <StopList aria-label="하교 경유 정류장">
          {toHome.stops.map((stop) => (
            <li key={stop}>{stop}</li>
          ))}
        </StopList>
      </ShuttleCard>

      <NoteList>
        {COMMUTE_SHUTTLE.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </NoteList>

      <ShuttleOriginalImage
        src={commuteShuttleSchedule}
        alt="등교 및 하교 셔틀버스 원본 안내"
      />
    </ShuttleWrapper>
  );
};

export default SubwayShuttle;

const DepartureList = styled.ul`
  display: flex;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Departure = styled.li<{ $state: "past" | "next" | "upcoming" }>`
  ${typography.label1}
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 10px;
  font-variant-numeric: tabular-nums;
  border: 1px solid
    ${({ $state }) =>
      $state === "next" ? "var(--border-brand)" : "var(--border-default)"};
  background: ${({ $state }) =>
    $state === "next" ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $state }) =>
    $state === "past"
      ? "var(--gray-600)"
      : $state === "next"
        ? "var(--text-brand)"
        : "var(--text-primary)"};
  text-decoration: ${({ $state }) => ($state === "past" ? "line-through" : "none")};

  .tag {
    ${typography.label3}
    padding: 0 6px;
    border-radius: 6px;
    background: var(--interactive-primary);
    color: var(--text-on-brand);
  }
`;
