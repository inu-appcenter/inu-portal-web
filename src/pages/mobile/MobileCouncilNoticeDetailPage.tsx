import { ROUTES } from "@/constants/routes";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import styled from "styled-components";
import FontelloIcon from "@/components/common/Icon";
import { useEffect, useState } from "react";
import { deleteCouncilNotices, getCouncilNotices } from "@/apis/councilNotices";
import PostContentContainer from "@/containers/mobile/postdetail/PostContentContainer";
import { CouncilNotice } from "@/types/councilNotices";
import axios, { AxiosError } from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import useUserStore from "@/stores/useUserStore";
import UploadNotice from "@/components/mobile/council/UploadNotice";
import useReloadKeyStore from "@/stores/useReloadKeyStore";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileCouncilDetailPage() {
  const { triggerReload } = useReloadKeyStore();
  const { userInfo } = useUserStore();
  const [councilNotice, setCouncilNotice] = useState<CouncilNotice>();
  const [isEditOpen, setIsEditOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const fetchPost = async (id: number) => {
    try {
      const response = await getCouncilNotices(id);
      setCouncilNotice(response.data);
      mixpanelTrack.councilAction("공지_조회", {
        공지_id: id,
      });
    } catch (error) {
      console.error("총학생회 공지사항 가져오기 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        switch (error.response.status) {
          case 404:
            await showAlert("존재하지 않는 게시글이에요.");
            navigate(-1);
            break;
          default:
            await showAlert("게시글을 불러오지 못했어요.");
            navigate(-1);
            break;
        }
      }
    }
  };

  useEffect(() => {
    if (location.pathname.includes(ROUTES.DETAIL.COUNCIL_NOTICE)) {
      const params = new URLSearchParams(location.search);
      fetchPost(Number(params.get("id")) || 0);
    }
  }, [location.pathname]);

  const handleDelete = async () => {
    const confirmDelete = await showConfirm("이 공지사항을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmDelete) return;

    try {
      const params = new URLSearchParams(location.search);
      await deleteCouncilNotices(Number(params.get("id")));
      triggerReload();
      navigate(-1);
    } catch (error) {
      console.error("게시글 삭제 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        switch (error.response.status) {
          case 403:
            void showAlert("이 게시글의 수정/삭제 권한이 없어요.");
            break;
          case 404:
            void showAlert("존재하지 않는 게시글이에요.");
            break;
          default:
            void showAlert("게시글 삭제에 실패했어요.");
            break;
        }
      }
    }
  };

  const handleUploaded = () => {
    setIsEditOpen(false);
  };

  return (
    <>
      {councilNotice ? (
        <>
          <Wrapper>
            <PostTopWrapper>
              <PostUtilWrapper>
                <BackBtn onClick={() => navigate(-1)}>
                  <FontelloIcon name="chevron-left" size={20} label="뒤로가기 버튼" />
                </BackBtn>
                {userInfo.role == "admin" && (
                  <>
                    <Button
                      onClick={() => {
                        setIsEditOpen(true);
                      }}
                    >
                      수정
                    </Button>
                    <Button onClick={handleDelete}>삭제</Button>
                  </>
                )}
              </PostUtilWrapper>
            </PostTopWrapper>
            <PostWrapper>
              <PostContentContainer councilNotice={councilNotice} />
            </PostWrapper>
          </Wrapper>
          <UploadNotice
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            onUploaded={handleUploaded}
            initialData={councilNotice}
          />
        </>
      ) : (
        <div>Loading...</div>
      )}
    </>
  );
}
const Wrapper = styled.div`
  width: 100%;
  height: calc(100svh - 65px);
`;
const PostTopWrapper = styled.div`
  width: 100%;
  height: 70px;
  border-bottom: 1px solid var(--border-strong);
`;

const PostWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: calc(100svh - 135px);
  overflow-y: auto;
  position: relative;
  z-index: 1;
`;

const PostUtilWrapper = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 30px 20px 10px 20px;
  height: 30px;
  gap: 15px;
`;

const BackBtn = styled.div`
  color: var(--text-tertiary);
  margin-right: auto;
  display: flex;
  padding: 8px;

  svg {
    width: 10px;
    height: 18px;
    color: var(--text-primary);
  }
`;

const Button = styled.button``;
