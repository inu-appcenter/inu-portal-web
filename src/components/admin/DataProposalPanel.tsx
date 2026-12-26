import { useState } from "react";
import styled from "styled-components";

import {
  computeProposalDiff,
  DataProposalAction,
  DataProposalConfidence,
  DataProposalItem,
  DataProposalStatus,
  isSafeHttpUrl,
} from "@/apis/dataVerify";
import KakaoMapPinPicker from "@/components/admin/KakaoMapPinPicker";
import {
  SkeletonCard,
  SkeletonStack,
} from "@/components/map/components/wikiSheetStyles";
import {
  useApproveDataProposalMutation,
  useDataProposalsQuery,
  useRejectDataProposalMutation,
} from "@/hooks/useDataVerify";

interface DataProposalPanelProps {
  fixedDomain?: string;
  onNotice?: (message: string) => void;
}

type StatusFilter = "ALL" | DataProposalStatus;

interface EditFormState {
  category: string;
  name: string;
  locationLabel: string;
  roomNumber: string;
  phone: string;
  buildingHint: string;
  latitude: string;
  longitude: string;
  reviewNote: string;
}

const STATUS_LABEL: Record<DataProposalStatus, string> = {
  PENDING: "대기",
  APPROVED: "승인",
  REJECTED: "거절",
  SUPERSEDED: "대체됨",
};

const ACTION_LABEL: Record<DataProposalAction, string> = {
  CREATE: "신규 등록",
  UPDATE: "정보 수정",
  ARCHIVE: "숨김 제안",
};

const CONFIDENCE_LABEL: Record<DataProposalConfidence, string> = {
  HIGH: "높음",
  MEDIUM: "보통",
  LOW: "낮음",
};

const CAMPUS_MAP_CATEGORIES = [
  { value: "CAFE", label: "카페" },
  { value: "RESTAURANT", label: "식당" },
  { value: "CONVENIENCE_STORE", label: "편의점" },
  { value: "TUMBLER", label: "텀블러 세척기" },
];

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

function getProposalTitle(proposal: DataProposalItem): string {
  const nextName =
    typeof proposal.proposedValue?.name === "string"
      ? proposal.proposedValue.name
      : null;
  const prevName =
    typeof proposal.previousValue?.name === "string"
      ? proposal.previousValue.name
      : null;
  if (proposal.action === "CREATE") return nextName ?? "신규 항목";
  if (proposal.action === "ARCHIVE") return prevName ?? nextName ?? "숨김 대상";
  return prevName && nextName && prevName !== nextName
    ? `${prevName} → ${nextName}`
    : nextName ?? prevName ?? `제안 #${proposal.id}`;
}

function createInitialEditForm(proposal: DataProposalItem): EditFormState {
  const src = {
    ...(proposal.previousValue ?? {}),
    ...(proposal.proposedValue ?? {}),
  };
  const str = (key: string) => {
    const val = src[key];
    return val === null || val === undefined ? "" : String(val);
  };
  return {
    category: str("category") || "CAFE",
    name: str("name"),
    locationLabel: str("locationLabel"),
    roomNumber: str("roomNumber"),
    phone: str("phone"),
    buildingHint: str("buildingHint"),
    latitude: str("latitude"),
    longitude: str("longitude"),
    reviewNote: "",
  };
}

function parseFiniteOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export default function DataProposalPanel({
  fixedDomain,
  onNotice,
}: DataProposalPanelProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING");
  const [domainFilter, setDomainFilter] = useState<string>(fixedDomain ?? "");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [deepOnly, setDeepOnly] = useState(false);
  const [confidenceFilter, setConfidenceFilter] = useState<
    "ALL" | DataProposalConfidence
  >("ALL");
  const [page, setPage] = useState(0);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);

  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const effectiveDomain = fixedDomain ?? (domainFilter.trim() || undefined);
  const effectiveStatus = statusFilter === "ALL" ? undefined : statusFilter;

  const proposalsQuery = useDataProposalsQuery({
    domain: effectiveDomain,
    status: effectiveStatus,
    quoteVerified: verifiedOnly ? true : undefined,
    deepVerified: deepOnly ? true : undefined,
    confidence: confidenceFilter === "ALL" ? undefined : confidenceFilter,
    page,
    size: 20,
  });

  const approveMutation = useApproveDataProposalMutation();
  const rejectMutation = useRejectDataProposalMutation();
  const isMutating = approveMutation.isPending || rejectMutation.isPending;

  const notify = (message: string) => {
    onNotice?.(message);
  };

  const handleQuickApprove = async (proposal: DataProposalItem) => {
    try {
      await approveMutation.mutateAsync({ proposalId: proposal.id });
      notify("제안을 승인하고 반영했어요.");
    } catch {
      notify("승인하지 못했어요. 좌표나 입력 값을 확인한 뒤 수정 후 승인을 이용해주세요.");
    }
  };

  const openEditForm = (proposal: DataProposalItem) => {
    setRejectingId(null);
    setRejectNote("");
    setEditingId(proposal.id);
    setEditForm(createInitialEditForm(proposal));
  };

  const handleEditApprove = async (proposal: DataProposalItem) => {
    if (!editForm) return;
    const overrideValue: Record<string, unknown> = {};

    if (proposal.action !== "ARCHIVE") {
      if (proposal.domain === "CAMPUS_MAP") {
        overrideValue.category = editForm.category;
      }
      overrideValue.name = editForm.name.trim();
      overrideValue.locationLabel = editForm.locationLabel.trim();
      overrideValue.roomNumber = editForm.roomNumber.trim() || null;
      overrideValue.phone = editForm.phone.trim() || null;
      if (editForm.buildingHint.trim()) {
        overrideValue.buildingHint = editForm.buildingHint.trim();
      }
      const lat = parseFiniteOrNull(editForm.latitude);
      const lng = parseFiniteOrNull(editForm.longitude);
      if (lat !== null || lng !== null) {
        if (lat === null || lng === null) {
          notify("위도와 경도는 함께 입력하거나 모두 비워주세요.");
          return;
        }
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          notify("위도(-90~90)와 경도(-180~180) 범위를 확인해주세요.");
          return;
        }
        overrideValue.latitude = lat;
        overrideValue.longitude = lng;
      }
    }

    try {
      await approveMutation.mutateAsync({
        proposalId: proposal.id,
        body: {
          overrideValue:
            Object.keys(overrideValue).length > 0 ? overrideValue : undefined,
          reviewNote: editForm.reviewNote.trim() || undefined,
        },
      });
      setEditingId(null);
      setEditForm(null);
      notify("수정 내용으로 승인해 반영했어요.");
    } catch {
      notify("승인하지 못했어요. 입력 값과 좌표를 다시 확인해주세요.");
    }
  };

  const handleRejectConfirm = async (proposalId: number) => {
    try {
      await rejectMutation.mutateAsync({
        proposalId,
        body: { reviewNote: rejectNote.trim() || undefined },
      });
      setRejectingId(null);
      setRejectNote("");
      notify("제안을 거절했어요.");
    } catch {
      notify("제안 거절 처리에 실패했어요.");
    }
  };

  const pageData = proposalsQuery.data;
  const items = pageData?.content ?? [];

  return (
    <Container>
      <FilterBar>
        <FilterRow>
          {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((status) => (
            <FilterChip
              key={status}
              type="button"
              $active={statusFilter === status}
              onClick={() => {
                setStatusFilter(status);
                setPage(0);
              }}
            >
              {status === "ALL" ? "전체" : STATUS_LABEL[status]}
            </FilterChip>
          ))}
        </FilterRow>

        {!fixedDomain && (
          <FilterRow>
            <FilterChip
              type="button"
              $active={domainFilter === ""}
              onClick={() => {
                setDomainFilter("");
                setPage(0);
              }}
            >
              모든 도메인
            </FilterChip>
            <FilterChip
              type="button"
              $active={domainFilter === "CAMPUS_MAP"}
              onClick={() => {
                setDomainFilter("CAMPUS_MAP");
                setPage(0);
              }}
            >
              캠퍼스맵
            </FilterChip>
          </FilterRow>
        )}

        <FilterRow>
          <FilterChip
            type="button"
            $active={verifiedOnly}
            onClick={() => {
              setVerifiedOnly((prev) => !prev);
              setPage(0);
            }}
          >
            원문 확인됨만
          </FilterChip>
          <FilterChip
            type="button"
            $active={deepOnly}
            onClick={() => {
              setDeepOnly((prev) => !prev);
              setPage(0);
            }}
          >
            2단계 확인만
          </FilterChip>
          {(["ALL", "HIGH", "MEDIUM", "LOW"] as const).map((conf) => (
            <FilterChip
              key={conf}
              type="button"
              $active={confidenceFilter === conf}
              onClick={() => {
                setConfidenceFilter(conf);
                setPage(0);
              }}
            >
              {conf === "ALL" ? "신뢰도 전체" : `신뢰도 ${CONFIDENCE_LABEL[conf]}`}
            </FilterChip>
          ))}
        </FilterRow>
      </FilterBar>

      {proposalsQuery.isLoading ? (
        <SkeletonStack>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </SkeletonStack>
      ) : proposalsQuery.isError ? (
        <ErrorBox>
          <span>검증 제안을 불러오지 못했어요.</span>
          <RetryButton type="button" onClick={() => void proposalsQuery.refetch()}>
            다시 시도하기
          </RetryButton>
        </ErrorBox>
      ) : items.length === 0 ? (
        <StateBox>해당 조건의 검증 제안이 없어요.</StateBox>
      ) : (
        <>
          <CardList>
            {items.map((proposal) => {
              const diffEntries = computeProposalDiff(
                proposal.previousValue,
                proposal.proposedValue,
              );
              const isEditing = editingId === proposal.id && editForm !== null;
              const isRejecting = rejectingId === proposal.id;
              const hasSafeUrl = isSafeHttpUrl(proposal.evidence.sourceUrl);
              const editLat = editForm ? parseFiniteOrNull(editForm.latitude) : null;
              const editLng = editForm ? parseFiniteOrNull(editForm.longitude) : null;

              return (
                <ProposalCard key={proposal.id}>
                  <CardTop>
                    <TitleGroup>
                      <BadgeRow>
                        <ActionBadge $action={proposal.action}>
                          {ACTION_LABEL[proposal.action]}
                        </ActionBadge>
                        <NeutralBadge>
                          신뢰도 {CONFIDENCE_LABEL[proposal.confidence]}
                        </NeutralBadge>
                        <QuoteBadge $verified={proposal.evidence.quoteVerified}>
                          {proposal.evidence.quoteVerified
                            ? "원문 확인됨"
                            : "원문 미일치"}
                        </QuoteBadge>
                        <StageBadge $deep={proposal.deepVerified}>
                          {proposal.deepVerified
                            ? proposal.deepTraceSteps > 0
                              ? `2단계 확인 · ${proposal.deepTraceSteps}턴`
                              : "2단계 확인"
                            : "1단계 확인"}
                        </StageBadge>
                      </BadgeRow>
                      <CardTitle>{getProposalTitle(proposal)}</CardTitle>
                      <MetaText>
                        제안 #{proposal.id}
                        {proposal.targetEntityId != null
                          ? ` · 대상 #${proposal.targetEntityId}`
                          : ""}
                        {proposal.createdAt
                          ? ` · ${formatDateTime(proposal.createdAt)}`
                          : ""}
                      </MetaText>
                    </TitleGroup>
                    <StatusText $status={proposal.status}>
                      {STATUS_LABEL[proposal.status]}
                    </StatusText>
                  </CardTop>

                  {proposal.reason && (
                    <ReasonBox>
                      <SectionLabel>판단 근거</SectionLabel>
                      <ReasonText>{proposal.reason}</ReasonText>
                    </ReasonBox>
                  )}

                  {proposal.uncertaintyNote && (
                    <UncertaintyBox>
                      <SectionLabel>확인 필요 사항</SectionLabel>
                      <UncertaintyText>{proposal.uncertaintyNote}</UncertaintyText>
                    </UncertaintyBox>
                  )}

                  {proposal.deepTrace.length > 0 && (
                    <TraceDetails>
                      <TraceSummary>
                        2단계 탐색 경로 ({proposal.deepTrace.length}건)
                      </TraceSummary>
                      <TraceList>
                        {proposal.deepTrace.map((step, idx) => (
                          <TraceItem key={`${proposal.id}-trace-${idx}`}>
                            {step}
                          </TraceItem>
                        ))}
                      </TraceList>
                    </TraceDetails>
                  )}

                  {diffEntries.length > 0 && (
                    <DiffBox>
                      {diffEntries.map((entry) => (
                        <DiffRow key={entry.key}>
                          <DiffLabel>{entry.label}</DiffLabel>
                          <DiffValues>
                            {proposal.action === "CREATE" ? (
                              <AfterText>{entry.afterText}</AfterText>
                            ) : proposal.action === "ARCHIVE" ? (
                              <BeforeText>{entry.beforeText}</BeforeText>
                            ) : entry.changed ? (
                              <>
                                <BeforeText>{entry.beforeText}</BeforeText>
                                <ArrowText>→</ArrowText>
                                <AfterText>{entry.afterText}</AfterText>
                              </>
                            ) : (
                              <SameText>{entry.afterText}</SameText>
                            )}
                          </DiffValues>
                        </DiffRow>
                      ))}
                    </DiffBox>
                  )}

                  <EvidenceBox>
                    <EvidenceHeader>
                      <EvidenceTitle>원문 근거</EvidenceTitle>
                      {proposal.evidence.crawledAt && (
                        <MetaText>
                          수집 {formatDateTime(proposal.evidence.crawledAt)}
                        </MetaText>
                      )}
                    </EvidenceHeader>
                    <QuoteText>
                      {proposal.evidence.quote || "발췌된 원문 인용구가 없어요."}
                    </QuoteText>
                    {hasSafeUrl ? (
                      <SourceLink
                        href={proposal.evidence.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        출처 페이지 열기
                      </SourceLink>
                    ) : (
                      proposal.evidence.sourceUrl && (
                        <MetaText>유효하지 않은 출처 URL</MetaText>
                      )
                    )}
                  </EvidenceBox>

                  {proposal.status === "PENDING" ? (
                    <>
                      {!isEditing && !isRejecting && (
                        <ActionRow>
                          <PrimaryButton
                            type="button"
                            disabled={isMutating}
                            onClick={() => void handleQuickApprove(proposal)}
                          >
                            승인하고 반영하기
                          </PrimaryButton>
                          <SecondaryButton
                            type="button"
                            disabled={isMutating}
                            onClick={() => openEditForm(proposal)}
                          >
                            수정 후 승인
                          </SecondaryButton>
                          <DangerButton
                            type="button"
                            disabled={isMutating}
                            onClick={() => {
                              setEditingId(null);
                              setEditForm(null);
                              setRejectingId(proposal.id);
                              setRejectNote("");
                            }}
                          >
                            거절
                          </DangerButton>
                        </ActionRow>
                      )}

                      {isEditing && editForm && (
                        <InlinePanel>
                          <InlineTitle>보정 내용 입력 후 승인</InlineTitle>

                          {proposal.action !== "ARCHIVE" && (
                            <>
                              <FieldGrid>
                                {proposal.domain === "CAMPUS_MAP" && (
                                  <FieldGroup>
                                    <FieldLabel>카테고리</FieldLabel>
                                    <SelectInput
                                      value={editForm.category}
                                      onChange={(e) =>
                                        setEditForm({
                                          ...editForm,
                                          category: e.target.value,
                                        })
                                      }
                                    >
                                      {CAMPUS_MAP_CATEGORIES.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </SelectInput>
                                  </FieldGroup>
                                )}
                                <FieldGroup>
                                  <FieldLabel>이름</FieldLabel>
                                  <TextInput
                                    value={editForm.name}
                                    onChange={(e) =>
                                      setEditForm({ ...editForm, name: e.target.value })
                                    }
                                    placeholder="장소 이름"
                                  />
                                </FieldGroup>
                                <FieldGroup>
                                  <FieldLabel>위치</FieldLabel>
                                  <TextInput
                                    value={editForm.locationLabel}
                                    onChange={(e) =>
                                      setEditForm({
                                        ...editForm,
                                        locationLabel: e.target.value,
                                      })
                                    }
                                    placeholder="예: 11호관 복지회관"
                                  />
                                </FieldGroup>
                                <FieldGroup>
                                  <FieldLabel>호실</FieldLabel>
                                  <TextInput
                                    value={editForm.roomNumber}
                                    onChange={(e) =>
                                      setEditForm({
                                        ...editForm,
                                        roomNumber: e.target.value,
                                      })
                                    }
                                    placeholder="예: 113호"
                                  />
                                </FieldGroup>
                                <FieldGroup>
                                  <FieldLabel>전화번호</FieldLabel>
                                  <TextInput
                                    value={editForm.phone}
                                    onChange={(e) =>
                                      setEditForm({ ...editForm, phone: e.target.value })
                                    }
                                    placeholder="예: 032-835-4722"
                                  />
                                </FieldGroup>
                              </FieldGrid>

                              {proposal.domain === "CAMPUS_MAP" && (
                                <MapSection>
                                  <MapSectionHeader>
                                    <FieldLabel>좌표 지정 (선택)</FieldLabel>
                                    {(editForm.latitude || editForm.longitude) && (
                                      <ClearCoordButton
                                        type="button"
                                        onClick={() =>
                                          setEditForm({
                                            ...editForm,
                                            latitude: "",
                                            longitude: "",
                                          })
                                        }
                                      >
                                        좌표 비우기
                                      </ClearCoordButton>
                                    )}
                                  </MapSectionHeader>
                                  <KakaoMapPinPicker
                                    latitude={editLat}
                                    longitude={editLng}
                                    onChange={(lat, lng) =>
                                      setEditForm((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              latitude: String(lat),
                                              longitude: String(lng),
                                            }
                                          : prev,
                                      )
                                    }
                                  />
                                  <FieldGrid>
                                    <FieldGroup>
                                      <FieldLabel>위도</FieldLabel>
                                      <TextInput
                                        inputMode="decimal"
                                        value={editForm.latitude}
                                        onChange={(e) =>
                                          setEditForm({
                                            ...editForm,
                                            latitude: e.target.value,
                                          })
                                        }
                                        placeholder="비워두면 건물 좌표 상속"
                                      />
                                    </FieldGroup>
                                    <FieldGroup>
                                      <FieldLabel>경도</FieldLabel>
                                      <TextInput
                                        inputMode="decimal"
                                        value={editForm.longitude}
                                        onChange={(e) =>
                                          setEditForm({
                                            ...editForm,
                                            longitude: e.target.value,
                                          })
                                        }
                                        placeholder="비워두면 건물 좌표 상속"
                                      />
                                    </FieldGroup>
                                  </FieldGrid>
                                </MapSection>
                              )}
                            </>
                          )}

                          <FieldGroup>
                            <FieldLabel>검토 메모 (선택)</FieldLabel>
                            <TextInput
                              value={editForm.reviewNote}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  reviewNote: e.target.value,
                                })
                              }
                              placeholder="승인 메모를 남길 수 있어요"
                            />
                          </FieldGroup>

                          <ActionRow>
                            <PrimaryButton
                              type="button"
                              disabled={isMutating}
                              onClick={() => void handleEditApprove(proposal)}
                            >
                              승인 반영
                            </PrimaryButton>
                            <SecondaryButton
                              type="button"
                              disabled={isMutating}
                              onClick={() => {
                                setEditingId(null);
                                setEditForm(null);
                              }}
                            >
                              취소
                            </SecondaryButton>
                          </ActionRow>
                        </InlinePanel>
                      )}

                      {isRejecting && (
                        <InlinePanel>
                          <FieldGroup>
                            <FieldLabel>거절 사유 (선택)</FieldLabel>
                            <TextInput
                              value={rejectNote}
                              onChange={(e) => setRejectNote(e.target.value)}
                              placeholder="예: 실제 현장과 다름, 중복 매장"
                            />
                          </FieldGroup>
                          <ActionRow>
                            <DangerButton
                              type="button"
                              disabled={isMutating}
                              onClick={() => void handleRejectConfirm(proposal.id)}
                            >
                              거절 확정
                            </DangerButton>
                            <SecondaryButton
                              type="button"
                              disabled={isMutating}
                              onClick={() => {
                                setRejectingId(null);
                                setRejectNote("");
                              }}
                            >
                              취소
                            </SecondaryButton>
                          </ActionRow>
                        </InlinePanel>
                      )}
                    </>
                  ) : (
                    <ReviewedMeta>
                      <span>
                        처리: {proposal.reviewedByNickname ?? "관리자"}
                        {proposal.reviewedAt
                          ? ` (${formatDateTime(proposal.reviewedAt)})`
                          : ""}
                      </span>
                      {proposal.reviewNote && (
                        <span>메모: {proposal.reviewNote}</span>
                      )}
                    </ReviewedMeta>
                  )}
                </ProposalCard>
              );
            })}
          </CardList>

          {pageData && pageData.totalPages > 1 && (
            <PaginationRow>
              <SecondaryButton
                type="button"
                disabled={pageData.first}
                onClick={() => setPage((p) => Math.max(p - 1, 0))}
              >
                이전
              </SecondaryButton>
              <MetaText>
                {pageData.number + 1} / {pageData.totalPages} (총{" "}
                {pageData.totalElements}건)
              </MetaText>
              <SecondaryButton
                type="button"
                disabled={pageData.last}
                onClick={() => setPage((p) => p + 1)}
              >
                다음
              </SecondaryButton>
            </PaginationRow>
          )}
        </>
      )}
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const FilterBar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FilterRow = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const FilterChip = styled.button<{ $active: boolean }>`
  min-height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) =>
    $active ? "var(--text-on-brand)" : "var(--text-secondary)"};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

const CardList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const ProposalCard = styled.article`
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const CardTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
`;

const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;

const BadgeRow = styled.div`
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
`;

const ActionBadge = styled.span<{ $action: DataProposalAction }>`
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  background: ${({ $action }) =>
    $action === "ARCHIVE" ? "var(--red-50)" : "var(--bg-subtle)"};
  color: ${({ $action }) =>
    $action === "ARCHIVE" ? "var(--text-error)" : "var(--text-primary)"};
