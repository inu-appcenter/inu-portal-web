import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import styled, { css } from "styled-components";

import Icon from "@/components/common/Icon";
import { ROUTES } from "@/constants/routes";
import { intipLogoWordmark as intipLogo } from "@/resources/assets/illustrations/brand";
import {
  DESKTOP_SIDEBAR_WIDTH,
  TABLET_MEDIA,
  TABLET_RAIL_WIDTH,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";
import { prefetchTab } from "@/utils/tabImporters";
import { useMainTabNav } from "./useMainTabNav";

export default function MainSideNav() {
  const { items, activeIndex, totalUnreadCount, handleNavClick } =
    useMainTabNav();
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(WIDE_DESKTOP_MEDIA);
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsExpanded(false);
      }
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded]);

  const handleItemSelect = (to: string, label: string) => {
    setIsExpanded(false);
    handleNavClick(to, label);
  };

  return (
    <>
      {isExpanded && (
        <ScrimBackdrop
          type="button"
          aria-label="메뉴 닫기"
          onClick={() => setIsExpanded(false)}
        />
      )}

      <SideNavContainer
        aria-label="메인 내비게이션"
        $isExpanded={isExpanded}
      >
        <BrandArea $isExpanded={isExpanded}>
          <BrandButton
            type="button"
            $isExpanded={isExpanded}
            onClick={() => handleItemSelect(ROUTES.HOME, "홈")}
            aria-label="INTIP 홈으로 이동"
          >
            <FullLogo src={intipLogo} alt="INTIP" $isExpanded={isExpanded} />
          </BrandButton>

          <MenuToggleButton
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-label={isExpanded ? "메뉴 닫기" : "메뉴 펼치기"}
            aria-expanded={isExpanded}
          >
            {isExpanded ? <X size={20} strokeWidth={2.2} /> : <Menu size={22} strokeWidth={2.2} />}
          </MenuToggleButton>
        </BrandArea>

        <NavList>
          {items.map((item, idx) => {
            const isActive = activeIndex === idx;
            const badge =
              item.key === "chat" ? Number(totalUnreadCount) : undefined;

            return (
              <SideNavItem
                key={item.to}
                type="button"
                $isActive={isActive}
                $isExpanded={isExpanded}
                aria-current={isActive ? "page" : undefined}
                onClick={() => handleItemSelect(item.to, item.label)}
                onMouseEnter={() => item.tabKey && prefetchTab(item.tabKey)}
                onTouchStart={() => item.tabKey && prefetchTab(item.tabKey)}
              >
                <IconBox>
                  <Icon name={item.icon} size={22} />
                  {badge !== undefined && badge > 0 && (
                    <RailBadge $isExpanded={isExpanded}>
                      {badge > 99 ? "99+" : badge}
                    </RailBadge>
                  )}
                </IconBox>
                <ItemLabel $isActive={isActive} $isExpanded={isExpanded}>
                  {item.label}
                </ItemLabel>
                {badge !== undefined && badge > 0 && (
                  <SidebarBadge $isExpanded={isExpanded}>
                    {badge > 99 ? "99+" : badge}
                  </SidebarBadge>
                )}
              </SideNavItem>
            );
          })}
        </NavList>
      </SideNavContainer>
    </>
  );
}

const ScrimBackdrop = styled.button`
  display: none;

  @media ${TABLET_MEDIA} {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 102;
    border: none;
    padding: 0;
    margin: 0;
    background: rgba(15, 23, 42, 0.22);
    cursor: pointer;
    pointer-events: auto;
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    display: none;
  }
`;

const SideNavContainer = styled.aside<{ $isExpanded: boolean }>`
  display: none;
  pointer-events: auto;
  box-sizing: border-box;
  background: var(--bg-base);
  border-right: 1px solid var(--border-default);

  @media ${TABLET_MEDIA} {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: ${({ $isExpanded }) => ($isExpanded ? 103 : 101)};
    width: ${({ $isExpanded }) =>
      $isExpanded ? DESKTOP_SIDEBAR_WIDTH : TABLET_RAIL_WIDTH};
    display: flex;
    flex-direction: column;
    align-items: ${({ $isExpanded }) => ($isExpanded ? "stretch" : "center")};
    padding: ${({ $isExpanded }) =>
      $isExpanded
        ? `calc(20px + ${SAFE_AREA.TOP}) 14px calc(20px + ${SAFE_AREA.BOTTOM})`
        : `calc(16px + ${SAFE_AREA.TOP}) 8px calc(16px + ${SAFE_AREA.BOTTOM})`};
    gap: ${({ $isExpanded }) => ($isExpanded ? "20px" : "16px")};
    box-shadow: ${({ $isExpanded }) =>
      $isExpanded ? "0 12px 32px rgba(0, 0, 0, 0.14)" : "none"};
    overflow: hidden;
    transition:
      width 200ms cubic-bezier(0.16, 1, 0.3, 1),
      box-shadow 200ms ease;
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    z-index: 101;
    width: ${DESKTOP_SIDEBAR_WIDTH};
    align-items: stretch;
    padding: calc(20px + ${SAFE_AREA.TOP}) 14px calc(20px + ${SAFE_AREA.BOTTOM});
    gap: 20px;
    box-shadow: none;
    transition: none;
  }
`;

