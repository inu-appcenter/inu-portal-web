import MobileUtilHeader from "@/components/mobile/util/MobileUtilHeader";
import { useLocation } from "react-router-dom";
import styled from "styled-components";
import { SAFE_AREA, PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import UploadBook from "@/components/mobile/util/book/UploadBook.tsx";
import BookList from "@/components/mobile/util/book/BookList.tsx";
import UploadLost from "@/components/mobile/util/Lost/UploadLost.tsx";
import LostList from "@/components/mobile/util/Lost/LostList.tsx";
import { useState } from "react";
import useUserStore from "@/stores/useUserStore";

import useReloadKeyStore from "@/stores/useReloadKeyStore";
import Rental from "../../components/desktop/rental/Rental.tsx";
import { Plus, SlidersHorizontal } from "lucide-react";
import PrimaryFloatingButton from "@/components/common/PrimaryFloatingButton";
import {
  DESKTOP_MEDIA,
  MAIN_PAGE_GUTTER,
  MOBILE_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileUtilPage() {
  const { userInfo } = useUserStore();

  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const type = params.get("type") || "book";

  const { reloadKey, triggerReload } = useReloadKeyStore();
  const [isBookUploadOpen, setIsBookUploadOpen] = useState(false);
  const [isLostUploadOpen, setIsLostUploadOpen] = useState(false);
  const [isRentalAdminOpen, setIsRentalAdminOpen] = useState(false);

  const handleBookUploaded = () => {
    mixpanelTrack.featureClicked("중고책 등록 완료", "유틸리티");
    triggerReload();
    setIsBookUploadOpen(false);
  };

  const handleLostUploaded = () => {
    mixpanelTrack.featureClicked("분실물 등록 완료", "유틸리티");
    triggerReload();
    setIsLostUploadOpen(false);
  };

  return (
    <MobileUtilPageWrapper>
      <MobileUtilHeader
        selectedType={type}
        setIsRentalAdminOpen={setIsRentalAdminOpen}
      />
      <Wrapper>
        {type === "book" && (
          <>
            {userInfo.role == "admin" && !isBookUploadOpen && (
              <FloatingButtonPositioner>
                <PrimaryFloatingButton
                  icon={<Plus size={20} color="white" />}
                  label="책 등록"
                  onClick={() => setIsBookUploadOpen(true)}
                />
              </FloatingButtonPositioner>
            )}
            <UploadBook
              isOpen={isBookUploadOpen}
              onClose={() => {
                setIsBookUploadOpen(false);
              }}
              onUploaded={handleBookUploaded}
            />
            <BookList reloadKey={reloadKey} />
          </>
        )}
        {type === "lost" && (
          <>
            {userInfo.role == "admin" && !isLostUploadOpen && (
              <FloatingButtonPositioner>
                <PrimaryFloatingButton
                  icon={<Plus size={20} color="white" />}
                  label="분실물 등록"
                  onClick={() => setIsLostUploadOpen(true)}
                />
              </FloatingButtonPositioner>
            )}
            <UploadLost
              isOpen={isLostUploadOpen}
              onClose={() => {
                setIsLostUploadOpen(false);
              }}
              onUploaded={handleLostUploaded}
            />
            <LostList reloadKey={reloadKey} />
          </>
        )}
        {type === "rental" && (
          <>
            {userInfo.role == "admin" && (
              <FloatingButtonPositioner>
                <PrimaryFloatingButton
                  icon={<SlidersHorizontal size={18} color="white" />}
                  label={isRentalAdminOpen ? "관리자 닫기" : "관리자 열기"}
                  onClick={() => setIsRentalAdminOpen(!isRentalAdminOpen)}
                />
              </FloatingButtonPositioner>
            )}
            <Rental isOpen={isRentalAdminOpen} />
          </>
        )}
      </Wrapper>
    </MobileUtilPageWrapper>
  );
}

const MobileUtilPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
`;

const FloatingButtonPositioner = styled.div`
  position: fixed;
  bottom: calc(30px + ${SAFE_AREA.BOTTOM});
  right: 16px;
  z-index: 9999;

  @media ${TABLET_MEDIA} {
    right: max(
      ${MAIN_PAGE_GUTTER},
      calc((100vw - ${SUB_READING_MAX_WIDTH}) / 2 + ${MAIN_PAGE_GUTTER})
    );
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    bottom: calc(40px + ${SAFE_AREA.BOTTOM});
  }
`;

const Wrapper = styled.div`
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 0 ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${DESKTOP_MEDIA} {
    padding: 0;
  }
`;
