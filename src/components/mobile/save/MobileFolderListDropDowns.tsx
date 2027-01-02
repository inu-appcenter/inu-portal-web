import styled from "styled-components";
import { showAlert } from "@/stores/useDialogStore";
import { SAFE_AREA } from "@/styles/safeArea";
import { like as ListImg } from "@/resources/assets/icons/mypage";
import Icon from "@/components/common/Icon";
import fileImg from "@/resources/assets/illustrations/mypage/folder.svg";
import { useState } from "react";
import { postFoldersPosts } from "@/apis/folders";
import axios from "axios";
import { Folder } from "@/types/folders";
import { trackEvent } from "@/utils/mixpanel";

interface MobileFolderListDropDownsProps {
  folders: Folder[];
  postIds?: number[];
  postId?: number;
  handleAddPosts: () => void;
  onClose: () => void;
}

export default function MobileFolderListDropDowns({
  folders,
  postIds,
  postId,
  handleAddPosts,
  onClose,
}: MobileFolderListDropDownsProps) {
  const [selectedFolderIds, setSelectedFolderIds] = useState<number[]>([]);

  const handleOptionClick = (folderId: number) => {
    setSelectedFolderIds((prevIds) =>
      prevIds.includes(folderId)
        ? prevIds.filter((id) => id !== folderId)
        : [...prevIds, folderId],
    );
  };

  const handleAddClick = async () => {
    let alreadyExistsCount = 0;
    let successCount = 0;
    let errorCount = 0;
    if (postIds && postIds.length > 0) {
      for (const postId of postIds) {
        for (const folderId of selectedFolderIds) {
          try {
            await postFoldersPosts(folderId, [postId]);
            successCount++;
          } catch (error) {
            if (axios.isAxiosError(error) && error.response?.status === 400) {
              // 이미 담겨있는 경우
              alreadyExistsCount++;
            } else {
              // 기타 에러
              errorCount++;
            }
          }
        }
      }
    } else if (postId) {
      for (const folderId of selectedFolderIds) {
        try {
          await postFoldersPosts(folderId, [postId]);
          successCount++;
        } catch (error) {
          if (axios.isAxiosError(error) && error.response?.status === 400) {
            // 이미 담겨있는 경우
            alreadyExistsCount++;
          } else {
            // 기타 에러
            errorCount++;
          }
        }
      }
    }
    trackEvent("[저장함] 폴더 담기 완료", {
      성공_건수: successCount,
      중복_건수: alreadyExistsCount,
      오류_건수: errorCount,
    });
    void showAlert(
      `담기 결과:\n- 이미 담겨있는 폴더: ${alreadyExistsCount}개\n- 담기 성공: ${successCount}개\n- 오류: ${errorCount}개`,
    );
    setSelectedFolderIds([]);
    handleAddPosts();
  };

  return (
    <>
      <MobileFolderListDropDownsWrapper className="dropdown-menu">
        <FolderListClose>
          <div>
            <img src={ListImg} className="list-img" />
            <span>List</span>
          </div>
          <Icon
            className="close-img"
            name="close-md"
            size={17}
            label="닫기"
            onClick={onClose}
          />
        </FolderListClose>
        <FolderListDetail>
          {folders
            .filter((_, index) => index !== 0)
            .map((folder) => (
              <label key={folder.id}>
                <input
                  type="checkbox"
                  onClick={() => handleOptionClick(folder.id)}
                />
                <img src={fileImg} alt="" />
                <FolderListDropDownDetail>
                  {folder.name}
                </FolderListDropDownDetail>
              </label>
            ))}
        </FolderListDetail>
      </MobileFolderListDropDownsWrapper>
      <ConfirmButton onClick={handleAddClick}>확인</ConfirmButton>
      <Overlay />
    </>
  );
}

const Overlay = styled.div`
  z-index: 999;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.75);
`;

const MobileFolderListDropDownsWrapper = styled.div`
  z-index: 1000;
  position: absolute;
  left: 0;
  right: 0;
  top: 30px;
  width: 207px;
  border-radius: 5px;
  border: 0.5px solid var(--border-default);
  background-color: var(--bg-base);

  button {
    background-color: black;
    color: var(--text-inverse);
    display: block;
    margin: 0 auto;
    text-align: center;
    border: none;
  }

  label {
    display: flex;
    align-items: center;
  }

  img {
    width: 16px;
    height: 16px;
    margin: 0 3px;
  }
`;

const FolderListClose = styled.div`
  display: flex;
  align-items: center;
  padding: 7px 8px;
  justify-content: space-between;
  border-bottom: 0.5px solid var(--border-default);

  div {
    display: flex;
    align-items: center;
  }
  .list-img {
    width: 13px;
    height: 13px;
    margin-right: 3px;
  }
  span {
    font-size: 10px;
    font-weight: 500;
    line-height: 20px;
    letter-spacing: 0px;
    text-align: left;
  }
`;

const FolderListDropDownDetail = styled.div`
  font-size: 10px;
  font-weight: 800;
  color: var(--gray-600);
`;

const FolderListDetail = styled.div`
  padding: 11px;
`;

const ConfirmButton = styled.button`
  z-index: 1001;
  position: fixed;
  background-color: var(--interactive-primary);
  left: 50%;
  bottom: calc(10% + ${SAFE_AREA.BOTTOM});
  transform: translateX(-50%);
  width: 102px;
  height: 40px;
  color: var(--text-inverse);
  border: none;
  border-radius: 10px;
  font-size: 20px;
  font-weight: 700;

  display: flex;
  align-items: center;
  justify-content: center;
`;
