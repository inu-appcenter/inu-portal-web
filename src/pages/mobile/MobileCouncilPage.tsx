import MobileCouncilHeader from "@/components/mobile/council/MobileCouncilHeader";
import { useLocation } from "react-router-dom";
import styled from "styled-components";
import { SAFE_AREA, PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import UploadNotice from "@/components/mobile/council/UploadNotice";
import NoticeList from "@/components/mobile/council/NoticeList";
import UploadPetition from "@/components/mobile/council/UploadPetition";
import PetitionList from "@/components/mobile/council/PetitionList";
import { useState } from "react";
import useUserStore from "@/stores/useUserStore";
import { pencilWhite as PencilImg } from "@/resources/assets/icons/posts";
import useReloadKeyStore from "@/stores/useReloadKeyStore";
import {
  DESKTOP_MEDIA,
  MAIN_PAGE_GUTTER,
  MOBILE_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
} from "@/styles/responsive";

export default function MobileCouncilPage() {
  const { userInfo } = useUserStore();

  const location = useLocation();
  const params = new URLSearchParams(location.search);
  let type = params.get("type") || "notice";

  const { reloadKey, triggerReload } = useReloadKeyStore();
  const [isNoticeUploadOpen, setIsNoticeUploadOpen] = useState(false);
  const [isPetitionUploadOpen, setIsPetitionUploadOpen] = useState(false);

  const handleNoticeUploaded = () => {
    triggerReload();
    setIsNoticeUploadOpen(false);
  };

  const handlePatitionUploaded = () => {
    triggerReload();
    setIsPetitionUploadOpen(false);
  };

  return (
    <MobileCouncilPageWrapper>
      <MobileCouncilHeader selectedType={type} />
      <Wrapper>
        {type === "notice" && (
          <>
            {userInfo.role == "admin" && !isNoticeUploadOpen && (
              <button
                className="upload-button"
                onClick={() => setIsNoticeUploadOpen(true)}
              >
                관리자-공지 등록
              </button>
            )}
            <UploadNotice
              isOpen={isNoticeUploadOpen}
              onClose={() => {
                setIsNoticeUploadOpen(false);
              }}
              onUploaded={handleNoticeUploaded}
            />
            <NoticeList reloadKey={reloadKey} />
          </>
        )}
        {type === "petition" && (
          <>
            {!isPetitionUploadOpen && (
              <button
                className="upload-button"
                onClick={() => setIsPetitionUploadOpen(true)}
              >
                <img src={PencilImg} alt="" />
                글쓰기
              </button>
            )}
            <UploadPetition
              isOpen={isPetitionUploadOpen}
              onClose={() => {
                setIsPetitionUploadOpen(false);
              }}
              onUploaded={handlePatitionUploaded}
            />
            <PetitionList reloadKey={reloadKey} />
          </>
        )}
      </Wrapper>
    </MobileCouncilPageWrapper>
  );
}

const MobileCouncilPageWrapper = styled.div`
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
  padding: 0 ${MOBILE_PAGE_GUTTER};
  padding-bottom: ${PAGE_BOTTOM_SAFE_PADDING};
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    padding-left: 0;
    padding-right: 0;
  }
`;
