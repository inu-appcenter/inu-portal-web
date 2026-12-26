import { useState } from "react";
import styled from "styled-components";

import { DataVerificationTargetItem } from "@/apis/dataVerify";
import {
  SkeletonCard,
  SkeletonStack,
} from "@/components/map/components/wikiSheetStyles";
import {
  useDataVerifyTargetsQuery,
  useSeedCampusMapTargetMutation,
  useTriggerDataVerifyMutation,
  useUpdateDataVerifyTargetMutation,
} from "@/hooks/useDataVerify";

interface DataVerifyTargetPanelProps {
  onNotice?: (message: string) => void;
}

interface TargetEditState {
  sourceSpecsJson: string;
  intervalDays: string;
  enabled: boolean;
  deepVerifyEnabled: boolean;
  deepVerifyMaxItems: string;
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
  return {
    sourceSpecsJson: target.sourceSpecsJson ?? "",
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
  const triggerMutation = useTriggerDataVerifyMutation();
  const updateMutation = useUpdateDataVerifyTargetMutation();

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
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) {
      onNotice?.("점검 주기는 1~365일 사이 정수로 입력해주세요.");
      return;
    }
    if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 5) {
      onNotice?.("2단계 최대 확인 건수는 1~5 사이 정수로 입력해주세요.");
      return;
    }
    const specsTrimmed = editState.sourceSpecsJson.trim();
    if (specsTrimmed) {
      try {
        const parsed: unknown = JSON.parse(specsTrimmed);
        if (!Array.isArray(parsed)) {
          onNotice?.("출처 설정(sourceSpecsJson)은 JSON 배열이어야 해요.");
          return;
        }
      } catch {
        onNotice?.("출처 설정 JSON 형식을 다시 확인해주세요.");
        return;
      }
    }

    try {
      await updateMutation.mutateAsync({
        targetKey,
        body: {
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
        <SecondaryButton
          type="button"
          disabled={seedMutation.isPending}
          onClick={() => void handleSeed()}
        >
          캠퍼스맵 기본 타깃 등록
        </SecondaryButton>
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
                  <DetailLabel>경로 패턴</DetailLabel>
                  <DetailValue>{target.sourcePathPattern}</DetailValue>
                </DetailRow>
                <DetailRow>
                  <DetailLabel>2단계 검증</DetailLabel>
                  <DetailValue>
                    {target.deepVerifyEnabled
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
                  </InputGrid>

                  <FieldGroup>
                    <FieldLabel>출처 설정 (sourceSpecsJson)</FieldLabel>
                    <JsonArea
                      rows={4}
                      value={editState.sourceSpecsJson}
                      onChange={(e) =>
                        setEditState({
                          ...editState,
                          sourceSpecsJson: e.target.value,
                        })
                      }
                      placeholder='[{"pathPatterns":["%/inu/642/subview.do"],"maxPages":1},{"searchQueries":["건물별 복지시설","생협 매장"],"minScore":0.35,"maxAgeDays":180,"maxPages":4}]'
                    />
                  </FieldGroup>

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
