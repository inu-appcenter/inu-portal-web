import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { ROUTES } from "@/constants/routes";
import useUserStore from "@/stores/useUserStore";
import Modal from "@/components/common/Modal";
import BlockedUsersModal from "@/components/mobile/chat/BlockedUsersModal";
import {
  MenuGroup,
  MenuGroupTitle,
  MenuItem,
} from "@/components/mobile/mypage/MenuGroup";
import {
  MyPageAccountMenu,
  MyPageAdminMenu,
  MyPageNotificationMenu,
  MyPageSupportMenu,
  MyPageSystemMenu,
  type MyPageMenuItem,
} from "@/resources/strings/m-mypage";
import { useHeader } from "@/context/HeaderContext";
import { deleteFcmToken } from "@/apis/members";
import { mixpanelTrack } from "@/utils/mixpanel";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { clearTermsAgreement } from "@/components/common/TermsAgreement";
import { isAdminUser } from "@/types/admin";
import {
  APPCENTER_URL,
  SUPPORT_FORM_URL,
  SUPPORT_MAILTO,
} from "@/constants/support";

/**
 * 전체 탭 상단 `설정` 버튼으로 진입하는 계정·설정·지원 페이지.
 * 기존 마이페이지의 설정, 지원, 시스템 진단, 로그아웃, 회원탈퇴 진입점을 유지한다.
 */
export default function MobileSettingsPage() {
  const { userInfo, setUserInfo, setTokenInfo } = useUserStore();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isBlockedUsersOpen, setIsBlockedUsersOpen] = useState(false);
  const navigate = useNavigate();
  const isLoggedIn = userInfo.id !== 0;
  const isAdmin = isAdminUser(userInfo.role);

  useHeader({
    title: "설정",
    hasback: true,
    pageBgColor: "var(--bg-subtle)",
  });

  const handleLogout = async () => {
    const fcmToken = localStorage.getItem("fcmToken");

    if (fcmToken) {
      try {
        await deleteFcmToken(fcmToken);
      } catch (error) {
        console.error("FCM 토큰 삭제 실패:", error);
      }
    }

    mixpanelTrack.userLoggedOut();
    setUserInfo({ id: 0, nickname: "", role: "", fireId: 0, department: "" });
    setTokenInfo({
      accessToken: "",
      accessTokenExpiredTime: "",
      refreshToken: "",
      refreshTokenExpiredTime: "",
    });
    localStorage.removeItem("tokenInfo");
    // 다른 계정으로 로그인할 수 있으므로 약관 동의 이력도 초기화한다.
    clearTermsAgreement();

    navigate(ROUTES.HOME, { replace: true, state: { isTabNavigation: true } });
  };

  const handleClick = (title: string) => {
    mixpanelTrack.mypageMenuClicked(title);
    switch (title) {
      case "프로필 수정":
        navigate(ROUTES.MYPAGE.PROFILE);
        break;
      case "포털 계정 관리":
        navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
        break;
      case "알림 설정":
        navigate(ROUTES.MYPAGE.NOTIFICATION);
        break;
      case "차단 사용자 관리":
        setIsBlockedUsersOpen(true);
        break;
      case "문의하기":
        window.open(SUPPORT_FORM_URL);
        break;
      case "의견 보내기":
        if (!isLoggedIn) {
          navigate(
            `${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.MYPAGE.SUGGESTION_WRITE)}`,
          );
          break;
        }
        mixpanelTrack.suggestionFormOpened("settings");
        navigate(ROUTES.MYPAGE.SUGGESTION_WRITE);
        break;
      case "개발자에게 메일 보내기":
        // 부적절한 콘텐츠·악성 사용자 신고를 위한 개발자 직통 연락처
        window.location.assign(SUPPORT_MAILTO);
        break;
      case "인천대학교 IT Innovation LAB":
        window.open(APPCENTER_URL);
        break;
      case "알림 수신 진단":
        navigate(ROUTES.MYPAGE.FCM);
        break;
      case "관리자 페이지":
        navigate(ROUTES.ADMIN.ROOT);
        break;
      case "로그아웃":
        setIsLogoutModalOpen(true);
        break;
      case "회원탈퇴":
        navigate(ROUTES.MYPAGE.DELETE);
        break;
      default:
        break;
    }
  };

  const renderGroup = (title: string, items: MyPageMenuItem[]) => (
    <MenuGroup>
      <MenuGroupTitle>{title}</MenuGroupTitle>
      {items.map((item) => (
        <MenuItem
          key={item.title}
          {...item}
          onClick={() => handleClick(item.title)}
        />
      ))}
    </MenuGroup>
  );

  const profileSummary = [
    userInfo.realName || userInfo.nickname,
    userInfo.department,
  ]
    .filter(Boolean)
    .join(" · ");

  const accountMenu: MyPageMenuItem[] = isLoggedIn
    ? [
        {
          title: "프로필 수정",
          icon: "edit-pencil-01",
          info: profileSummary || undefined,
        },
        ...MyPageAccountMenu,
      ]
    : [];

  const systemMenu = isAdmin
    ? [...MyPageSystemMenu, MyPageAdminMenu]
    : MyPageSystemMenu;

  return (
    <Page>
      <Body>
        {isLoggedIn ? (
          renderGroup("계정", accountMenu)
        ) : (
          <MenuGroup>
            <MenuGroupTitle>계정</MenuGroupTitle>
            <MenuItem
              title="로그인하기"
              icon="user-circle"
              description="인천대학교 포털 계정으로 시작"
              onClick={() => navigate(ROUTES.LOGIN)}
            />
          </MenuGroup>
        )}

        {isLoggedIn && renderGroup("알림 및 차단", MyPageNotificationMenu)}
        {renderGroup("지원 및 정보", MyPageSupportMenu)}
        {renderGroup("시스템", systemMenu)}

        {isLoggedIn && (
          <FooterActions>
            <TextAction type="button" onClick={() => handleClick("로그아웃")}>
              로그아웃
            </TextAction>
            {/* 앱 내 계정 삭제 진입점 (App Store 가이드라인 5.1.1(v)) */}
            <TextAction
              type="button"
              $muted
              onClick={() => handleClick("회원탈퇴")}
            >
              회원탈퇴
            </TextAction>
          </FooterActions>
        )}
      </Body>

      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title="INTIP에서 로그아웃 하시겠어요?"
        primaryButton={{
          text: "로그아웃",
          variant: "danger",
          onClick: () => {
            setIsLogoutModalOpen(false);
            void handleLogout();
          },
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setIsLogoutModalOpen(false),
        }}
      />
      <BlockedUsersModal
        isOpen={isBlockedUsersOpen}
        onOpenChange={setIsBlockedUsersOpen}
        title="차단 사용자 관리"
      />
    </Page>
  );
}

const Page = styled.div`
  width: 100%;
  min-height: 100svh;
  box-sizing: border-box;
  background: var(--bg-subtle);
  padding-bottom: ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${DESKTOP_MEDIA} {
    min-height: auto;
    padding-bottom: 56px;
  }
`;

const Body = styled.div`
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 20px 16px;
`;

const FooterActions = styled.div`
  display: flex;
  align-items: center;
  gap: 20px;
`;

const TextAction = styled.button<{ $muted?: boolean }>`
  border: none;
  background: transparent;
  padding: 4px 8px;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.6;
  color: ${({ $muted }) =>
    $muted ? "var(--text-disabled)" : "var(--text-tertiary)"};
  cursor: pointer;

  &:active {
    opacity: 0.6;
  }
`;
