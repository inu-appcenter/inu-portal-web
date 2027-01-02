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
import { Pencil, Plus } from "lucide-react";
import PrimaryFloatingButton from "@/components/common/PrimaryFloatingButton";
import useReloadKeyStore from "@/stores/useReloadKeyStore";
import {
  DESKTOP_MEDIA,
  MAIN_PAGE_GUTTER,
  MOBILE_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileCouncilPage() {
  const { userInfo } = useUserStore();

  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const type = params.get("type") || "notice";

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
              <FloatingButtonPositioner>
                <PrimaryFloatingButton
                  icon={<Plus size={20} color="white" />}
                  label="공지 등록"
                  onClick={() => setIsNoticeUploadOpen(true)}
                />
              </FloatingButtonPositioner>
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
              <FloatingButtonPositioner>
                <PrimaryFloatingButton
                  icon={<Pencil size={18} color="white" />}
                  label="글쓰기"
                  onClick={() => {
                    mixpanelTrack.councilAction("청원_작성", { 위치: "총학생회 목록" });
                    setIsPetitionUploadOpen(true);
                  }}
                />
              </FloatingButtonPositioner>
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
  padding: 0 ${MOBILE_PAGE_GUTTER};
  padding-bottom: ${PAGE_BOTTOM_SAFE_PADDING};
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    padding-left: 0;
    padding-right: 0;
  }
`;
