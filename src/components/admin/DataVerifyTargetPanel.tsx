import { useState } from "react";
import styled from "styled-components";

import {
  DataVerificationTargetItem,
  DataVerifyStrategy,
} from "@/apis/dataVerify";
import {
  SkeletonCard,
  SkeletonStack,
} from "@/components/map/components/wikiSheetStyles";
import {
  useDataVerifyTargetsQuery,
  useSeedCampusMapTargetMutation,
  useSyncOfficialCampusMapMutation,
  useTriggerDataVerifyMutation,
  useUpdateDataVerifyTargetMutation,
} from "@/hooks/useDataVerify";

interface DataVerifyTargetPanelProps {
  onNotice?: (message: string) => void;
}

interface TargetEditState {
  strategy: DataVerifyStrategy;
  batchSize: string;
  pathPatternsText: string;
  searchQueriesText: string;
  minScore: string;
  maxAgeDays: string;
  searchMaxPages: string;
  rawSourceSpecsJson: string;
  useRawJson: boolean;
  intervalDays: string;
  enabled: boolean;
  deepVerifyEnabled: boolean;
  deepVerifyMaxItems: string;
}

const STRATEGY_LABEL: Record<DataVerifyStrategy, string> = {
  ENTITY_DRIVEN: "항목 중심 순환",
  CORPUS_SOURCE: "특정 페이지 기준",
};

interface SourceSpecGroup {
  pathPatterns?: unknown;
  searchQueries?: unknown;
  minScore?: unknown;
  maxAgeDays?: unknown;
  maxPages?: unknown;
  [key: string]: unknown;
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function buildSourceSpecsJson(state: TargetEditState): string {
  const specs: SourceSpecGroup[] = [];
  const pathPatterns = parseLines(state.pathPatternsText);
  const searchQueries = parseLines(state.searchQueriesText);

  if (pathPatterns.length > 0) {
    specs.push({
      pathPatterns,
      maxPages: 1,
    });
  }

  if (searchQueries.length > 0) {
    const searchSpec: SourceSpecGroup = {
      searchQueries,
      maxPages: Number(state.searchMaxPages) || 4,
    };
    const minScoreTrimmed = state.minScore.trim();
    if (minScoreTrimmed !== "") {
      searchSpec.minScore = Number(minScoreTrimmed);
    }
    const maxAgeTrimmed = state.maxAgeDays.trim();
    if (maxAgeTrimmed !== "") {
      searchSpec.maxAgeDays = Number(maxAgeTrimmed);
    }
    specs.push(searchSpec);
  }

  return specs.length > 0 ? JSON.stringify(specs) : "";
}

function summarizeSourceSpecs(target: DataVerificationTargetItem): string {
  const pathPatterns: string[] = [];
  const searchQueries: string[] = [];
  const rawJson = target.sourceSpecsJson?.trim() ?? "";

  if (rawJson) {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        for (const group of parsed as SourceSpecGroup[]) {
          if (!group || typeof group !== "object") continue;
          pathPatterns.push(...toStringList(group.pathPatterns));
          searchQueries.push(...toStringList(group.searchQueries));
        }
      }
    } catch {
      return "직접 지정 JSON";
    }
  }

  const uniquePaths = Array.from(new Set(pathPatterns));
  const uniqueQueries = Array.from(new Set(searchQueries));
  const parts: string[] = [];
  if (uniquePaths.length > 0) {
    parts.push(uniquePaths.join(", "));
  } else if (target.sourcePathPattern?.trim()) {
    parts.push(target.sourcePathPattern.trim());
  }
  if (uniqueQueries.length > 0) {
    parts.push(`검색어 ${uniqueQueries.length}개`);
  }
  return parts.length > 0 ? parts.join(" · ") : "미지정 (자율 검색)";
}

const RUN_STATUS_LABEL: Record<string, string> = {
  COMPLETED: "완료",
  SKIPPED_UNCHANGED: "변경 없음",
  FAILED: "실패",
};

