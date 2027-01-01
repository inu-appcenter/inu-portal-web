export type ChatNotificationMode = "NORMAL" | "SILENT" | "OFF";

export interface ChatNotificationModeOption {
  mode: ChatNotificationMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const CHAT_NOTIFICATION_MODE_OPTIONS: ChatNotificationModeOption[] = [
  {
    mode: "NORMAL",
    label: "일반 알림",
    shortLabel: "일반 알림",
    description: "소리와 팝업으로 새 메시지를 알려드려요.",
  },
  {
    mode: "SILENT",
    label: "무음 알림",
    shortLabel: "무음 알림",
    description: "소리·진동·팝업 없이 알림센터에만 조용히 쌓여요.",
  },
  {
    mode: "OFF",
    label: "알림 받지 않기",
    shortLabel: "받지 않기",
    description: "푸시 알림을 보내지 않아요.",
  },
];

export function isChatNotificationMode(value: unknown): value is ChatNotificationMode {
  return value === "NORMAL" || value === "SILENT" || value === "OFF";
}

export function resolveGlobalChatMode(userInfo?: {
  chatNotificationMode?: ChatNotificationMode | null;
  chatPushEnabled?: boolean | null;
}): ChatNotificationMode {
  if (isChatNotificationMode(userInfo?.chatNotificationMode)) {
    return userInfo.chatNotificationMode;
  }
  return userInfo?.chatPushEnabled === false ? "OFF" : "NORMAL";
}

export function resolveRoomChatMode(room?: {
  notificationMode?: ChatNotificationMode | null;
  pushEnabled?: boolean | null;
}): ChatNotificationMode {
  if (isChatNotificationMode(room?.notificationMode)) {
    return room.notificationMode;
  }
  return room?.pushEnabled === false ? "SILENT" : "NORMAL";
}

export function resolveEffectiveChatMode(
  globalMode: ChatNotificationMode,
  roomMode: ChatNotificationMode,
): ChatNotificationMode {
  if (globalMode === "OFF" || roomMode === "OFF") return "OFF";
  if (globalMode === "SILENT" || roomMode === "SILENT") return "SILENT";
  return "NORMAL";
}

export function getChatNotificationModeMeta(
  mode: ChatNotificationMode,
): ChatNotificationModeOption {
  return (
    CHAT_NOTIFICATION_MODE_OPTIONS.find((option) => option.mode === mode) ??
    CHAT_NOTIFICATION_MODE_OPTIONS[0]
  );
}
