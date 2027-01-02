import React, { useState, useMemo } from "react";
import { showAlert } from "@/stores/useDialogStore";
import styled from "styled-components";
import Icon from "@/components/common/Icon";

import AdminModal from "@/components/admin/AdminModal";
import AdminSelect from "@/components/admin/AdminSelect";
import {
  AdminNotificationTargetType,
  AdminNotificationSubFilter,
  FcmSendRequest,
} from "@/types/admin";
import { navBarList } from "@/resources/strings/navBarList";
import NotificationRoutePicker, {
  NotificationRouteSelection,
} from "@/containers/mobile/admin/NotificationRoutePicker";

interface NotificationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (request: FcmSendRequest) => Promise<void>;
  sending: boolean;
  sendMessage: string;
}

type DepartmentNode = {
  title?: string;
  code?: string;
  child?: DepartmentNode[];
  subItems?: DepartmentNode[];
};

type DepartmentOption = {
  label: string;
  value: string;
};

const TARGET_OPTIONS: Array<{
  value: AdminNotificationTargetType;
  label: string;
  description: string;
}> = [
  { value: "ALL", label: "전체", description: "모든 사용자 대상" },
  { value: "LOGGED_IN", label: "로그인 회원", description: "로그인 중인 사용자만" },
  { value: "LOGGED_OUT", label: "로그아웃 회원", description: "비회원/로그아웃 사용자" },
  { value: "MEMBERS", label: "회원 ID", description: "특정 개별 회원 타겟팅" },
  { value: "STUDENT_IDS", label: "학번", description: "특정 학번 타겟팅" },
  { value: "DEPARTMENTS", label: "학과", description: "특정 학과 소속 회원" },
];

const SUB_FILTER_OPTIONS: Array<{
  value: AdminNotificationSubFilter;
  label: string;
  description: string;
}> = [
  { value: "NONE", label: "미적용 (전체)", description: "하위 필터 없이 상위 필터 대상 전체에 발송" },
  { value: "NO_TIMETABLE_CURRENT_SEMESTER", label: "[시간표] 이번 학기 시간표 미생성자", description: "이번 활성 학기 시간표가 0개인 회원" },
  { value: "EMPTY_TIMETABLE", label: "[시간표] 빈 시간표 보유자", description: "시간표는 있으나 수업/강의가 0개인 회원" },
  { value: "PAST_USER_NO_CURRENT_TIMETABLE", label: "[시간표] 지난 학기 유저 (이번 학기 미작성)", description: "직전 학기는 시간표가 있으나 이번 학기 미작성 회원" },
  { value: "NO_FRIENDS", label: "[친구] 친구 0명인 회원", description: "수락된 친구 관계가 0명인 회원" },
  { value: "NO_COMMUNITY_ACTIVITY", label: "[커뮤니티] 작성 글/댓글 없음", description: "게시글 및 댓글 작성 이력이 0건인 회원" },
];

const extractDepartmentOptions = (items: DepartmentNode[]): DepartmentOption[] => {
  const options: DepartmentOption[] = [];
  const seen = new Set<string>();

  const traverse = (nodes: DepartmentNode[]) => {
    nodes.forEach((node) => {
      if (node.code && node.title && !seen.has(node.code)) {
        seen.add(node.code);
        options.push({ label: node.title, value: node.code });
      }
      if (Array.isArray(node.child)) traverse(node.child);
      if (Array.isArray(node.subItems)) traverse(node.subItems);
    });
  };

  traverse(items);
  return options;
};

const parseListInput = (value: string) =>
  value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);

