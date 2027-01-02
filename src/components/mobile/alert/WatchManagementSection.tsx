import { useCallback, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Clock,
  RefreshCw,
  Smartphone,
  Trash2,
} from "lucide-react";
import {
  deleteCancelCampusWatch,
  getMyCampusWatchJobs,
  type CampusWatchJob,
} from "@/apis/agent";
import {
  cancelLocalWatchJobInApp,
  getLocalWatchJobsFromApp,
  isMobileAppEnvironment,
  type LocalWatchJob,
} from "@/apis/mobileAgentBridge";
import Box from "@/components/common/Box";
import CapsuleButton from "@/components/common/CapsuleButton";
import EmptyState from "@/components/common/EmptyState";
import Modal from "@/components/common/Modal";
import SearchFilterBar, {
  type FilterChipOption,
} from "@/components/common/SearchFilterBar";
import Skeleton from "@/components/common/Skeleton";
import { ROUTES } from "@/constants/routes";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { showToast } from "@/utils/toast";
import { mixpanelTrack } from "@/utils/mixpanel";
import DeadlineReminderSettingsCard from "@/components/mobile/reminders/DeadlineReminderSettingsCard";
import {
  buildUnifiedWatchJobs,
  type UnifiedWatchJob,
  type WatchFilterParam,
  type WatchFromParam,
} from "@/utils/watchJobs";

const FILTER_OPTIONS: ReadonlyArray<FilterChipOption<WatchFilterParam>> = [
  { key: "all", label: "전체" },
  { key: "library", label: "도서관" },
  { key: "assignment", label: "이러닝" },
];

export interface WatchManagementSectionProps {
  initialFilter?: WatchFilterParam;
  fromContext?: WatchFromParam | null;
  embedded?: boolean;
  onActiveCountChange?: (count: number) => void;
}

