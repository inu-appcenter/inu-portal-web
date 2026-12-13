import { describe, expect, it } from "vitest";
import { agentRecipeGoal, agentRecipeLastStatusText, isAgentRecipe } from "../agentRecipe";
import type { AgentReminder } from "@/types/agentReminder";

const base = {
  id: 1,
  title: "장학 새 글",
  targetTime: "08:00",
  repeatType: "EVERYDAY",
  repeatTypeDesc: "매일",
  route: "/",
  enabled: true,
  createdAt: "",
} as unknown as AgentReminder;

describe("agentRecipe", () => {
  it("AGENT_RECIPE만 에이전트 작업으로 본다", () => {
    expect(isAgentRecipe({ ...base, targetTool: "AGENT_RECIPE" })).toBe(true);
    expect(isAgentRecipe({ ...base, targetTool: "WEATHER" })).toBe(false);
    expect(isAgentRecipe(null)).toBe(false);
  });

  it("레시피 목표를 읽고, 못 읽으면 제목을 쓴다", () => {
    expect(agentRecipeGoal({ ...base, targetTool: "AGENT_RECIPE", toolParamsJson: '{"goal":"장학 공지 새 글 알림"}' })).toBe(
      "장학 공지 새 글 알림",
    );
    expect(agentRecipeGoal({ ...base, targetTool: "AGENT_RECIPE", toolParamsJson: "{broken" })).toBe("장학 새 글");
  });

  it("마지막 결과 문구", () => {
    expect(agentRecipeLastStatusText("SENT")).toBe("알림 보냄");
    expect(agentRecipeLastStatusText("STOPPED")).toContain("멈춤");
    expect(agentRecipeLastStatusText(undefined)).toBe("아직 실행 전");
  });
});