function formatDateTime(iso?: string | null): string {
  if (!iso) return "아직 실행 안 됨";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createTargetEditState(target: DataVerificationTargetItem): TargetEditState {
  const rawJson = target.sourceSpecsJson ?? "";
  let pathPatterns: string[] = [];
  let searchQueries: string[] = [];
  let minScore = "0.35";
  let maxAgeDays = "180";
  let searchMaxPages = "4";
  let useRawJson = false;

  if (rawJson.trim()) {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        const groups = parsed as SourceSpecGroup[];
        for (const group of groups) {
          if (!group || typeof group !== "object") continue;
          const pats = toStringList(group.pathPatterns);
          const queries = toStringList(group.searchQueries);
          if (pats.length > 0) pathPatterns = [...pathPatterns, ...pats];
          if (queries.length > 0) {
            searchQueries = [...searchQueries, ...queries];
            if (typeof group.minScore === "number") {
              minScore = String(group.minScore);
            }
            if (typeof group.maxAgeDays === "number") {
              maxAgeDays = String(group.maxAgeDays);
            }
            if (typeof group.maxPages === "number") {
              searchMaxPages = String(group.maxPages);
            }
          }
          // 구형 keywords 전용 그룹이 있으면 고급 JSON 안내를 위해 유지
          if (Array.isArray(group.keywords) && group.keywords.length > 0) {
            useRawJson = true;
          }
        }
      } else {
        useRawJson = true;
      }
    } catch {
      useRawJson = true;
    }
  } else if (target.sourcePathPattern) {
    pathPatterns = [target.sourcePathPattern];
  }

  return {
    strategy:
      target.strategy === "ENTITY_DRIVEN" ? "ENTITY_DRIVEN" : "CORPUS_SOURCE",
    batchSize: String(target.batchSize ?? 100),
    pathPatternsText: Array.from(new Set(pathPatterns)).join("\n"),
    searchQueriesText: Array.from(new Set(searchQueries)).join("\n"),
    minScore,
    maxAgeDays,
    searchMaxPages,
    rawSourceSpecsJson: rawJson,
    useRawJson,
    intervalDays: String(target.intervalDays ?? 7),
    enabled: target.enabled,
    deepVerifyEnabled: Boolean(target.deepVerifyEnabled),
    deepVerifyMaxItems: String(target.deepVerifyMaxItems ?? 3),
  };
}

