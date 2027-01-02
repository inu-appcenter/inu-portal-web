import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  CalendarClock,
  FlaskConical,
  GraduationCap,
  Layers,
  Package,
  PartyPopper,
  Repeat,
  Sun,
  Utensils,
} from "lucide-react";

import { ROUTES } from "@/constants/routes";
import {
  ALL_MENU_CATEGORIES,
  filterMenuServices,
  getActiveMenuServices,
  type AllMenuCustomIconName,
  type AllMenuServiceItem,
} from "@/constants/allMenuCatalog";
import { SUPPORT_FORM_URL, SUPPORT_MAILTO } from "@/constants/support";
import { useHeader } from "@/context/HeaderContext";
import { useFeatureFlag } from "@/hooks/useFeatureFlags";
import { usePollEntryEnabled } from "@/hooks/usePollAuth";
import useUserStore from "@/stores/useUserStore";
import { FEATURE_FLAG_KEYS } from "@/types/featureFlags";
import {
  MAIN_PAGE_GUTTER,
  MAIN_WORKSPACE_MAX_WIDTH,
  TABLET_MEDIA,
  TABLET_ONLY_MEDIA,
  WIDE_DESKTOP_MEDIA,
} from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  clearRecentServices,
  getRecentServiceIds,
  recordRecentService,
} from "@/utils/recentServices";
import BottomSheet from "@/components/common/BottomSheet";
import Icon from "@/components/common/Icon";
import type { FontelloIconName } from "@/components/common/fontelloIcons";
import Ripple from "@/components/common/Ripple";
import ProfileImage from "@/components/mobile/common/ProfileImage";
import {
  MenuGroup,
  MenuGroupTitle,
  MenuItem,
} from "@/components/mobile/mypage/MenuGroup";

const MAIN_TAB_ROUTES = new Set<string>([
  ROUTES.TIMETABLE.ROOT,
  ROUTES.BUS.ROOT,
]);

const MY_ACTIVITY_ITEMS: {
  key: string;
  title: string;
  icon: FontelloIconName;
  route: string;
}[] = [
  {
    key: "posts",
    title: "내 글",
    icon: "edit-pencil-01",
    route: ROUTES.MYPAGE.POSTS,
  },
  {
    key: "likes",
    title: "좋아요",
    icon: "heart",
    route: ROUTES.MYPAGE.LIKES,
  },
  {
    key: "comments",
    title: "댓글",
    icon: "chat-circle",
    route: ROUTES.MYPAGE.COMMENTS,
  },
  {
    key: "scraps",
    title: "스크랩",
    icon: "bookmark",
    route: ROUTES.SAVE,
  },
  {
    key: "friends",
    title: "친구",
    icon: "users",
    route: ROUTES.FRIEND.LIST,
  },
];

function renderCustomLucideIcon(name: AllMenuCustomIconName, size: number) {
  const props = { size, color: "var(--text-brand)", strokeWidth: 2 };
  switch (name) {
    case "lms":
      return <GraduationCap {...props} />;
    case "simulator":
      return <Layers {...props} />;
    case "cafeteria":
      return <Utensils {...props} />;
    case "brief":
      return <Sun {...props} />;
    case "routine":
      return <Repeat {...props} />;
    case "util":
      return <Package {...props} />;
    case "poll":
      return <CalendarClock {...props} />;
    case "festival":
      return <PartyPopper {...props} />;
    case "labs":
      return <FlaskConical {...props} />;
  }
}

function renderServiceGlyph(item: AllMenuServiceItem, size = 22) {
  if (item.image) {
    return (
      <ServiceImageIcon
        src={item.image}
        alt=""
        $size={size}
        $monochrome={item.monochromeImage}
      />
    );
  }
  if (item.iconName) {
    return renderCustomLucideIcon(item.iconName, size);
  }
  if (item.icon) {
    return <Icon name={item.icon} size={size} color="var(--text-brand)" />;
  }
  return null;
}