`;

const NeutralBadge = styled.span`
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: var(--bg-subtle);
  color: var(--text-secondary);
`;

const QuoteBadge = styled.span<{ $verified: boolean }>`
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: ${({ $verified }) =>
    $verified ? "var(--bg-subtle)" : "var(--red-50)"};
  color: ${({ $verified }) =>
    $verified ? "var(--text-success)" : "var(--text-error)"};
`;

const StageBadge = styled.span<{ $deep: boolean }>`
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: ${({ $deep }) =>
    $deep ? "var(--interactive-primary)" : "var(--bg-subtle)"};
  color: ${({ $deep }) =>
    $deep ? "var(--text-on-brand)" : "var(--text-secondary)"};
`;

const CardTitle = styled.h3`
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  word-break: break-word;
`;

const StatusText = styled.span<{ $status: DataProposalStatus }>`
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
  color: ${({ $status }) =>
    $status === "APPROVED"
      ? "var(--text-success)"
      : $status === "REJECTED"
        ? "var(--text-error)"
        : "var(--text-secondary)"};
`;

const MetaText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const ReasonBox = styled.div`
  padding: 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const UncertaintyBox = styled.div`
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const SectionLabel = styled.span`
  font-size: 11px;
  font-weight: 700;
  color: var(--text-tertiary);
