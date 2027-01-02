import styled from "styled-components";
import UserModify from "@/containers/mobile/mypage/UserModify";
import useUserStore from "@/stores/useUserStore";
import { hasAgreedToTerms } from "@/components/common/TermsAgreement";
import { useHeader } from "@/context/HeaderContext";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";

export default function MobileProfilePage() {
  const { userInfo } = useUserStore();
  // 최초 로그인(학과 미등록 + 약관 미동의) 사용자에게는 설정 화면으로 보인다.
  const isInitialSetup =
    userInfo.id !== 0 && !userInfo.department && !hasAgreedToTerms();

  useHeader({
    title: isInitialSetup ? "프로필 설정" : "프로필 수정",
    hasback: true,
    pageBgColor: "var(--bg-subtle)",
  });

  return (
    <MobileProfilePageWrapper>
      <ContentShell>
        <FormSection>
          <UserModify />
        </FormSection>
      </ContentShell>
    </MobileProfilePageWrapper>
  );
}

const MobileProfilePageWrapper = styled.div`
  width: 100%;
  min-height: 100svh;
  background: var(--bg-subtle);
  box-sizing: border-box;
`;

const ContentShell = styled.div`
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  padding: 20px 16px ${PAGE_BOTTOM_SAFE_PADDING};
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    padding-top: 24px;
    padding-bottom: 48px;
  }
`;

const FormSection = styled.div`
  position: relative;
`;