export default function DataVerifyTargetPanel({
  onNotice,
}: DataVerifyTargetPanelProps) {
  const [forceRun, setForceRun] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editState, setEditState] = useState<TargetEditState | null>(null);

  const targetsQuery = useDataVerifyTargetsQuery();
  const seedMutation = useSeedCampusMapTargetMutation();
  const syncOfficialMutation = useSyncOfficialCampusMapMutation();
  const triggerMutation = useTriggerDataVerifyMutation();
  const updateMutation = useUpdateDataVerifyTargetMutation();

  const handleSyncOfficial = async () => {
    try {
      const res = await syncOfficialMutation.mutateAsync();
      onNotice?.(
        `공식 캠퍼스맵 동기화 완료: 신규 ${res.createdCount} · 갱신 ${res.updatedCount} · 변동 없음 ${res.unchangedCount} · 사진 제안 ${res.imageProposalCount}` +
          (res.failedCount > 0 ? ` · 실패 ${res.failedCount}` : ""),
      );
    } catch {
      onNotice?.("공식 캠퍼스맵 동기화에 실패했어요.");
    }
  };

  const handleSeed = async () => {
    try {
      await seedMutation.mutateAsync();
      onNotice?.("캠퍼스맵 기본 점검 타깃을 등록했어요.");
    } catch {
      onNotice?.("기본 타깃 등록에 실패했어요.");
    }
  };

  const handleTrigger = async (targetKey: string) => {
    try {
      const res = await triggerMutation.mutateAsync({
        targetKey,
        force: forceRun,
      });
      onNotice?.(
        res.jobId
          ? `점검 요청을 보냈어요. (작업 ID: ${res.jobId})`
          : "점검 요청을 보냈어요.",
      );
    } catch {
      onNotice?.("점검 요청을 보내지 못했어요. 서버 설정을 확인해주세요.");
    }
  };

  const openEdit = (target: DataVerificationTargetItem) => {
    setEditingKey(target.targetKey);
    setEditState(createTargetEditState(target));
  };

  const handleSave = async (targetKey: string) => {
    if (!editState) return;
    const interval = Number(editState.intervalDays);
    const maxItems = Number(editState.deepVerifyMaxItems);
    const batchSize = Number(editState.batchSize);
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
      onNotice?.("점검 주기는 1~365일 사이 정수로 입력해주세요.");
      return;
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) {
      onNotice?.("1회 순환 점검 개수는 1~100 사이 정수로 입력해주세요.");
      return;
    }
    if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 5) {
      onNotice?.("2단계 최대 확인 건수는 1~5 사이 정수로 입력해주세요.");
      return;
    }
    let specsTrimmed = "";
    if (editState.useRawJson) {
      specsTrimmed = editState.rawSourceSpecsJson.trim();
      if (specsTrimmed) {
        try {
          const parsed: unknown = JSON.parse(specsTrimmed);
          if (!Array.isArray(parsed)) {
            onNotice?.("출처 설정 JSON은 배열 형식이어야 해요.");
            return;
          }
        } catch {
          onNotice?.("출처 설정 JSON 형식을 다시 확인해주세요.");
          return;
        }
      }
    } else {
      const searchMax = Number(editState.searchMaxPages);
      if (
        parseLines(editState.searchQueriesText).length > 0 &&
        (!Number.isInteger(searchMax) || searchMax < 1 || searchMax > 20)
      ) {
        onNotice?.("최대 참고 문서 수는 1~20 사이 정수로 입력해주세요.");
        return;
      }
      if (editState.minScore.trim() !== "") {
        const ms = Number(editState.minScore);
        if (!Number.isFinite(ms) || ms < 0 || ms > 2) {
          onNotice?.("최소 관련도 점수는 0~2 사이 숫자로 입력해주세요.");
          return;
        }
      }
      if (editState.maxAgeDays.trim() !== "") {
        const ma = Number(editState.maxAgeDays);
        if (!Number.isInteger(ma) || ma < 1 || ma > 3650) {
          onNotice?.("최근 게시일 기준은 1~3650일 사이 정수로 입력해주세요.");
          return;
        }
      }
      specsTrimmed = buildSourceSpecsJson(editState);
    }

    try {
      await updateMutation.mutateAsync({
        targetKey,
        body: {
          strategy: editState.strategy,
          batchSize,
          sourceSpecsJson: specsTrimmed,
          intervalDays: interval,
          enabled: editState.enabled,
          deepVerifyEnabled: editState.deepVerifyEnabled,
          deepVerifyMaxItems: maxItems,
        },
      });
      setEditingKey(null);
      setEditState(null);
      onNotice?.("점검 타깃 설정을 저장했어요.");
    } catch {
      onNotice?.("타깃 설정 저장에 실패했어요.");
    }
  };

  const handleResetCursor = async (targetKey: string) => {
    try {
      await updateMutation.mutateAsync({
        targetKey,
        body: { rotationCursor: 0 },
      });
      onNotice?.("순환 커서를 처음으로 초기화했어요.");
    } catch {
      onNotice?.("순환 커서 초기화에 실패했어요.");
    }
  };

  if (targetsQuery.isLoading) {
    return (
      <SkeletonStack>
        <SkeletonCard />
        <SkeletonCard />
      </SkeletonStack>
    );
  }

  if (targetsQuery.isError) {
    return (
      <ErrorBox>
        <span>점검 타깃 목록을 불러오지 못했어요.</span>
        <RetryButton type="button" onClick={() => void targetsQuery.refetch()}>
          다시 시도하기
        </RetryButton>
      </ErrorBox>
    );
  }

  const targets = targetsQuery.data ?? [];

  return (
    <Container>
      <TopBar>
        <CheckboxLabel>
          <input
            type="checkbox"
            checked={forceRun}
            onChange={(e) => setForceRun(e.target.checked)}
          />
          <span>변경 없어도 강제 실행</span>
        </CheckboxLabel>
        <TopBarActions>
          <SecondaryButton
            type="button"
            disabled={syncOfficialMutation.isPending}
            onClick={() => void handleSyncOfficial()}
          >
            {syncOfficialMutation.isPending
              ? "공식 맵 동기화 중..."
              : "공식 캠퍼스맵 동기화"}
          </SecondaryButton>
          <SecondaryButton
            type="button"
            disabled={seedMutation.isPending}
            onClick={() => void handleSeed()}
          >
            캠퍼스맵 기본 타깃 등록
          </SecondaryButton>
        </TopBarActions>
      </TopBar>

      {targets.length === 0 ? (
        <EmptyBox>
          <span>등록된 점검 타깃이 없어요.</span>
          <PrimaryButton
            type="button"
            disabled={seedMutation.isPending}
            onClick={() => void handleSeed()}
          >
            캠퍼스맵 기본 타깃 등록하기
          </PrimaryButton>
        </EmptyBox>
      ) : (
        <CardList>
          {targets.map((target) => (
            <TargetCard key={target.id}>
              <CardHeader>
                <TitleGroup>
                  <CardTitle>{target.targetKey}</CardTitle>
                  <MetaText>
                    도메인 {target.domain} · 모드 {target.mode} · 주기{" "}
                    {target.intervalDays}일
                  </MetaText>
                </TitleGroup>
                <ActionGroup>
                  <SecondaryButton
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      editingKey === target.targetKey
                        ? (setEditingKey(null), setEditState(null))
                        : openEdit(target)
                    }
                  >
                    {editingKey === target.targetKey ? "닫기" : "설정 수정"}
                  </SecondaryButton>
                  <PrimaryButton
                    type="button"
                    disabled={triggerMutation.isPending}
                    onClick={() => void handleTrigger(target.targetKey)}
                  >
                    지금 점검하기
                  </PrimaryButton>
                </ActionGroup>
              </CardHeader>

              <DetailGrid>
                <DetailRow>
                  <DetailLabel>검증 방식</DetailLabel>
                  <DetailValue>
                    {target.strategy === "ENTITY_DRIVEN"
                      ? `${STRATEGY_LABEL.ENTITY_DRIVEN} (1회 ${target.batchSize ?? 12}개 · 커서 ID ${target.rotationCursor ?? 0})`
                      : STRATEGY_LABEL.CORPUS_SOURCE}
                  </DetailValue>
                </DetailRow>
                <DetailRow>
                  <DetailLabel>
                    {target.strategy === "ENTITY_DRIVEN" ? "선대조 출처" : "기준 출처"}
                  </DetailLabel>
                  <DetailValue>{summarizeSourceSpecs(target)}</DetailValue>
                </DetailRow>
                <DetailRow>
                  <DetailLabel>2단계 검증</DetailLabel>
                  <DetailValue>
                    {target.strategy === "ENTITY_DRIVEN"
                      ? `항상 사용 (1회 최대 ${target.batchSize ?? 12}건)`
                      : target.deepVerifyEnabled
                        ? `사용 (최대 ${target.deepVerifyMaxItems ?? 3}건)`
                        : "미사용"}
                  </DetailValue>
                </DetailRow>
                <DetailRow>
                  <DetailLabel>최근 실행</DetailLabel>
                  <DetailValue>
                    {target.lastRunStatus
                      ? `${RUN_STATUS_LABEL[target.lastRunStatus] ?? target.lastRunStatus} · ${formatDateTime(target.lastRunAt)}`
                      : "기록 없음"}
                  </DetailValue>
                </DetailRow>
                {target.lastErrorDetail && (
                  <DetailRow>
                    <DetailLabel>최근 오류</DetailLabel>
                    <ErrorText>{target.lastErrorDetail}</ErrorText>
                  </DetailRow>
                )}
                <DetailRow>
                  <DetailLabel>마지막 점검</DetailLabel>
                  <DetailValue>{formatDateTime(target.lastVerifiedAt)}</DetailValue>
                </DetailRow>
                <DetailRow>
                  <DetailLabel>마지막 해시</DetailLabel>
                  <DetailValue>
                    {target.lastContentHash
                      ? target.lastContentHash.slice(0, 12)
                      : "없음"}
                  </DetailValue>
                </DetailRow>
              </DetailGrid>

              {editingKey === target.targetKey && editState && (
                <EditPanel>
                  <FieldGroup>
                    <FieldLabel>검증 방식</FieldLabel>
                    <FieldRow>
                      {(["ENTITY_DRIVEN", "CORPUS_SOURCE"] as const).map((mode) => (
                        <SecondaryButton
                          key={mode}
                          type="button"
                          onClick={() => setEditState({ ...editState, strategy: mode })}
                          style={
                            editState.strategy === mode
                              ? {
                                  background: "var(--interactive-primary)",
                                  color: "var(--text-on-brand)",
                                  borderColor: "var(--interactive-primary)",
                                }
                              : undefined
                          }
                        >
                          {STRATEGY_LABEL[mode]}
                        </SecondaryButton>
                      ))}
                    </FieldRow>
                    <FieldHint>
                      {editState.strategy === "ENTITY_DRIVEN"
                        ? "특정 URL 지정 없이 전체 항목을 조금씩 순환하며 공식 출처를 직접 찾아 확인해요."
                        : "지정한 공식 페이지 경로와 검색어로 문서를 모아 비교해요."}
                    </FieldHint>
                  </FieldGroup>

                  <FieldRow>
                    <CheckboxLabel>
                      <input
                        type="checkbox"
                        checked={editState.enabled}
                        onChange={(e) =>
                          setEditState({ ...editState, enabled: e.target.checked })
                        }
                      />
                      <span>자동 점검 사용</span>
                    </CheckboxLabel>
                    {editState.strategy === "CORPUS_SOURCE" && (
                      <CheckboxLabel>
                        <input
                          type="checkbox"
                          checked={editState.deepVerifyEnabled}
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              deepVerifyEnabled: e.target.checked,
                            })
                          }
                        />
                        <span>2단계 심층 확인 사용</span>
                      </CheckboxLabel>
                    )}
                  </FieldRow>

                  <InputGrid>
                    <FieldGroup>
                      <FieldLabel>점검 주기(일)</FieldLabel>
                      <SmallInput
                        type="number"
                        min={1}
                        max={365}
                        value={editState.intervalDays}
                        onChange={(e) =>
                          setEditState({ ...editState, intervalDays: e.target.value })
                        }
                      />
                    </FieldGroup>
                    {editState.strategy === "ENTITY_DRIVEN" ? (
                      <FieldGroup>
                        <FieldLabel>1회 순환 점검 개수 (1~100)</FieldLabel>
                        <SmallInput
                          type="number"
                          min={1}
                          max={100}
                          value={editState.batchSize}
                          onChange={(e) =>
                            setEditState({ ...editState, batchSize: e.target.value })
                          }
                        />
                      </FieldGroup>
                    ) : (
                      <FieldGroup>
                        <FieldLabel>2단계 최대 건수</FieldLabel>
                        <SmallInput
                          type="number"
                          min={1}
                          max={5}
                          value={editState.deepVerifyMaxItems}
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              deepVerifyMaxItems: e.target.value,
                            })
                          }
                        />
                      </FieldGroup>
                    )}
                  </InputGrid>

                  {editState.strategy === "ENTITY_DRIVEN" && (
                    <ActionGroup>
                      <SecondaryButton
                        type="button"
                        disabled={updateMutation.isPending}
                        onClick={() => void handleResetCursor(target.targetKey)}
                      >
                        순환 위치 처음으로 초기화
                      </SecondaryButton>
                    </ActionGroup>
                  )}

                  {!editState.useRawJson && (
                    <>
                      <FieldGroup>
                        <FieldLabel>
                          {editState.strategy === "ENTITY_DRIVEN"
                            ? "선대조 기준 페이지 경로 (선택, 한 줄에 하나)"
                            : "기준 페이지 경로 (한 줄에 하나)"}
                        </FieldLabel>
                        <JsonArea
                          rows={2}
                          value={editState.pathPatternsText}
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              pathPatternsText: e.target.value,
                            })
                          }
                          placeholder="예: %/inu/642/subview.do"
                        />
                        <FieldHint>
                          {editState.strategy === "ENTITY_DRIVEN"
                            ? "지정하면 잡 시작 시 1회 선로드해 대조·신규 발견에 써요. 비워두면 100% 자율 검색으로 동작해요."
                            : "항상 먼저 확인할 공식 페이지 주소의 일부를 적어요."}
                        </FieldHint>
                      </FieldGroup>

                      <FieldGroup>
                        <FieldLabel>검색어 (한 줄에 하나)</FieldLabel>
                        <JsonArea
                          rows={3}
                          value={editState.searchQueriesText}
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              searchQueriesText: e.target.value,
                            })
                          }
                          placeholder={"건물별 복지시설\n생협 매장\n복지회관"}
                        />
                        <FieldHint>
                          긴 문장보다 짧은 핵심 단어 위주로 적으면 더 잘 찾아요.
                        </FieldHint>
                      </FieldGroup>

                      <TripleGrid>
                        <FieldGroup>
                          <FieldLabel>최소 관련도 점수</FieldLabel>
                          <SmallInput
                            type="number"
                            step="0.05"
                            min={0}
                            max={2}
                            value={editState.minScore}
                            onChange={(e) =>
                              setEditState({ ...editState, minScore: e.target.value })
                            }
                          />
                        </FieldGroup>
                        <FieldGroup>
                          <FieldLabel>최근 게시일(일)</FieldLabel>
                          <SmallInput
                            type="number"
                            min={1}
                            max={3650}
                            value={editState.maxAgeDays}
                            onChange={(e) =>
                              setEditState({ ...editState, maxAgeDays: e.target.value })
                            }
                            placeholder="전체"
                          />
                        </FieldGroup>
                        <FieldGroup>
                          <FieldLabel>최대 문서 수</FieldLabel>
                          <SmallInput
                            type="number"
                            min={1}
                            max={20}
                            value={editState.searchMaxPages}
                            onChange={(e) =>
                              setEditState({
                                ...editState,
                                searchMaxPages: e.target.value,
                              })
                            }
                          />
                        </FieldGroup>
                      </TripleGrid>
                    </>
                  )}

                  <AdvancedDetails open={editState.useRawJson}>
                    <AdvancedSummary>고급 JSON 직접 편집</AdvancedSummary>
                      <AdvancedBody>
                        <CheckboxLabel>
                          <input
                            type="checkbox"
                            checked={editState.useRawJson}
                            onChange={(e) =>
                              setEditState({
                                ...editState,
                                useRawJson: e.target.checked,
                                rawSourceSpecsJson: e.target.checked
                                  ? buildSourceSpecsJson(editState) ||
                                    editState.rawSourceSpecsJson
                                  : editState.rawSourceSpecsJson,
                              })
                            }
                          />
                          <span>위 입력 폼 대신 아래 JSON을 그대로 저장</span>
                        </CheckboxLabel>
                        <JsonArea
                          rows={4}
                          disabled={!editState.useRawJson}
                          value={
                            editState.useRawJson
                              ? editState.rawSourceSpecsJson
                              : buildSourceSpecsJson(editState)
                          }
                          onChange={(e) =>
                            setEditState({
                              ...editState,
                              rawSourceSpecsJson: e.target.value,
                            })
                          }
                        />
                      </AdvancedBody>
                    </AdvancedDetails>

                  <ActionGroup>
                    <PrimaryButton
                      type="button"
                      disabled={updateMutation.isPending}
                      onClick={() => void handleSave(target.targetKey)}
                    >
                      설정 저장
                    </PrimaryButton>
                    <SecondaryButton
                      type="button"
                      disabled={updateMutation.isPending}
                      onClick={() => {
                        setEditingKey(null);
                        setEditState(null);
                      }}
                    >
                      취소
                    </SecondaryButton>
                  </ActionGroup>
                </EditPanel>
              )}
            </TargetCard>
          ))}
        </CardList>
      )}
    </Container>
  );
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const TopBarActions = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

