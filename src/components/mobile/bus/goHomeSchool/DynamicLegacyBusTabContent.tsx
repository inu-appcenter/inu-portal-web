import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { typography } from "@/styles/typography";
import BusStopHeader from "@/components/mobile/bus/BusStopHeader";
import BusStopBox from "@/components/mobile/bus/BusStopBox";
import { useDynamicBusRoutes } from "@/hooks/useDynamicBusRoutes";
import useBusStopNavigate from "@/hooks/useBusStopNavigate";
import Skeleton from "@/components/common/Skeleton";

interface DynamicLegacyBusTabContentProps {
  type: string;
  tabName: string;
}

export default function DynamicLegacyBusTabContent({
  type,
  tabName,
}: DynamicLegacyBusTabContentProps) {
  const navigate = useNavigate();
  const mobileBusStopNavigate = useBusStopNavigate();
  const { tabs, stops, isLoading } = useDynamicBusRoutes(type);

  if (isLoading) {
    return (
      <PageWrapper>
        <Skeleton width="100%" height={80} />
        <Skeleton width="100%" height={160} />
      </PageWrapper>
    );
  }

  const currentTab = tabs.find((t) => t.label === tabName) ?? tabs[0];
  if (!currentTab) {
    return (
      <PageWrapper>
        <EmptyBox>
          <EmptyTitle>아직 등록된 버스 노선이 없어요</EmptyTitle>
          <EmptyHint>다른 방향을 고르거나 잠시 뒤에 다시 확인해 주세요.</EmptyHint>
          <EmptyAction type="button" onClick={() => navigate(ROUTES.BUS.ROOT)}>
            인입런 처음으로
          </EmptyAction>
        </EmptyBox>
      </PageWrapper>
    );
  }

  const tabStops = stops.filter((s) => currentTab.stopIds.includes(s.id));

  if (tabStops.length === 0) {
    return (
      <PageWrapper>
        <EmptyBox>
          <EmptyTitle>이 탭에 등록된 정류장이 없어요</EmptyTitle>
          <EmptyHint>다른 방향을 고르거나 잠시 뒤에 다시 확인해 주세요.</EmptyHint>
          <EmptyAction type="button" onClick={() => navigate(ROUTES.BUS.ROOT)}>
            인입런 처음으로
          </EmptyAction>
        </EmptyBox>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      {tabStops.map((stop) => (
        <StopGroup key={stop.id}>
          <BusStopHeader
            stopName={stop.stopName}
            stopNotice={stop.stopNotice}
            showInfoIcon={true}
            onClickStopInfo={() => mobileBusStopNavigate(stop.id)}
          />
          {stop.busSections.map((sec) => (
            <BusStopBox
              key={sec.id}
              sectionName={sec.label || stop.stopName}
              busList={sec.buses}
              bstopId={stop.bstopId || ""}
              showInfoIcon={true}
              onClickInfo={() => mobileBusStopNavigate(stop.id)}
            />
          ))}
        </StopGroup>
      ))}
    </PageWrapper>
  );
}

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  box-sizing: border-box;
`;

const StopGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const EmptyBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 40px 20px;
  text-align: center;
  word-break: keep-all;
`;

const EmptyTitle = styled.p`
  ${typography.heading3}
  margin: 0;
  color: var(--text-secondary);
`;

const EmptyHint = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--gray-600);
`;

const EmptyAction = styled.button`
  ${typography.label2}
  min-height: 44px;
  margin-top: 12px;
  padding: 0 16px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: 12px;
  background: var(--bg-brand);
  color: var(--text-brand);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
