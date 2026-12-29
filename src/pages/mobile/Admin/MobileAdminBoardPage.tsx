import { useCallback, useEffect, useState } from "react";
import styled from "styled-components";

import AdminLayout from "@/components/admin/AdminLayout";
import AdminModal from "@/components/admin/AdminModal";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  renameAdminCategory,
  updateAdminCategoryBotPolicy,
} from "@/apis/admin";
import { useHeader } from "@/context/HeaderContext";
import { AdminBoardCategory } from "@/types/admin";

const MobileAdminBoardPage = () => {
  const [boards, setBoards] = useState<AdminBoardCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGuide, setNewGuide] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<AdminBoardCategory | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameGuide, setRenameGuide] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);

  const [policyUpdatingId, setPolicyUpdatingId] = useState<number | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminBoardCategory | null>(null);
  const [migrateTo, setMigrateTo] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useHeader({
    title: "게시판 관리",
    hasback: true,
  });

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getAdminCategories();
      setBoards(Array.isArray(res.data) ? res.data : []);
    } catch {
      setErrorMsg("게시판 목록을 불러오지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  const totalPosts = boards.reduce((sum, b) => sum + (b.postCount || 0), 0);

  const openCreateModal = () => {
    setNewName("");
    setNewGuide("");
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setCreateError("게시판 이름을 입력해 주세요.");
      return;
    }
    if (boards.some((b) => b.name === trimmed)) {
      setCreateError("이미 같은 이름의 게시판이 있어요.");
      return;
    }
    setSubmitting(true);
    setCreateError(null);
    try {
      await createAdminCategory(trimmed, {
        botPostEnabled: false,
        aiPostEnabled: false,
        botGuide: newGuide.trim() || undefined,
      });
      setCreateOpen(false);
      await loadBoards();
    } catch {
      setCreateError("게시판을 추가하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  const openRenameModal = (board: AdminBoardCategory) => {
    setRenameTarget(board);
    setRenameValue(board.name);
    setRenameGuide(board.botGuide || "");
    setRenameError(null);
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError("새 게시판 이름을 입력해 주세요.");
      return;
    }
    if (trimmed !== renameTarget.name && boards.some((b) => b.name === trimmed)) {
      setRenameError("이미 같은 이름의 게시판이 있어요.");
      return;
    }
    setSubmitting(true);
    setRenameError(null);
    try {
      await renameAdminCategory(renameTarget.id, trimmed, {
        botGuide: renameGuide.trim(),
      });
      setRenameTarget(null);
      await loadBoards();
    } catch {
      setRenameError("수정하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBotPolicy = async (
    board: AdminBoardCategory,
    field: "botPostEnabled" | "aiPostEnabled",
  ) => {
    const nextVal = !Boolean(board[field]);
    const prevBoards = boards;
    setPolicyUpdatingId(board.id);
    setBoards((curr) =>
      curr.map((b) => (b.id === board.id ? { ...b, [field]: nextVal } : b)),
    );
    try {
      await updateAdminCategoryBotPolicy(board.id, { [field]: nextVal });
    } catch {
      setBoards(prevBoards);
      setErrorMsg("게시판 봇/AI 허용 설정을 바꾸지 못했어요. 다시 시도해 주세요.");
    } finally {
      setPolicyUpdatingId(null);
    }
  };

  const openDeleteModal = (board: AdminBoardCategory) => {
    const candidates = boards.filter((b) => b.id !== board.id);
    setDeleteTarget(board);
    setMigrateTo(candidates[0]?.name ?? "");
    setDeleteError(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.postCount > 0 && !migrateTo) {
      setDeleteError("기존 글을 옮길 게시판을 선택해 주세요.");
      return;
    }
    setSubmitting(true);
    setDeleteError(null);
    try {
      await deleteAdminCategory(
        deleteTarget.id,
        deleteTarget.postCount > 0 ? migrateTo : undefined,
      );
      setDeleteTarget(null);
      await loadBoards();
    } catch {
      setDeleteError("게시판을 삭제하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  const migrationOptions = deleteTarget
    ? boards.filter((b) => b.id !== deleteTarget.id)
    : [];

  return (
    <AdminLayout>
      <Page>
        <SummaryRow>
          <SummaryCard>
            <SummaryLabel>전체 게시판</SummaryLabel>
            <SummaryValue>{boards.length}개</SummaryValue>
          </SummaryCard>
          <SummaryCard>
            <SummaryLabel>전체 게시글</SummaryLabel>
            <SummaryValue>{totalPosts.toLocaleString()}건</SummaryValue>
          </SummaryCard>
        </SummaryRow>

        <ActionBar>
          <div>
            <SectionTitle>게시판 목록</SectionTitle>
            <SectionHint>
              게시판마다 익명 봇과 횃불이 AI의 글 작성 허용 여부를 따로 켜고 끌 수 있어요. 새로 만든 게시판은 기본으로 꺼져 있어요.
            </SectionHint>
          </div>
          <PrimaryButton type="button" onClick={openCreateModal}>
            게시판 추가
          </PrimaryButton>
        </ActionBar>

        {loading ? (
          <List>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonRow key={i} />
            ))}
          </List>
        ) : errorMsg ? (
          <StateBox>
            <StateText>{errorMsg}</StateText>
            <SecondaryButton type="button" onClick={loadBoards}>
              다시 시도하기
            </SecondaryButton>
          </StateBox>
        ) : boards.length === 0 ? (
          <StateBox>
            <StateText>등록된 게시판이 없어요</StateText>
            <PrimaryButton type="button" onClick={openCreateModal}>
              첫 게시판 추가하기
            </PrimaryButton>
          </StateBox>
        ) : (
          <List>
            {boards.map((board) => (
              <BoardRow key={board.id}>
                <BoardMeta>
                  <BoardName>{board.name}</BoardName>
                  <BoardCount>게시글 {board.postCount.toLocaleString()}건</BoardCount>
                  {board.botGuide && <GuideText>{board.botGuide}</GuideText>}
                  <PolicyChipRow>
                    <PolicyChip
                      type="button"
                      $active={Boolean(board.botPostEnabled)}
                      disabled={policyUpdatingId === board.id}
                      onClick={() => handleToggleBotPolicy(board, "botPostEnabled")}
                    >
                      익명 봇 {board.botPostEnabled ? "ON" : "OFF"}
                    </PolicyChip>
                    <PolicyChip
                      type="button"
                      $active={Boolean(board.aiPostEnabled)}
                      disabled={policyUpdatingId === board.id}
                      onClick={() => handleToggleBotPolicy(board, "aiPostEnabled")}
                    >
                      횃불이 AI {board.aiPostEnabled ? "ON" : "OFF"}
                    </PolicyChip>
                  </PolicyChipRow>
                </BoardMeta>
                <RowActions>
                  <SecondaryButton
                    type="button"
                    onClick={() => openRenameModal(board)}
                  >
                    수정
                  </SecondaryButton>
                  <DangerButton
                    type="button"
                    onClick={() => openDeleteModal(board)}
                  >
                    삭제
                  </DangerButton>
                </RowActions>
              </BoardRow>
            ))}
          </List>
        )}

        <AdminModal
          isOpen={createOpen}
          onClose={() => !submitting && setCreateOpen(false)}
          title="게시판 추가"
        >
          <ModalBody>
            <FieldLabel htmlFor="board-create-name">게시판 이름</FieldLabel>
            <TextInput
              id="board-create-name"
              value={newName}
              maxLength={30}
              placeholder="예: 진로게시판"
              onChange={(e) => {
                setNewName(e.target.value);
                setCreateError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <FieldLabel htmlFor="board-create-guide">
              AI/봇 분류 가이드 (선택)
            </FieldLabel>
            <TextInput
              id="board-create-guide"
              value={newGuide}
              maxLength={120}
              placeholder="예: 취업, 인턴, 진로 고민 질문"
              onChange={(e) => setNewGuide(e.target.value)}
            />
            <GuideHint>
              AI가 어떤 주제의 글을 이 게시판에 올릴지 판단할 때 참고하는 짧은 설명이에요.
            </GuideHint>
            {createError && <ErrorText>{createError}</ErrorText>}
            <ModalFooter>
              <SecondaryButton
                type="button"
                disabled={submitting}
                onClick={() => setCreateOpen(false)}
              >
                취소
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submitting}
                onClick={handleCreate}
              >
                {submitting ? "추가하는 중..." : "추가하기"}
              </PrimaryButton>
            </ModalFooter>
          </ModalBody>
        </AdminModal>

        <AdminModal
          isOpen={Boolean(renameTarget)}
          onClose={() => !submitting && setRenameTarget(null)}
          title="게시판 이름 변경"
        >
          <ModalBody>
            <HelperText>
              기존 게시글과 봇 설정도 새 게시판 이름으로 함께 바뀌어요.
            </HelperText>
            <FieldLabel htmlFor="board-rename-name">새 게시판 이름</FieldLabel>
            <TextInput
              id="board-rename-name"
              value={renameValue}
              maxLength={30}
              onChange={(e) => {
                setRenameValue(e.target.value);
                setRenameError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleRename()}
            />
            <FieldLabel htmlFor="board-rename-guide">
              AI/봇 분류 가이드 (선택)
            </FieldLabel>
            <TextInput
              id="board-rename-guide"
              value={renameGuide}
              maxLength={120}
              placeholder="예: 신입생 입학 준비, OT, 첫 수강신청 질문"
              onChange={(e) => setRenameGuide(e.target.value)}
            />
            <GuideHint>
              AI가 어떤 주제의 글을 이 게시판에 올릴지 판단할 때 참고하는 짧은 설명이에요.
            </GuideHint>
            {renameError && <ErrorText>{renameError}</ErrorText>}
            <ModalFooter>
              <SecondaryButton
                type="button"
                disabled={submitting}
                onClick={() => setRenameTarget(null)}
              >
                취소
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submitting}
                onClick={handleRename}
              >
                {submitting ? "변경하는 중..." : "변경하기"}
              </PrimaryButton>
            </ModalFooter>
          </ModalBody>
        </AdminModal>

        <AdminModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !submitting && setDeleteTarget(null)}
          title="게시판 삭제"
        >
          <ModalBody>
            {deleteTarget && deleteTarget.postCount > 0 ? (
              <>
                <HelperText>
                  {deleteTarget.name}에 게시글{" "}
                  {deleteTarget.postCount.toLocaleString()}건이 남아 있어요.
                  삭제 전에 글을 옮길 게시판을 골라주세요.
                </HelperText>
                <FieldLabel htmlFor="board-migrate-select">
                  글을 옮길 게시판
                </FieldLabel>
                <SelectInput
                  id="board-migrate-select"
                  value={migrateTo}
                  onChange={(e) => {
                    setMigrateTo(e.target.value);
                    setDeleteError(null);
                  }}
                >
                  {migrationOptions.map((opt) => (
                    <option key={opt.id} value={opt.name}>
                      {opt.name}
                    </option>
                  ))}
                </SelectInput>
              </>
            ) : (
              <HelperText>
                {deleteTarget?.name} 게시판을 삭제할까요? 삭제 후에는 되돌릴 수
                없어요.
              </HelperText>
            )}
            {deleteError && <ErrorText>{deleteError}</ErrorText>}
            <ModalFooter>
              <SecondaryButton
                type="button"
                disabled={submitting}
                onClick={() => setDeleteTarget(null)}
              >
                취소
              </SecondaryButton>
              <DangerButton
                type="button"
                disabled={
                  submitting ||
                  (Boolean(deleteTarget && deleteTarget.postCount > 0) &&
                    migrationOptions.length === 0)
                }
                onClick={handleDelete}
              >
                {submitting ? "삭제하는 중..." : "삭제하기"}
              </DangerButton>
            </ModalFooter>
          </ModalBody>
        </AdminModal>
      </Page>
    </AdminLayout>
  );
};

export default MobileAdminBoardPage;

const Page = styled.div`
  min-height: 100dvh;
  padding: 20px 20px calc(32px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const SummaryRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
`;

const SummaryCard = styled.div`
  background: var(--bg-surface, #ffffff);
  border: 1px solid var(--border-subtle, #e5e8eb);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const SummaryLabel = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary, #4e5968);
`;

const SummaryValue = styled.strong`
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary, #191f28);
  font-variant-numeric: tabular-nums;
`;

const ActionBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary, #191f28);
`;

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const BoardRow = styled.div`
  background: var(--bg-surface, #ffffff);
  border: 1px solid var(--border-subtle, #e5e8eb);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const BoardMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const BoardName = styled.span`
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #191f28);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const BoardCount = styled.span`
  font-size: 13px;
  color: var(--text-secondary, #4e5968);
  font-variant-numeric: tabular-nums;
`;

const RowActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const SkeletonRow = styled.div`
  height: 72px;
  border-radius: 16px;
  background: var(--bg-subtle, #f2f4f6);
`;

const StateBox = styled.div`
  padding: 40px 20px;
  border-radius: 16px;
  background: var(--bg-subtle, #f2f4f6);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
`;

const StateText = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--text-secondary, #4e5968);
`;

const BaseButton = styled.button`
  border: none;
  border-radius: 12px;
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 150ms ease, transform 150ms ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const PrimaryButton = styled(BaseButton)`
  background: var(--interactive-primary, #191f28);
  color: var(--text-inverse, #ffffff);
`;

const SecondaryButton = styled(BaseButton)`
  background: var(--bg-subtle, #f2f4f6);
  color: var(--text-primary, #191f28);
`;

const DangerButton = styled(BaseButton)`
  background: #feecef;
  color: #d92d3a;
`;

const ModalBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
`;

const HelperText = styled.p`
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-secondary, #4e5968);
`;

const FieldLabel = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #191f28);
`;

const TextInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--border-subtle, #e5e8eb);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 15px;
  color: var(--text-primary, #191f28);
  background: var(--bg-surface, #ffffff);

  &:focus {
    outline: none;
    border-color: var(--interactive-primary, #191f28);
  }
`;

const SelectInput = styled.select`
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--border-subtle, #e5e8eb);
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 15px;
  color: var(--text-primary, #191f28);
  background: var(--bg-surface, #ffffff);
`;

const ErrorText = styled.p`
  margin: 0;
  font-size: 13px;
  color: #d92d3a;
`;

const ModalFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
`;

const GuideText = styled.span`
  font-size: 12px;
  color: var(--text-secondary, #4e5968);
  word-break: break-word;
`;

const SectionHint = styled.p`
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary, #6b7684);
`;

const GuideHint = styled.span`
  margin-top: -6px;
  font-size: 11px;
  color: #8b95a1;
`;

const PolicyChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
`;

const PolicyChip = styled.button<{ $active: boolean }>`
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid ${({ $active }) => ($active ? "#191f28" : "#d1d6db")};
  background: ${({ $active }) => ($active ? "#191f28" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
