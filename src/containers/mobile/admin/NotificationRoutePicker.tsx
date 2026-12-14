import React, { useState } from "react";
import styled from "styled-components";
import { ChevronLeft, ChevronRight, Link2, X } from "lucide-react";

import {
  NOTIFICATION_ROUTE_GROUPS,
  NotificationRouteEntry,
  NotificationRouteGroup,
  resolveNotificationRoutePath,
} from "@/constants/notificationRoutes";

/**
 * 관리자 푸시 알림 폼의 '클릭 시 이동할 화면' 선택기.
 * 기능 그룹 → 페이지 2단계 드릴다운(스택)으로 탐색하고, 동적 경로(:id 등)는
 * 선택 후 파라미터 입력으로 완성한다. 경로 목록은 라우터와 함께 갱신되는
 * 매니페스트(src/constants/notificationRoutes.ts)에서 온다.
 */
export type NotificationRouteSelection =
  | { kind: "none" }
  | {
      kind: "route";
      group: NotificationRouteGroup;
      entry: NotificationRouteEntry;
      /** 필수 파라미터가 아직 비어 있으면 null. */
      path: string | null;
    }
  | { kind: "custom"; path: string | null };

interface NotificationRoutePickerProps {
  value: NotificationRouteSelection;
  onChange: (value: NotificationRouteSelection) => void;
}

const NONE_OPTION = {
  label: "선택 안 함",
  description: "서버 기본값(홈 화면)으로 이동",
};

const CUSTOM_OPTION = {
  label: "직접 URL 입력",
  description: "외부 링크(https://…)나 목록에 없는 경로",
};

const NotificationRoutePicker: React.FC<NotificationRoutePickerProps> = ({
  value,
  onChange,
}) => {
  const [browsing, setBrowsing] = useState(value.kind === "none");
  // "root" 또는 그룹 key — 드릴다운 스택의 현재 깊이.
  const [stackView, setStackView] = useState<string>("root");
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState("");

  const activeGroup =
    stackView !== "root"
      ? NOTIFICATION_ROUTE_GROUPS.find((group) => group.key === stackView)
      : null;

  const selectNone = () => {
    setStackView("root");
    setBrowsing(true);
    setParamValues({});
    setCustomText("");
    onChange({ kind: "none" });
  };

  const selectCustom = () => {
    setBrowsing(false);
    setParamValues({});
    onChange({ kind: "custom", path: null });
  };

  const selectEntry = (group: NotificationRouteGroup, entry: NotificationRouteEntry) => {
    setBrowsing(false);
    setParamValues({});
    onChange({
      kind: "route",
      group,
      entry,
      path: resolveNotificationRoutePath(entry, {}),
    });
  };

  const handleParamChange = (name: string, raw: string) => {
    const next = { ...paramValues, [name]: raw };
    setParamValues(next);
    if (value.kind === "route") {
      onChange({
        ...value,
        path: resolveNotificationRoutePath(value.entry, next),
      });
    }
  };

  const handleCustomChange = (raw: string) => {
    setCustomText(raw);
    const trimmed = raw.trim();
    if (value.kind === "custom") {
      onChange({ kind: "custom", path: trimmed.length > 0 ? trimmed : null });
    }
  };

  const browse = () => {
    setStackView("root");
    setBrowsing(true);
  };

  if (browsing || value.kind === "none") {
    return (
      <Stack>
        {activeGroup ? (
          <>
            <StackHeader>
              <BackButton onClick={() => setStackView("root")}>
                <ChevronLeft size={18} />
              </BackButton>
              <StackTitle>{activeGroup.label}</StackTitle>
            </StackHeader>
            <StackBody>
              {activeGroup.entries.map((entry) => (
                <EntryRow
                  key={entry.path}
                  onClick={() => selectEntry(activeGroup, entry)}
                >
                  <EntryTexts>
                    <EntryLabel>{entry.label}</EntryLabel>
                    {entry.description && (
                      <EntryDescription>{entry.description}</EntryDescription>
                    )}
                    <EntryPath>{entry.path}</EntryPath>
                  </EntryTexts>
                  <ChevronRight size={16} />
                </EntryRow>
              ))}
            </StackBody>
          </>
        ) : (
          <StackBody>
            <EntryRow onClick={selectNone}>
              <EntryTexts>
                <EntryLabel>{NONE_OPTION.label}</EntryLabel>
                <EntryDescription>{NONE_OPTION.description}</EntryDescription>
              </EntryTexts>
              <ChevronRight size={16} />
            </EntryRow>
            <EntryRow onClick={selectCustom}>
              <EntryTexts>
                <EntryLabel>{CUSTOM_OPTION.label}</EntryLabel>
                <EntryDescription>{CUSTOM_OPTION.description}</EntryDescription>
              </EntryTexts>
              <ChevronRight size={16} />
            </EntryRow>
            {NOTIFICATION_ROUTE_GROUPS.map((group) => (
              <EntryRow key={group.key} onClick={() => setStackView(group.key)}>
                <EntryTexts>
                  <EntryLabel>{group.label}</EntryLabel>
                  <EntryDescription>{group.entries.length}개 화면</EntryDescription>
                </EntryTexts>
                <ChevronRight size={16} />
              </EntryRow>
            ))}
          </StackBody>
        )}
      </Stack>
    );
  }

  if (value.kind === "custom") {
    return (
      <SelectedCard>
        <SelectedHead>
          <SelectedTitle>
            <Link2 size={16} />
            {CUSTOM_OPTION.label}
          </SelectedTitle>
          <SelectedActions>
            <TextButton onClick={browse}>다시 선택</TextButton>
            <ClearButton onClick={selectNone}>
              <X size={14} />
            </ClearButton>
          </SelectedActions>
        </SelectedHead>
        <CustomInput
          placeholder="예: /postdetail?id=123, https://instagram.com/..."
          value={customText}
          onChange={(event) => handleCustomChange(event.target.value)}
          autoFocus
        />
      </SelectedCard>
    );
  }

  return (
    <SelectedCard>
      <SelectedHead>
        <SelectedTitle>
          {value.group.label}
          <ChevronRight size={13} />
          {value.entry.label}
        </SelectedTitle>
        <SelectedActions>
          <TextButton onClick={browse}>변경</TextButton>
          <ClearButton onClick={selectNone}>
            <X size={14} />
          </ClearButton>
        </SelectedActions>
      </SelectedHead>
      {value.entry.params?.map((param) => (
        <ParamRow key={param.name}>
          <ParamLabel>
            {param.label}
            {param.required ? " *" : ""}
          </ParamLabel>
          <ParamInput
            value={paramValues[param.name] ?? ""}
            placeholder={param.placeholder}
            onChange={(event) => handleParamChange(param.name, event.target.value)}
          />
        </ParamRow>
      ))}
      <PathPreview $incomplete={value.path === null}>
        {value.path ?? "필수 값을 입력하면 경로가 완성됩니다."}
      </PathPreview>
    </SelectedCard>
  );
};

