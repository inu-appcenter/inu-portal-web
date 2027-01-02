import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { useEffect, useState } from "react";
import ScrapFolders from "@/containers/mobile/save/ScrapFolders";
import ScrapContents from "@/containers/mobile/save/ScrapContents";
import ManageFolder from "@/containers/mobile/save/ManageFolder";
import { getFolders } from "@/apis/folders";
import { loginModalLogo as loginImg } from "@/resources/assets/illustrations/login";
import { Folder } from "@/types/folders";
import axios, { AxiosError } from "axios";
import useUserStore from "@/stores/useUserStore";
import {
  DESKTOP_MEDIA,
  DESKTOP_READING_WIDTH,
} from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileSavePage() {
  const { tokenInfo } = useUserStore();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<Folder | null>({
    id: 0,
    name: "전체",
  });
  const [isManagingFolders, setIsManagingFolders] = useState(false); // 폴더 관리 상태
  const [manageMode, setManageMode] = useState<"add" | "manage">("manage"); // 폴더 관리 모드

  const fetchFolders = async () => {
    try {
      const response = await getFolders();
      setFolders([...[{ id: 0, name: "전체" }], ...response.data]);
    } catch (error) {
      console.error("회원의 모든 스크랩폴더 가져오기 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        void showAlert("스크랩 폴더 목록을 불러오지 못했어요.");
      }
    }
  };

  useEffect(() => {
    if (tokenInfo.accessToken) {
      fetchFolders();
    }
  }, [tokenInfo]);

  const handleManageFoldersClick = (mode: "add" | "manage") => {
    mixpanelTrack.featureClicked(
      mode === "add" ? "스크랩 폴더 추가" : "스크랩 폴더 관리",
      "저장함",
    );
    setManageMode(mode);
    setIsManagingFolders(true);
    setSelectedFolder(null);
  };

  const handleFolderManaged = async () => {
    await fetchFolders();
    setSelectedFolder(null);
  };

  const handleSelectFolder = (folder: Folder) => {
    mixpanelTrack.featureClicked("스크랩 폴더 선택", "저장함");
    setSelectedFolder(folder);
    setIsManagingFolders(false);
  };

  return (
    <MobileSavePageWrapper>
      {tokenInfo.accessToken ? (
        <>
          <ScrapFolders
            folders={folders}
            selectedFolder={selectedFolder}
            onSelectFolder={handleSelectFolder}
            onManageFoldersClick={handleManageFoldersClick} // 폴더 관리 버튼 클릭 핸들러
            isManagingFolders={isManagingFolders}
          />
          {isManagingFolders ? (
            <ManageFolder
              folders={folders}
              onFolderManaged={handleFolderManaged}
              mode={manageMode}
            />
          ) : (
            <ScrapContents folders={folders} folder={selectedFolder} />
          )}
        </>
      ) : (
        <ErrorWrapper>
          <LoginImg src={loginImg} alt="횃불이 로그인 이미지" />
          <div className="error">로그인이 필요합니다!</div>
        </ErrorWrapper>
      )}
    </MobileSavePageWrapper>
  );
}

const MobileSavePageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  min-height: 100vh;
  width: 100%;
  box-sizing: border-box;
  padding-top: var(--header-height, 56px);
  padding-bottom: var(--nav-height, 100px);

  @media ${DESKTOP_MEDIA} {
    width: min(100%, ${DESKTOP_READING_WIDTH});
    margin: 0 auto;
    padding-top: var(--header-height, 56px);
    padding-bottom: 120px;
  }
`;

const ErrorWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 30px;
  align-items: center;
  margin-top: 100px;
  div {
    font-size: 20px;
  }
`;

const LoginImg = styled.img`
  width: 150px;
`;
