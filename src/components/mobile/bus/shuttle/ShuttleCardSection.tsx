import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { ROUTES } from "@/constants/routes";
import { SHUTTLE_ROUTES } from "@/constants/bus";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import BusEntryCard from "@/components/mobile/bus/BusEntryCard";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function ShuttleCardSection() {
  const navigate = useNavigate();

  return (
    <Wrapper>
      <HowToCardCell>
        <BusEntryCard
          title="셔틀 타는 방법"
          description="헬로버스 앱 설치부터 노선 등록, 알림존 설정까지"
          onClick={() => {
            mixpanelTrack.busChecked("셔틀", "이용 안내", "헬로버스", "허브");
            navigate(ROUTES.BUS.SHUTTLE_HELLO);
          }}
        />
      </HowToCardCell>

      {/* 노선 카드 렌더링 */}
      {SHUTTLE_ROUTES.filter((route) => route.isActive).map((route) => (
        <CardWrapper
          key={route.id}
          onClick={() => {
            mixpanelTrack.busChecked("셔틀", route.name, undefined, "허브");
            navigate(`${ROUTES.BUS.SHUTTLE_ROUTE}?route=${route.id}`);
          }}
        >
          <ImageWithSkeleton
            src={route.buttonImage}
            alt={route.name}
            skeletonHeight="100px"
            borderRadius="16px"
          />
        </CardWrapper>
      ))}
    </Wrapper>
  );
}

const Wrapper = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  align-self: stretch;
  justify-items: center;
  justify-content: center;

  @media (min-width: 600px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

const HowToCardCell = styled.div`
  width: 100%;

  @media (min-width: 600px) {
    grid-column: 1 / -1;
  }
`;

const CardWrapper = styled.div`
  width: 100%;
  cursor: pointer;
`;
