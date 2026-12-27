import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import AdminLayout from "@/components/admin/AdminLayout";
import AdminModal from "@/components/admin/AdminModal";
import {
  createCommunityBot,
  deleteCommunityBotPost,
  deleteCommunityBotReply,
  getCommunityBotActivity,
  getCommunityBots,
  seedDefaultCommunityBots,
  toggleCommunityBot,
  triggerAiCuration,
  triggerCommunityBotPost,
  triggerCommunityBotReply,
  updateCommunityBot,
} from "@/apis/admin";
import { ROUTES } from "@/constants/routes";
import { useHeader } from "@/context/HeaderContext";
import {
  CommunityBotActivity,
  CommunityBotPayload,
  CommunityBotProfile,
} from "@/types/admin";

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

const MobileAdminCommunityBotPage = () => {
  const navigate = useNavigate();
  const [bots, setBots] = useState<CommunityBotProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [triggering, setTriggering] = useState<"post" | "reply" | "ai" | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBot, setEditingBot] = useState<CommunityBotProfile | null>(null);
  const [form, setForm] = useState<CommunityBotPayload>(EMPTY_FORM);

  const [activityOpen, setActivityOpen] = useState(false);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activity, setActivity] = useState<CommunityBotActivity | null>(null);

  useHeader({
    title: "커뮤니티 봇 관리",
    hasback: true,
  });

  const loadBots = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getCommunityBots();
      setBots(Array.isArray(res.data) ? res.data : []);
    } catch {
      setErrorMsg("봇 목록을 불러오지 못했어요. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBots();
  }, [loadBots]);

  const activeCount = bots.filter((b) => b.enabled).length;
  const todayPosts = bots.reduce((sum, b) => sum + (b.todayPostCount || 0), 0);
  const todayReplies = bots.reduce((sum, b) => sum + (b.todayReplyCount || 0), 0);

  const openCreateModal = () => {
    setEditingBot(null);
    setForm(EMPTY_FORM);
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

  const handleSave = async () => {
    if (
      !form.displayName.trim() ||
      !form.personaRole.trim() ||
      !form.tonePrompt.trim() ||
      (!editingBot && !form.code?.trim())
    ) {
      alert("코드, 이름, 역할, 말투 지침을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingBot) {
        await updateCommunityBot(editingBot.id, {
          ...form,
          displayName: form.displayName.trim(),
          personaRole: form.personaRole.trim(),
          tonePrompt: form.tonePrompt.trim(),
          preferredCategories: form.preferredCategories.trim() || "자유게시판",
        });
      } else {
        await createCommunityBot({
          ...form,
          code: form.code?.trim(),
          displayName: form.displayName.trim(),
          personaRole: form.personaRole.trim(),
          tonePrompt: form.tonePrompt.trim(),
          preferredCategories: form.preferredCategories.trim() || "자유게시판",
        });
      }
      setFormOpen(false);
      await loadBots();
    } catch {
      alert("봇 설정 저장에 실패했어요.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await seedDefaultCommunityBots();
      setBots(Array.isArray(res.data) ? res.data : []);
    } catch {
      alert("기본 10종 페르소나 동기화에 실패했어요.");
    } finally {
      setSeeding(false);
    }
  };

  const handleTriggerPost = async () => {
    setTriggering("post");
    try {
      const res = await triggerCommunityBotPost(false);
      const data = res.data || {};
      if (data.status === "ok") {
        alert(`글 생성 완료: [${data.category ?? ""}] ${data.title ?? ""}`);
      } else {
        alert(`실행 결과: ${String(data.status ?? "unknown")}`);
      }
      await loadBots();
    } catch {
      alert("글 즉시 생성 요청에 실패했어요. Feature Flag와 에이전트 연결 설정을 확인해 주세요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerReply = async () => {
    setTriggering("reply");
    try {
      const res = await triggerCommunityBotReply(false);
      const data = res.data || {};
      if (data.status === "ok") {
        alert(`댓글 생성 완료: ${String(data.reply ?? "")}`);
      } else {
        alert(`실행 결과: ${String(data.status ?? "unknown")}`);
      }
      await loadBots();
    } catch {
      alert("댓글 즉시 실행 요청에 실패했어요. Feature Flag와 에이전트 연결 설정을 확인해 주세요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleTriggerAiCurate = async () => {
    setTriggering("ai");
    try {
      const res = await triggerAiCuration(false);
      const data = res.data || {};
      if (data.status === "ok") {
        alert(
          `횃불이 AI 발행 완료 (${String(data.score ?? "")}점 / ${String(data.decision ?? "")}): ${String(data.title ?? "")}`,
        );
      } else {
        alert(`횃불이 AI 스캔 결과: ${String(data.status ?? "unknown")}`);
      }
      await loadBots();
    } catch {
      alert("횃불이 AI 이슈 스캔에 실패했어요. COMMUNITY_AI_POST_ENABLED 플래그와 에이전트 연결을 확인해 주세요.");
    } finally {
      setTriggering(null);
    }
  };

  const handleToggle = async (bot: CommunityBotProfile) => {
    try {
      await toggleCommunityBot(bot.id);
      setBots((prev) =>
        prev.map((item) =>
          item.id === bot.id ? { ...item, enabled: !item.enabled } : item,
        ),
      );
    } catch {
      alert("상태 변경에 실패했어요.");
    }
  };

  const openActivityModal = async (bot: CommunityBotProfile) => {
    setActivityOpen(true);
    setActivityLoading(true);
    setActivity(null);
    try {
      const res = await getCommunityBotActivity(bot.id);
      setActivity(res.data);
    } catch {
      alert("활동 내역을 불러오지 못했어요.");
      setActivityOpen(false);
    } finally {
      setActivityLoading(false);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (!window.confirm("이 게시글을 삭제할까요?")) return;
    try {
      await deleteCommunityBotPost(postId);
      setActivity((prev) =>
        prev
          ? { ...prev, posts: prev.posts.filter((p) => p.id !== postId) }
          : null,
      );
      await loadBots();
    } catch {
      alert("게시글 삭제에 실패했어요.");
    }
  };

  const handleDeleteReply = async (replyId: number) => {
    if (!window.confirm("이 댓글을 삭제할까요?")) return;
    try {
      await deleteCommunityBotReply(replyId);
      setActivity((prev) =>
        prev
          ? { ...prev, replies: prev.replies.filter((r) => r.id !== replyId) }
          : null,
      );
      await loadBots();
    } catch {
      alert("댓글 삭제에 실패했어요.");
    }
  };

  return (
    <AdminLayout>
      <PageWrapper>
        <TopBar>
          <div>
            <PageTitle>커뮤니티 봇 관리</PageTitle>
            <PageSub>
              페르소나별 활성 상태, 말투 지침, 일일 발행 상한을 조정합니다
            </PageSub>
          </div>
          <TopActions>
            <SecondaryBtn
              type="button"
              onClick={() => navigate(ROUTES.ADMIN.FEATURE_FLAGS)}
            >
              전체 스위치
            </SecondaryBtn>
            <SecondaryBtn
              type="button"
              disabled={triggering !== null}
              onClick={handleTriggerPost}
            >
              {triggering === "post" ? "글 생성 중..." : "글 1건 생성"}
            </SecondaryBtn>
            <SecondaryBtn
              type="button"
              disabled={triggering !== null}
              onClick={handleTriggerReply}
            >
              {triggering === "reply" ? "댓글 실행 중..." : "댓글 1건 실행"}
            </SecondaryBtn>
            <SecondaryBtn
              type="button"
              onClick={handleTriggerAiCurate}
              disabled={triggering !== null}
            >
              {triggering === "ai" ? "AI 스캔 중..." : "횃불이 AI 이슈 스캔"}
            </SecondaryBtn>
            <SecondaryBtn
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaults}
            >
              {seeding ? "동기화 중..." : "기본 10종 동기화"}
            </SecondaryBtn>
            <PrimaryBtn type="button" onClick={openCreateModal}>
              새 봇 추가
            </PrimaryBtn>
          </TopActions>
        </TopBar>

        <SummaryRow>
          <SummaryCard>
            <SummaryLabel>활성 봇</SummaryLabel>
            <SummaryValue>
              {activeCount} / {bots.length}
            </SummaryValue>
          </SummaryCard>
          <SummaryCard>
            <SummaryLabel>오늘 작성 글</SummaryLabel>
            <SummaryValue>{todayPosts}</SummaryValue>
          </SummaryCard>
          <SummaryCard>
            <SummaryLabel>오늘 작성 댓글</SummaryLabel>
            <SummaryValue>{todayReplies}</SummaryValue>
          </SummaryCard>
        </SummaryRow>

        {loading && <StateBox>목록을 불러오는 중입니다...</StateBox>}

        {!loading && errorMsg && (
          <StateBox>
            <div>{errorMsg}</div>
            <SecondaryBtn type="button" onClick={loadBots}>
              다시 시도
            </SecondaryBtn>
          </StateBox>
        )}

        {!loading && !errorMsg && bots.length === 0 && (
          <StateBox>
            <div>등록된 커뮤니티 봇이 없습니다</div>
            <TopActions>
              <SecondaryBtn
                type="button"
                disabled={seeding}
                onClick={handleSeedDefaults}
              >
                {seeding ? "동기화 중..." : "기본 10종 동기화"}
              </SecondaryBtn>
              <PrimaryBtn type="button" onClick={openCreateModal}>
                첫 봇 추가하기
              </PrimaryBtn>
            </TopActions>
          </StateBox>
        )}

        {!loading && !errorMsg && bots.length > 0 && (
          <BotList>
            {bots.map((bot) => (
              <BotCard key={bot.id} $disabled={!bot.enabled}>
                <BotHeader>
                  <BotTitleGroup>
                    <BotName>{bot.displayName}</BotName>
                    <MetaTag>{bot.code}</MetaTag>
                    <MetaTag>{bot.personaRole}</MetaTag>
                  </BotTitleGroup>
                  <ToggleBtn
                    type="button"
                    $enabled={bot.enabled}
                    onClick={() => handleToggle(bot)}
                  >
                    {bot.enabled ? "켜짐" : "꺼짐"}
                  </ToggleBtn>
                </BotHeader>

                <ToneText>{bot.tonePrompt}</ToneText>

                <InfoRow>
                  <InfoItem>카테고리: {bot.preferredCategories}</InfoItem>
                  <InfoItem>
                    글 {bot.todayPostCount}/{bot.dailyPostLimit} (누적{" "}
                    {bot.totalPostCount})
                  </InfoItem>
                  <InfoItem>
                    댓글 {bot.todayReplyCount}/{bot.dailyReplyLimit} (누적{" "}
                    {bot.totalReplyCount})
                  </InfoItem>
                  <InfoItem>
                    마중물 댓글: {bot.allowBotSeedReply ? "허용" : "제외"}
                  </InfoItem>
                </InfoRow>

                <CardActions>
                  <ActionBtn type="button" onClick={() => openEditModal(bot)}>
                    설정 수정
                  </ActionBtn>
                  <ActionBtn
                    type="button"
                    onClick={() => openActivityModal(bot)}
                  >
                    활동 내역
                  </ActionBtn>
                </CardActions>
              </BotCard>
            ))}
          </BotList>
        )}

        <AdminModal
          isOpen={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingBot ? "봇 설정 수정" : "새 봇 추가"}
        >
          <FormGrid>
            {!editingBot && (
              <Field>
                <Label>봇 코드</Label>
                <Input
                  value={form.code || ""}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="persona_007"
                />
              </Field>
            )}
            <Field>
              <Label>표시 이름</Label>
              <Input
                value={form.displayName}
                onChange={(e) =>
                  setForm({ ...form, displayName: e.target.value })
                }
                placeholder="자취생 질문형"
              />
            </Field>
            <Field>
              <Label>역할</Label>
              <Input
                value={form.personaRole}
                onChange={(e) =>
                  setForm({ ...form, personaRole: e.target.value })
                }
                placeholder="자취 학생"
              />
            </Field>
            <Field>
              <Label>선호 카테고리 (쉼표 구분)</Label>
              <Input
                value={form.preferredCategories}
                onChange={(e) =>
                  setForm({ ...form, preferredCategories: e.target.value })
                }
                placeholder="자유게시판,기숙사"
              />
            </Field>
            <Field>
              <Label>말투 지침</Label>
              <TextArea
                rows={4}
                value={form.tonePrompt}
                onChange={(e) =>
                  setForm({ ...form, tonePrompt: e.target.value })
                }
                placeholder="익명 게시판에서 쓰는 자연스러운 구어체 지침"
              />
            </Field>
            <LimitRow>
              <Field>
                <Label>일일 글 상한</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.dailyPostLimit}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dailyPostLimit: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
              <Field>
                <Label>일일 댓글 상한</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.dailyReplyLimit}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      dailyReplyLimit: Number(e.target.value) || 0,
                    })
                  }
                />
              </Field>
            </LimitRow>
            <CheckboxRow>
              <input
                type="checkbox"
                id="allow-seed-reply"
                checked={form.allowBotSeedReply}
                onChange={(e) =>
                  setForm({ ...form, allowBotSeedReply: e.target.checked })
                }
              />
              <label htmlFor="allow-seed-reply">
                다른 봇 글에 마중물 댓글 허용
              </label>
            </CheckboxRow>
            <ModalFooter>
              <SecondaryBtn type="button" onClick={() => setFormOpen(false)}>
                취소
              </SecondaryBtn>
              <PrimaryBtn
                type="button"
                disabled={submitting}
                onClick={handleSave}
              >
                {submitting ? "저장 중..." : "저장하기"}
              </PrimaryBtn>
            </ModalFooter>
          </FormGrid>
        </AdminModal>

        <AdminModal
          isOpen={activityOpen}
          onClose={() => setActivityOpen(false)}
          title={activity ? `${activity.displayName} 활동 내역` : "활동 내역"}
        >
          {activityLoading && <StateBox>불러오는 중입니다...</StateBox>}
          {!activityLoading && activity && (
            <ActivityWrap>
              <SectionTitle>최근 게시글 ({activity.posts.length})</SectionTitle>
              {activity.posts.length === 0 ? (
                <EmptyLine>작성한 게시글이 없습니다</EmptyLine>
              ) : (
                activity.posts.map((item) => (
                  <ActivityRow key={`p-${item.id}`}>
                    <ActivityBody>
                      <ActivityTitle>
                        [{item.category}] {item.title}
                      </ActivityTitle>
                      <ActivityContent>{item.content}</ActivityContent>
                    </ActivityBody>
                    <DangerBtn
                      type="button"
                      onClick={() => handleDeletePost(item.id)}
                    >
                      삭제
                    </DangerBtn>
                  </ActivityRow>
                ))
              )}

              <SectionTitle>최근 댓글 ({activity.replies.length})</SectionTitle>
              {activity.replies.length === 0 ? (
                <EmptyLine>작성한 댓글이 없습니다</EmptyLine>
              ) : (
                activity.replies.map((item) => (
                  <ActivityRow key={`r-${item.id}`}>
                    <ActivityBody>
                      <ActivityTitle>
                        {item.title || `게시글 #${item.postId ?? "-"}`}
                      </ActivityTitle>
                      <ActivityContent>{item.content}</ActivityContent>
                    </ActivityBody>
                    <DangerBtn
                      type="button"
                      onClick={() => handleDeleteReply(item.id)}
                    >
                      삭제
                    </DangerBtn>
                  </ActivityRow>
                ))
              )}
            </ActivityWrap>
          )}
        </AdminModal>
      </PageWrapper>
    </AdminLayout>
  );
};