export default function MobileMyPage() {
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const isLoggedIn = userInfo.id !== 0;

  const { enabled: isFestivalEnabled } = useFeatureFlag(
    FEATURE_FLAG_KEYS.FESTIVAL,
  );
  const { enabled: isLabsEnabled } = useFeatureFlag(FEATURE_FLAG_KEYS.LABS);
  const { enabled: isLibraryEnabled } = useFeatureFlag(
    FEATURE_FLAG_KEYS.LIBRARY,
  );
  const { enabled: isLmsEnabled } = useFeatureFlag(FEATURE_FLAG_KEYS.LMS);
  const { enabled: isCouncilEnabled } = useFeatureFlag(
    FEATURE_FLAG_KEYS.COUNCIL,
  );
  const { enabled: isUtilEnabled } = useFeatureFlag(FEATURE_FLAG_KEYS.UTIL);
  const isSchedulePollEnabled = usePollEntryEnabled();

  const [searchQuery, setSearchQuery] = useState("");
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    getRecentServiceIds(),
  );
  const [isSupportSheetOpen, setIsSupportSheetOpen] = useState(false);

  useHeader({
    visible: false,
    pageBgColor: "var(--bg-subtle)",
  });

  const activeServices = useMemo(
    () =>
      getActiveMenuServices({
        festival: isFestivalEnabled,
        labs: isLabsEnabled,
        schedulePoll: isSchedulePollEnabled,
        library: isLibraryEnabled,
        lms: isLmsEnabled,
        council: isCouncilEnabled,
        util: isUtilEnabled,
      }),
    [
      isFestivalEnabled,
      isLabsEnabled,
      isSchedulePollEnabled,
      isLibraryEnabled,
      isLmsEnabled,
      isCouncilEnabled,
      isUtilEnabled,
    ],
  );

  const serviceById = useMemo(
    () => new Map(activeServices.map((item) => [item.id, item])),
    [activeServices],
  );

  const quickShortcuts = useMemo(
    () => activeServices.filter((item) => item.isQuickShortcut),
    [activeServices],
  );

  const recentServices = useMemo(
    () =>
      recentIds
        .map((id) => serviceById.get(id))
        .filter((item): item is AllMenuServiceItem => Boolean(item)),
    [recentIds, serviceById],
  );

  const trimmedQuery = searchQuery.trim();
  const isSearching = trimmedQuery.length > 0;

  const filteredServices = useMemo(
    () => (isSearching ? filterMenuServices(activeServices, trimmedQuery) : []),
    [activeServices, isSearching, trimmedQuery],
  );

  const categorizedSections = useMemo(
    () =>
      ALL_MENU_CATEGORIES.map((category) => ({
        ...category,
        items: activeServices.filter((item) => item.category === category.id),
      })).filter((section) => section.items.length > 0),
    [activeServices],
  );

  const resolveServiceRoute = (item: AllMenuServiceItem) => {
    if (item.id === "dept-notice" && userInfo.department) {
      return ROUTES.BOARD.DEPT_NOTICE_DETAIL(userInfo.department);
    }
    return item.route;
  };

  const handleServiceClick = (item: AllMenuServiceItem) => {
    const targetRoute = resolveServiceRoute(item);

    if (item.requiresAuth && !isLoggedIn) {
      navigate(`${ROUTES.LOGIN}?redirect=${encodeURIComponent(targetRoute)}`);
      return;
    }

    const updatedRecent = recordRecentService(item.id);
    setRecentIds(updatedRecent);
    mixpanelTrack.featureClicked(item.title, "All Tab");

    if (MAIN_TAB_ROUTES.has(targetRoute)) {
      navigate(targetRoute, {
        replace: true,
        state: { isTabNavigation: true },
      });
      return;
    }

    navigate(targetRoute);
  };

  const handleClearRecent = () => {
    clearRecentServices();
    setRecentIds([]);
  };

  const handleUnifiedSearch = () => {
    if (!trimmedQuery) return;
    navigate(`${ROUTES.UNIFIED_SEARCH}?q=${encodeURIComponent(trimmedQuery)}`);
  };

  const renderMenuItem = (item: AllMenuServiceItem) => (
    <MenuItem
      key={item.id}
      title={item.title}
      info={item.info}
      icon={item.icon}
      image={item.image}
      monochromeImage={item.monochromeImage}
      iconElement={
        item.iconName ? renderCustomLucideIcon(item.iconName, 22) : undefined
      }
      onClick={() => handleServiceClick(item)}
    />
  );

  return (
    <Page>
      <Body>
        <ProfileColumn>
          <TopBar data-mobile-order="1">
            {isLoggedIn ? (
              <ProfileTrigger
                type="button"
                onClick={() => navigate(ROUTES.MYPAGE.PROFILE)}
                aria-label="프로필 수정"
              >
                <MiniAvatar>
                  <ProfileImage fireId={userInfo.fireId} clickable={false} />
                </MiniAvatar>
                <TopUserName>
                  {userInfo.realName || userInfo.nickname}
                </TopUserName>
                <Icon
                  name="chevron-right"
                  size={18}
                  color="var(--text-tertiary)"
                />
              </ProfileTrigger>
            ) : (
              <ProfileTrigger
                type="button"
                onClick={() => navigate(ROUTES.LOGIN)}
              >
                <TopUserName>로그인하기</TopUserName>
                <Icon
                  name="chevron-right"
                  size={18}
                  color="var(--text-tertiary)"
                />
              </ProfileTrigger>
            )}

            <TopUtilityActions>
              <TopUtilityButton
                type="button"
                onClick={() => setIsSupportSheetOpen(true)}
              >
                문의
              </TopUtilityButton>
              <UtilityDivider aria-hidden="true" />
              <TopUtilityButton
                type="button"
                onClick={() => navigate(ROUTES.MYPAGE.SETTINGS)}
              >
                설정
              </TopUtilityButton>
            </TopUtilityActions>
          </TopBar>

          {!isSearching && recentServices.length > 0 && (
            <SectionCard data-mobile-order="4">
              <SectionHeaderRow>
                <SectionCardTitle>최근 이용한 서비스</SectionCardTitle>
                <ClearTextButton type="button" onClick={handleClearRecent}>
                  지우기
                </ClearTextButton>
              </SectionHeaderRow>
              <RecentGrid>
                {recentServices.map((item) => (
                  <RecentTile
                    key={item.id}
                    type="button"
                    onClick={() => handleServiceClick(item)}
                  >
                    <Ripple />
                    <RecentIconBox>
                      {renderServiceGlyph(item, 22)}
                    </RecentIconBox>
                    <RecentLabel>{item.shortTitle ?? item.title}</RecentLabel>
                  </RecentTile>
                ))}
              </RecentGrid>
            </SectionCard>
          )}

          {!isSearching && isLoggedIn && (
            <SectionCard data-mobile-order="5">
              <SectionHeaderRow>
                <SectionCardTitle>내 활동</SectionCardTitle>
              </SectionHeaderRow>
              <ActivityRow>
                {MY_ACTIVITY_ITEMS.map(({ key, title, icon, route }) => (
                  <ActivityButton
                    key={key}
                    type="button"
                    onClick={() => {
                      mixpanelTrack.mypageMenuClicked(title);
                      navigate(route);
                    }}
                  >
                    <Ripple />
                    <Icon name={icon} size={22} color="var(--text-brand)" />
                    <ActivityLabel>{title}</ActivityLabel>
                  </ActivityButton>
                ))}
              </ActivityRow>
            </SectionCard>
          )}
        </ProfileColumn>

        <DirectoryColumn>
          <SearchBox data-mobile-order="2">
            <Icon name="search" size={18} color="var(--text-tertiary)" />
            <SearchInput
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredServices.length === 0) {
                  handleUnifiedSearch();
                }
              }}
              placeholder="서비스 검색 (예: 학식, 도서관, LMS)"
              aria-label="전체 서비스 검색"
            />
            {searchQuery.length > 0 && (
              <ClearInputButton
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="검색어 지우기"
              >
                <Icon name="close-md" size={16} color="var(--text-tertiary)" />
              </ClearInputButton>
            )}
          </SearchBox>

          {isSearching ? (
            <SearchResultSection data-mobile-order="3">
              {filteredServices.length > 0 ? (
                <MenuGroup>
                  <MenuGroupTitle>
                    검색 결과 ({filteredServices.length})
                  </MenuGroupTitle>
                  {filteredServices.map(renderMenuItem)}
                </MenuGroup>
              ) : (
                <EmptySearchCard>
                  <EmptySearchTitle>
                    '{trimmedQuery}'에 맞는 서비스가 없어요
                  </EmptySearchTitle>
                  <EmptySearchDescription>
                    공지사항, 게시글, 전화번호부에서 찾고 싶다면 통합 검색을
                    이용해보세요.
                  </EmptySearchDescription>
                </EmptySearchCard>
              )}

              <UnifiedSearchButton type="button" onClick={handleUnifiedSearch}>
                <Ripple />
                <span>통합 검색에서 '{trimmedQuery}' 찾기</span>
                <Icon
                  name="chevron-right"
                  size={18}
                  color="var(--text-brand)"
                />
              </UnifiedSearchButton>
            </SearchResultSection>
          ) : (
            <>
              {quickShortcuts.length > 0 && (
                <QuickChipRow data-mobile-order="3">
                  {quickShortcuts.map((item) => (
                    <QuickChip
                      key={item.id}
                      type="button"
                      onClick={() => handleServiceClick(item)}
                    >
                      <Ripple />
                      <QuickChipIcon>{renderServiceGlyph(item, 18)}</QuickChipIcon>
                      <span>{item.shortTitle ?? item.title}</span>
                    </QuickChip>
                  ))}
                </QuickChipRow>
              )}

              <CategoriesGrid data-mobile-order="6">
                {categorizedSections.map((section) => (
                  <MenuGroup key={section.id}>
                    <MenuGroupTitle>{section.title}</MenuGroupTitle>
                    {section.items.map(renderMenuItem)}
                  </MenuGroup>
                ))}
              </CategoriesGrid>
            </>
          )}
        </DirectoryColumn>
      </Body>

      <BottomSheet
        open={isSupportSheetOpen}
        onOpenChange={setIsSupportSheetOpen}
      >
        <SupportSheetContent>
          <SupportSheetTitle>도움이 필요하신가요?</SupportSheetTitle>
          <MenuGroup>
            <MenuItem
              title="의견 보내기"
              icon="chat-dots"
              description="앱 개선 제안이나 불편한 점을 남겨주세요."
              onClick={() => {
                setIsSupportSheetOpen(false);
                if (!isLoggedIn) {
                  navigate(
                    `${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.MYPAGE.SUGGESTION_WRITE)}`,
                  );
                  return;
                }
                mixpanelTrack.suggestionFormOpened("all-tab");
                navigate(ROUTES.MYPAGE.SUGGESTION_WRITE);
              }}
            />
            <MenuItem
              title="문의하기"
              icon="question-mark-circle"
              description="Google 설문으로 빠르게 문의할 수 있어요."
              onClick={() => {
                setIsSupportSheetOpen(false);
                window.open(SUPPORT_FORM_URL);
              }}
            />
            <MenuItem
              title="개발자에게 메일 보내기"
              icon="mail"
              description="부적절한 콘텐츠·악성 사용자 신고 (24시간 이내 처리)"
              onClick={() => {
                setIsSupportSheetOpen(false);
                window.location.href = SUPPORT_MAILTO;
              }}
            />
          </MenuGroup>
        </SupportSheetContent>
      </BottomSheet>
    </Page>
  );
}

