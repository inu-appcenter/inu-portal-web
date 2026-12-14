import { Suspense, useEffect, useRef } from "react";
import RouteLoadingSpinner from "@/components/common/RouteLoadingSpinner";
import { prefetchMainTabs } from "@/utils/tabImporters";
import { useLocation, useOutlet } from "react-router-dom";
import styled from "styled-components";

import MobileBottomNav, { BOTTOM_NAV_SAFE_HEIGHT } from "@/containers/mobile/common/MobileBottomNav";
import MobileHeader from "@/containers/mobile/common/MobileHeader";
import { useHeaderConfig } from "@/context/HeaderContext";
import useMeasuredElementHeight from "@/hooks/useMeasuredElementHeight";
import { ROUTES } from "@/constants/routes";
import {
  DESKTOP_CONTENT_MAX_WIDTH,
  DESKTOP_GUTTER,
  DESKTOP_MEDIA,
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
        <HeaderFloating>
          <MobileHeader
            ref={headerRef}
            targetPath={location.pathname as any}
            contained
          />
        </HeaderFloating>
      )}
      <ContentArea $isV2Home={isHome}>
        <Suspense fallback={<RouteLoadingSpinner minHeight="50vh" />}>
          {outlet}
        </Suspense>
      </ContentArea>

      {showNav && (
        <NavFloating $isHomeV2={isHome}>
          <MobileBottomNav />
        </NavFloating>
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

  @media ${DESKTOP_MEDIA} {
    width: ${({ $isV2Home }) => ($isV2Home ? "100%" : `min(100%, ${DESKTOP_CONTENT_MAX_WIDTH})`)};
    margin: 0 auto;
    padding-left: ${({ $isV2Home }) => ($isV2Home ? "0" : DESKTOP_GUTTER)};
    padding-right: ${({ $isV2Home }) => ($isV2Home ? "0" : DESKTOP_GUTTER)};
  }
`;

const HeaderFloating = styled.div`
  position: fixed;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  z-index: 100;
  pointer-events: none;

  @media ${DESKTOP_MEDIA} {
    width: min(100%, ${DESKTOP_CONTENT_MAX_WIDTH});
    max-width: ${DESKTOP_CONTENT_MAX_WIDTH};
    padding: 0 ${DESKTOP_GUTTER};
    box-sizing: border-box;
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

  @media ${DESKTOP_MEDIA} {
    width: 100%;
    max-width: none;
    padding: 0;
    box-sizing: border-box;
    bottom: 0;
  }
`;
