import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import { useState } from "react";
import styled from "styled-components";
import { deleteMembers } from "@/apis/members";
import { mixpanelTrack } from "@/utils/mixpanel";
import useUserStore from "@/stores/useUserStore";
import { showAlert } from "@/stores/useDialogStore";
import { clearTermsAgreement } from "@/components/common/TermsAgreement";
import { clearPortalSyncConsent } from "@/utils/portalSyncConsent";

export default function DeleteButton() {
  const navigate = useNavigate();
  const { setUserInfo, setTokenInfo } = useUserStore();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleDeleteAccount = async () => {
    try {
      await deleteMembers();
      mixpanelTrack.userAccountDeleted();

      // 유저 정보 초기화 (로그아웃 처리)
      setUserInfo({ id: 0, nickname: "", role: "", fireId: 0, department: "" });
      setTokenInfo({
        accessToken: "",
        accessTokenExpiredTime: "",
        refreshToken: "",
        refreshTokenExpiredTime: "",
      });
      localStorage.removeItem("tokenInfo");
      // 탈퇴 후 다시 가입하면 약관 동의를 새로 받아야 한다.
      clearTermsAgreement();
      clearPortalSyncConsent();

      await showAlert("회원 탈퇴가 완료되었어요.");
      navigate(ROUTES.ROOT);
      return;
    } catch (error) {
      console.error("회원 탈퇴 실패");
    }
  };

  return (
    <>
      <ButtonWrapper>
        <UserCancelButton onClick={() => navigate(-1)}>취소</UserCancelButton>
        <UserDeleteButton onClick={() => setIsModalOpen(true)}>
          계정 삭제
        </UserDeleteButton>
      </ButtonWrapper>

      {isModalOpen && (
        <ModalOverlay>
          <ModalContent>
            <p>정말로 계정을 삭제하시겠습니까?</p>
            <ModalButtons>
              <CancelButton onClick={() => setIsModalOpen(false)}>
                취소
              </CancelButton>
              <ConfirmButton
                onClick={() => {
                  handleDeleteAccount();
                  setIsModalOpen(false);
                }}
              >
                삭제
              </ConfirmButton>
            </ModalButtons>
          </ModalContent>
        </ModalOverlay>
      )}
    </>
  );
}

const ButtonWrapper = styled.div`
  display: flex;
  padding: 0 40px;
  justify-content: space-between;
`;

const UserCancelButton = styled.button`
  background-color: var(--bg-muted);
  border: none;
  padding: 10px 60px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: var(--interactive-primary);
  border-radius: 10px;
  box-sizing: border-box;
`;

const UserDeleteButton = styled.button`
  background-color: var(--bg-muted);
  border: none;
  padding: 10px 50px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-error);
  border-radius: 10px;
  box-sizing: border-box;
`;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background: var(--bg-base);
  padding: 20px;
  border-radius: 10px;
  text-align: center;
  box-shadow: 0px 4px 6px rgba(0, 0, 0, 0.1);
`;

const ModalButtons = styled.div`
  margin-top: 20px;
  display: flex;
  justify-content: center;
  gap: 10px;
`;

const CancelButton = styled.button`
  background-color: var(--gray-300);
  border: none;
  padding: 10px 20px;
  cursor: pointer;
  font-size: 14px;
  color: var(--text-secondary);
  border-radius: 5px;
`;

const ConfirmButton = styled.button`
  background-color: var(--text-error);
  border: none;
  padding: 10px 20px;
  cursor: pointer;
  font-size: 14px;
  color: var(--text-inverse);
  border-radius: 5px;
`;