const Page = styled.div`
  width: 100%;
  min-height: 100svh;
  box-sizing: border-box;
  background: var(--bg-subtle);
  padding-top: calc(
    12px + var(--native-safe-area-inset-top, env(safe-area-inset-top, 0px))
  );
  padding-bottom: calc(var(--nav-height, 100px) + 24px);

  @media ${TABLET_MEDIA} {
    padding-top: calc(
      24px + var(--native-safe-area-inset-top, env(safe-area-inset-top, 0px))
    );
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
  align-items: stretch;
  gap: 16px;
  padding: 8px 16px 20px;

  @media ${TABLET_ONLY_MEDIA} {
    max-width: 820px;
    padding: 8px ${MAIN_PAGE_GUTTER} 24px;
  }

  @media ${WIDE_DESKTOP_MEDIA} {
    max-width: ${MAIN_WORKSPACE_MAX_WIDTH};
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    gap: 24px;
    align-items: start;
    padding: 8px ${MAIN_PAGE_GUTTER} 32px;
  }
`;

const ProfileColumn = styled.div`
  /* 모바일·태블릿에서는 직계 자식의 data-mobile-order로 기존 시각 순서를 유지한다. */
  display: contents;

  & > [data-mobile-order="1"] { order: 1; }
  & > [data-mobile-order="4"] { order: 4; }
  & > [data-mobile-order="5"] { order: 5; }

  @media ${WIDE_DESKTOP_MEDIA} {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    position: sticky;
    top: 24px;

    & > * {
      order: 0;
    }
  }
`;

