import { useCallback, useEffect, useState } from "react";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import AdminLayout from "@/components/admin/AdminLayout";
import AdminModal from "@/components/admin/AdminModal";
import AiCurationLogPanel from "@/components/admin/communityBot/AiCurationLogPanel";
import BotDryRunPreviewModal from "@/components/admin/communityBot/BotDryRunPreviewModal";
import BotFormModal from "@/components/admin/communityBot/BotFormModal";
import BotMasterControlBar from "@/components/admin/communityBot/BotMasterControlBar";
import BotPolicyPanel from "@/components/admin/communityBot/BotPolicyPanel";
import { formatTriggerStatus } from "@/components/admin/communityBot/botLabels";
import {
  createCommunityBot,
  deleteCommunityBotPost,
  deleteCommunityBotReply,
  getAdminCategories,
  getAiCurationLogs,
  getCommunityBotActivity,
  getCommunityBotPolicy,
  getCommunityBots,
  seedDefaultCommunityBots,
  toggleCommunityBot,
  triggerAiCuration,
  triggerAiCurationPreview,
  triggerCommunityBotPost,
  triggerCommunityBotPostPreview,
  triggerCommunityBotReply,
  updateCommunityBot,
  updateCommunityBotFlags,
  updateCommunityBotPolicy,
} from "@/apis/admin";
import { useHeader } from "@/context/HeaderContext";
import {
  AdminBoardCategory,
  AiCurationLogItem,
  BotTriggerResult,
  CommunityBotActivity,
  CommunityBotFlags,
  CommunityBotPayload,
  CommunityBotPolicy,
  CommunityBotPolicyOverview,
  CommunityBotProfile,
} from "@/types/admin";

type AdminTab = "personas" | "policy" | "logs";

const EMPTY_FORM: CommunityBotPayload = {
  code: "",
  displayName: "",
  personaRole: "",
  tonePrompt: "",
  preferredCategories: "자유게시판",
  dailyPostLimit: 1,
  dailyReplyLimit: 2,
  enabled: true,
  allowBotSeedReply: true,
};

const FALLBACK_BOARDS = ["자유게시판", "정보게시판", "기숙사", "새내기게시판"];

const MobileAdminCommunityBotPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminTab>("personas");

  const [bots, setBots] = useState<CommunityBotProfile[]>([]);
  const [boards, setBoards] = useState<AdminBoardCategory[]>([]);
  const [overview, setOverview] = useState<CommunityBotPolicyOverview | null>(null);
  const [logs, setLogs] = useState<AiCurationLogItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [policySaving, setPolicySaving] = useState(false);
  const [flagUpdating, setFlagUpdating] = useState<keyof CommunityBotFlags | null>(null);
  const [triggering, setTriggering] = useState<
    "post" | "post_preview" | "reply" | "ai" | "ai_preview" | null
  >(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBot, setEditingBot] = useState<CommunityBotProfile | null>(null);
  const [form, setForm] = useState<CommunityBotPayload>(EMPTY_FORM);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLabel, setPreviewLabel] = useState("");
  const [previewResult, setPreviewResult] = useState<BotTriggerResult | null>(null);

  const [activityOpen, setActivityOpen] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activity, setActivity] = useState<CommunityBotActivity | null>(null);

  useHeader({
    title: "커뮤니티 봇 관리",
    hasback: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [botsRes, policyRes, catsRes] = await Promise.all([
        getCommunityBots(),
        getCommunityBotPolicy().catch(() => null),
        getAdminCategories().catch(() => null),
      ]);
      setBots(Array.isArray(botsRes.data) ? botsRes.data : []);
      if (policyRes?.data) {
        setOverview(policyRes.data);
      }
      if (catsRes?.data && Array.isArray(catsRes.data)) {
        setBoards(catsRes.data);
      }
    } catch {
      setErrorMsg("봇 목록을 불러오지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError(null);
    try {
      const res = await getAiCurationLogs(30);
      setLogs(Array.isArray(res.data) ? res.data : []);
    } catch {
      setLogsError("AI 채점 로그를 불러오지 못했어요.");
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeTab === "logs" && logs.length === 0 && !logsLoading) {
      loadLogs();
    }
  }, [activeTab, logs.length, logsLoading, loadLogs]);

  const botAllowedBoards = boards.filter((b) => b.botPostEnabled).map((b) => b.name);
  const aiAllowedBoards = boards.filter((b) => b.aiPostEnabled).map((b) => b.name);
  const allBoardNames = boards.map((b) => b.name);

  const handleToggleFlag = async (key: keyof CommunityBotFlags, next: boolean) => {
    if (!overview) return;
    const prev = overview;
    setFlagUpdating(key);
    setOverview({ ...overview, flags: { ...overview.flags, [key]: next } });
    try {
      const res = await updateCommunityBotFlags({ [key]: next });
      setOverview((curr) => (curr ? { ...curr, flags: res.data } : curr));
    } catch {
      setOverview(prev);
      void showAlert("마스터 스위치 변경에 실패했어요.");
    } finally {
      setFlagUpdating(null);
    }
  };

  const handleSavePolicy = async (next: CommunityBotPolicy) => {
    setPolicySaving(true);
    try {
      const res = await updateCommunityBotPolicy(next);
      setOverview((curr) => (curr ? { ...curr, policy: res.data } : curr));
      void showAlert("운영 정책을 저장했어요.");
    } catch {
      void showAlert("운영 정책 저장에 실패했어요. 입력 값과 대상 게시판을 확인해 주세요.");
    } finally {
      setPolicySaving(false);
    }
  };

  const handleTriggerPost = async () => {
    setTriggering("post");
    try {
      const res = await triggerCommunityBotPost(false);
      void showAlert(formatTriggerStatus(String(res.data?.status ?? "")));
      await loadAll();
    } catch {
      void showAlert("게시글 생성 실행에 실패했어요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerPostPreview = async () => {
    setTriggering("post_preview");
    try {
      const res = await triggerCommunityBotPostPreview();
      setPreviewLabel("익명 봇 글");
      setPreviewResult(res.data);
      setPreviewOpen(true);
    } catch {
      void showAlert("글 미리보기 생성에 실패했어요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerReply = async () => {
    setTriggering("reply");
    try {
      const res = await triggerCommunityBotReply(false);
      void showAlert(formatTriggerStatus(String(res.data?.status ?? "")));
      await loadAll();
    } catch {
      void showAlert("댓글 생성 실행에 실패했어요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerAi = async () => {
    setTriggering("ai");
    try {
      const res = await triggerAiCuration(false);
      void showAlert(formatTriggerStatus(String(res.data?.status ?? "")));
      await loadAll();
      if (activeTab === "logs") await loadLogs();
    } catch {
      void showAlert("횃불이 AI 스캔 실행에 실패했어요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerAiPreview = async () => {
    setTriggering("ai_preview");
    try {
      const res = await triggerAiCurationPreview();
      setPreviewLabel("횃불이 AI");
      setPreviewResult(res.data);
      setPreviewOpen(true);
    } catch {
      void showAlert("횃불이 AI 미리보기 실행에 실패했어요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await seedDefaultCommunityBots();
      setBots(Array.isArray(res.data) ? res.data : []);
    } catch {
      void showAlert("기본 10종 페르소나 동기화에 실패했어요.");
    } finally {
      setSeeding(false);
    }
  };

  const openCreateModal = () => {
    setEditingBot(null);
    setForm({
      ...EMPTY_FORM,
      preferredCategories: botAllowedBoards[0] || "자유게시판",
    });
    setFormOpen(true);
  };

  const openEditModal = (bot: CommunityBotProfile) => {
    setEditingBot(bot);
    setForm({
      code: bot.code,
      displayName: bot.displayName,
      personaRole: bot.personaRole,
      tonePrompt: bot.tonePrompt,
      preferredCategories: bot.preferredCategories,
      dailyPostLimit: bot.dailyPostLimit,
      dailyReplyLimit: bot.dailyReplyLimit,
      enabled: bot.enabled,
      allowBotSeedReply: bot.allowBotSeedReply,
    });
    setFormOpen(true);
  };

  const handleSaveBot = async () => {
    if (
      !form.displayName.trim() ||
      !form.personaRole.trim() ||
      !form.tonePrompt.trim() ||
      (!editingBot && !form.code?.trim())
    ) {
      void showAlert("코드, 이름, 역할, 말투 지침을 입력해 주세요.");
      return;
    }
    setSubmitting(true);
    try {
      const payload: CommunityBotPayload = {
        ...form,
        code: editingBot ? undefined : form.code?.trim(),
        displayName: form.displayName.trim(),
        personaRole: form.personaRole.trim(),
        tonePrompt: form.tonePrompt.trim(),
        preferredCategories: form.preferredCategories.trim() || "자유게시판",
      };
      if (editingBot) {
        await updateCommunityBot(editingBot.id, payload);
      } else {
        await createCommunityBot(payload);
      }
      setFormOpen(false);
      await loadAll();
    } catch {
      void showAlert("봇 설정 저장에 실패했어요.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBot = async (botId: number) => {
    try {
      const res = await toggleCommunityBot(botId);
      setBots((curr) => curr.map((b) => (b.id === botId ? res.data : b)));
    } catch {
      void showAlert("봇 상태 변경에 실패했어요.");
    }
  };

  const openActivity = async (botId: number) => {
    setActivityOpen(true);
    setActivityLoading(true);
    setActivity(null);
    try {
      const res = await getCommunityBotActivity(botId);
      setActivity(res.data);
    } catch {
      void showAlert("활동 내역을 불러오지 못했어요.");
      setActivityOpen(false);
    } finally {
      setActivityLoading(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    const confirmed = await showConfirm("이 게시글을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteCommunityBotPost(postId);
      setActivity((curr) =>
        curr ? { ...curr, posts: curr.posts.filter((p) => p.id !== postId) } : curr,
      );
      await loadAll();
    } catch {
      void showAlert("게시글 삭제에 실패했어요.");
    }
  };

  const handleDeleteReply = async (replyId: number) => {
    const confirmed = await showConfirm("이 댓글을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteCommunityBotReply(replyId);
      setActivity((curr) =>
        curr
          ? { ...curr, replies: curr.replies.filter((r) => r.id !== replyId) }
          : curr,
      );
      await loadAll();
    } catch {
      void showAlert("댓글 삭제에 실패했어요.");
    }
  };

  const openPostDetail = (postId: number) => {
    navigate(`/home/tips/${postId}`);
  };

  const activeCount = bots.filter((b) => b.enabled).length;

  return (
    <AdminLayout>
      <Page>
        <BotMasterControlBar
          flags={overview?.flags ?? null}
          todayBotPosts={overview?.todayBotPosts ?? 0}
          dailyBotLimit={overview?.policy.dailyPostLimit ?? 20}
          todayAiPosts={overview?.todayAiPosts ?? 0}
          dailyAiLimit={overview?.policy.aiDailyPostLimit ?? 4}
          flagUpdating={flagUpdating}
          triggering={triggering}
          onToggleFlag={handleToggleFlag}
          onTriggerPost={handleTriggerPost}
          onTriggerPostPreview={handleTriggerPostPreview}
          onTriggerReply={handleTriggerReply}
          onTriggerAi={handleTriggerAi}
          onTriggerAiPreview={handleTriggerAiPreview}
        />

        <TabBar>
          <TabButton
            type="button"
            $active={activeTab === "personas"}
            onClick={() => setActiveTab("personas")}
          >
            페르소나 ({activeCount}/{bots.length})
          </TabButton>
          <TabButton
            type="button"
            $active={activeTab === "policy"}
            onClick={() => setActiveTab("policy")}
          >
            운영 정책
          </TabButton>
          <TabButton
            type="button"
            $active={activeTab === "logs"}
            onClick={() => setActiveTab("logs")}
          >
            AI 채점 로그
          </TabButton>
        </TabBar>

        {activeTab === "personas" && (
          <>
            <ActionBar>
              <div>
                <SubTitle>등록된 봇</SubTitle>
                <SectionHint>
                  페르소나마다 말투와 선호 게시판을 다르게 설정할 수 있어요. 중지하면 자동 발행에서 제외돼요.
                </SectionHint>
              </div>
              <BtnGroup>
                <SecondaryBtn type="button" disabled={seeding} onClick={handleSeedDefaults}>
                  {seeding ? "동기화 중..." : "기본 10종 동기화"}
                </SecondaryBtn>
                <PrimaryBtn type="button" onClick={openCreateModal}>
                  봇 추가
                </PrimaryBtn>
              </BtnGroup>
            </ActionBar>

            {errorMsg && <ErrorBox>{errorMsg}</ErrorBox>}

            {loading ? (
              <EmptyBox>봇 목록을 불러오는 중입니다.</EmptyBox>
            ) : bots.length === 0 ? (
              <EmptyBox>등록된 봇이 없습니다.</EmptyBox>
            ) : (
              <BotList>
                {bots.map((bot) => (
                  <BotCard key={bot.id}>
                    <BotHeader>
                      <div>
                        <BotName>{bot.displayName}</BotName>
                        <BotCode>
                          {bot.code} · {bot.personaRole}
                        </BotCode>
                      </div>
                      <StatusChip
                        type="button"
                        $active={bot.enabled}
                        onClick={() => handleToggleBot(bot.id)}
                      >
                        {bot.enabled ? "활성" : "중지"}
                      </StatusChip>
                    </BotHeader>
                    <BotMeta>
                      선호: {bot.preferredCategories} · 오늘 글 {bot.todayPostCount}/
                      {bot.dailyPostLimit}, 댓글 {bot.todayReplyCount}/
                      {bot.dailyReplyLimit}
                    </BotMeta>
                    <CardActions>
                      <SmallBtn type="button" onClick={() => openActivity(bot.id)}>
                        활동 내역
                      </SmallBtn>
                      <SmallBtn type="button" onClick={() => openEditModal(bot)}>
                        수정
                      </SmallBtn>
                    </CardActions>
                  </BotCard>
                ))}
              </BotList>
            )}
          </>
        )}

        {activeTab === "policy" && (
          <BotPolicyPanel
            policy={overview?.policy ?? null}
            aiBoards={aiAllowedBoards}
            allBoards={allBoardNames}
            saving={policySaving}
            onSave={handleSavePolicy}
          />
        )}

        {activeTab === "logs" && (
          <AiCurationLogPanel
            logs={logs}
            loading={logsLoading}
            errorMsg={logsError}
            onRefresh={loadLogs}
            onOpenPost={openPostDetail}
          />
        )}

        <BotFormModal
          isOpen={formOpen}
          editingBot={editingBot}
          form={form}
          availableBoards={botAllowedBoards.length > 0 ? botAllowedBoards : FALLBACK_BOARDS}
          submitting={submitting}
          onChange={setForm}
          onSave={handleSaveBot}
          onClose={() => setFormOpen(false)}
        />

        <BotDryRunPreviewModal
          isOpen={previewOpen}
          label={previewLabel}
          result={previewResult}
          onClose={() => setPreviewOpen(false)}
        />

        <AdminModal
          isOpen={activityOpen}
          onClose={() => setActivityOpen(false)}
          title={activity ? `${activity.displayName} 활동 내역` : "활동 내역"}
        >
          {activityLoading || !activity ? (
            <EmptyBox>활동 내역을 불러오는 중입니다.</EmptyBox>
          ) : (
            <ActivityWrap>
              <SubTitle>최근 게시글 ({activity.posts.length})</SubTitle>
              {activity.posts.length === 0 ? (
                <Muted>작성한 게시글이 없습니다.</Muted>
              ) : (
                activity.posts.map((p) => (
                  <ActivityRow key={`p-${p.id}`}>
                    <div>
                      <ActivityTitle>{p.title}</ActivityTitle>
                      <Muted>
                        {p.category} · {p.createdAt.replace("T", " ").slice(0, 16)}
                      </Muted>
                    </div>
                    <DeleteBtn type="button" onClick={() => handleDeletePost(p.id)}>
                      삭제
                    </DeleteBtn>
                  </ActivityRow>
                ))
              )}

              <SubTitle>최근 댓글 ({activity.replies.length})</SubTitle>
              {activity.replies.length === 0 ? (
                <Muted>작성한 댓글이 없습니다.</Muted>
              ) : (
                activity.replies.map((r) => (
                  <ActivityRow key={`r-${r.id}`}>
                    <div>
                      <ActivityTitle>{r.content}</ActivityTitle>
                      <Muted>
                        {r.title} · {r.createdAt.replace("T", " ").slice(0, 16)}
                      </Muted>
                    </div>
                    <DeleteBtn type="button" onClick={() => handleDeleteReply(r.id)}>
                      삭제
                    </DeleteBtn>
                  </ActivityRow>
                ))
              )}
            </ActivityWrap>
          )}
        </AdminModal>
      </Page>
    </AdminLayout>
  );
};

export default MobileAdminCommunityBotPage;

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  padding-bottom: calc(32px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  max-width: 960px;
  margin: 0 auto;
`;

const TabBar = styled.div`
  display: flex;
  gap: 6px;
  border-bottom: 1px solid #e5e8eb;
  padding-bottom: 8px;
`;

const TabButton = styled.button<{ $active: boolean }>`
  padding: 8px 14px;
  border-radius: 10px;
  border: none;
  background: ${({ $active }) => ($active ? "#191f28" : "transparent")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
`;

const ActionBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const BtnGroup = styled.div`
  display: flex;
  gap: 8px;
`;

const SubTitle = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #191f28;
`;

const SectionHint = styled.p`
  margin: 2px 0 0;
  font-size: 12px;
  color: #6b7684;
`;

const PrimaryBtn = styled.button`
  padding: 8px 14px;
  border-radius: 10px;
  border: none;
  background: #191f28;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
`;

const SecondaryBtn = styled.button`
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  background: #ffffff;
  color: #191f28;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const BotList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const BotCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e5e8eb;
`;

const BotHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
`;

const BotName = styled.div`
  font-size: 15px;
  font-weight: 600;
  color: #191f28;
`;

const BotCode = styled.div`
  font-size: 12px;
  color: #6b7684;
`;

const BotMeta = styled.div`
  font-size: 13px;
  color: #4e5968;
`;

const StatusChip = styled.button<{ $active: boolean }>`
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid ${({ $active }) => ($active ? "#191f28" : "#d1d6db")};
  background: ${({ $active }) => ($active ? "#191f28" : "#ffffff")};
  color: ${({ $active }) => ($active ? "#ffffff" : "#4e5968")};
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const CardActions = styled.div`
  display: flex;
  gap: 8px;
`;

const SmallBtn = styled.button`
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #d1d6db;
  background: #ffffff;
  color: #191f28;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const ActivityWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 420px;
  overflow-y: auto;
`;

const ActivityRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f9fafb;
`;

const ActivityTitle = styled.div`
  font-size: 13px;
  font-weight: 500;
  color: #191f28;
  word-break: break-word;
`;

const Muted = styled.div`
  font-size: 12px;
  color: #6b7684;
`;

const DeleteBtn = styled.button`
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #f3c6cb;
  background: #ffffff;
  color: #d93025;
  font-size: 12px;
  cursor: pointer;
`;

const EmptyBox = styled.div`
  padding: 28px 16px;
  text-align: center;
  color: #6b7684;
  font-size: 14px;
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #e5e8eb;
`;

const ErrorBox = styled.div`
  padding: 12px 14px;
  border-radius: 10px;
  background: #fef2f2;
  color: #d93025;
  font-size: 13px;
`;
