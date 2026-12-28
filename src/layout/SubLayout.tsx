import { Suspense, useEffect, useRef } from "react";
import { useLocation, useOutlet, useNavigationType } from "react-router-dom";
import styled from "styled-components";

import MobileHeader from "@/containers/mobile/common/MobileHeader";
import RouteLoadingSpinner from "@/components/common/RouteLoadingSpinner";

import { useHeaderConfig } from "@/context/HeaderContext";
import useMeasuredElementHeight from "@/hooks/useMeasuredElementHeight";
import {
  DESKTOP_CONTENT_MAX_WIDTH,
  DESKTOP_GUTTER,
  DESKTOP_MEDIA,
} from "@/styles/responsive";

interface SubLayoutProps {
  showHeader?: boolean;
  showNav?: boolean;
  fillsViewportOnDesktop?: boolean;
  fullBleedDesktop?: boolean;
  backgroundColor?: string;
}

const getInitialHeaderHeight = (path: string, search: string = ""): number => {
  const params = new URLSearchParams(search);
  const isSearchMode =
    params.has("query") || params.has("search") || params.has("keyword");
  if (isSearchMode) {
    return 64;
  }

  const pagesWithSubHeader = [
    "/timetable/compare",
    "/home/notice",
    "/home/club",
    "/home/deptnotice/setting",
  ];
  if (
    path === "/home/tips" ||
    path.startsWith("/home/tips?") ||
    pagesWithSubHeader.some((p) => path.startsWith(p))
  ) {
    return 126;
  }
  return 64;
};

export default function SubLayout({
  showHeader = true,
  showNav = false,
  fillsViewportOnDesktop = false,
  fullBleedDesktop = false,
  backgroundColor,
}: SubLayoutProps) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const outlet = useOutlet();
  const { setIsScrolled, pageBgColor, immersive } = useHeaderConfig(location.pathname);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // 뒤로가기(POP)일 때는 브라우저 기본 스크롤 복원을 위해 강제 상단 이동(scrollTo 0, 0)을 생략
    if (navigationType !== "POP") {
      window.scrollTo(0, 0);
    }
    setIsScrolled(false);
  }, [location.pathname, navigationType, setIsScrolled]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY >= 24);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [setIsScrolled]);

  const fullPathKey = `${location.pathname}${location.search}`;
  const initialHeaderHeight = getInitialHeaderHeight(location.pathname, location.search);
  const measuredHeaderHeight = useMeasuredElementHeight(headerRef, showHeader, initialHeaderHeight, fullPathKey);
  const headerHeight = showHeader ? (measuredHeaderHeight || initialHeaderHeight) : 20;
  const navHeight = showNav ? 100 : 0;

  return (
    <LayoutContainer
      id="app-scroll-view"
      $fillsViewportOnDesktop={fillsViewportOnDesktop}
      $backgroundColor={pageBgColor ?? backgroundColor}
      style={{
        "--header-height": `${headerHeight + 12}px`,
        "--nav-height": `${navHeight}px`,
      } as React.CSSProperties}
    >
      <ContentShell $fillsViewportOnDesktop={fillsViewportOnDesktop}>
        {showHeader && (
          <HeaderFloating
            $fillsViewportOnDesktop={fillsViewportOnDesktop}
            $fullBleedDesktop={fullBleedDesktop}
          >
            <MobileHeader
              ref={headerRef}
              contained
              targetPath={location.pathname as any}
            />
          </HeaderFloating>
        )}

        <ContentArea
          $pt={immersive ? 0 : headerHeight + 12}
          $pb={immersive ? 0 : navHeight}
          $fillsViewportOnDesktop={fillsViewportOnDesktop}
          $fullBleedDesktop={fullBleedDesktop}
        >
          <Suspense fallback={<RouteLoadingSpinner minHeight="50vh" />}>
            {outlet}
          </Suspense>
        </ContentArea>
      </ContentShell>

      {showNav && <NavFloating>{/* Nav Component */}</NavFloating>}
    </LayoutContainer>
  );
}

const LayoutContainer = styled.div<{
  $fillsViewportOnDesktop: boolean;
  $backgroundColor?: string;
}>`
  width: 100%;
  min-height: 100dvh;
  position: relative;
  background: ${(props) => props.$backgroundColor ?? "var(--bg-muted)"};
  margin: 0 auto;

  @media ${DESKTOP_MEDIA} {
    ${({ $fillsViewportOnDesktop }) =>
      $fillsViewportOnDesktop
        ? `
          height: 100dvh;
          min-height: 0;
          overflow: hidden;
        `
        : ""}
  }
`;

const ContentShell = styled.div<{ $fillsViewportOnDesktop: boolean }>`
  position: relative;

  @media ${DESKTOP_MEDIA} {
    ${({ $fillsViewportOnDesktop }) =>
      $fillsViewportOnDesktop
        ? `
          height: 100%;
          min-height: 0;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        `
        : ""}
  }
`;

const ContentArea = styled.div<{
  $pt: number;
  $pb: number;
  $fillsViewportOnDesktop: boolean;
  $fullBleedDesktop: boolean;
}>`
  padding-top: ${(props) => props.$pt}px;
  padding-bottom: ${(props) => props.$pb}px;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    ${({ $fillsViewportOnDesktop, $fullBleedDesktop }) =>
      $fillsViewportOnDesktop && $fullBleedDesktop
        ? `
          width: 100%;
          max-width: none;
          margin: 0;
          padding: 0;
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;

          & > * {
            flex: 1;
            min-height: 0;
          }
        `
        : `
          width: min(100%, ${DESKTOP_CONTENT_MAX_WIDTH});
          margin: 0 auto;
          padding-left: ${DESKTOP_GUTTER};
          padding-right: ${DESKTOP_GUTTER};
          ${
            $fillsViewportOnDesktop
              ? `
                flex: 1;
                min-height: 0;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                padding-top: 0;
                padding-bottom: 20px;

                & > * {
                  flex: 1;
                  min-height: 0;
                }
              `
              : ""
          }
        `}
  }
`;

const HeaderFloating = styled.div<{
  $fillsViewportOnDesktop: boolean;
  $fullBleedDesktop: boolean;
}>`
  position: fixed;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  z-index: 100;
  pointer-events: none;

  @media ${DESKTOP_MEDIA} {
    ${({ $fillsViewportOnDesktop, $fullBleedDesktop }) =>
      $fillsViewportOnDesktop && $fullBleedDesktop
        ? `
          position: fixed;
          top: 0;
          left: 0;
          right: auto;
          transform: none;
          width: 100%;
          max-width: none;
          padding: 0;
          box-sizing: border-box;
        `
        : $fillsViewportOnDesktop
          ? `
            position: relative;
            top: auto;
            left: auto;
            transform: none;
            width: min(100%, ${DESKTOP_CONTENT_MAX_WIDTH});
            max-width: ${DESKTOP_CONTENT_MAX_WIDTH};
            margin: 0 auto;
            padding: 0 ${DESKTOP_GUTTER};
            box-sizing: border-box;
            flex-shrink: 0;
          `
          : `
            width: min(100%, ${DESKTOP_CONTENT_MAX_WIDTH});
            max-width: ${DESKTOP_CONTENT_MAX_WIDTH};
            padding: 0 ${DESKTOP_GUTTER};
            box-sizing: border-box;
          `}
  }
`;

const NavFloating = styled.div`
  position: fixed;
  bottom: 0;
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
    bottom: 20px;
  }
`;