const CheckboxLabel = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
`;

const CardList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const TargetCard = styled.article`
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle);
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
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
  word-break: break-all;
`;

const MetaText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const DetailGrid = styled.div`
  padding: 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const DetailRow = styled.div`
  display: flex;
  gap: 10px;
  font-size: 12px;
  line-height: 1.4;
`;

const DetailLabel = styled.span`
  width: 72px;
  flex-shrink: 0;
  font-weight: 600;
  color: var(--text-secondary);
`;

const DetailValue = styled.span`
  color: var(--text-primary);
  word-break: break-all;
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

const EmptyBox = styled.div`
  padding: 40px 16px;
  border-radius: 16px;
  border: 1px dashed var(--border-default);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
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

const ActionGroup = styled.div`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const ErrorText = styled.span`
  color: var(--text-error);
  word-break: break-word;
`;

const EditPanel = styled.div`
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const FieldRow = styled.div`
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
`;

const InputGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

const FieldHint = styled.span`
  font-size: 11px;
  color: var(--text-tertiary);
`;

const TripleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
`;

const AdvancedDetails = styled.details`
  border-radius: 10px;
  border: 1px solid var(--border-subtle);
  padding: 8px 10px;
`;

const AdvancedSummary = styled.summary`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-tertiary);
  cursor: pointer;
`;

const AdvancedBody = styled.div`
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SmallInput = styled.input`
  min-height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
`;

const JsonArea = styled.textarea`
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  line-height: 1.45;
  resize: vertical;
`;
