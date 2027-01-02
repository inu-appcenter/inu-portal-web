import { Suspense, useEffect, useRef } from "react";
import RouteLoadingSpinner from "@/components/common/RouteLoadingSpinner";
import { prefetchMainTabs } from "@/utils/tabImporters";
import { useLocation, useOutlet } from "react-router-dom";
import styled from "styled-components";

import MobileBottomNav, { BOTTOM_NAV_SAFE_HEIGHT } from "@/containers/mobile/common/MobileBottomNav";
import MainSideNav from "@/containers/mobile/common/MainSideNav";
import MobileHeader from "@/containers/mobile/common/MobileHeader";
import { useHeaderConfig } from "@/context/HeaderContext";
import useMeasuredElementHeight from "@/hooks/useMeasuredElementHeight";
import { ROUTES } from "@/constants/routes";
import {
  DESKTOP_SIDEBAR_WIDTH,
  MAIN_DASHBOARD_MAX_WIDTH,
  TABLET_MEDIA,
  TABLET_RAIL_WIDTH,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";

export default function MainTabLayout({
  showHeader = true,
  showNav = true,
}: {
  showHeader?: boolean;
  showNav?: boolean;
}) {
  const location = useLocation();
  const outlet = useOutlet();
  const { setIsScrolled, pageBgColor, visible: isHeaderVisible } = useHeaderConfig(location.pathname);
  const headerRef = useRef<HTMLElement | null>(null);

  const isHome =
    location.pathname === ROUTES.HOME ||
    location.pathname === ROUTES.MOBILE_HOME ||
    location.pathname === "/" ||
    location.pathname === ROUTES.HOME_V2;

  useEffect(() => {
    prefetchMainTabs();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    setIsScrolled(false);
  }, [location.pathname, setIsScrolled]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      setIsScrolled(scrollTop >= 24);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [setIsScrolled]);

  const isHeaderRendered = showHeader && isHeaderVisible !== false;
  const measuredHeaderHeight = useMeasuredElementHeight(
    headerRef,
    isHeaderRendered,
    isHeaderRendered ? 64 : 0,
    `${location.pathname}:${isHeaderRendered ? "1" : "0"}`,
  );
  const headerHeight = isHeaderRendered ? (measuredHeaderHeight || 64) : 0;

  const navHeight = showNav
    ? BOTTOM_NAV_SAFE_HEIGHT
    : "40px";

  return (
    <LayoutContainer
      id="app-scroll-view"
      $isHome={isHome}
      $pageBgColor={pageBgColor}
      style={{
        "--header-height": `${headerHeight + (isHome ? 0 : 12)}px`,
        "--nav-height": navHeight,
      } as React.CSSProperties}
    >
      {isHome && (
        <HomeBackground aria-hidden="true" />
      )}
      {showHeader && (
        <HeaderFloating $isHome={isHome}>
          <HeaderInner $isHome={isHome}>
            <MobileHeader
              ref={headerRef}
              targetPath={location.pathname as any}
              contained
            />
          </HeaderInner>
        </HeaderFloating>
      )}
      <ContentArea $isV2Home={isHome}>
        <Suspense fallback={<RouteLoadingSpinner minHeight="50vh" />}>
          {outlet}
        </Suspense>
      </ContentArea>

      {showNav && (
        <>
          <MainSideNav />
          <NavFloating $isHomeV2={isHome}>
            <MobileBottomNav />
          </NavFloating>
        </>
      )}
    </LayoutContainer>
  );
}

const LayoutContainer = styled.div<{ $isHome: boolean; $pageBgColor?: string }>`
  width: 100%;
  min-height: 100vh;
  position: relative;
  isolation: ${(props) => (props.$isHome ? "isolate" : "auto")};
  background-color: ${(props) => props.$pageBgColor ?? (props.$isHome ? "transparent" : "var(--bg-muted)")};

  @media ${TABLET_MEDIA} {
    --nav-height: 0px !important;
  }
`;

const HomeBackground = styled.div`
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  /* 오버스크롤로 드러나도 홈 콘텐츠 배경과 이어지도록 같은 색을 쓴다 */
  background: var(--bg-brand);
`;

const ContentArea = styled.div<{ $isV2Home?: boolean }>`
  width: 100%;
  min-height: 100vh;
  position: relative;
  z-index: 1;
  box-sizing: border-box;

  @media ${TABLET_MEDIA} {
    padding-left: ${TABLET_RAIL_WIDTH};
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    padding-left: ${DESKTOP_SIDEBAR_WIDTH};
  }
`;

const HeaderFloating = styled.div<{ $isHome?: boolean }>`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 100;
  pointer-events: none;
  box-sizing: border-box;

  @media ${TABLET_MEDIA} {
    left: ${TABLET_RAIL_WIDTH};
    width: calc(100% - ${TABLET_RAIL_WIDTH});
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    left: ${DESKTOP_SIDEBAR_WIDTH};
    width: calc(100% - ${DESKTOP_SIDEBAR_WIDTH});
  }
`;

const HeaderInner = styled.div<{ $isHome?: boolean }>`
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;

  @media ${TABLET_MEDIA} {
    max-width: ${MAIN_DASHBOARD_MAX_WIDTH};
    padding: 0 clamp(16px, 3vw, 32px);
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    /* PC에서는 좌측 MainSideNav에 INTIP 워드마크가 표시되므로 헤더의 중복 로고를 숨긴다. */
    .logo {
      display: none;
    }
  }
`;

const NavFloating = styled.div<{ $isHomeV2?: boolean }>`
  position: fixed;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  z-index: 100;
  pointer-events: none;

  @media ${TABLET_MEDIA} {
    display: none;
  }
`;