export default function WatchManagementSection({
  initialFilter = "all",
  fromContext = null,
  embedded = false,
  onActiveCountChange,
}: WatchManagementSectionProps) {
  const navigate = useNavigate();
  const isAppEnv = isMobileAppEnvironment();

  const [serverJobs, setServerJobs] = useState<CampusWatchJob[]>([]);
  const [localJobs, setLocalJobs] = useState<LocalWatchJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [targetJobToCancel, setTargetJobToCancel] =
    useState<UnifiedWatchJob | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] =
    useState<WatchFilterParam>(initialFilter);
  const [showAllPast, setShowAllPast] = useState(false);

  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  useEffect(() => {
    setFilterType(initialFilter);
  }, [initialFilter]);

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  const fetchAllJobs = useCallback(async () => {
    setIsLoading(true);
    try {
      const serverRes = await getMyCampusWatchJobs().catch(() => null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: any = serverRes?.data;
      const rawJobs = Array.isArray(rawData) ? rawData : rawData?.data;
      setServerJobs(
        Array.isArray(rawJobs) ? (rawJobs as CampusWatchJob[]) : [],
      );

      if (isMobileAppEnvironment()) {
        const localRes = await getLocalWatchJobsFromApp().catch(() => ({
          success: false,
          data: [],
        }));
        if (localRes.success && localRes.data) {
          setLocalJobs(localRes.data);
        }
      }
    } catch (e: unknown) {
      console.error("알림 목록 로드 실패:", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAllJobs();
  }, [fetchAllJobs]);

  const handleConfirmCancel = async () => {
    if (!targetJobToCancel) return;
    setIsCancelling(true);
    try {
      if (targetJobToCancel.source === "SERVER") {
        await deleteCancelCampusWatch(Number(targetJobToCancel.id));
        setServerJobs((prev) =>
          prev.filter((j) => j.id !== Number(targetJobToCancel.id)),
        );
      } else {
        await cancelLocalWatchJobInApp(String(targetJobToCancel.id));
        setLocalJobs((prev) =>
          prev.map((j) =>
            j.id === String(targetJobToCancel.id)
              ? { ...j, status: "CANCELLED" }
              : j,
          ),
        );
      }
      setTargetJobToCancel(null);
      mixpanelTrack.smartWatchEvent("감시 알림 취소 성공", {
        출처: targetJobToCancel.source === "SERVER" ? "서버" : "기기_로컬",
        유형: targetJobToCancel.domainName,
      });
      showToast("알림을 취소했어요.");
    } catch (e: unknown) {
      mixpanelTrack.smartWatchBridgeFailed("감시 알림 취소 실패", {
        bridgeAction:
          targetJobToCancel.source === "SERVER"
            ? "deleteCancelCampusWatch"
            : "cancelLocalWatchJob",
        stage: "브릿지_호출",
        errorMessage: e,
        isBridgeAvailable: isAppEnv,
      });
      console.error("알림 취소 실패:", e);
      showAlert("알림 취소 오류", "알림을 취소하지 못했어요.");
    } finally {
      setIsCancelling(false);
    }
  };

  const unifiedList = useMemo(
    () => buildUnifiedWatchJobs(serverJobs, localJobs),
    [serverJobs, localJobs],
  );

  const activeJobs = useMemo(
    () => unifiedList.filter((j) => j.status === "ACTIVE"),
    [unifiedList],
  );
  const pastJobs = useMemo(
    () => unifiedList.filter((j) => j.status !== "ACTIVE"),
    [unifiedList],
  );

  useEffect(() => {
    onActiveCountChange?.(activeJobs.length);
  }, [activeJobs.length, onActiveCountChange]);

  const filterPredicate = useCallback(
    (job: UnifiedWatchJob) => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchTarget = job.targetName.toLowerCase().includes(q);
        const matchDomain = job.domainName.toLowerCase().includes(q);
        if (!matchTarget && !matchDomain) return false;
      }
      if (filterType !== "all" && job.category !== filterType) {
        return false;
      }
      return true;
    },
    [searchQuery, filterType],
  );

  const filteredActiveJobs = useMemo(
    () => activeJobs.filter(filterPredicate),
    [activeJobs, filterPredicate],
  );
  const filteredPastJobs = useMemo(
    () => pastJobs.filter(filterPredicate),
    [pastJobs, filterPredicate],
  );

  const visiblePastJobs = showAllPast
    ? filteredPastJobs
    : filteredPastJobs.slice(0, 5);

  const showShortcutHub = embedded
    ? activeJobs.length === 0 && !isLoading
    : !fromContext || activeJobs.length === 0;
  const hasAnyJobs = activeJobs.length + pastJobs.length > 0;

  return (
    <SectionWrapper>
      {isAppEnv && <DeadlineReminderSettingsCard />}

      {showShortcutHub && (
        <HubSection as="section" aria-label="연관 서비스 바로가기">
          <HubCard
            type="button"
            onClick={() => navigate(ROUTES.SERVICES.LIBRARY)}
          >
            <HubContent>
              <HubTitle>학산도서관</HubTitle>
              <HubDesc>열람실 좌석 확인 및 빈자리 알림 신청</HubDesc>
            </HubContent>
            <ChevronRight
              size={18}
              color="var(--text-tertiary)"
              aria-hidden="true"
            />
          </HubCard>

          <HubCard type="button" onClick={() => navigate(ROUTES.SERVICES.LMS)}>
            <HubContent>
              <HubTitle>이러닝 (LMS)</HubTitle>
              <HubDesc>수강 강좌 및 과제 마감 일정 확인</HubDesc>
            </HubContent>
            <ChevronRight
              size={18}
              color="var(--text-tertiary)"
              aria-hidden="true"
            />
          </HubCard>
        </HubSection>
      )}

      {hasAnyJobs && (
        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="열람실이나 과목명으로 검색"
          searchAriaLabel="알림 검색"
          filterOptions={FILTER_OPTIONS}
          activeFilter={filterType}
          onFilterChange={setFilterType}
          filterAriaLabel="알림 분류"
        />
      )}

      <section aria-label="진행 중인 알림">
        <SectionHeader>
          <SectionTitle>
            진행 중인 알림{" "}
            <CountText>{filteredActiveJobs.length}</CountText>
          </SectionTitle>
          <RefreshButton
            type="button"
            onClick={() => void fetchAllJobs()}
            disabled={isLoading}
          >
            <RefreshCw
              size={14}
              className={isLoading ? "spin" : ""}
              aria-hidden="true"
            />
            <span>새로고침</span>
          </RefreshButton>
        </SectionHeader>

        {isLoading ? (
          <JobList>
            {[1, 2].map((i) => (
              <Box key={i} style={{ padding: "16px" }}>
                <CardTop>
                  <Skeleton
                    width="96px"
                    height="22px"
                    style={{ borderRadius: "6px" }}
                  />
                  <Skeleton width="72px" height="16px" />
                </CardTop>
                <Skeleton
                  width="180px"
                  height="18px"
                  style={{ margin: "10px 0 6px" }}
                />
                <Skeleton width="220px" height="14px" />
              </Box>
            ))}
          </JobList>
        ) : !isAppEnv && activeJobs.length === 0 ? (
          <EmptyStateCard>
            <EmptyStateContent>
              <Smartphone
                size={28}
                color="var(--interactive-primary)"
                aria-hidden="true"
              />
              <EmptyStateTitle>
                기기 알림은 INTIP 앱에서 이용할 수 있어요
              </EmptyStateTitle>
              <EmptyStateDescription>
                특정 좌석 빈자리, 스터디룸 취소표, 과제 마감 알림은 INTIP
                모바일 앱에서 등록하고 확인할 수 있어요.
              </EmptyStateDescription>
              <CapsuleButton
                variant="brand"
                style={{ marginTop: "8px", padding: "8px 20px" }}
                onClick={() => openIntipAppOrStore("smart-watch")}
              >
                앱에서 열기
              </CapsuleButton>
            </EmptyStateContent>
          </EmptyStateCard>
        ) : activeJobs.length === 0 ? (
          <EmptyStateCard>
            <EmptyState padding="24px 0">
              진행 중인 알림이 없어요. 도서관이나 이러닝에서 알림을 켜보세요.
            </EmptyState>
          </EmptyStateCard>
        ) : filteredActiveJobs.length === 0 ? (
          <EmptyStateCard>
            <EmptyState padding="24px 0">
              검색 조건과 일치하는 알림이 없어요.
            </EmptyState>
          </EmptyStateCard>
        ) : (
          <JobList>
            {filteredActiveJobs.map((job) => (
              <Box
                key={`${job.source}_${job.id}`}
                style={{
                  padding: "16px",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              >
                <CardTop>
                  <DomainBadge>{job.domainName}</DomainBadge>
                  {job.remainingMinutes !== undefined && (
                    <RemainingTimeBadge>
                      <Clock size={12} aria-hidden="true" />
                      <span>약 {job.remainingMinutes}분 남음</span>
                    </RemainingTimeBadge>
                  )}
                </CardTop>
                <TargetName>{job.targetName}</TargetName>
                <ConditionDesc>{job.conditionDesc}</ConditionDesc>
                <CardFooter>
                  {job.targetRoute ? (
                    <MoveButton
                      type="button"
                      onClick={() => navigate(job.targetRoute!)}
                    >
                      <span>바로가기</span>
                      <ChevronRight size={14} aria-hidden="true" />
                    </MoveButton>
                  ) : (
                    <span />
                  )}
                  <CancelButton
                    type="button"
                    onClick={() => setTargetJobToCancel(job)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>알림 취소</span>
                  </CancelButton>
                </CardFooter>
              </Box>
            ))}
          </JobList>
        )}
      </section>

      {!isAppEnv && activeJobs.length > 0 && (
        <WebNoticeBanner>
          <WebNoticeText>
            특정 좌석·스터디룸·과제 마감 알림은 INTIP 모바일 앱에서 함께
            관리할 수 있어요.
          </WebNoticeText>
          <WebNoticeAction
            type="button"
            onClick={() => openIntipAppOrStore("smart-watch")}
          >
            앱 열기
          </WebNoticeAction>
        </WebNoticeBanner>
      )}

      {filteredPastJobs.length > 0 && (
        <PastSection as="section" aria-label="최근 완료된 알림">
          <SectionHeader>
            <SectionTitle>
              최근 완료된 알림 <CountText>{filteredPastJobs.length}</CountText>
            </SectionTitle>
          </SectionHeader>
          <JobList>
            {visiblePastJobs.map((job) => {
              const dateObj = new Date(job.createdAt);
              return (
                <PastJobCard key={`${job.source}_${job.id}`}>
                  <PastJobInfo>
                    <PastJobTitle>{job.targetName}</PastJobTitle>
                    <PastJobTime>
                      {dateObj.toLocaleDateString()}{" "}
                      {dateObj.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </PastJobTime>
                  </PastJobInfo>
                  <StatusTag $status={job.status}>
                    {job.status === "NOTIFIED"
                      ? "알림 완료"
                      : job.status === "EXPIRED"
                        ? "시간 만료"
                        : "취소됨"}
                  </StatusTag>
                </PastJobCard>
              );
            })}
          </JobList>
          {filteredPastJobs.length > 5 && (
            <MoreButton
              type="button"
              onClick={() => setShowAllPast((prev) => !prev)}
            >
              {showAllPast
                ? "접기"
                : `더보기 (${filteredPastJobs.length - 5}건)`}
            </MoreButton>
          )}
        </PastSection>
      )}

      <Modal
        isOpen={Boolean(targetJobToCancel)}
        onClose={() => setTargetJobToCancel(null)}
        title="알림 취소"
        description={`'${targetJobToCancel?.targetName}' 알림을 취소할까요?`}
        primaryButton={{
          text: "알림 취소",
          variant: "danger",
          loading: isCancelling,
          onClick: handleConfirmCancel,
        }}
        secondaryButton={{
          text: "닫기",
          variant: "secondary",
          onClick: () => setTargetJobToCancel(null),
        }}
      />

      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        description={alertModal.description}
        primaryButton={{
          text: "확인",
          variant: "brand",
          onClick: () => setAlertModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />

      <FootnoteText>
        기기 백그라운드 알림은 휴대폰 배터리 절전 설정에 따라 지연될 수 있어요.
      </FootnoteText>
    </SectionWrapper>
  );
}

const SectionWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  width: 100%;
  box-sizing: border-box;
`;

const HubSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
`;

const HubCard = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  padding: 14px 16px;
  width: 100%;
  box-sizing: border-box;
  text-align: left;
  cursor: pointer;
  transition: transform 0.12s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.12s ease;

  &:active {
    transform: scale(0.985);
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const HubContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const HubTitle = styled.div`
  ${typography.heading3}
  color: var(--text-primary);
`;

const HubDesc = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--space-3);
  width: 100%;
  box-sizing: border-box;
`;

const SectionTitle = styled.h2`
  ${typography.title4}
  color: var(--text-primary);
  margin: 0;
`;

const CountText = styled.span`
  font-variant-numeric: tabular-nums;
  color: var(--text-brand);
  margin-left: 4px;
`;

const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 8px;
  background: none;
  border: none;
  border-radius: var(--radius-sm);
  ${typography.label3}
  color: var(--text-tertiary);
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
  }
`;

const EmptyStateCard = styled(Box)`
  padding: 28px 16px;
  width: 100%;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-sizing: border-box;
`;

const EmptyStateContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  width: 100%;
  gap: var(--space-2);
`;

const EmptyStateTitle = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
  margin-top: var(--space-1);
`;

const EmptyStateDescription = styled.div`
  ${typography.body2}
  color: var(--text-tertiary);
  max-width: 320px;
  line-height: 1.5;
  margin: 0 auto;
`;

const JobList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 16px;
  }
`;

const CardTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  width: 100%;
  box-sizing: border-box;
`;

const DomainBadge = styled.span`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 3px 8px;
  border-radius: 6px;
`;

const RemainingTimeBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  ${typography.caption1}
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-warn);
`;

const TargetName = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
  width: 100%;
  word-break: break-word;
`;

const ConditionDesc = styled.div`
  ${typography.body2}
  color: var(--text-secondary);
  margin-top: 4px;
  width: 100%;
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border-default);
  width: 100%;
  box-sizing: border-box;
`;

const MoveButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 0 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-sm);
  ${typography.label3}
  color: var(--text-secondary);
  cursor: pointer;

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const CancelButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 0 12px;
  ${typography.label3}
  color: var(--text-error);
  background: var(--bg-error);
  border: none;
  border-radius: var(--radius-sm);
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.8;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const WebNoticeBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
`;

const WebNoticeText = styled.span`
  ${typography.caption1}
  color: var(--text-secondary);
  line-height: 1.45;
`;

const WebNoticeAction = styled.button`
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;
`;

const PastSection = styled.div`
  margin-top: var(--space-2);
`;

const PastJobCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg-muted);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  width: 100%;
  box-sizing: border-box;
`;

const PastJobInfo = styled.div`
  min-width: 0;
  flex: 1;
`;

const PastJobTitle = styled.div`
  ${typography.heading3}
  color: var(--text-secondary);
  word-break: break-word;
`;

const PastJobTime = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  margin-top: 2px;
  font-variant-numeric: tabular-nums;
`;

const StatusTag = styled.span<{ $status: string }>`
  flex-shrink: 0;
  ${typography.caption1}
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  background: ${({ $status }) =>
    $status === "NOTIFIED" ? "var(--bg-success)" : "var(--bg-base)"};
  color: ${({ $status }) =>
    $status === "NOTIFIED" ? "var(--text-success)" : "var(--text-tertiary)"};
  border: 1px solid
    ${({ $status }) =>
      $status === "NOTIFIED"
        ? "var(--border-success)"
        : "var(--border-default)"};
`;

const MoreButton = styled.button`
  width: 100%;
  min-height: 44px;
  margin-top: 10px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--bg-base);
  color: var(--text-secondary);
  ${typography.label2}
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const FootnoteText = styled.p`
  margin: var(--space-2) 0 0;
  ${typography.caption1}
  color: var(--text-tertiary);
  text-align: center;
`;
