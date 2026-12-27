const SEED_TYPE_LABELS: Record<string, string> = {
  ROUNDUP: "묶음 요약 발행",
  ROUNDUP_INCLUDED: "묶음에 포함된 공지",
  POST_ONLY: "단독 요약 발행",
  POST_AND_PUSH_READY: "중요 요약 발행 (푸시 대상)",
  SKIP_NARROW: "제외됨 (소수 대상)",
  SKIP: "제외됨 (점수 미달)",
};

const TRIGGER_STATUS_LABELS: Record<string, string> = {
  ok: "생성이 완료됐어요",
  skipped_low_score: "최근 공지 중 발행 기준 점수에 도달한 항목이 없어요",
  skipped_no_new_events: "아직 검토하지 않은 새 공지가 없어요",
  skipped_no_allowed_categories:
    "발행이 허용된 게시판이 없어요. 게시판 관리에서 먼저 켜주세요",
  skipped_feature_flag_disabled: "자동 발행 스위치가 꺼져 있어요",
  skipped_quiet_hours: "현재 활동 시간대가 아니에요",
  skipped_daily_limit: "오늘 설정한 최대 발행 건수에 도달했어요",
  skipped_min_gap: "직전 발행 후 최소 간격이 아직 지나지 않았어요",
  skipped_no_candidates: "댓글을 달 만한 최근 게시글이 없어요",
  skipped_no_eligible_target: "댓글을 달 만한 최근 게시글이 없어요",
  skipped_organic_traffic: "실제 학생 글이 활발해 잠시 쉬고 있어요",
  skipped_by_policy: "정책상 댓글을 달지 않기로 판단했어요",
  skipped_bot_limits: "활성 봇들이 오늘 발행 한도에 도달했어요",
  skipped_no_active_bots: "활성화된 페르소나 봇이 없어요",
  publish_failed: "게시글 등록 중 오류가 발생했어요",
  generation_failed: "글 초안 생성에 실패했어요",
  planning_failed: "주제 선정에 실패했어요",
};

export function formatSeedTypeLabel(
  seedType?: string,
  actionType?: string,
): string {
  if (seedType && SEED_TYPE_LABELS[seedType]) {
    return SEED_TYPE_LABELS[seedType];
  }
  if (actionType === "ai_post") return "발행 완료";
  if (actionType === "ai_eval") return "검토 기록";
  return seedType || actionType || "기록";
}

export function formatTriggerStatus(status?: string): string {
  if (!status) return "알 수 없는 상태예요";
  return TRIGGER_STATUS_LABELS[status] ?? status;
}

export function formatLogDetail(actionType: string, content: string): string {
  if (!content) return "";
  if (content.startsWith("included_in=")) {
    return "위 묶음 요약 글에 함께 정리된 원문 공지예요";
  }
  const scoreMatch = content.match(/^score=(\d+)\s*(.*)$/);
  if (scoreMatch) {
    const [, score, rest] = scoreMatch;
    return rest ? `채점 ${score}점 · ${rest}` : `채점 ${score}점`;
  }
  if (actionType === "ai_post") return "";
  return content;
}
