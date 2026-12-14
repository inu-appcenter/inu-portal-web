import styled from "styled-components";
import CapsuleButton from "@/components/common/CapsuleButton";
import { typography } from "@/styles/typography";

export type LmsGateMode = "web" | "unlinked" | "consent" | "error";

interface LmsAccessGateProps {
  mode: LmsGateMode;
  errorMessage?: string;
  isAuthExpired?: boolean;
  isLoading?: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction?: () => void;
}

const GATE_COPY: Record<
  Exclude<LmsGateMode, "error">,
  { title: string; description: string; primaryLabel: string }
> = {
  web: {
    title: "이러닝은 INTIP 앱에서 확인할 수 있어요",
    description:
      "과제 마감 일정, 수강 강좌, 성적은 모바일 앱에서 학교 계정과 연동해 보여드려요.",
    primaryLabel: "앱에서 열기",
  },
  unlinked: {
    title: "포털 계정을 연동해 주세요",
    description:
      "한 번 연동하면 마감 예정 과제, 수강 강좌, 성적을 바로 확인할 수 있어요.",
    primaryLabel: "포털 계정 연동하기",
  },
  consent: {
    title: "이러닝 정보를 불러올까요",
    description:
      "포털 정보 불러오기에 동의하면 과제 마감 일정과 수강 강좌를 가져와요.",
    primaryLabel: "동의하고 불러오기",
  },
};

export default function LmsAccessGate({
  mode,
  errorMessage,
  isAuthExpired = false,
  isLoading = false,
  onPrimaryAction,
  onSecondaryAction,
}: LmsAccessGateProps) {
  const title =
    mode === "error"
      ? "이러닝 정보를 불러오지 못했어요"
      : GATE_COPY[mode].title;

  const description =
    mode === "error"
      ? errorMessage || "잠시 후 다시 시도해 주세요."
      : GATE_COPY[mode].description;

  const primaryLabel =
    mode === "error"
      ? isAuthExpired
        ? "포털 계정 다시 연동하기"
        : "다시 시도"
      : GATE_COPY[mode].primaryLabel;

  return (
    <GateCard role="region" aria-label={title}>
      <GateTitle>{title}</GateTitle>
      <GateDescription>{description}</GateDescription>
      <ActionRow>
        <CapsuleButton
          variant="brand"
          disabled={isLoading}
          onClick={onPrimaryAction}
          style={{ minHeight: "44px", padding: "0 24px" }}
        >
          {isLoading ? "불러오는 중..." : primaryLabel}
        </CapsuleButton>
        {mode === "error" && isAuthExpired && onSecondaryAction && (
          <SecondaryBtn
            type="button"
            disabled={isLoading}
            onClick={onSecondaryAction}
          >
            다시 시도
          </SecondaryBtn>
        )}
      </ActionRow>
    </GateCard>
  );
}

const GateCard = styled.section`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
  padding: 28px 22px;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
`;

const GateTitle = styled.h2`
  margin: 0;
  ${typography.title3}
  color: var(--text-primary);
  word-break: keep-all;
`;

const GateDescription = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-secondary);
  line-height: 1.55;
  word-break: keep-all;
`;

const ActionRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
`;

const SecondaryBtn = styled.button`
  min-height: 44px;
  padding: 0 16px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-secondary);
  ${typography.label2}
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:active {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
