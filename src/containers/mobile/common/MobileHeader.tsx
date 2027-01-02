import { ROUTES } from "@/constants/routes";
import { SAFE_AREA } from "@/styles/safeArea";
import styled from "styled-components";
// import { intipLogoMascot as intipLogo } from "@/resources/assets/illustrations/brand";
import { intipLogoWordmark as intipLogo } from "@/resources/assets/illustrations/brand";
import { useLocation, useNavigate } from "react-router-dom";
import { forwardRef, useEffect, useState } from "react";
import { useCustomNavigate } from "@/hooks/useCustomNavigate";

import Icon from "@/components/common/Icon";
import BackButton from "@/components/mobile/login/BackButton";
import TopRightDropdownMenu from "@/components/desktop/common/TopRightDropdownMenu";
import { useHeaderConfig } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { showAlert } from "@/stores/useDialogStore";
import { isAdminUser } from "@/types/admin";
import { mixpanelTrack } from "@/utils/mixpanel";
import Ripple from "@/components/common/Ripple";
import {
  DESKTOP_MEDIA,
  MAIN_PAGE_GUTTER,
  MOBILE_PAGE_GUTTER,
  TABLET_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { useUnreadNotification } from "@/hooks/useUnreadNotification";

const NotificationBell = ({ hasNew }: { hasNew: boolean }) => {
  const navigate = useNavigate();
  const { tokenInfo } = useUserStore();

  const handleNotiBtnClick = async () => {
    mixpanelTrack.featureClicked("Notification Bell", "Header");
    if (!tokenInfo.accessToken) {
      await showAlert("로그인해 주세요.");
      navigate(ROUTES.LOGIN);
      return;
    }

    navigate(ROUTES.BOARD.ALERT);
  };

  return (
    <BellWrapper onClick={handleNotiBtnClick} aria-label="알림">
      <Ripple />
      <Icon name="bell" size={24} />
      {hasNew && <Badge />}
    </BellWrapper>
  );
};

const SearchButton = ({ searchPath }: { searchPath?: string }) => {
  const navigate = useNavigate();

  const handleSearchBtnClick = () => {
    mixpanelTrack.featureClicked("Search Button", "Header");
    navigate(searchPath || ROUTES.UNIFIED_SEARCH);
  };

  return (
    <SearchButtonWrapper onClick={handleSearchBtnClick} aria-label="통합 검색">
      <Ripple />
      <Icon name="search" size={24} />
    </SearchButtonWrapper>
  );
};

const AdminShortcutButton = () => {
  const navigate = useNavigate();

  const handleAdminBtnClick = () => {
    mixpanelTrack.featureClicked("Admin Button", "Header");
    navigate(ROUTES.ADMIN.ROOT);
  };

  return (
    // IconBackgroundWrapper가 직속 자식의 배경·여백을 !important로 지우므로 한 겹 감싸 알약 스타일을 유지한다.
    <span>
      <AdminButton
        type="button"
        onClick={handleAdminBtnClick}
        aria-label="관리자 페이지로 이동"
      >
        관리자
      </AdminButton>
    </span>
  );
};

const AdminButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--border-brand-subtle);
  background: var(--bg-brand);
  color: var(--text-brand);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  transition:
    filter 0.15s ease,
    transform 0.15s ease;

  &:hover {
    filter: brightness(0.96);
  }

  &:active {
    transform: scale(0.96);
  }
`;

const BellWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  width: 100%;
  min-width: 28px;
  height: 100%;
  border-radius: 999px;
  overflow: hidden;
`;

const SearchButtonWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  width: 100%;
  min-width: 28px;
  height: 100%;
  border-radius: 999px;
  overflow: hidden;
`;

const Badge = styled.div`
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  width: 8px;
  height: 8px;
  background-color: var(--yellow-400);
  border-radius: 50%;
  pointer-events: none;