`;

const ReasonText = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-primary);
  word-break: break-word;
`;

const UncertaintyText = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-error);
  word-break: break-word;
`;

const TraceDetails = styled.details`
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  padding: 10px 12px;
`;

const TraceSummary = styled.summary`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  cursor: pointer;
`;

const TraceList = styled.ol`
  margin: 8px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const TraceItem = styled.li`
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-secondary);
  word-break: break-all;
`;

const DiffBox = styled.div`
  padding: 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const DiffRow = styled.div`
  display: flex;
  gap: 10px;
  align-items: baseline;
  font-size: 13px;
  line-height: 1.4;
`;

const DiffLabel = styled.span`
  min-width: 72px;
  max-width: 130px;
  flex-shrink: 0;
  font-weight: 600;
  color: var(--text-secondary);
  word-break: break-word;
`;

const DiffValues = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  word-break: break-word;
`;

const BeforeText = styled.span`
  color: var(--text-tertiary);
  text-decoration: line-through;
`;

const ArrowText = styled.span`
  color: var(--text-tertiary);
`;

const AfterText = styled.span`
  color: var(--text-primary);
  font-weight: 600;
`;

const SameText = styled.span`
  color: var(--text-secondary);
`;

const EvidenceBox = styled.div`
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const EvidenceHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
`;

const EvidenceTitle = styled.span`
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
`;

const QuoteText = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-primary);
  word-break: break-word;
`;

const SourceLink = styled.a`
  align-self: flex-start;
  font-size: 12px;
  font-weight: 600;
  color: var(--interactive-primary);
  text-decoration: underline;
`;

const ActionRow = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const PrimaryButton = styled.button`
  min-height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled.button`
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const DangerButton = styled.button`
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-error-subtle);
  border-radius: 10px;
  background: var(--red-50);
  color: var(--text-error);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const InlinePanel = styled.div`
  padding: 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const InlineTitle = styled.span`
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
`;

const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
`;

const FieldGroup = styled.label`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const FieldLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
`;

const TextInput = styled.input`
  min-height: 38px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
`;

const SelectInput = styled.select`
  min-height: 38px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
`;

const MapSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const MapSectionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const ClearCoordButton = styled.button`
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  text-decoration: underline;
  cursor: pointer;
`;

const ReviewedMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-tertiary);
`;

const PaginationRow = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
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