export default NotificationRoutePicker;

const Stack = styled.div`
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background-color: var(--bg-base);
  overflow: hidden;
`;

const StackHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-bottom: 1px solid var(--border-default);
`;

const BackButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--gray-600);

  &:hover {
    background-color: var(--bg-subtle);
    color: var(--text-primary);
  }
`;

const StackTitle = styled.span`
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text-primary);
`;

const StackBody = styled.div`
  max-height: 264px;
  overflow-y: auto;
  padding: 4px;
`;

const EntryRow = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  text-align: left;
  color: var(--text-tertiary);

  &:hover {
    background-color: var(--bg-subtle);
    color: var(--text-primary);
  }
`;

const EntryTexts = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
`;

const EntryLabel = styled.span`
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-primary);
`;

const EntryDescription = styled.span`
  font-size: 0.75rem;
  color: var(--gray-600);
  margin-top: 1px;
`;

const EntryPath = styled.span`
  font-size: 0.72rem;
  font-family: monospace;
  color: var(--text-tertiary);
  margin-top: 2px;
`;

const SelectedCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background-color: var(--bg-base);
`;

const SelectedHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SelectedTitle = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text-primary);
  min-width: 0;
  flex-wrap: wrap;
`;

const SelectedActions = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
`;

const TextButton = styled.button`
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--gray-600);
  padding: 4px 8px;
  border-radius: 8px;

  &:hover {
    background-color: var(--bg-muted);
    color: var(--text-primary);
  }
`;

const ClearButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  color: var(--gray-600);

  &:hover {
    background-color: var(--bg-error);
    color: var(--text-error);
  }
`;

const CustomInput = styled.input`
  padding: 11px 14px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  font-size: 0.9rem;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }
`;

const ParamRow = styled.label`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const ParamLabel = styled.span`
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--gray-700);
`;

const ParamInput = styled.input`
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  font-size: 0.875rem;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }
`;

const PathPreview = styled.code<{ $incomplete: boolean }>`
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 0.78rem;
  word-break: break-all;
  background-color: var(--bg-subtle);
  color: ${(props) =>
    props.$incomplete ? "var(--text-warn)" : "var(--text-primary)"};
`;