`;

interface MobileHeaderProps {
  targetPath?: string;
  contained?: boolean;
  hideLogoOnDesktop?: boolean;
  subHeaderMaxWidth?: string;
}

const MobileHeader = forwardRef<HTMLElement, MobileHeaderProps>(
  function MobileHeader(
    {
      targetPath,
      contained = false,
      hideLogoOnDesktop = false,
      subHeaderMaxWidth,
    }: MobileHeaderProps,
    ref,
  ) {
    const {
      title,
      hasback,
      backPath,
      onBack,
      showAlarm,
      showSearch,
      searchPath,
      menuItems,
      rightArea,
      visible,
      subHeader,
      floatingSubHeader,
      isScrolled,
      rightAreaNotCircle,
      noBlur,
    } = useHeaderConfig(targetPath);

    const navigate = useCustomNavigate();
    const { tokenInfo, userInfo } = useUserStore();
    const { hasUnreadNotification } = useUnreadNotification();
    const hasMenuItems = (menuItems?.length ?? 0) > 0;
    const location = useLocation();
    const currentPath = targetPath || location.pathname;
    const isHome =
      currentPath === ROUTES.ROOT ||
      currentPath === ROUTES.HOME ||
      currentPath === ROUTES.MOBILE_HOME ||
      currentPath === ROUTES.HOME_V2 ||
      currentPath === ROUTES.MOBILE_ROOT;
    const shouldShowBack = Boolean(hasback) && !isHome;
    const [isWideDesktop, setIsWideDesktop] = useState(() =>
      typeof window !== "undefined"
        ? window.matchMedia(WIDE_DESKTOP_MEDIA).matches
        : false,
    );

    useEffect(() => {
      const mediaQuery = window.matchMedia(WIDE_DESKTOP_MEDIA);
      const handleChange = (event: MediaQueryListEvent) => {
        setIsWideDesktop(event.matches);
      };
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }, []);

    const showInlineHomeSearch =
      Boolean(isHome && hideLogoOnDesktop && showSearch && isWideDesktop);
    const showRightSearchIcon = Boolean(
      isHome && showSearch && !showInlineHomeSearch,
    );
    const showAdminButton = Boolean(
      isHome && tokenInfo.accessToken && isAdminUser(userInfo.role),
    );

    const handleLogoClick = () => {
      mixpanelTrack.featureClicked("Logo", "Header");
      navigate(ROUTES.HOME);
    };

    const handleBack = () => {
      mixpanelTrack.featureClicked("Back Button", "Header");
      if (onBack) {
        onBack();
        return;
      }
      if (backPath) {
        navigate(backPath, { replace: true });
        return;
      }
      navigate(-1);
    };

    const hasTitle = Boolean(title);

    if (visible === false) return null;

    return (
      <MobileHeaderWrapper
        ref={ref}
        $contained={contained}
        $visible={true}
      >
        <TopEdgeFadeBackdrop
          $isScrolled={isScrolled}
          aria-hidden="true"
          data-testid="top-scroll-edge-fade"
        />
        <MainHeaderWrapper
          $isScrolled={isScrolled}
          $hasBack={shouldShowBack}
          $hasTitle={hasTitle}
          $noBlur={Boolean(noBlur)}
          $hideLogoOnDesktop={hideLogoOnDesktop}
        >
          {isHome ? (
            <TitleArea>
              <TitleWrapper $isScrolled={isScrolled} $hasBack={false}>
                <img
                  className="logo"
                  onClick={handleLogoClick}
                  src={intipLogo}
                  alt="INTIP"
                />
                {showInlineHomeSearch && (
                  <DesktopHomeSearchBar
                    type="button"
                    aria-label="통합 검색"
                    onClick={() => {
                      mixpanelTrack.featureClicked("Search Button", "Header");
                      navigate(searchPath || ROUTES.UNIFIED_SEARCH);
                    }}
                  >
                    <Icon name="search" size={16} color="var(--text-tertiary)" />
                    <span>공지, 게시글, 강의, 학식 검색</span>
                  </DesktopHomeSearchBar>
                )}
              </TitleWrapper>
            </TitleArea>
          ) : (
            <TitleArea>
              {shouldShowBack && (
                <IconBackgroundWrapper
                  $isScrolled={isScrolled}
                  $isCircle={true}
                >
                  <BackButton onClick={handleBack} />
                </IconBackgroundWrapper>
              )}
              {title && (
                <TitleWrapper
                  $isScrolled={isScrolled}
                  $hasBack={shouldShowBack}
                >
                  <HeaderTitle $hasBack={shouldShowBack}>{title}</HeaderTitle>
                </TitleWrapper>
              )}
            </TitleArea>
          )}

          {(showAlarm ||
            showRightSearchIcon ||
            showAdminButton ||
            hasMenuItems ||
            rightArea) && (
            <IconBackgroundWrapper
              $isScrolled={isScrolled}
              $isCircle={
                rightAreaNotCircle || showAdminButton
                  ? false
                  : [
                      showAlarm,
                      showRightSearchIcon,
                      showAdminButton,
                      hasMenuItems,
                      rightArea,
                    ].filter(Boolean).length === 1
              }
              $marginRight={MOBILE_PAGE_GUTTER}
            >
              {rightArea}
              {showAdminButton && <AdminShortcutButton />}
              {showRightSearchIcon && <SearchButton searchPath={searchPath} />}
              {showAlarm && <NotificationBell hasNew={hasUnreadNotification} />}
              {hasMenuItems && <TopRightDropdownMenu items={menuItems!} />}
            </IconBackgroundWrapper>
          )}
        </MainHeaderWrapper>

        {subHeader && (
          <SubHeaderWrapper
            $floating={!!floatingSubHeader}
            $subHeaderMaxWidth={subHeaderMaxWidth}
          >
            {floatingSubHeader ? (
              <FloatingWrapper>{subHeader}</FloatingWrapper>
            ) : (
              subHeader
            )}
          </SubHeaderWrapper>
        )}
      </MobileHeaderWrapper>
    );
  },
);

MobileHeader.displayName = "MobileHeader";

export function computeTopFadeHeight(): string {
  return `calc(${SAFE_AREA.TOP} + 32px)`;
}

export default MobileHeader;


const TopEdgeFadeBackdrop = styled.div<{
  $isScrolled: boolean;
}>`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  width: 100%;
  height: ${computeTopFadeHeight()};
  pointer-events: none;
  z-index: 1;
  opacity: ${({ $isScrolled }) => ($isScrolled ? 1 : 0)};
  transform: translateZ(0);
  transition: opacity 0.22s cubic-bezier(0.4, 0, 0.2, 1);

  background: linear-gradient(
    180deg,
    rgba(248, 249, 251, 1) 0%,
    rgba(248, 249, 251, 0.85) 25%,
    rgba(248, 249, 251, 0.55) 50%,
    rgba(248, 249, 251, 0.25) 75%,
    rgba(248, 249, 251, 0) 100%
  );
