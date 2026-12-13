import { useEffect, useState } from "react";
import styled from "styled-components";
import { X } from "lucide-react";

import type { RevisionActionType } from "@/apis/campusMap";
import {
  useCampusPlaceRevisionsQuery,
  useRollbackCampusPlaceMutation,
} from "@/hooks/useCampusPlaces";
import type { CampusPlaceEntry } from "../utils/campusSearch";
import {
  IconCloseButton,
  InlineBanner,
  ModalBackdrop,
  SecondaryButton,
  SheetBody,
  SheetHeader,
  SheetSurface,
  SheetTitle,
} from "./wikiSheetStyles";

interface PlaceRevisionSheetProps {
  entry: CampusPlaceEntry;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const ACTION_LABELS: Record<RevisionActionType, string> = {
  CREATE: "등록",
  UPDATE: "수정",
  ROLLBACK: "되돌리기",
  ARCHIVE: "숨김",
  RESTORE: "복구",
};

function formatRevisionDate(iso?: string): string {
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

function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "없음";
  if (typeof val === "boolean") return val ? "있음" : "없음";
  if (Array.isArray(val)) return val.length > 0 ? `${val.length}건` : "없음";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

const PlaceRevisionSheet = ({
  entry,
  isAuthenticated,
  onRequireAuth,
  onClose,
  onSuccess,
}: PlaceRevisionSheetProps) => {
  const placeId = entry.placeId!;
  const [confirmVersion, setConfirmVersion] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const revisionsQuery = useCampusPlaceRevisionsQuery(placeId, true);
  const rollbackMutation = useRollbackCampusPlaceMutation(placeId);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleRollback = async (targetVersion: number) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }

    setErrorMessage(null);
    try {
      await rollbackMutation.mutateAsync({
        baseVersion: entry.currentVersion ?? 1,
        targetVersion,
      });
      onSuccess(`v${targetVersion} 버전으로 되돌렸어요.`);
      onClose();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        setErrorMessage("다른 사용자가 방금 수정해 버전이 바뀌었어요. 목록을 다시 불러온 뒤 시도해주세요.");
      } else {
        setErrorMessage("되돌리기에 실패했어요. 잠시 후 다시 시도해주세요.");
      }
      setConfirmVersion(null);
    }
  };

  const revisions = revisionsQuery.data ?? [];

  return (
    <ModalBackdrop onClick={onClose} role="dialog" aria-modal="true" aria-label="수정 이력">
      <SheetSurface onClick={(e) => e.stopPropagation()}>
        <SheetHeader>
          <SheetTitle>{entry.title} 수정 이력</SheetTitle>
          <IconCloseButton type="button" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </IconCloseButton>
        </SheetHeader>

        <SheetBody>
          {errorMessage && (
            <InlineBanner $tone="error">
              <span>{errorMessage}</span>
            </InlineBanner>
          )}

          {revisionsQuery.isLoading ? (
            <StateText>수정 이력을 불러오는 중이에요...</StateText>
          ) : revisionsQuery.isError ? (
            <InlineBanner $tone="error">
              <span>수정 이력을 불러오지 못했어요.</span>
              <SecondaryButton type="button" onClick={() => void revisionsQuery.refetch()}>
                다시 시도하기
              </SecondaryButton>
            </InlineBanner>
          ) : revisions.length === 0 ? (
            <StateText>아직 기록된 수정 이력이 없어요.</StateText>
          ) : (
            <RevisionList>
              {revisions.map((rev) => {
                const isCurrent = rev.version === entry.currentVersion;
                const isConfirming = confirmVersion === rev.version;

                return (
                  <RevisionItem key={rev.id}>
                    <RevisionTop>
                      <RevisionMeta>
                        <VersionBadge $current={isCurrent}>v{rev.version}</VersionBadge>
                        <ActionBadge>{ACTION_LABELS[rev.actionType] ?? rev.actionType}</ActionBadge>
                        {rev.rolledBackFromVersion != null && (
                          <SubMeta>v{rev.rolledBackFromVersion} 복원</SubMeta>
                        )}
                      </RevisionMeta>
                      <SubMeta>{formatRevisionDate(rev.createdAt)}</SubMeta>
                    </RevisionTop>

                    <AuthorRow>
                      <AuthorName>{rev.authorNickname || "학우"}</AuthorName>
                      {rev.editSummary && <SummaryText>{rev.editSummary}</SummaryText>}
                    </AuthorRow>

                    {Array.isArray(rev.diff) && rev.diff.length > 0 && (
                      <DiffList>
                        {rev.diff.map((d, idx) => (
                          <DiffLine key={`${d.field ?? idx}`}>
                            <DiffLabel>{d.label || d.field}</DiffLabel>
                            <DiffValues>
                              {formatDiffValue(d.before)} → {formatDiffValue(d.after)}
                            </DiffValues>
                          </DiffLine>
                        ))}
                      </DiffList>
                    )}

                    {!isCurrent && (
                      <RollbackRow>
                        {isConfirming ? (
                          <ConfirmGroup>
                            <ConfirmText>v{rev.version} 내용으로 되돌릴까요?</ConfirmText>
                            <RollbackConfirmButton
                              type="button"
                              disabled={rollbackMutation.isPending}
                              onClick={() => void handleRollback(rev.version)}
                            >
                              {rollbackMutation.isPending ? "처리 중..." : "확인"}
                            </RollbackConfirmButton>
                            <RollbackCancelButton
                              type="button"
                              onClick={() => setConfirmVersion(null)}
                            >
                              취소
                            </RollbackCancelButton>
                          </ConfirmGroup>
                        ) : (
                          <RollbackTriggerButton
                            type="button"
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireAuth();
                                return;
                              }
                              setConfirmVersion(rev.version);
                            }}
                          >
                            이 버전으로 되돌리기
                          </RollbackTriggerButton>
                        )}
                      </RollbackRow>
                    )}
                  </RevisionItem>
                );
              })}
            </RevisionList>
          )}
        </SheetBody>
      </SheetSurface>
    </ModalBackdrop>
  );
};

export default PlaceRevisionSheet;

const StateText = styled.p`
  margin: 24px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-tertiary);
`;

const RevisionList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const RevisionItem = styled.div`
  padding: 14px;
  border-radius: 14px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const RevisionTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const RevisionMeta = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const VersionBadge = styled.span<{ $current: boolean }>`
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
  background: ${({ $current }) =>
    $current ? "var(--interactive-primary)" : "var(--bg-muted)"};
  color: ${({ $current }) =>
    $current ? "var(--text-on-brand)" : "var(--text-primary)"};
`;

const ActionBadge = styled.span`
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: var(--bg-base);
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
`;

const SubMeta = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const AuthorRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const AuthorName = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const SummaryText = styled.span`
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.45;
`;

const DiffList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--border-default);
`;

const DiffLine = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12px;
  line-height: 1.4;
`;

const DiffLabel = styled.span`
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
`;

const DiffValues = styled.span`
  color: var(--text-tertiary);
  word-break: break-word;
`;

const RollbackRow = styled.div`
  padding-top: 4px;
`;

const RollbackTriggerButton = styled.button`
  min-height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    background: var(--bg-muted);
  }
`;

const ConfirmGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const ConfirmText = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
`;

const RollbackConfirmButton = styled.button`
  min-height: 30px;
  padding: 0 10px;
  border: none;
  border-radius: 8px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
`;

const RollbackCancelButton = styled.button`
  min-height: 30px;
  padding: 0 10px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
`;
