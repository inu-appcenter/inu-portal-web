import styled from "styled-components";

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

  return (
    <SideNavContainer aria-label="메인 내비게이션">
      <BrandArea>
        <BrandButton
          type="button"
          onClick={() => handleNavClick(ROUTES.HOME, "홈")}
          aria-label="INTIP 홈으로 이동"
        >
          <FullLogo src={intipLogo} alt="INTIP" />
          <ShortMark aria-hidden="true">IN</ShortMark>
        </BrandButton>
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
              aria-current={isActive ? "page" : undefined}
              onClick={() => handleNavClick(item.to, item.label)}
              onMouseEnter={() => item.tabKey && prefetchTab(item.tabKey)}
              onTouchStart={() => item.tabKey && prefetchTab(item.tabKey)}
            >
              <IconBox>
                <Icon name={item.icon} size={22} />
                {badge !== undefined && badge > 0 && (
                  <RailBadge>{badge > 99 ? "99+" : badge}</RailBadge>
                )}
              </IconBox>
              <ItemLabel $isActive={isActive}>{item.label}</ItemLabel>
              {badge !== undefined && badge > 0 && (
                <SidebarBadge>{badge > 99 ? "99+" : badge}</SidebarBadge>
              )}
            </SideNavItem>
          );
        })}
      </NavList>
    </SideNavContainer>
  );
}

const SideNavContainer = styled.aside`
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
    z-index: 101;
    width: ${TABLET_RAIL_WIDTH};
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: calc(16px + ${SAFE_AREA.TOP}) 8px calc(16px + ${SAFE_AREA.BOTTOM});
    gap: 16px;
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    width: ${DESKTOP_SIDEBAR_WIDTH};
    align-items: stretch;
    padding: calc(20px + ${SAFE_AREA.TOP}) 14px calc(20px + ${SAFE_AREA.BOTTOM});
    gap: 20px;
  }
`;

const BrandArea = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 40px;

  @media ${WIDE_DESKTOP_MEDIA} {
    justify-content: flex-start;
    padding: 0 8px;
  }
`;

const BrandButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  padding: 4px;
  cursor: pointer;
`;

const FullLogo = styled.img`
  display: none;
  width: 108px;
  height: auto;

  @media ${WIDE_DESKTOP_MEDIA} {
    display: block;
  }
`;

const ShortMark = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--bg-brand);
  color: var(--interactive-primary);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: -0.02em;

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

const SideNavItem = styled.button<{ $isActive: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 100%;
  padding: 10px 4px;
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

const ItemLabel = styled.span<{ $isActive: boolean }>`
  font-family: "Pretendard", sans-serif;
  font-size: 11px;
  font-weight: ${({ $isActive }) => ($isActive ? 700 : 500)};
  line-height: 14px;
  white-space: nowrap;

  @media ${WIDE_DESKTOP_MEDIA} {
    font-size: 14px;
    line-height: 20px;
    flex: 1;
    text-align: left;
  }
`;

const RailBadge = styled.span`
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1.5px solid var(--bg-base);

  @media ${WIDE_DESKTOP_MEDIA} {
    display: none;
  }
`;

const SidebarBadge = styled.span`
  display: none;

  @media ${WIDE_DESKTOP_MEDIA} {
    display: inline-flex;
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
  }
`;
