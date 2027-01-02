import { ROUTES } from "@/constants/routes";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import styled from "styled-components";
import FontelloIcon from "@/components/common/Icon";
import { useEffect, useState } from "react";
import { deletePetitions, getPetitionsDetail, putLike } from "@/apis/petitions";
import PostContentContainer from "@/containers/mobile/postdetail/PostContentContainer";
import { Petition } from "@/types/petitions";
import axios, { AxiosError } from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import UploadPetition from "@/components/mobile/council/UploadPetition";
import useReloadKeyStore from "@/stores/useReloadKeyStore";
import {
  heartEmpty as heartEmptyImg,
  heartFilled as heartFilledImg,
} from "@/resources/assets/icons/posts";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobilePetitionDetailPage() {
  const { triggerReload } = useReloadKeyStore();
  const [petition, setPetition] = useState<Petition>();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [likeState, setLikeState] = useState(0);
  const [isLikedState, setIsLikedState] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const fetchPost = async (id: number) => {
    try {
      const response = await getPetitionsDetail(id);
      setPetition(response.data);
      setLikeState(response.data.like);
      setIsLikedState(response.data.isLiked);
      mixpanelTrack.councilAction("청원_조회", {
        청원_id: id,
      });
    } catch (error) {
      console.error("청원 가져오기 실패", error);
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
          case 403:
            await showAlert("비밀글이에요.");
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
    if (location.pathname.includes(ROUTES.DETAIL.PETITION)) {
      const params = new URLSearchParams(location.search);
      fetchPost(Number(params.get("id")) || 0);
    }
  }, [location.pathname]);

  const handleDelete = async () => {
    const confirmDelete = await showConfirm("이 청원을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmDelete) return;

    try {
      const params = new URLSearchParams(location.search);
      await deletePetitions(Number(params.get("id")));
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

  const handleLike = async () => {
    try {
      const params = new URLSearchParams(location.search);
      const response = await putLike(Number(params.get("id")) || 0);
      if (response.data === 1) {
        setLikeState(likeState + 1);
        setIsLikedState(!isLikedState);
      } else {
        setLikeState(likeState - 1);
        setIsLikedState(!isLikedState);
      }
    } catch (error) {
      console.error("게시글 좋아요 여부 변경 실패", error);
      // refreshError가 아닌 경우 처리
      if (
        axios.isAxiosError(error) &&
        !(error as AxiosError & { isRefreshError?: boolean }).isRefreshError &&
        error.response
      ) {
        switch (error.response.status) {
          case 400:
            void showAlert("자신의 게시글에는 추천할 수 없어요.");
            break;
          case 404:
            void showAlert("존재하지 않는 회원 또는 게시글이에요.");
            break;
          default:
            void showAlert("게시글 좋아요 변경에 실패했어요.");
            break;
        }
      }
    }
  };

  return (
    <>
      {petition ? (
        <>
          <Wrapper>
            <PostTopWrapper>
              <PostUtilWrapper>
                <BackBtn onClick={() => navigate(-1)}>
                  <FontelloIcon name="chevron-left" size={20} label="뒤로가기 버튼" />
                </BackBtn>
                {petition.hasAuthority && (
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
                <LikeContainer>
                  <img
                    className="UtilityImg"
                    src={isLikedState ? heartFilledImg : heartEmptyImg}
                    alt="heartImg"
                    onClick={handleLike}
                  />
                  <span>{likeState}</span>
                </LikeContainer>
              </PostUtilWrapper>
            </PostTopWrapper>
            <PostWrapper>
              <PostContentContainer petition={petition} />
            </PostWrapper>
          </Wrapper>
          <UploadPetition
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            onUploaded={handleUploaded}
            initialData={petition}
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

const LikeContainer = styled.div`
  display: flex;
  gap: 8px;
  align-items: center;
  img.UtilityImg {
    width: 23px;
  }
`;
