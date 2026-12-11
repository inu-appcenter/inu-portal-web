import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { FiChevronRight } from "react-icons/fi";
import { busMascotShuttle } from "@/resources/assets/illustrations/bus";
import {
  COMMUTE_SHUTTLE,
  EDUCATION_COLLEGE_SHUTTLE,
} from "@/constants/shuttleTimetable";
import { SHUTTLE_ROUTES } from "@/constants/bus";
import { useNow } from "@/hooks/useNow";
import { typography } from "@/styles/typography";
import { getPreferredBusUiRoute } from "@/utils/busUiPreference";
import { getSeoulClock, toMinutes } from "@/utils/seoulTime";
import { mixpanelTrack } from "@/utils/mixpanel";
import HubMascotCard from "./HubMascotCard";
import {
  getCommuteShuttleStatus,
  getCommuteShuttleStatusText,
  getNextTripIndex,
} from "@/components/mobile/bus/shuttle/shuttleSchedule";

type ShuttleCategory = "사범대 셔틀" | "인천대입구 셔틀" | "통학 셔틀";

/** 인입런 허브의 셔틀버스 탭. 인천대입구 셔틀의 지금 상태를 위에, 셔틀별 요약을 아래에 둔다. */
export default function BusHubShuttlePanel() {
  const navigate = useNavigate();
  const now = useNow();
  const commuteStatus = getCommuteShuttleStatus(now);
  const isCommuteActive =
    commuteStatus.kind === "to-school-running" ||
    commuteStatus.kind === "to-home-next";

  const open = (category: ShuttleCategory) => {
    mixpanelTrack.busChecked("shuttle", "N/A", category, "hub");
    navigate(getPreferredBusUiRoute("shuttle", category));
  };

  const otherRows: Array<{
    category: ShuttleCategory;
    title: string;
    summary: string;
  }> = [
    {
      category: "사범대 셔틀",
      title: "사범대 셔틀",
      summary: getEducationShuttleSummary(now),
    },
    {
      category: "통학 셔틀",
      title: "통학 셔틀",
      summary: `${SHUTTLE_ROUTES.map((route) => route.name.replace(/\s/g, "")).join(" · ")} 노선`,
    },
  ];

  return (
    <Panel>
      <HubMascotCard
        label="인천대입구역 셔틀"
        mascot={busMascotShuttle}
        tone={isCommuteActive ? "brand" : "base"}
        header={
          <>
            <StatusLabel>인천대입구역 셔틀</StatusLabel>
            <StatusText $active={isCommuteActive}>
              {getCommuteShuttleStatusText(commuteStatus)}
            </StatusText>
          </>
        }
      >
        <StatusButton type="button" onClick={() => open("인천대입구 셔틀")}>
          <RowText>
            <RowSummary>
              등교 {COMMUTE_SHUTTLE.toSchool.window.start}~
              {COMMUTE_SHUTTLE.toSchool.window.end} 수시
            </RowSummary>
            <RowSummary>
              하교 {COMMUTE_SHUTTLE.toHome.departures.join(" · ")}
            </RowSummary>
          </RowText>
          <StatusLink>
            시간표
            <FiChevronRight size={16} aria-hidden="true" />
          </StatusLink>
        </StatusButton>
      </HubMascotCard>

      <GroupCard aria-label="다른 셔틀">
        <RowList>
          {otherRows.map((row) => (
            <li key={row.category}>
              <Row type="button" onClick={() => open(row.category)}>
                <RowText>
                  <RowTitle>{row.title}</RowTitle>
                  <RowSummary>{row.summary}</RowSummary>
                </RowText>
                <FiChevronRight size={20} aria-hidden="true" />
              </Row>
            </li>
          ))}
        </RowList>
      </GroupCard>
    </Panel>
  );
}

function getEducationShuttleSummary(now: Date) {
  const index = getNextTripIndex(EDUCATION_COLLEGE_SHUTTLE, now);
  if (index < 0) {
    return `오늘 운행 끝 · 첫차 ${EDUCATION_COLLEGE_SHUTTLE.trips[0][0]}`;
  }
  const departure = EDUCATION_COLLEGE_SHUTTLE.trips[index][0];
  const startStop = EDUCATION_COLLEGE_SHUTTLE.stops[0];
  return toMinutes(departure) < getSeoulClock(now).minutes
    ? `${startStop} ${departure} 출발편 운행 중`
    : `다음 ${startStop} ${departure} 출발`;
}

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
`;

const focusRing = `
  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const StatusButton = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--gray-700);
  text-align: left;
  cursor: pointer;

  ${focusRing}
`;

const StatusLink = styled.span`
  ${typography.label2}
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  color: var(--text-brand);
  font-weight: 600;
`;

const GroupCard = styled.section`
  padding: 4px 20px;
  border: 1px solid var(--border-default);
  border-radius: 16px;
  background: var(--bg-base);
`;

const StatusLabel = styled.span`
  ${typography.label2}
  margin: 0;
  color: var(--gray-700);
`;

const StatusText = styled.span<{ $active: boolean }>`
  ${typography.title2}
  margin: 0;
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-primary)"};
  word-break: keep-all;
`;

const RowList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;

  li + li {
    border-top: 1px solid var(--border-default);
  }
`;

const Row = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 72px;
  padding: 12px 0;
  border: 0;
  background: transparent;
  color: var(--gray-700);
  text-align: left;
  cursor: pointer;

  ${focusRing}
`;

const RowText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
`;

const RowTitle = styled.span`
  ${typography.title4}
  color: var(--text-primary);
`;

const RowSummary = styled.span`
  ${typography.body2}
  color: var(--gray-700);
  font-variant-numeric: tabular-nums;
  word-break: keep-all;
`;
