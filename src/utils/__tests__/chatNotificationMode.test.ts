import { describe, expect, it } from "vitest";
import {
  resolveEffectiveChatMode,
  resolveGlobalChatMode,
  resolveRoomChatMode,
} from "../chatNotificationMode";

describe("chatNotificationMode adapters", () => {
  it("falls back to legacy global chatPushEnabled when chatNotificationMode is missing", () => {
    expect(resolveGlobalChatMode({ chatPushEnabled: true })).toBe("NORMAL");
    expect(resolveGlobalChatMode({ chatPushEnabled: false })).toBe("OFF");
    expect(resolveGlobalChatMode({})).toBe("NORMAL");
  });

  it("prefers chatNotificationMode over legacy boolean", () => {
    expect(
      resolveGlobalChatMode({
        chatNotificationMode: "SILENT",
        chatPushEnabled: true,
      }),
    ).toBe("SILENT");
  });

  it("falls back to SILENT for legacy room pushEnabled=false", () => {
    expect(resolveRoomChatMode({ pushEnabled: true })).toBe("NORMAL");
    expect(resolveRoomChatMode({ pushEnabled: false })).toBe("SILENT");
    expect(
      resolveRoomChatMode({
        notificationMode: "OFF",
        pushEnabled: false,
      }),
    ).toBe("OFF");
  });

  it("resolves effective mode with OFF > SILENT > NORMAL precedence", () => {
    expect(resolveEffectiveChatMode("NORMAL", "NORMAL")).toBe("NORMAL");
    expect(resolveEffectiveChatMode("NORMAL", "SILENT")).toBe("SILENT");
    expect(resolveEffectiveChatMode("SILENT", "NORMAL")).toBe("SILENT");
    expect(resolveEffectiveChatMode("NORMAL", "OFF")).toBe("OFF");
    expect(resolveEffectiveChatMode("OFF", "NORMAL")).toBe("OFF");
    expect(resolveEffectiveChatMode("SILENT", "OFF")).toBe("OFF");
    expect(resolveEffectiveChatMode("OFF", "SILENT")).toBe("OFF");
  });
});
