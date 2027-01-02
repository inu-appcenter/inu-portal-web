import { useCallback, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useInView } from "react-intersection-observer";
import { getMyCampusWatchJobs, type CampusWatchJob } from "@/apis/agent";
import { getAlerts, readNotification } from "@/apis/members";
import {
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  type LocalWatchJob,
} from "@/apis/mobileAgentBridge";
import Box from "@/components/common/Box";
import CapsuleButton from "@/components/common/CapsuleButton";
import EmptyState from "@/components/common/EmptyState";
import SegmentedTabs, {
  type SegmentedTabOption,
} from "@/components/common/SegmentedTabs";
import MoreFeaturesBox from "@/components/desktop/common/MoreFeaturesBox";
import WatchManagementSection from "@/components/mobile/alert/WatchManagementSection";
import PostItem from "@/components/mobile/notice/PostItem";
import { ROUTES } from "@/constants/routes";
import { MenuItemType, useHeader } from "@/context/HeaderContext";
import { UNREAD_NOTIFICATION_QUERY_KEY } from "@/hooks/useUnreadNotification";
import notificationCategory from "@/resources/strings/notificationCategory";
import useUserStore from "@/stores/useUserStore";
import {
  MOBILE_PAGE_GUTTER,
  SUB_READING_MAX_WIDTH,
  TABLET_MEDIA,
} from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { typography } from "@/styles/typography";
import type { Notification } from "@/types/members";
import { formatTimeAgo } from "@/utils/date";
import { mixpanelTrack } from "@/utils/mixpanel";
import { resolveNotificationTarget } from "@/utils/notificationTarget";
import {
  buildUnifiedWatchJobs,
  type WatchFilterParam,
  type WatchFromParam,
} from "@/utils/watchJobs";

type AlertTabKey = "inbox" | "watch";

function parseTabParam(raw: string | null): AlertTabKey {
  return raw === "watch" ? "watch" : "inbox";
}

function parseFilterParam(raw: string | null): WatchFilterParam {
  if (raw === "library" || raw === "assignment") return raw;
  return "all";
}

function parseFromParam(raw: string | null): WatchFromParam | null {
  if (raw === "library" || raw === "lms") return raw;
  return null;
}

function getStoredAccessToken() {
  const storedTokenInfo = localStorage.getItem("tokenInfo");

  if (!storedTokenInfo) {
    return "";
  }

  try {
    const parsedTokenInfo = JSON.parse(storedTokenInfo) as {
      accessToken?: string;
    };

    return parsedTokenInfo.accessToken ?? "";
  } catch (error) {
    console.error("Failed to parse stored tokenInfo", error);
    return "";
  }
}

