export const DESKTOP_BREAKPOINT = "768px";
export const DESKTOP_MEDIA = `(min-width: ${DESKTOP_BREAKPOINT})`;
export const DESKTOP_CONTENT_MAX_WIDTH = "1600px";
export const DESKTOP_GUTTER = "clamp(24px, 4vw, 48px)";
export const DESKTOP_READING_WIDTH = "1280px";
export const DESKTOP_SEARCH_BAR_MAX_WIDTH = "760px";

export const TABLET_BREAKPOINT = "768px";
export const WIDE_DESKTOP_BREAKPOINT = "1024px";

export const TABLET_MEDIA = `(min-width: ${TABLET_BREAKPOINT})`;
export const TABLET_ONLY_MEDIA = `(min-width: ${TABLET_BREAKPOINT}) and (max-width: 1023px)`;
export const WIDE_DESKTOP_MEDIA = `(min-width: ${WIDE_DESKTOP_BREAKPOINT})`;

export const TABLET_RAIL_WIDTH = "72px";
export const DESKTOP_SIDEBAR_WIDTH = "224px";

export const MAIN_PAGE_GUTTER = "clamp(20px, 3vw, 32px)";
export const MAIN_TABLET_MAX_WIDTH = "740px";
export const MAIN_DASHBOARD_MAX_WIDTH = "1200px";
export const MAIN_WORKSPACE_MAX_WIDTH = "1120px";
export const MAIN_HUB_MAX_WIDTH = "1040px";
export const MAIN_LIST_MAX_WIDTH = "720px";

export const SUB_NARROW_MAX_WIDTH = "640px";
export const SUB_READING_MAX_WIDTH = "840px";
export const SUB_WIDE_MAX_WIDTH = MAIN_WORKSPACE_MAX_WIDTH;

export const MOBILE_PAGE_GUTTER = "16px";
export const MOBILE_HEADER_TOUCH_TARGET_SIZE = "48px";
export const MOBILE_BACK_ICON_SIZE = "20px";
export const MOBILE_BACK_ICON_VISUAL_OFFSET = `calc(${MOBILE_PAGE_GUTTER} - ((${MOBILE_HEADER_TOUCH_TARGET_SIZE} - ${MOBILE_BACK_ICON_SIZE}) / 2))`;
