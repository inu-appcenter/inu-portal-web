import type { AgentReminder } from "@/types/agentReminder";

/** 에이전트가 만든 예약 작업. 실행·레시피는 에이전트 서버가 관리하고, 인팁 화면은 켜기·끄기·삭제만 한다. */
export const AGENT_RECIPE_TOOL = "AGENT_RECIPE";

export const isAgentRecipe = (r?: Pick<AgentReminder, "targetTool"> | null): boolean =>
  (r?.targetTool || "").trim().toUpperCase() === AGENT_RECIPE_TOOL;

/** toolParamsJson(레시피)의 목표 문장. 읽지 못하면 제목 */
export const agentRecipeGoal = (r: AgentReminder): string => {
  try {
    const recipe = JSON.parse(r.toolParamsJson || "{}");
    if (typeof recipe?.goal === "string" && recipe.goal.trim()) return recipe.goal.trim();
  } catch {
    /* 레시피를 읽지 못해도 제목으로 보여 준다 */
  }
  return r.title;
};

export const agentRecipeLastStatusText = (status?: string | null): string => {
  switch (status) {
    case "SENT":
      return "알림 보냄";
    case "EMPTY":
      return "새 항목 없음";
    case "ERROR":
      return "확인하지 못함";
    case "STOPPED":
      return "여러 번 실패해서 멈춤";
    default:
      return "아직 실행 전";
  }
};