export default function MobileAlertPage() {
  const { tokenInfo } = useUserStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { ref, inView } = useInView();

  const activeTab = parseTabParam(searchParams.get("tab"));
  const initialFilter = parseFilterParam(searchParams.get("filter"));
  const fromContext = parseFromParam(searchParams.get("from"));

  const [watchCountOverride, setWatchCountOverride] = useState<number | null>(
    null,
  );

  const isLoggedIn =
    Boolean(tokenInfo.accessToken) || Boolean(getStoredAccessToken());

  const handleTabChange = useCallback(
    (nextTab: AlertTabKey) => {
      const next = new URLSearchParams(searchParams);
      if (nextTab === "inbox") {
        next.delete("tab");
        next.delete("filter");
        next.delete("from");
      } else {
        next.set("tab", "watch");
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const { data: preloadedWatchCount = 0 } = useQuery({
    queryKey: ["alertWatchCount"],
    queryFn: async () => {
      const serverRes = await getMyCampusWatchJobs().catch(() => null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: any = serverRes?.data;
      const rawJobs = Array.isArray(rawData) ? rawData : rawData?.data;
      const serverJobs: CampusWatchJob[] = Array.isArray(rawJobs)
        ? (rawJobs as CampusWatchJob[])
        : [];

      let localJobs: LocalWatchJob[] = [];
      if (isMobileAppEnvironment()) {
        const localRes = await getLocalWatchJobsFromApp().catch(() => ({
          success: false,
          data: [],
        }));
        if (localRes.success && Array.isArray(localRes.data)) {
          localJobs = localRes.data;
        }
      }

      return buildUnifiedWatchJobs(serverJobs, localJobs).filter(
        (j) => j.status === "ACTIVE",
      ).length;
    },
    enabled: isLoggedIn,
  });

  const activeWatchCount = watchCountOverride ?? preloadedWatchCount;

  const handleAlertClick = async (alert: Notification) => {
    const notificationId = alert.fcmMessageId || alert.memberFcmMessageId;
    if (notificationId) {
      mixpanelTrack.notificationClicked({
        notification_id: String(notificationId),
        notification_type: alert.type,
        source: "inbox",
        target_screen: alert.path || alert.type,
        target_id: alert.targetId,
        clicked_at: new Date().toISOString(),
      });
    }

    // 조회수 기반 자동 읽음과 무관하게 클릭 이력을 서버에 기록
    if (alert.memberFcmMessageId) {
      const wasUnread = !alert.isRead;
      try {
        await readNotification(alert.memberFcmMessageId);
        if (wasUnread) {
          void queryClient.invalidateQueries({
            queryKey: UNREAD_NOTIFICATION_QUERY_KEY,
          });
          void queryClient.invalidateQueries({ queryKey: ["alerts"] });
        }
      } catch (e) {
        console.error("Failed to mark notification as read", e);
      }
    }

    if (alert.type === "DEPARTMENT") {
      navigate(ROUTES.BOARD.DEPT_NOTICE);
      return;
    }

    const target = resolveNotificationTarget(alert.path);

    if (target?.kind === "internal") {
      navigate(target.path);
      return;
    }

    if (target?.kind === "external") {
      window.open(target.url, "_blank", "noopener,noreferrer");
      return;
    }

    if (alert.type === "SCHOOL_NOTICE") {
      navigate(ROUTES.BOARD.NOTICE);
    } else if (alert.type === "CHAT") {
      if (alert.targetId) {
        navigate(`${ROUTES.CHAT.ROOT}/${alert.targetId}`);
      } else {
        navigate(ROUTES.CHAT.LIST);
      }
    } else if (alert.type === "FRIEND") {
      navigate(ROUTES.FRIEND.LIST);
    } else if (
      alert.type === "DAILY_BRIEF_TIMETABLE" ||
      alert.type === "DAILY_BRIEF_SCHEDULE" ||
      alert.type === "DAILY_BRIEF" ||
      alert.type === "AGENT_REMINDER" ||
      alert.type === "AI_REMINDER"
    ) {
      navigate(ROUTES.DAILY_BRIEF.ROOT);
    }
  };

  const menuItems = useMemo<MenuItemType[]>(
    () => [
      {
        label: "알림 설정",
        onClick: () => {
          mixpanelTrack.notificationSettingsOpened("Alert Page Menu");
          navigate(ROUTES.MYPAGE.NOTIFICATION);
        },
      },
    ],
    [navigate],
  );

  useHeader({
    title: "알림",
    hasback: true,
    menuItems,
  });

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["alerts"],
    queryFn: ({ pageParam = 1 }) => getAlerts(pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      const totalPages = lastPage.data.pages;
      const currentPage = allPages.length;

      return currentPage < totalPages ? currentPage + 1 : undefined;
    },
    enabled: isLoggedIn && activeTab === "inbox",
  });

  useEffect(() => {
    if (
      activeTab === "inbox" &&
      inView &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      void fetchNextPage();
    }
  }, [activeTab, inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const alerts = useMemo(() => {
    const flattened = data?.pages.flatMap((page) => page.data.contents) || [];

    const seen = new Set<string>();
    return flattened.filter((alert) => {
      const dedupeKey =
        alert.memberFcmMessageId != null
          ? `m:${alert.memberFcmMessageId}`
          : alert.fcmMessageId != null
            ? `f:${alert.fcmMessageId}`
            : null;

      if (dedupeKey === null) {
        return true;
      }
      if (seen.has(dedupeKey)) {
        return false;
      }
      seen.add(dedupeKey);
      return true;
    });
  }, [data]);

  const tabOptions: ReadonlyArray<SegmentedTabOption<AlertTabKey>> = useMemo(
    () => [
      { key: "inbox", label: "받은 알림" },
      { key: "watch", label: "빈자리·마감", count: activeWatchCount },
    ],
    [activeWatchCount],
  );

  if (!isLoggedIn) {
    const redirectPath = `${location.pathname}${location.search}${location.hash}`;
    return (
      <MobileAlertPageWrapper as="main">
        <LoginGateCard>
          <LoginGateTitle>로그인하면 알림을 볼 수 있어요</LoginGateTitle>
          <LoginGateDesc>
            받은 알림 내역과 도서관·이러닝 맞춤 알림은 로그인 후 이용할 수
            있어요.
          </LoginGateDesc>
          <CapsuleButton
            variant="brand"
            onClick={() =>
              navigate(
                `${ROUTES.LOGIN}?redirect=${encodeURIComponent(redirectPath)}`,
              )
            }
          >
            로그인하기
          </CapsuleButton>
        </LoginGateCard>
      </MobileAlertPageWrapper>
    );
  }

  return (
    <MobileAlertPageWrapper as="main">
      <SegmentedTabs
        options={tabOptions}
        value={activeTab}
        onChange={handleTabChange}
        ariaLabel="알림 메뉴"
      />

      {activeTab === "watch" ? (
        <WatchManagementSection
          initialFilter={initialFilter}
          fromContext={fromContext}
          embedded={true}
          onActiveCountChange={setWatchCountOverride}
        />
      ) : (
        <>
          <TipsListContainerWrapper>
            {isLoading && alerts.length === 0 ? (
              <TipsCardWrapper>
                {Array.from({ length: 8 }).map((_, index) => (
                  <Box key={`alert-init-skeleton-${index}`}>
                    <PostItem isLoading />
                  </Box>
                ))}
              </TipsCardWrapper>
            ) : isError ? (
              <StateCard>
                <StateMessage>알림 목록을 불러오지 못했어요.</StateMessage>
                <RetryButton type="button" onClick={() => void refetch()}>
                  다시 시도
                </RetryButton>
              </StateCard>
            ) : alerts.length === 0 ? (
              <StateCard>
                <EmptyState padding="24px 0">받은 알림이 없어요.</EmptyState>
              </StateCard>
            ) : (
              <TipsCardWrapper>
                {alerts.map((alert: Notification, index: number) => (
                  <AlertItemBox
                    key={`${alert.memberFcmMessageId || alert.fcmMessageId || index}`}
                    $isRead={Boolean(alert.isRead)}
                    onClick={() => void handleAlertClick(alert)}
                  >
                    <Box>
                      <PostItem
                        category={
                          notificationCategory[alert.type] || alert.type
                        }
                        title={alert.title}
                        content={alert.body}
                        date={formatTimeAgo(alert.createDate)}
                        isEllipsis={false}
                      />
                    </Box>
                  </AlertItemBox>
                ))}
              </TipsCardWrapper>
            )}
          </TipsListContainerWrapper>

          <div ref={ref} style={{ height: "20px" }}>
            {isFetchingNextPage && (
              <TipsCardWrapper>
                <Box>
                  <PostItem isLoading />
                </Box>
              </TipsCardWrapper>
            )}
          </div>

          {!hasNextPage && alerts.length > 0 && (
            <EndMessage>마지막 알림이에요.</EndMessage>
          )}

          <MoreFeaturesBox
            title="푸시 알림이 오지 않나요?"
            content="휴대폰 설정에서 INTIP 앱의 알림 권한이 허용되어 있는지 확인해 주세요."
          />
        </>
      )}
    </MobileAlertPageWrapper>
  );
}

const MobileAlertPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  max-width: 600px;
  min-height: 100dvh;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${TABLET_MEDIA} {
    max-width: ${SUB_READING_MAX_WIDTH};
    padding: 24px 0 ${PAGE_BOTTOM_SAFE_PADDING};
  }
`;

const LoginGateCard = styled(Box)`
  padding: 28px 20px;
  align-items: flex-start;
  gap: 10px;
`;

const LoginGateTitle = styled.h2`
  margin: 0;
  ${typography.title3}
  color: var(--text-primary);
`;

const LoginGateDesc = styled.p`
  margin: 0 0 6px;
  ${typography.body2}
  color: var(--text-secondary);
`;

const TipsListContainerWrapper = styled.div`
  width: 100%;
  box-sizing: border-box;
`;

const TipsCardWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const StateCard = styled(Box)`
  padding: 28px 16px;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 12px;
`;

const StateMessage = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-secondary);
`;

const RetryButton = styled.button`
  min-height: 40px;
  padding: 0 18px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  ${typography.label2}
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const EndMessage = styled.p`
  text-align: center;
  padding: 12px 0;
  margin: 0;
  color: var(--text-tertiary);
  ${typography.body2}
`;

const AlertItemBox = styled.div<{ $isRead?: boolean }>`
  width: 100%;
  opacity: ${({ $isRead }) => ($isRead ? 0.55 : 1)};
  transition: opacity 0.2s ease;
`;
