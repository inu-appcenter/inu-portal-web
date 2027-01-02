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
import {
  DESKTOP_MEDIA,
  MAIN_PAGE_GUTTER,
  MOBILE_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
} from "@/styles/responsive";

export default function MobileUtilPage() {
  const { userInfo } = useUserStore();

  const location = useLocation();
  const params = new URLSearchParams(location.search);
  let type = params.get("type") || "book";

  const { reloadKey, triggerReload } = useReloadKeyStore();
  const [isBookUploadOpen, setIsBookUploadOpen] = useState(false);
  const [isLostUploadOpen, setIsLostUploadOpen] = useState(false);
  const [isRentalAdminOpen, setIsRentalAdminOpen] = useState(false);

  const handleBookUploaded = () => {
    triggerReload();
    setIsBookUploadOpen(false);
  };

  const handleLostUploaded = () => {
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
              <button
                className="upload-button"
                onClick={() => setIsBookUploadOpen(true)}
              >
                관리자-책 등록
              </button>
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
              <button
                className="upload-button"
                onClick={() => setIsLostUploadOpen(true)}
              >
                관리자-분실물 등록
              </button>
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
              <button
                className="upload-button"
                onClick={() => setIsRentalAdminOpen(!isRentalAdminOpen)}
              >
                관리자
                <br />
                열기/닫기
              </button>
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

  .upload-button {
    position: fixed;
    right: 20px;
    bottom: calc(100px + ${SAFE_AREA.BOTTOM});
    z-index: 999999;
    color: var(--text-inverse);
    background-color: rgba(64, 113, 185, 1);
    border-radius: 100%;
    width: 64px;
    height: 64px;
    border: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;

    img {
      height: 24px;
    }

    font-size: 12px;

    @media ${TABLET_MEDIA} {
      right: max(
        ${MAIN_PAGE_GUTTER},
        calc((100vw - ${SUB_READING_MAX_WIDTH}) / 2 + ${MAIN_PAGE_GUTTER})
      );
    }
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