const DirectoryColumn = styled.div`
  display: contents;

  & > [data-mobile-order="2"] { order: 2; }
  & > [data-mobile-order="3"] { order: 3; }
  & > [data-mobile-order="6"] { order: 6; }

  @media ${WIDE_DESKTOP_MEDIA} {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;

    & > * {
      order: 0;
    }
  }
`;

const CategoriesGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media ${TABLET_MEDIA} {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    gap: 16px;
    align-items: start;
  }
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
`;

const ProfileTrigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 2px;
  border: none;
  background: transparent;
  cursor: pointer;
  font: inherit;

  &:active {
    opacity: 0.7;
  }
`;

const MiniAvatar = styled.div`
  width: 28px;
  height: 28px;
  border-radius: var(--radius-full);
  overflow: hidden;
  flex-shrink: 0;
  background: var(--border-brand-subtle);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const TopUserName = styled.span`
  font-size: 20px;
  font-weight: 700;
  line-height: 28px;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const TopUtilityActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const TopUtilityButton = styled.button`
  border: none;
  background: transparent;
  padding: 6px 4px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-tertiary);
  cursor: pointer;

  &:active {
    opacity: 0.6;
  }
`;

const UtilityDivider = styled.span`
  width: 1px;
  height: 12px;
  background: var(--border-default);
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 44px;
  padding: 0 14px;
  box-sizing: border-box;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 14px;
`;

