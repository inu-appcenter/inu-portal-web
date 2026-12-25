import { useState } from "react";
import styled from "styled-components";

import {
  SkeletonCard,
  SkeletonStack,
} from "@/components/map/components/wikiSheetStyles";
import {
  useDataVerifyTargetsQuery,
  useSeedCampusMapTargetMutation,
  useTriggerDataVerifyMutation,
} from "@/hooks/useDataVerify";

interface DataVerifyTargetPanelProps {
  onNotice?: (message: string) => void;
}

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

export default function DataVerifyTargetPanel({
  onNotice,
}: DataVerifyTargetPanelProps) {
  const [forceRun, setForceRun] = useState(false);

  const targetsQuery = useDataVerifyTargetsQuery();
  const seedMutation = useSeedCampusMapTargetMutation();
  const triggerMutation = useTriggerDataVerifyMutation();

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
                <PrimaryButton
                  type="button"
                  disabled={triggerMutation.isPending}
                  onClick={() => void handleTrigger(target.targetKey)}
                >
                  지금 점검하기
                </PrimaryButton>
              </CardHeader>

              <DetailGrid>
                <DetailRow>
                  <DetailLabel>경로 패턴</DetailLabel>
                  <DetailValue>{target.sourcePathPattern}</DetailValue>
                </DetailRow>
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