const BrandArea = styled.div<{ $isExpanded: boolean }>`
  display: flex;
  align-items: center;
  justify-content: ${({ $isExpanded }) =>
    $isExpanded ? "space-between" : "center"};
  width: 100%;
  min-height: 40px;
  box-sizing: border-box;

  ${({ $isExpanded }) =>
    $isExpanded &&
    css`
      padding: 0 4px 0 8px;
    `}

  @media ${WIDE_DESKTOP_MEDIA} {
    justify-content: flex-start;
    padding: 0 8px;
  }
`;

const BrandButton = styled.button<{ $isExpanded: boolean }>`
  display: ${({ $isExpanded }) => ($isExpanded ? "inline-flex" : "none")};
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  padding: 4px;
  cursor: pointer;

  @media ${WIDE_DESKTOP_MEDIA} {
    display: inline-flex;
  }
`;

const FullLogo = styled.img<{ $isExpanded: boolean }>`
  display: ${({ $isExpanded }) => ($isExpanded ? "block" : "none")};
  width: 108px;
  height: auto;

  @media ${WIDE_DESKTOP_MEDIA} {
    display: block;
  }
`;

const MenuToggleButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.16s ease, color 0.16s ease;

  &:hover {
    background: var(--bg-muted);
    color: var(--text-primary);
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    display: none;
  }
`;

const NavList = styled.nav`
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 6px;
`;

const SideNavItem = styled.button<{
  $isActive: boolean;
  $isExpanded: boolean;
}>`
  position: relative;
  display: flex;
  flex-direction: ${({ $isExpanded }) => ($isExpanded ? "row" : "column")};
  align-items: center;
  justify-content: ${({ $isExpanded }) =>
    $isExpanded ? "flex-start" : "center"};
  gap: ${({ $isExpanded }) => ($isExpanded ? "12px" : "4px")};
  width: 100%;
  padding: ${({ $isExpanded }) => ($isExpanded ? "11px 12px" : "10px 4px")};
  border: none;
  border-radius: 12px;
  background: ${({ $isActive }) =>
    $isActive ? "var(--bg-brand)" : "transparent"};
  color: ${({ $isActive }) =>
    $isActive ? "var(--interactive-primary)" : "var(--text-tertiary)"};
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
  box-sizing: border-box;

  &:hover {
    background: ${({ $isActive }) =>
      $isActive ? "var(--bg-brand)" : "var(--bg-muted)"};
    color: ${({ $isActive }) =>
      $isActive ? "var(--interactive-primary)" : "var(--text-primary)"};
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    flex-direction: row;
    justify-content: flex-start;
    gap: 12px;
    padding: 11px 12px;
  }
`;

const IconBox = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
`;

const ItemLabel = styled.span<{ $isActive: boolean; $isExpanded: boolean }>`
  font-family: "Pretendard", sans-serif;
  font-size: ${({ $isExpanded }) => ($isExpanded ? "14px" : "11px")};
  font-weight: ${({ $isActive }) => ($isActive ? 700 : 500)};
  line-height: ${({ $isExpanded }) => ($isExpanded ? "20px" : "14px")};
  white-space: nowrap;
  ${({ $isExpanded }) =>
    $isExpanded &&
    css`
      flex: 1;
      text-align: left;
    `}

  @media ${WIDE_DESKTOP_MEDIA} {
    font-size: 14px;
    line-height: 20px;
    flex: 1;
    text-align: left;
  }
`;

const RailBadge = styled.span<{ $isExpanded: boolean }>`
  position: absolute;
  top: -5px;
  right: -8px;
  min-width: 14px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--red-500);
  color: var(--text-inverse);
  font-size: 10px;
  font-weight: 700;
  display: ${({ $isExpanded }) => ($isExpanded ? "none" : "inline-flex")};
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--bg-base);

  @media ${WIDE_DESKTOP_MEDIA} {
    display: none;
  }
`;

const SidebarBadge = styled.span<{ $isExpanded: boolean }>`
  display: ${({ $isExpanded }) => ($isExpanded ? "inline-flex" : "none")};
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--red-500);
  color: var(--text-inverse);
  font-size: 11px;
  font-weight: 700;

  @media ${WIDE_DESKTOP_MEDIA} {
    display: inline-flex;
  }
`;
