import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";

import { getUnreadTotalCount } from "@/apis/chat";
import type { FontelloIconName } from "@/components/common/fontelloIcons";
import { ROUTES } from "@/constants/routes";
import { usePromotion } from "@/hooks/usePromotion";
import useUserStore from "@/stores/useUserStore";
import { mixpanelTrack } from "@/utils/mixpanel";
import { PROMOTIONS } from "@/utils/promotion/registry";
import type { TabKey } from "@/utils/tabImporters";

export interface MainNavItem {
  to: string;
  icon: FontelloIconName;
  label: string;
  key?: string;
  tabKey?: TabKey;
}

export const MAIN_NAV_ITEMS: MainNavItem[] = [
  {
    to: ROUTES.HOME,
    icon: "home",
    label: "홈",
  },
  {
    to: ROUTES.TIMETABLE.ROOT,
    icon: "timetable",
    label: "시간표",
    tabKey: "timetable",
  },
  {
    to: ROUTES.BUS.ROOT,
    icon: "bus",
    label: "인입런",
    tabKey: "bus",
  },
  {
    to: ROUTES.CHAT.LIST,
    icon: "chat",
    label: "채팅",
    key: "chat",
    tabKey: "chat",
  },
  {
    to: ROUTES.MYPAGE.ROOT,
    icon: "hamburger-md",
    label: "전체",
    tabKey: "mypage",
  },
];

function getActiveNavIndex(path: string): number {
  const index = MAIN_NAV_ITEMS.findIndex((item) => {
    if (item.to === ROUTES.HOME) {
      return (
        path === ROUTES.HOME ||
        path === ROUTES.MOBILE_HOME ||
        path === ROUTES.ROOT ||
        path === ROUTES.HOME_V2
      );
    }
    return path === item.to || path.startsWith(item.to);
  });
  return index === -1 ? 0 : index;
}

export function useMainTabNav(options?: { enableTimetableTooltip?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { tokenInfo } = useUserStore();
  const isLoggedIn = Boolean(tokenInfo.accessToken);

  const {
    isVisible: showTimetableTooltip,
    dismiss: dismissTimetableTooltip,
    accept: acceptTimetableTooltip,
  } = usePromotion(PROMOTIONS.TIMETABLE_UPDATE, {
    enabled: Boolean(options?.enableTimetableTooltip) && isLoggedIn,
  });

  const { data: unreadResponse } = useQuery({
    queryKey: ["unreadTotalCount"],
    queryFn: getUnreadTotalCount,
    refetchInterval: 30000,
    enabled: isLoggedIn,
  });

  const totalUnreadCount = unreadResponse?.data?.totalUnreadCount || 0;
  const activeIndex = getActiveNavIndex(location.pathname);

  const handleNavClick = (to: string, label: string) => {
    if (to === ROUTES.TIMETABLE.ROOT && showTimetableTooltip) {
      acceptTimetableTooltip("Nav Item");
    }

    const targetIndex = MAIN_NAV_ITEMS.findIndex((item) => item.to === to);
    if (targetIndex === activeIndex) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    mixpanelTrack.navTabClicked(label);

    if (to === ROUTES.CHAT.LIST) {
      const savedCategory = localStorage.getItem("lastChatCategory");
      const target = savedCategory ? `${to}?category=${savedCategory}` : to;
      navigate(target, { replace: true, state: { isTabNavigation: true } });
      return;
    }

    navigate(to, { replace: true, state: { isTabNavigation: true } });
  };

  return {
    items: MAIN_NAV_ITEMS,
    activeIndex,
    totalUnreadCount,
    handleNavClick,
    showTimetableTooltip,
    dismissTimetableTooltip,
  };
}
