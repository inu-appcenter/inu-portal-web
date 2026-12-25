import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import type {
  CampusPlaceReportStatus,
  RevisionActionType,
} from "@/apis/campusMap";
import AdminLayout from "@/components/admin/AdminLayout";
import DataProposalPanel from "@/components/admin/DataProposalPanel";
import {
  SkeletonCard,
  SkeletonStack,
} from "@/components/map/components/wikiSheetStyles";
import { formatRevisionDiffValue } from "@/components/map/utils/placeForm";
import { ROUTES } from "@/constants/routes";
import { useHeader } from "@/context/HeaderContext";
import {
  useAdminCampusPlacesQuery,
  useAdminCampusReportsQuery,
  useAdminCampusRevisionsQuery,
  useAdminRollbackCampusPlaceMutation,
  useArchiveCampusPlaceMutation,
  useHandleAdminCampusReportMutation,
  useRestoreAdminCampusPlaceMutation,
} from "@/hooks/useCampusPlaces";
import useUserStore from "@/stores/useUserStore";
import { MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { isAdminUser } from "@/types/admin";

type AdminTab = "reports" | "revisions" | "places" | "proposals";

const REPORT_STATUS_LABEL: Record<CampusPlaceReportStatus, string> = {
  PENDING: "대기",
  RESOLVED: "처리 완료",
  DISMISSED: "반려",
};

const ACTION_LABEL: Record<RevisionActionType, string> = {
  CREATE: "등록",
  UPDATE: "수정",
  ROLLBACK: "되돌리기",
  ARCHIVE: "숨김",
  RESTORE: "복구",
};

const CATEGORY_LABEL: Record<string, string> = {
  BUILDING: "학교 건물",
  RESTROOM: "휴게실",
  CAFE: "카페",
  RESTAURANT: "식당",
  CONVENIENCE_STORE: "편의점",
  TUMBLER: "텀블러 세척기",
  ETC: "기타",
};

function formatDateTime(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MobileAdminCampusMapPage() {
  const navigate = useNavigate();
  const { tokenInfo, userInfo } = useUserStore();

  const [activeTab, setActiveTab] = useState<AdminTab>("reports");
  const [reportFilter, setReportFilter] = useState<"ALL" | CampusPlaceReportStatus>("PENDING");
  const [placeFilter, setPlaceFilter] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ALL");
  const [placeSearch, setPlaceSearch] = useState("");
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: "archive" | "rollback";
    key: string;
  } | null>(null);

  useHeader({ title: "캠퍼스맵 관리" });

  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem("tokenInfo"));
    if (!tokenInfo.accessToken && !hasStoredToken) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    if (tokenInfo.accessToken && userInfo.role && !isAdminUser(userInfo.role)) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [navigate, tokenInfo.accessToken, userInfo.role]);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  const reportsQuery = useAdminCampusReportsQuery(reportFilter);
  const revisionsQuery = useAdminCampusRevisionsQuery(activeTab === "revisions");
  const placesQuery = useAdminCampusPlacesQuery(placeFilter, activeTab === "places");

  const handleReportMutation = useHandleAdminCampusReportMutation();
  const archiveMutation = useArchiveCampusPlaceMutation();
  const restoreMutation = useRestoreAdminCampusPlaceMutation();
  const rollbackMutation = useAdminRollbackCampusPlaceMutation();

  const filteredPlaces = useMemo(() => {
    const list = placesQuery.data ?? [];
    const q = placeSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => {
      const name = (p.name ?? "").toLowerCase();
      const loc = (p.locationLabel ?? "").toLowerCase();
      return name.includes(q) || loc.includes(q);
    });
  }, [placesQuery.data, placeSearch]);

  const handleReportStatus = async (
    reportId: number,
    status: CampusPlaceReportStatus,
  ) => {
    try {
      await handleReportMutation.mutateAsync({ reportId, status });
      setNoticeMessage(
        status === "RESOLVED" ? "신고를 처리 완료로 변경했어요." : "신고를 반려했어요.",
      );
    } catch {
      setNoticeMessage("신고 상태를 변경하지 못했어요.");
    }
  };

  const handleArchivePlace = async (placeId: number, baseVersion: number) => {
    try {
      await archiveMutation.mutateAsync({
        placeId,
        baseVersion,
        editSummary: "관리자 숨김 처리",
      });
      setConfirmAction(null);
      setNoticeMessage("장소를 숨김 처리했어요.");
    } catch {
      setConfirmAction(null);
      setNoticeMessage("숨김 처리에 실패했어요. 최신 상태를 확인해주세요.");
    }
  };

  const handleRestorePlace = async (placeId: number) => {
    try {
      await restoreMutation.mutateAsync(placeId);
      setNoticeMessage("장소를 다시 활성화했어요.");
    } catch {
      setNoticeMessage("장소 복구에 실패했어요.");
    }
  };

  const handleRollbackRevision = async (
    placeId: number,
    currentPlaceVersion: number,
    targetVersion: number,
  ) => {
    try {
      await rollbackMutation.mutateAsync({
        placeId,
        baseVersion: currentPlaceVersion,
        targetVersion,
      });
      setConfirmAction(null);
      setNoticeMessage(`v${targetVersion} 버전으로 되돌렸어요.`);
    } catch {
      setConfirmAction(null);
      setNoticeMessage("되돌리기에 실패했어요.");
    }
  };

  return (
    <AdminLayout>
      <PageWrapper>
        {noticeMessage && <NoticeBanner role="status">{noticeMessage}</NoticeBanner>}

        <TabBar role="tablist" aria-label="캠퍼스맵 관리 탭">
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "reports"}
            $active={activeTab === "reports"}
            onClick={() => setActiveTab("reports")}
          >
            신고 내역
          </TabButton>
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "revisions"}
            $active={activeTab === "revisions"}
            onClick={() => setActiveTab("revisions")}
          >
            최근 수정 이력
          </TabButton>
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "places"}
            $active={activeTab === "places"}
            onClick={() => setActiveTab("places")}
          >
            장소 관리
          </TabButton>
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "proposals"}
            $active={activeTab === "proposals"}
            onClick={() => setActiveTab("proposals")}
          >
            검증 제안
          </TabButton>
        </TabBar>

        {activeTab === "reports" && (
          <SectionContainer>
            <FilterRow>
              {(["PENDING", "RESOLVED", "DISMISSED", "ALL"] as const).map((status) => (
                <FilterChip
                  key={status}
                  type="button"
                  $active={reportFilter === status}
                  onClick={() => setReportFilter(status)}
                >
                  {status === "ALL" ? "전체" : REPORT_STATUS_LABEL[status]}
                </FilterChip>
              ))}
            </FilterRow>

            {reportsQuery.isLoading ? (
              <SkeletonStack>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </SkeletonStack>
            ) : reportsQuery.isError ? (
              <ErrorBox>
                <span>신고 내역을 불러오지 못했어요.</span>
                <RetryButton type="button" onClick={() => void reportsQuery.refetch()}>
                  다시 시도하기
                </RetryButton>
              </ErrorBox>
            ) : (reportsQuery.data ?? []).length === 0 ? (
              <StateBox>해당 상태의 신고 내역이 없어요.</StateBox>
            ) : (
              <CardList>
                {(reportsQuery.data ?? []).map((report) => (
                  <AdminCard key={report.id}>
                    <CardTop>
                      <TitleGroup>
                        <CardTitle>
                          {report.locationLabel ? `${report.locationLabel} · ` : ""}
                          {report.placeName}
                        </CardTitle>
                        <MetaText>
                          신고자 {report.reporterNickname} ·{" "}
                          {formatDateTime(report.createdAt)}
                        </MetaText>
                      </TitleGroup>
                      <StatusBadge $tone={report.status}>
                        {REPORT_STATUS_LABEL[report.status]}
                      </StatusBadge>
                    </CardTop>

                    <ReasonText>{report.reason}</ReasonText>

                    {report.handledByNickname && (
                      <MetaText>
                        처리: {report.handledByNickname} ({formatDateTime(report.handledAt)})
                      </MetaText>
                    )}

                    <ActionRow>
                      {report.status !== "RESOLVED" && (
                        <PrimarySmallButton
                          type="button"
                          disabled={handleReportMutation.isPending}
                          onClick={() => void handleReportStatus(report.id, "RESOLVED")}
                        >
                          처리 완료
                        </PrimarySmallButton>
                      )}
                      {report.status !== "DISMISSED" && (
                        <SecondarySmallButton
                          type="button"
                          disabled={handleReportMutation.isPending}
                          onClick={() => void handleReportStatus(report.id, "DISMISSED")}
                        >
                          반려
                        </SecondarySmallButton>
                      )}
                      {report.placeStatus === "ACTIVE" &&
                        report.currentPlaceVersion != null && (
                          confirmAction?.type === "archive" &&
                          confirmAction.key === `report-${report.id}` ? (
                            <ConfirmInline>
                              <ConfirmLabel>장소를 숨길까요?</ConfirmLabel>
                              <DangerSmallButton
                                type="button"
                                disabled={archiveMutation.isPending}
                                onClick={() =>
                                  void handleArchivePlace(
                                    report.placeId,
                                    report.currentPlaceVersion!,
                                  )
                                }
                              >
                                확인
                              </DangerSmallButton>
                              <SecondarySmallButton
                                type="button"
                                onClick={() => setConfirmAction(null)}
                              >
                                취소
                              </SecondarySmallButton>
                            </ConfirmInline>
                          ) : (
                            <DangerSmallButton
                              type="button"
                              disabled={archiveMutation.isPending}
                              onClick={() =>
                                setConfirmAction({
                                  type: "archive",
                                  key: `report-${report.id}`,
                                })
                              }
                            >
                              장소 숨김
                            </DangerSmallButton>
                          )
                        )}
                    </ActionRow>
                  </AdminCard>
                ))}
              </CardList>
            )}
          </SectionContainer>
        )}

        {activeTab === "revisions" && (
          <SectionContainer>
            {revisionsQuery.isLoading ? (
              <SkeletonStack>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </SkeletonStack>
            ) : revisionsQuery.isError ? (
              <ErrorBox>
                <span>수정 이력을 불러오지 못했어요.</span>
                <RetryButton type="button" onClick={() => void revisionsQuery.refetch()}>
                  다시 시도하기
                </RetryButton>
              </ErrorBox>
            ) : (revisionsQuery.data ?? []).length === 0 ? (
              <StateBox>아직 기록된 수정 이력이 없어요.</StateBox>
            ) : (
              <CardList>
                {(revisionsQuery.data ?? []).map((rev) => (
                  <AdminCard key={rev.id}>
                    <CardTop>
                      <TitleGroup>
                        <CardTitle>
                          {rev.locationLabel ? `${rev.locationLabel} · ` : ""}
                          {rev.placeName}
                        </CardTitle>
                        <MetaText>
                          {rev.authorNickname || "학우"} · {formatDateTime(rev.createdAt)}
                        </MetaText>
                      </TitleGroup>
                      <BadgePair>
                        <NeutralBadge>v{rev.version}</NeutralBadge>
                        <NeutralBadge>
                          {ACTION_LABEL[rev.actionType] ?? rev.actionType}
                        </NeutralBadge>
                      </BadgePair>
                    </CardTop>

                    {rev.editSummary && <ReasonText>{rev.editSummary}</ReasonText>}

                    {Array.isArray(rev.diff) && rev.diff.length > 0 && (
                      <DiffBox>
                        {rev.diff.map((d, idx) => (
                          <DiffRow key={`${d.field ?? idx}`}>
                            <DiffFieldLabel>{d.label || d.field}</DiffFieldLabel>
                            <DiffFieldValue>
                              {formatRevisionDiffValue(d.before)} →{" "}
                              {formatRevisionDiffValue(d.after)}
                            </DiffFieldValue>
                          </DiffRow>
                        ))}
                      </DiffBox>
                    )}

                    {rev.currentPlaceVersion != null &&
                      rev.version < rev.currentPlaceVersion && (
                        <ActionRow>
                          {confirmAction?.type === "rollback" &&
                          confirmAction.key === `rev-${rev.id}` ? (
                            <ConfirmInline>
                              <ConfirmLabel>v{rev.version} 버전으로 되돌릴까요?</ConfirmLabel>
                              <PrimarySmallButton
                                type="button"
                                disabled={rollbackMutation.isPending}
                                onClick={() =>
                                  void handleRollbackRevision(
                                    rev.placeId,
                                    rev.currentPlaceVersion!,
                                    rev.version,
                                  )
                                }
                              >
                                확인
                              </PrimarySmallButton>
                              <SecondarySmallButton
                                type="button"
                                onClick={() => setConfirmAction(null)}
                              >
                                취소
                              </SecondarySmallButton>
                            </ConfirmInline>
                          ) : (
                            <SecondarySmallButton
                              type="button"
                              disabled={rollbackMutation.isPending}
                              onClick={() =>
                                setConfirmAction({
                                  type: "rollback",
                                  key: `rev-${rev.id}`,
                                })
                              }
                            >
                              v{rev.version} 버전으로 되돌리기
                            </SecondarySmallButton>
                          )}
                        </ActionRow>
                      )}
                  </AdminCard>
                ))}
              </CardList>
            )}
          </SectionContainer>
        )}

        {activeTab === "places" && (
          <SectionContainer>
            <FilterRow>
              {(["ALL", "ACTIVE", "ARCHIVED"] as const).map((status) => (
                <FilterChip
                  key={status}
                  type="button"
                  $active={placeFilter === status}
                  onClick={() => setPlaceFilter(status)}
                >
                  {status === "ALL" ? "전체" : status === "ACTIVE" ? "활성" : "숨김"}
                </FilterChip>
              ))}
            </FilterRow>

            <SearchInput
              value={placeSearch}
              onChange={(e) => setPlaceSearch(e.target.value)}
              placeholder="장소명 또는 호관 검색"
            />

            {placesQuery.isLoading ? (
              <SkeletonStack>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </SkeletonStack>
            ) : placesQuery.isError ? (
              <ErrorBox>
                <span>장소 목록을 불러오지 못했어요.</span>
                <RetryButton type="button" onClick={() => void placesQuery.refetch()}>
                  다시 시도하기
                </RetryButton>
              </ErrorBox>
            ) : filteredPlaces.length === 0 ? (
              <StateBox>조건에 맞는 장소가 없어요.</StateBox>
            ) : (
              <CardList>
                {filteredPlaces.map((place) => {
                  const isArchived = place.status === "ARCHIVED";
                  return (
                    <AdminCard key={place.id}>
                      <CardTop>
                        <TitleGroup>
                          <CardTitle>
                            {place.locationLabel ? `${place.locationLabel} · ` : ""}
                            {place.name}
                          </CardTitle>
                          <MetaText>
                            {CATEGORY_LABEL[String(place.category)] ?? place.category} · v
                            {place.currentVersion ?? 1} · 최근 수정{" "}
                            {place.lastEditorNickname || "학우"}
                          </MetaText>
                        </TitleGroup>
                        <StatusBadge $tone={isArchived ? "DISMISSED" : "RESOLVED"}>
                          {isArchived ? "숨김" : "활성"}
                        </StatusBadge>
                      </CardTop>

                      <ActionRow>
                        {isArchived ? (
                          <PrimarySmallButton
                            type="button"
                            disabled={restoreMutation.isPending || place.id == null}
                            onClick={() => void handleRestorePlace(place.id!)}
                          >
                            다시 활성화
                          </PrimarySmallButton>
                        ) : confirmAction?.type === "archive" &&
                          confirmAction.key === `place-${place.id}` ? (
                          <ConfirmInline>
                            <ConfirmLabel>장소를 숨길까요?</ConfirmLabel>
                            <DangerSmallButton
                              type="button"
                              disabled={archiveMutation.isPending || place.id == null}
                              onClick={() =>
                                void handleArchivePlace(
                                  place.id!,
                                  place.currentVersion ?? 1,
                                )
                              }
                            >
                              확인
                            </DangerSmallButton>
                            <SecondarySmallButton
                              type="button"
                              onClick={() => setConfirmAction(null)}
                            >
                              취소
                            </SecondarySmallButton>
                          </ConfirmInline>
                        ) : (
                          <DangerSmallButton
                            type="button"
                            disabled={archiveMutation.isPending || place.id == null}
                            onClick={() =>
                              setConfirmAction({
                                type: "archive",
                                key: `place-${place.id}`,
                              })
                            }
                          >
                            숨김 처리
                          </DangerSmallButton>
                        )}
                      </ActionRow>
                    </AdminCard>
                  );
                })}
              </CardList>
            )}
          </SectionContainer>
        )}

        {activeTab === "proposals" && (
          <SectionContainer>
            <DataProposalPanel
              fixedDomain="CAMPUS_MAP"
              onNotice={setNoticeMessage}
            />
          </SectionContainer>
        )}
      </PageWrapper>
    </AdminLayout>
  );
}

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px ${MOBILE_PAGE_GUTTER} 48px;
  width: 100%;
  box-sizing: border-box;
