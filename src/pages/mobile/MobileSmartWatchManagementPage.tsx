import { useEffect, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import { getMyCampusWatchJobs, deleteCancelCampusWatch, CampusWatchJob } from "@/apis/agent";
import {
  getLocalWatchJobsFromApp,
  cancelLocalWatchJobInApp,
  LocalWatchJob,
  checkPortalAccountLinked,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import Skeleton from "@/components/common/Skeleton";
import Modal from "@/components/common/Modal";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { openPortalAccountSheet } from "@/utils/portalAccountSheet";
import useUserStore from "@/stores/useUserStore";
import PortalLookupIllustration from "@/components/mobile/onboarding/PortalLookupIllustration";
import { typography } from "@/styles/typography";
import {
  Page,
  Section,
  SectionHead,
  SearchBar,
  FilterChips,
  Card,
  CardList,
  Tag,
  PillButton,
  EmptyView,
  EmptyLine,
} from "@/components/mobile/campus/CampusUI";
import { MenuGroup, MenuItem } from "@/components/mobile/mypage/MenuGroup";

export interface UnifiedWatchJob {
  source: "SERVER" | "LOCAL";
  id: string | number;
  domainName: string;
  targetName: string;
  conditionDesc: string;
  status: "ACTIVE" | "NOTIFIED" | "EXPIRED" | "CANCELLED";
  remainingMinutes?: number;
  createdAt: string | number;
}

type WatchFilter = "all" | "library" | "assignment";

const FILTER_OPTIONS: { value: WatchFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "library", label: "도서관" },
  { value: "assignment", label: "과제" },
];

/** 남은 시간: "n시간 m분 남음" / "m분 남음" */
function formatRemainingTime(minutes?: number): string | null {
  if (minutes === undefined || minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}시간 ${mins}분 남음`;
  if (hours > 0) return `${hours}시간 남음`;
  return `${mins}분 남음`;
}

/** 지난 알림 시각: "11월 30일 13:29" */
function formatPastTime(createdAt: string | number): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${hours}:${mins}`;
}

/** 알림 조건 문구 (해요체) */
function conditionText(type?: LocalWatchJob["type"], domain?: string): string {
  switch (type) {
    case "STUDY_ROOM_SNIPER":
      return "취소표가 나오면 알려드려요.";
    case "SPECIFIC_SEAT_SNIPER":
      return "좌석이 비면 알려드려요.";
    case "ROOM_ANY_SEAT":
      return "빈자리가 나면 알려드려요.";
    case "SEAT_EXPIRATION":
      return "이용 종료 20분 전에 알려드려요.";
    case "ASSIGNMENT_REMINDER":
      return "마감 전에 알려드려요.";
    default:
      break;
  }
  if (
    domain &&
    (domain.includes("LIBRARY") ||
      domain.includes("도서관") ||
      domain.includes("열람실") ||
      domain.includes("좌석"))
  ) {
    return "빈자리가 나면 알려드려요.";
  }
  return "조건이 맞으면 알려드려요.";
}

export default function MobileSmartWatchManagementPage() {
  const [serverJobs, setServerJobs] = useState<CampusWatchJob[]>([]);
  const [localJobs, setLocalJobs] = useState<LocalWatchJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // null: 아직 확인 전
  const [isLinked, setIsLinked] = useState<boolean | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [targetJobToCancel, setTargetJobToCancel] = useState<UnifiedWatchJob | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  // 검색 및 필터 상태
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterType, setFilterType] = useState<WatchFilter>("all");

  // 오류 안내 모달 상태
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  const navigate = useNavigate();
  const inApp = isMobileAppEnvironment();

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  useHeader({
    title: "내 알림",
    subHeader: null,
    hasback: true,
  });

  const fetchAllJobs = async () => {
    setIsLoading(true);
    try {
      const isApp = isMobileAppEnvironment();
      let failed = false;
      const [serverRes, linked] = await Promise.all([
        getMyCampusWatchJobs().catch(() => {
          // 로그인 전에는 서버 알림이 없는 게 정상이라 오류로 보지 않는다.
          if (useUserStore.getState().tokenInfo.accessToken) failed = true;
          return null;
        }),
        isApp ? checkPortalAccountLinked().catch(() => false) : false,
      ]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawData: any = serverRes?.data;
      const rawJobs = Array.isArray(rawData) ? rawData : rawData?.data;
      setServerJobs(Array.isArray(rawJobs) ? (rawJobs as CampusWatchJob[]) : []);

      if (isApp) {
        const localRes = await getLocalWatchJobsFromApp().catch(() => ({ success: false, data: [] }));
        if (localRes.success && localRes.data) {
          setLocalJobs(localRes.data);
        } else if (!localRes.success) {
          failed = true;
        }
      }
      setIsLinked(linked);
      setLoadFailed(failed);
    } catch (e: unknown) {
      setLoadFailed(true);
      console.error("알림 목록 로드 실패:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchAllJobs();
  }, []);

  const handleConfirmCancel = async () => {
    if (!targetJobToCancel) return;
    setIsCancelling(true);
    try {
      if (targetJobToCancel.source === "SERVER") {
        await deleteCancelCampusWatch(Number(targetJobToCancel.id));
        setServerJobs((prev) => prev.filter((j) => j.id !== Number(targetJobToCancel.id)));
      } else {
        await cancelLocalWatchJobInApp(String(targetJobToCancel.id));
        setLocalJobs((prev) =>
          prev.map((j) => (j.id === String(targetJobToCancel.id) ? { ...j, status: "CANCELLED" } : j))
        );
      }
      setTargetJobToCancel(null);
    } catch (e: unknown) {
      console.error("알림 취소 실패:", e);
      showAlert("알림 취소 실패", "알림을 취소하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setIsCancelling(false);
    }
  };

  const unifiedList: UnifiedWatchJob[] = [
    ...(Array.isArray(serverJobs) ? serverJobs : []).map((s): UnifiedWatchJob => ({
      source: "SERVER",
      id: s.id,
      domainName: s.domainDescription || "도서관 열람실",
      targetName: s.targetName,
      conditionDesc: conditionText(undefined, s.domain),
      status: s.status,
      remainingMinutes: s.remainingMinutes,
      createdAt: s.createdAt,
    })),
    ...(Array.isArray(localJobs) ? localJobs : []).map((l): UnifiedWatchJob => {
      const now = Date.now();
      const remainMs = Math.max(0, l.expiresAt - now);
      const remainMin = Math.ceil(remainMs / (60 * 1000));

      let domainName = "기기 알림";
      if (l.type === "STUDY_ROOM_SNIPER") {
        domainName = "스터디룸 취소표";
      } else if (l.type === "SPECIFIC_SEAT_SNIPER") {
        domainName = "열람실 특정 좌석";
      } else if (l.type === "ROOM_ANY_SEAT") {
        domainName = "열람실 빈자리";
      } else if (l.type === "SEAT_EXPIRATION") {
        domainName = "좌석 만료 리마인더";
      } else if (l.type === "ASSIGNMENT_REMINDER") {
        domainName = "과제 마감 알림";
      }

      return {
        source: "LOCAL",
        id: l.id,
        domainName,
        targetName: l.title || l.targetName,
        conditionDesc: conditionText(l.type),
        status: l.status,
        remainingMinutes: remainMin,
        createdAt: l.createdAt,
      };
    }),
  ];

  const activeJobs = unifiedList.filter((j) => j.status === "ACTIVE");
  const pastJobs = unifiedList.filter((j) => j.status !== "ACTIVE");

  const filterPredicate = (job: UnifiedWatchJob) => {
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchTarget = job.targetName.toLowerCase().includes(q);
      const matchDomain = job.domainName.toLowerCase().includes(q);
      if (!matchTarget && !matchDomain) return false;
    }
    if (filterType === "library") {
      const isLib = job.domainName.includes("열람실") || job.domainName.includes("스터디룸") || job.domainName.includes("좌석");
      if (!isLib) return false;
    } else if (filterType === "assignment") {
      if (!job.domainName.includes("과제")) return false;
    }
    return true;
  };

  const filteredActiveJobs = activeJobs.filter(filterPredicate);
  const filteredPastJobs = pastJobs.filter(filterPredicate);

  const handleRegister = async () => {
    if (await openPortalAccountSheet()) await fetchAllJobs();
  };

  if (!isLoading && unifiedList.length === 0) {
    // 목록을 못 불러왔거나 아직 쓸 수 없는 상태에서는 설명 하나와 버튼 하나만 둔다.
    if (loadFailed) {
      return (
        <Page>
          <EmptyView
            fill
            icon="circle-warning"
            title="알림을 불러오지 못했어요"
            description="잠시 후 다시 시도해주세요."
            action={{ label: "다시 시도", onClick: () => void fetchAllJobs() }}
          />
        </Page>
      );
    }
    if (!inApp || !isLinked) {
      return (
        <Page>
          <EmptyView
            fill
            visual={<PortalLookupIllustration />}
            title="빈자리와 마감을 알려드려요"
            description={
              inApp
                ? "포털 계정을 등록하면 도서관 빈자리와\n과제 마감 알림을 받을 수 있어요."
                : "INTIP 앱에서 이용할 수 있어요."
            }
            action={
              inApp
                ? { label: "포털 계정 등록하기", onClick: () => void handleRegister() }
                : { label: "앱에서 열기", onClick: () => openIntipAppOrStore("smart-watch") }
            }
          />
        </Page>
      );
    }
  }

  return (
    <Page>
      <Section aria-label="진행 중인 알림">
        {!isLoading && activeJobs.length === 0 ? (
          <EmptyView
            icon="bell"
            title="진행 중인 알림이 없어요"
            description={"도서관 빈자리나 과제 마감 알림을 등록하면\n여기에서 모아볼 수 있어요."}
          />
        ) : (
          <>
            <SectionHead
              title="진행 중인 알림"
              count={activeJobs.length}
              onRefresh={activeJobs.length > 0 ? () => void fetchAllJobs() : undefined}
              refreshing={isLoading}
            />
            {loadFailed && !isLoading && (
              <EmptyLine>일부 알림을 불러오지 못했어요.</EmptyLine>
            )}
            {activeJobs.length > 0 && (
              <>
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="좌석, 과제 이름으로 검색"
                  ariaLabel="알림 검색"
                />
                <FilterChips
                  options={FILTER_OPTIONS}
                  value={filterType}
                  onChange={setFilterType}
                  ariaLabel="알림 필터"
                />
              </>
            )}
            {isLoading && activeJobs.length === 0 ? (
              <CardList>
                {[0, 1].map((i) => (
                  <Card key={i}>
                    <CardTop>
                      <Skeleton width="90px" height="24px" style={{ borderRadius: "var(--radius-full)" }} />
                      <Skeleton width="70px" height="16px" />
                    </CardTop>
                    <Skeleton width="60%" height="20px" style={{ marginTop: "var(--space-2)" }} />
                    <Skeleton width="85%" height="14px" style={{ marginTop: "var(--space-1)" }} />
                    <Skeleton
                      width="100%"
                      height="44px"
                      style={{ marginTop: "var(--space-4)", borderRadius: "var(--radius-full)" }}
                    />
                  </Card>
                ))}
              </CardList>
            ) : filteredActiveJobs.length === 0 ? (
              <EmptyLine>검색 결과가 없어요.</EmptyLine>
            ) : (
              <CardList>
                {filteredActiveJobs.map((job) => {
                  const remaining = formatRemainingTime(job.remainingMinutes);
                  return (
                    <Card key={`${job.source}_${job.id}`}>
                      <CardTop>
                        <DomainTag $tone="brand">{job.domainName}</DomainTag>
                        {remaining && <RemainingText>{remaining}</RemainingText>}
                      </CardTop>
                      <JobTitle>{job.targetName}</JobTitle>
                      <JobCondition>{job.conditionDesc}</JobCondition>
                      <CancelArea>
                        <PillButton tone="secondary" full onClick={() => setTargetJobToCancel(job)}>
                          알림 취소
                        </PillButton>
                      </CancelArea>
                    </Card>
                  );
                })}
              </CardList>
            )}
          </>
        )}
      </Section>

      {inApp && isLinked && (
        <Section aria-label="알림 등록하러 가기">
          <SectionHead title="알림 등록하러 가기" />
          <MenuGroup>
            <MenuItem
              icon="book"
              title="학산도서관"
              info="좌석 · 스터디룸"
              onClick={() => navigate(ROUTES.SERVICES.LIBRARY)}
            />
            <MenuItem
              icon="scholarship"
              title="이러닝"
              info="과제 · 강의"
              onClick={() => navigate(ROUTES.SERVICES.LMS)}
            />
          </MenuGroup>
        </Section>
      )}

      {filteredPastJobs.length > 0 && (
        <Section aria-label="지난 알림">
          <SectionHead title="지난 알림" />
          <PastCard>
            {filteredPastJobs.slice(0, 5).map((job) => (
              <PastRow key={`${job.source}_${job.id}`}>
                <PastInfo>
                  <PastTitle>{job.targetName}</PastTitle>
                  <PastTime>{formatPastTime(job.createdAt)}</PastTime>
                </PastInfo>
                <Tag $tone={job.status === "NOTIFIED" ? "brand" : "neutral"}>
                  {job.status === "NOTIFIED" ? "알림 완료" : job.status === "EXPIRED" ? "시간 만료" : "취소됨"}
                </Tag>
              </PastRow>
            ))}
          </PastCard>
        </Section>
      )}

      <Modal
        isOpen={Boolean(targetJobToCancel)}
        onClose={() => setTargetJobToCancel(null)}
        title="알림을 취소할까요?"
        description={`'${targetJobToCancel?.targetName ?? ""}' 알림을 취소할게요.`}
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
    </Page>
  );
}

const CardTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
`;

const DomainTag = styled(Tag)`
  flex-shrink: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const RemainingText = styled.span`
  ${typography.label3}
  flex-shrink: 0;
  white-space: nowrap;
  color: var(--text-tertiary);
`;

const JobTitle = styled.h3`
  ${typography.heading2}
  margin: var(--space-2) 0 0;
  color: var(--text-primary);
  width: 100%;
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const JobCondition = styled.p`
  ${typography.body2}
  margin: var(--space-1) 0 0;
  color: var(--text-tertiary);
  width: 100%;
  word-break: keep-all;
  overflow-wrap: break-word;
`;

const CancelArea = styled.div`
  margin-top: var(--space-4);
  width: 100%;
`;

const PastCard = styled.div`
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  overflow: clip;
`;

const PastRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  min-height: 56px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--border-default);

  &:last-child {
    border-bottom: none;
  }
`;

const PastInfo = styled.div`
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PastTitle = styled.span`
  ${typography.label1}
  color: var(--text-secondary);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const PastTime = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
`;