`;

const MobileHeaderWrapper = styled.header<{
  $visible: boolean;
  $contained: boolean;
}>`
  position: ${({ $contained }) => ($contained ? "relative" : "fixed")};
  top: ${({ $contained }) => ($contained ? "auto" : "0")};
  width: 100%;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  pointer-events: none;
`;

const MainHeaderWrapper = styled.div<{
  $isScrolled: boolean;
  $hasBack: boolean;
  $hasTitle: boolean;
  $noBlur?: boolean;
  $hideLogoOnDesktop?: boolean;
}>`
  position: relative;
  z-index: 2;
  width: 100%;
  height: calc(64px + var(--native-safe-area-inset-top));
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-sizing: border-box;
  pointer-events: none;

  padding-top: calc(12px + var(--native-safe-area-inset-top));
  padding-bottom: 8px;
  padding-left: ${({ $hasBack }) => ($hasBack ? "12px" : "20px")};
  padding-right: ${({ $hasBack }) => ($hasBack ? "16px" : "20px")};

  background: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle
      ? "transparent"
      : "var(--bg-blur)"};
  backdrop-filter: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle ? "none" : "blur(10px)"};
  -webkit-backdrop-filter: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle ? "none" : "blur(10px)"};
  box-shadow: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle
      ? "none"
      : "0px 4px 12px 0px rgba(0, 0, 0, 0.08)"};
  border-bottom-left-radius: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle ? "0px" : "32px"};
  border-bottom-right-radius: ${({ $isScrolled, $hasTitle, $noBlur }) =>
    $noBlur || $isScrolled || !$hasTitle ? "0px" : "32px"};

  transition:
    background 0.25s ease,
    backdrop-filter 0.25s ease,
    box-shadow 0.25s ease,
    border-radius 0.25s ease;

  .logo {
    pointer-events: auto;
    height: auto;
    width: 100px;
    cursor: pointer;
    margin-left: 0;
    opacity: ${({ $isScrolled }) => ($isScrolled ? 0 : 1)};
    visibility: ${({ $isScrolled }) => ($isScrolled ? "hidden" : "visible")};
    transition:
      opacity 0.15s ease,
      visibility 0s linear
        ${({ $isScrolled }) => ($isScrolled ? "0.15s" : "0s")};
  }

  @media ${DESKTOP_MEDIA} {
    padding-left: ${({ $hasBack }) => ($hasBack ? "12px" : "20px")};
    padding-right: ${({ $hasBack }) => ($hasBack ? "16px" : "20px")};

    .logo {
      width: 124px;
      margin-left: 0;
    }
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    .logo {
      display: ${({ $hideLogoOnDesktop }) =>
        $hideLogoOnDesktop ? "none" : "block"};
    }
  }