const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font: inherit;
  font-size: 15px;
  color: var(--text-primary);

  &::placeholder {
    color: var(--text-tertiary);
  }

  &::-webkit-search-cancel-button {
    -webkit-appearance: none;
  }
`;

const ClearInputButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
`;

const QuickChipRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 0;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const QuickChip = styled.button`
  position: relative;
  overflow: hidden;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
  white-space: nowrap;

  &:active {
    transform: scale(0.97);
  }
`;

const QuickChipIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
`;

const ServiceImageIcon = styled.img<{ $size: number; $monochrome?: boolean }>`
  width: ${({ $size }) => `${$size}px`};
  height: ${({ $size }) => `${$size}px`};
  object-fit: contain;
  flex-shrink: 0;
  ${({ $monochrome }) => ($monochrome ? "filter: brightness(0);" : "")}
`;

const SectionCard = styled.div`
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const SectionHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
`;

const SectionCardTitle = styled.h2`
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: var(--text-tertiary);
`;

const ClearTextButton = styled.button`
  border: none;
  background: transparent;
  padding: 2px 4px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
  cursor: pointer;

  &:active {
    opacity: 0.6;
  }
`;

const RecentGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
`;

const RecentTile = styled.button`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 2px;
  border: none;
  border-radius: 12px;
  background: transparent;
  font: inherit;
  cursor: pointer;

  &:active {
    opacity: 0.7;
  }
`;

const RecentIconBox = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
`;

const RecentLabel = styled.span`
  width: 100%;
  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
  color: var(--text-secondary);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ActivityRow = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
`;

const ActivityButton = styled.button`
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 2px;
  border: none;
  border-radius: 12px;
  background: transparent;
  font: inherit;
  cursor: pointer;

  &:active {
    opacity: 0.65;
  }
`;

const ActivityLabel = styled.span`
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  color: var(--text-secondary);
  white-space: nowrap;
`;

const SearchResultSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const EmptySearchCard = styled.div`
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
`;

const EmptySearchTitle = styled.p`
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: keep-all;
`;

const EmptySearchDescription = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-tertiary);
  word-break: keep-all;
`;

const UnifiedSearchButton = styled.button`
  position: relative;
  overflow: hidden;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  box-sizing: border-box;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-brand);
  cursor: pointer;

  &:active {
    opacity: 0.75;
  }
`;

const SupportSheetContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 16px 20px;
`;

const SupportSheetTitle = styled.h2`
  margin: 0 4px;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
`;