`;

const NoticeBanner = styled.div`
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 13px;
  font-weight: 600;
`;

const TabBar = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 4px;
  border-radius: 14px;
  background: var(--bg-subtle);
`;

const TabButton = styled.button<{ $active: boolean }>`
  height: 40px;
  border: none;
  border-radius: 10px;
  background: ${({ $active }) => ($active ? "var(--bg-base)" : "transparent")};
  color: ${({ $active }) => ($active ? "var(--text-primary)" : "var(--text-tertiary)")};
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: ${({ $active }) =>
    $active ? "0 2px 6px rgba(25, 31, 40, 0.08)" : "none"};
`;

const SectionContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const FilterRow = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const FilterChip = styled.button<{ $active: boolean }>`
  min-height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) => ($active ? "var(--text-on-brand)" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

const SearchInput = styled.input`
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 14px;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
  }
`;

const CardList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const AdminCard = styled.div`
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const CardTop = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
`;

const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.35;
`;

const MetaText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const ReasonText = styled.p`
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: var(--text-secondary);
`;

const BadgePair = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
`;

const NeutralBadge = styled.span`
  padding: 3px 8px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
`;

const StatusBadge = styled.span<{ $tone: CampusPlaceReportStatus }>`
  padding: 3px 8px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
  background: ${({ $tone }) =>
    $tone === "PENDING"
      ? "var(--orange-50)"
      : $tone === "RESOLVED"
        ? "var(--green-50)"
        : "var(--bg-subtle)"};
  color: ${({ $tone }) =>
    $tone === "PENDING"
      ? "var(--orange-700)"
      : $tone === "RESOLVED"
        ? "var(--green-700)"
        : "var(--text-tertiary)"};
`;

const ActionRow = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const PrimarySmallButton = styled.button`
  min-height: 34px;
  padding: 0 12px;
  border: none;
  border-radius: 10px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const SecondarySmallButton = styled.button`
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const DangerSmallButton = styled.button`
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--border-error-subtle);
  border-radius: 10px;
  background: var(--red-50);
  color: var(--text-error);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const ConfirmInline = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const ConfirmLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
`;

const DiffBox = styled.div`
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const DiffRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  line-height: 1.4;
`;

const DiffFieldLabel = styled.span`
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
`;

const DiffFieldValue = styled.span`
  color: var(--text-tertiary);
  word-break: break-word;
`;

const StateBox = styled.div`
  padding: 40px 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-tertiary);
`;

const ErrorBox = styled.div`
  padding: 24px 16px;
  border-radius: 14px;
  background: var(--red-50);
  color: var(--text-error);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-size: 14px;
`;

const RetryButton = styled.button`
  min-height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid var(--border-error-subtle);
  background: var(--bg-base);
  color: var(--text-error);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;