`;

const SubHeaderWrapper = styled.div<{
  $floating: boolean;
  $subHeaderMaxWidth?: string;
}>`
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  justify-content: flex-start;
  padding: 0 ${MOBILE_PAGE_GUTTER};
  box-sizing: border-box;
  pointer-events: none;
  overflow: visible;
  margin-top: 12px;

  @media ${TABLET_MEDIA} {
    padding: 0;
    ${({ $subHeaderMaxWidth }) =>
      $subHeaderMaxWidth
        ? `
          width: min(100%, calc(${$subHeaderMaxWidth} - (${MAIN_PAGE_GUTTER} * 2)));
          margin-left: auto;
          margin-right: auto;
        `
        : ""}
  }
`;

const IconBackgroundWrapper = styled.div<{
  $isScrolled: boolean;
  $isCircle: boolean;
  $marginRight?: string;
}>`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-radius: 999px;
  box-sizing: border-box;

  padding: ${({ $isCircle }) => ($isCircle ? "0" : "0 12px")};
  width: ${({ $isCircle }) => ($isCircle ? "40px" : "auto")};
  height: 40px;
  pointer-events: auto;

  /* 스크롤 시에만 배경, 그림자, 테두리, 블러 적용 */
  ${({ $isScrolled }) =>
    $isScrolled
      ? `
        background: rgba(255, 255, 255, 0.5);
        border: 1px solid var(--border-default);
        box-shadow: 0px 4px 12px 0px rgba(0, 0, 0, 0.08);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      `
      : `
        background: transparent;
        border: 1px solid transparent;
        box-shadow: none;
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      `}

  transition:
    background-color 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    border-color 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);

  @media ${DESKTOP_MEDIA} {
    margin-right: ${({ $marginRight }) => $marginRight ?? "0"};
  }

  /* 내부 요소(버튼, 아이콘)들의 강제 중앙 정렬 */
  & > * {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    background: transparent !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    padding: 0 !important;
    margin: 0 !important;
    width: ${({ $isCircle }) => ($isCircle ? "100%" : "auto")} !important;
    height: 100% !important;
  }
`;

const TitleArea = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  margin-left: 0;
  pointer-events: none;
  gap: 4px;
`;

const TitleWrapper = styled.div<{ $isScrolled: boolean; $hasBack: boolean }>`
  flex: 1;
  width: 100%;
  min-width: 0;
  pointer-events: none;

  opacity: ${({ $isScrolled }) => ($isScrolled ? 0 : 1)};
  visibility: ${({ $isScrolled }) => ($isScrolled ? "hidden" : "visible")};

  overflow: hidden;
  white-space: nowrap;

  transition:
    opacity 0.2s ease-in-out,
    visibility 0s linear ${({ $isScrolled }) => ($isScrolled ? "0.2s" : "0s")};
`;

const HeaderTitle = styled.div<{ $hasBack?: boolean }>`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  font-size: ${({ $hasBack }) => ($hasBack ? "18px" : "20px")};
  font-weight: ${({ $hasBack }) => ($hasBack ? "600" : "700")};
  line-height: 28px;
  letter-spacing: ${({ $hasBack }) => ($hasBack ? "0px" : "-0.2px")};
  color: var(--text-secondary);
`;

const FloatingWrapper = styled.div`
  width: fit-content;
  max-width: 100%;
  padding: 0;
  border-radius: 100px;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 4px 0 rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  min-height: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  overflow: hidden;
  pointer-events: auto;
`;

const DesktopHomeSearchBar = styled.button`
  display: inline-flex;
  pointer-events: auto;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 380px;
  height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-tertiary);
  font-family: "Pretendard", sans-serif;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  box-sizing: border-box;
  transition: border-color 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: var(--border-brand-subtle);
    color: var(--text-secondary);
  }
`;