export default MobileAdminCommunityBotPage;

const PageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px;
  padding-bottom: calc(32px + env(safe-area-inset-bottom, 0px));
`;

const TopBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
`;

const PageTitle = styled.h1`
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #191f28);
`;

const PageSub = styled.p`
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-secondary, #4e5968);
`;

const TopActions = styled.div`
  display: flex;
  gap: 8px;
`;

const SummaryRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
`;

const SummaryCard = styled.div`
  padding: 16px;
  border-radius: 16px;
  background: var(--bg-subtle, #f2f4f6);
`;

const SummaryLabel = styled.div`
  font-size: 12px;
  color: var(--text-tertiary, #6b7684);
`;

const SummaryValue = styled.div`
  margin-top: 6px;
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary, #191f28);
`;

const BotList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const BotCard = styled.div<{ $disabled: boolean }>`
  padding: 16px;
  border-radius: 16px;
  background: var(--bg-surface, #ffffff);
  border: 1px solid var(--border-subtle, #e5e8eb);
  opacity: ${({ $disabled }) => ($disabled ? 0.65 : 1)};
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const BotHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
`;

const BotTitleGroup = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
`;

const BotName = styled.span`
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary, #191f28);
`;

const MetaTag = styled.span`
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--bg-subtle, #f2f4f6);
  color: var(--text-secondary, #4e5968);
`;

const ToneText = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary, #4e5968);
`;

const InfoRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-tertiary, #6b7684);
`;

const InfoItem = styled.span``;

const CardActions = styled.div`
  display: flex;
  gap: 8px;
  margin-top: 2px;
`;

const ToggleBtn = styled.button<{ $enabled: boolean }>`
  padding: 6px 12px;
  border-radius: 10px;
  border: none;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  background: ${({ $enabled }) => ($enabled ? "#191f28" : "#e5e8eb")};
  color: ${({ $enabled }) => ($enabled ? "#ffffff" : "#4e5968")};
`;

const PrimaryBtn = styled.button`
  padding: 8px 14px;
  border-radius: 10px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: #191f28;
  color: #ffffff;
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const SecondaryBtn = styled.button`
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: #ffffff;
  color: #191f28;
`;

const ActionBtn = styled.button`
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #e5e8eb;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  background: #f9fafb;
  color: #191f28;
`;

const DangerBtn = styled.button`
  padding: 6px 10px;
  border-radius: 8px;
  border: none;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  background: #feecef;
  color: #c92a2a;
  flex-shrink: 0;
`;

const StateBox = styled.div`
  padding: 36px 20px;
  border-radius: 16px;
  background: var(--bg-subtle, #f2f4f6);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  color: var(--text-secondary, #4e5968);
`;

const FormGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
`;

const Label = styled.label`
  font-size: 12px;
  font-weight: 600;
  color: #4e5968;
`;

const Input = styled.input`
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 14px;
`;

const TextArea = styled.textarea`
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 14px;
  resize: vertical;
`;

const LimitRow = styled.div`
  display: flex;
  gap: 12px;
`;

const CheckboxRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #191f28;
`;

const ModalFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
`;

const ActivityWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 60vh;
  overflow-y: auto;
`;

const SectionTitle = styled.h3`
  margin: 8px 0 0;
  font-size: 14px;
  font-weight: 700;
  color: #191f28;
`;

const EmptyLine = styled.div`
  font-size: 13px;
  color: #8b95a1;
  padding: 8px 0;
`;

const ActivityRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  background: #f9fafb;
`;

const ActivityBody = styled.div`
  min-width: 0;
  flex: 1;
`;

const ActivityTitle = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: #191f28;
  word-break: break-word;
`;

const ActivityContent = styled.div`
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.45;
  color: #4e5968;
  word-break: break-word;
`;
