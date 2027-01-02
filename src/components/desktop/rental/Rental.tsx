import { useEffect, useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import ItemList from "@/components/mobile/util/rental/userMode/ItemList.tsx";
import RentalTab from "@/components/mobile/util/rental/RentalTab.tsx";
import NoticeBox from "@/components/mobile/util/rental/userMode/NoticeBox.tsx";

import ItemDetail from "@/components/mobile/util/rental/ItemDetail.tsx";
import RentalAdmin from "@/components/mobile/util/rental/adminMode/RentalAdmin.tsx";

import { getItemsList, Items } from "@/apis/rental.ts";
import ReservationList from "@/components/mobile/util/rental/userMode/ReservationList.tsx";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function RentalPage({
  isOpen: isOpenAdminPage,
}: {
  isOpen: boolean;
}) {
  const [selectedTab, setSelectedTab] = useState<string>("broadcast_equipment");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [items, setItems] = useState<Items[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isOpenedList, setIsOpenedList] = useState<boolean>(false);

  useEffect(() => {
    // 데이터 로드
    const fetchItems = async () => {
      try {
        const data = await getItemsList();
        setItems(data.data);
      } catch (error) {
        void showAlert("물품 목록을 가져오는 중 오류가 발생했어요.");
        console.error("데이터를 가져오는 중 오류 발생:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, []);

  if (loading) {
    return <p>로딩 중...</p>;
  }

  const handleTabClick = (tab: string) => {
    mixpanelTrack.featureClicked(`대여 탭: ${tab}`, "물품 대여");
    setSelectedTab(tab);
  };

  return (
    <Wrapper>
      {/* 평상시에는 렌탈 화면이 표시됨 */}
      {!isOpenAdminPage && (
        <>
          <RentalTab
            handleTabClick={handleTabClick}
            selectedTab={selectedTab}
          />

          <ItemList
            selectedTab={selectedTab}
            setSelectedId={setSelectedId}
            items={items}
          />

          <NoticeBox />

          {/* 내 예약 목록 보기 버튼 추가 */}
          <Button
            onClick={() => {
              setIsOpenedList(!isOpenedList);
            }}
          >
            {!isOpenedList ? <>내 예약 목록 보기</> : <>내 예약 목록 닫기</>}
          </Button>

          {isOpenedList && (
            <>
              <ReservationList />
            </>
          )}
        </>
      )}

      {/* 관리자 모드 버튼이 눌린 경우 관리자 페이지 표시 */}
      {isOpenAdminPage && <RentalAdmin />}

      {/* 선택된 아이템의 세부사항을 바텀시트로 보여줌 */}
      {selectedId && (
        <ItemDetail itemId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </Wrapper>
  );
}

// styled components
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  //padding: 0 12px;
  overflow-y: scroll;
  padding-bottom: 30px;
`;

const Button = styled.button`
  margin-top: 20px;
  padding: 10px 20px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 5px;
  cursor: pointer;

  margin-bottom: 15px;

  &:hover {
    background-color: var(--interactive-primary-hover);
  }
`;