const NotificationFormModal: React.FC<NotificationFormModalProps> = ({
  isOpen,
  onClose,
  onSend,
  sending,
  sendMessage,
}) => {
  const [targetType, setTargetType] = useState<AdminNotificationTargetType>("ALL");
  const [subFilter, setSubFilter] = useState<AdminNotificationSubFilter>("NONE");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [routeSelection, setRouteSelection] = useState<NotificationRouteSelection>({
    kind: "none",
  });
  const [memberIdInput, setMemberIdInput] = useState("");
  const [studentIdInput, setStudentIdInput] = useState("");
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [sendMode, setSendMode] = useState<"NOW" | "SCHEDULED">("NOW");
  const [scheduledAtInput, setScheduledAtInput] = useState("");

  const departmentOptions = useMemo(
    () => extractDepartmentOptions(navBarList as DepartmentNode[]),
    [],
  );

  const toggleDepartment = (code: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const handleFormSubmit = async () => {
    if (!title.trim() || !content.trim()) {
      void showAlert("제목과 내용을 입력해 주세요.");
      return;
    }

    let scheduledAt: string | undefined;
    if (sendMode === "SCHEDULED") {
      if (!scheduledAtInput) {
        void showAlert("예약 시각을 선택해 주세요.");
        return;
      }
      // datetime-local 값은 "YYYY-MM-DDTHH:mm" (초 단위 없음) 형식이라 서버 LocalDateTime 포맷에 맞춰 ":00"을 붙인다.
      scheduledAt = `${scheduledAtInput}:00`;
      if (new Date(scheduledAt) <= new Date()) {
        void showAlert("예약 시각은 현재 이후여야 해요.");
        return;
      }
    }

    if (routeSelection.kind === "route" && routeSelection.path === null) {
      void showAlert("이동할 화면의 필수 값을 입력해 주세요.");
      return;
    }
    // 'none'이면 서버 기본값(홈), 'custom'의 빈 입력도 기본값으로 취급한다.
    const resolvedPath =
      routeSelection.kind === "none" ? undefined : routeSelection.path ?? undefined;

    const request: FcmSendRequest = {
      targetType,
      subFilter,
      title: title.trim(),
      content: content.trim(),
      path: resolvedPath || undefined,
      scheduledAt,
    };

    if (targetType === "MEMBERS") {
      const ids = parseListInput(memberIdInput)
        .map((id) => Number.parseInt(id, 10))
        .filter((id) => !isNaN(id));
      if (ids.length === 0) {
        void showAlert("회원 ID를 입력해 주세요.");
        return;
      }
      request.memberIds = ids;
    } else if (targetType === "STUDENT_IDS") {
      const ids = parseListInput(studentIdInput);
      if (ids.length === 0) {
        void showAlert("학번을 입력해 주세요.");
        return;
      }
      request.studentIds = ids;
    } else if (targetType === "DEPARTMENTS") {
      if (selectedDepartments.length === 0) {
        void showAlert("학과를 선택해 주세요.");
        return;
      }
      request.departments = selectedDepartments;
    }

    await onSend(request);
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title="푸시 알림 전송"
      description="전송 대상을 선택하고 알림 내용을 입력하세요."
      footer={
        <>
          <CancelButton onClick={onClose} disabled={sending}>취소</CancelButton>
          <SubmitButton onClick={handleFormSubmit} disabled={sending}>
            <Icon name="paper-plane" size={18} />
            <span>
              {sending
                ? "전송 중..."
                : sendMode === "SCHEDULED"
                  ? "예약하기"
                  : "알림 보내기"}
            </span>
          </SubmitButton>
        </>
      }
    >
      <FormContainer>
        <FormGroup>
          <AdminSelect
            label="1. 상위 대상 유저 그룹"
            options={TARGET_OPTIONS}
            value={targetType}
            onChange={(val) => setTargetType(val)}
          />
        </FormGroup>

        <FormGroup>
          <AdminSelect
            label="2. 하위 세부 기능/활동 타깃 필터"
            options={SUB_FILTER_OPTIONS}
            value={subFilter}
            onChange={(val) => setSubFilter(val)}
          />
        </FormGroup>

        {targetType === "MEMBERS" && (
          <FormGroup>
            <Label>회원 ID 목록</Label>
            <TextArea
              placeholder="쉼표(,)나 줄바꿈으로 구분하여 입력"
              value={memberIdInput}
              onChange={(e) => setMemberIdInput(e.target.value)}
              rows={3}
            />
          </FormGroup>
        )}

        {targetType === "STUDENT_IDS" && (
          <FormGroup>
            <Label>학번 목록</Label>
            <TextArea
              placeholder="쉼표(,)나 줄바꿈으로 구분하여 입력"
              value={studentIdInput}
              onChange={(e) => setStudentIdInput(e.target.value)}
              rows={3}
            />
          </FormGroup>
        )}

        {targetType === "DEPARTMENTS" && (
          <FormGroup>
            <Label>학과 선택 ({selectedDepartments.length}개 선택됨)</Label>
            <DepartmentList>
              {departmentOptions.map((opt) => (
                <DepartmentChip
                  key={opt.value}
                  $active={selectedDepartments.includes(opt.value)}
                  onClick={() => toggleDepartment(opt.value)}
                >
                  {opt.label}
                </DepartmentChip>
              ))}
            </DepartmentList>
          </FormGroup>
        )}

        <Divider />

        <FormGroup>
          <Label>알림 제목</Label>
          <Input
            placeholder="사용자 기기에 표시될 제목"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormGroup>

        <FormGroup>
          <Label>알림 내용</Label>
          <TextArea
            placeholder="내용을 입력하세요"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
          />
        </FormGroup>

        <FormGroup>
          <Label>클릭 시 이동할 화면 (선택)</Label>
          <NotificationRoutePicker
            value={routeSelection}
            onChange={setRouteSelection}
          />
        </FormGroup>

        <Divider />

        <FormGroup>
          <Label>발송 시점</Label>
          <ModeToggle>
            <ModeButton
              type="button"
              $active={sendMode === "NOW"}
              onClick={() => setSendMode("NOW")}
            >
              즉시 발송
            </ModeButton>
            <ModeButton
              type="button"
              $active={sendMode === "SCHEDULED"}
              onClick={() => setSendMode("SCHEDULED")}
            >
              예약 발송
            </ModeButton>
          </ModeToggle>
        </FormGroup>

        {sendMode === "SCHEDULED" && (
          <FormGroup>
            <Label>예약 시각</Label>
            <Input
              type="datetime-local"
              value={scheduledAtInput}
              onChange={(e) => setScheduledAtInput(e.target.value)}
            />
            <HintText>
              ⚠️ 이 기기(브라우저)의 로컬 시각 기준입니다. 서버는 입력값을 한국 표준시(KST)로
              그대로 저장하므로, 기기 시스템 시간대가 KST가 아니면 실제 발송 시각이 달라집니다.
            </HintText>
          </FormGroup>
        )}

        {sendMessage && <StatusMsg>{sendMessage}</StatusMsg>}
      </FormContainer>
    </AdminModal>
  );
};

export default NotificationFormModal;

const FormContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Label = styled.label`
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--gray-700);
`;

const Input = styled.input`
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  font-size: 0.95rem;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }
`;

const TextArea = styled.textarea`
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  font-size: 0.95rem;
  resize: vertical;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
  }
`;

const DepartmentList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-height: 150px;
  overflow-y: auto;
  padding: 12px;
  background-color: var(--bg-subtle);
  border-radius: 12px;
  border: 1px solid var(--bg-base);
`;

const DepartmentChip = styled.button<{ $active: boolean }>`
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8125rem;
  font-weight: 600;
  transition: all 0.2s;
  background-color: ${(props) => (props.$active ? "var(--interactive-primary)" : "var(--bg-base)")};
  color: ${(props) => (props.$active ? "var(--text-on-brand)" : "var(--gray-600)")};
  border: 1px solid ${(props) => (props.$active ? "var(--interactive-primary)" : "var(--border-default)")};

  &:hover {
    border-color: var(--interactive-primary);
    color: ${(props) => (props.$active ? "var(--text-on-brand)" : "var(--interactive-primary)")};
  }
`;

const Divider = styled.div`
  height: 1px;
  background-color: var(--bg-muted);
  margin: 4px 0;
`;

const ModeToggle = styled.div`
  display: flex;
  gap: 8px;
`;

const ModeButton = styled.button<{ $active: boolean }>`
  flex: 1;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 700;
  transition: all 0.2s;
  background-color: ${(props) => (props.$active ? "var(--interactive-primary)" : "var(--bg-subtle)")};
  color: ${(props) => (props.$active ? "var(--text-on-brand)" : "var(--gray-600)")};
  border: 1px solid ${(props) => (props.$active ? "var(--interactive-primary)" : "var(--border-default)")};
`;

const HintText = styled.p`
  font-size: 0.75rem;
  color: var(--text-warn);
  background-color: var(--bg-warn);
  padding: 8px 10px;
  border-radius: 8px;
  margin: 0;
  line-height: 1.4;
`;

const StatusMsg = styled.p`
  font-size: 0.875rem;
  color: var(--interactive-primary);
  background-color: var(--bg-brand);
  padding: 12px;
  border-radius: 10px;
  margin: 0;
`;

const CancelButton = styled.button`
  padding: 10px 20px;
  border-radius: 10px;
  font-weight: 600;
  color: var(--gray-600);
  &:hover { background-color: var(--bg-muted); }
`;

const SubmitButton = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 24px;
  border-radius: 10px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-weight: 700;
  transition: all 0.2s;

  &:hover { background-color: var(--interactive-primary-hover); transform: translateY(-1px); }
  &:disabled { background-color: var(--interactive-primary-disabled); transform: none; cursor: not-allowed; }
`;
