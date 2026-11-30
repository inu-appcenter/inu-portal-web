import type { ButtonHTMLAttributes, ReactNode } from "react";
import styled, { css, keyframes } from "styled-components";
import Icon from "@/components/common/Icon";
import type { FontelloIconName } from "@/components/common/fontelloIcons";
import { typography } from "@/styles/typography";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";

// 도서관·이러닝·알림·포털 계정 화면이 함께 쓰는 부품.
// 값은 Figma Components 페이지(6807:19615)의 컴포넌트를 그대로 옮겼다.

/** 화면 바깥 틀. 좌우 16, 덩어리 사이 24 (Figma 알림 설정 4804:17256). */
export const Page = styled.main`
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  box-sizing: border-box;
  padding: var(--space-4) ${MOBILE_PAGE_GUTTER}
    calc(40px + ${SAFE_AREA.BOTTOM});

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
  }
`;

export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  min-width: 0;
`;

interface SectionHeadProps {
  title: string;
  /** 0이면 숨긴다. "(0)"처럼 빈 개수를 보여주지 않는다. */
  count?: number;
  description?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function SectionHead({
  title,
  count,
  description,
  onRefresh,
  refreshing = false,
}: SectionHeadProps) {
  return (
    <HeadRow>
      <HeadText>
        <HeadTitle>
          {title}
          {count ? <HeadCount>{count}</HeadCount> : null}
        </HeadTitle>
        {description && <HeadDescription>{description}</HeadDescription>}
      </HeadText>
      {onRefresh && (
        <RefreshButton
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-busy={refreshing}
        >
          {refreshing ? "불러오는 중" : "새로고침"}
        </RefreshButton>
      )}
    </HeadRow>
  );
}

const HeadRow = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 0 var(--space-2);
`;

const HeadText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

const HeadTitle = styled.h2`
  ${typography.heading2}
  margin: 0;
  color: var(--text-primary);
`;

const HeadCount = styled.span`
  margin-left: 6px;
  color: var(--text-brand);
`;

const HeadDescription = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--text-tertiary);
  word-break: keep-all;
`;

const RefreshButton = styled.button`
  ${typography.label3}
  position: relative;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: none;
  color: var(--text-tertiary);
  line-height: 24px;
  cursor: pointer;

  /* 글자는 작아도 누르는 영역은 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -10px -8px;
  }

  &:disabled {
    cursor: default;
  }
`;

/** 흰 카드 (Figma 설정 카드와 같은 20px 모서리). */
export const Card = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-4);
  border: 1px solid var(--border-default);
  border-radius: 20px;
  background: var(--bg-base);
`;

/** 카드 묶음. 데스크톱에서는 여러 열. */
export const CardList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: var(--space-4);
  }
`;

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** 새 소식 점 */
  dot?: boolean;
}

/** Figma SegmentedControl 2607:13981 Style=Subtle. */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <Segments role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <Segment
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          $selected={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.dot && <SegmentDot aria-label="이용 내역 있음" />}
        </Segment>
      ))}
    </Segments>
  );
}

const Segments = styled.div`
  display: flex;
  width: 100%;
  box-sizing: border-box;
  padding: 2px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  box-shadow: inset 0 0 0 1px var(--border-default);
`;

const Segment = styled.button<{ $selected: boolean }>`
  ${typography.label1}
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  height: 40px;
  padding: 0 var(--space-2);
  border: 1px solid
    ${({ $selected }) => ($selected ? "var(--border-default)" : "transparent")};
  border-radius: var(--radius-full);
  background: ${({ $selected }) =>
    $selected ? "var(--bg-base)" : "transparent"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-primary)" : "var(--text-tertiary)"};
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  @media (max-width: 359px) {
    font-size: 14px;
  }
`;

const SegmentDot = styled.span`
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 4px;
  border-radius: var(--radius-full);
  background: var(--interactive-primary);
  vertical-align: top;
`;

/** Figma Search_Bar 4962:14078. */
export function SearchBar({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  return (
    <SearchBox>
      <SearchSlot>
        <Icon
          name="search"
          size={20}
          color={value ? "var(--text-brand)" : "var(--text-tertiary)"}
        />
      </SearchSlot>
      <SearchInput
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <SearchClear
          type="button"
          aria-label="검색어 지우기"
          onClick={() => onChange("")}
        >
          <Icon name="close-md" size={24} color="var(--text-secondary)" />
        </SearchClear>
      )}
    </SearchBox>
  );
}

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  height: 44px;
  box-sizing: border-box;
  padding: 0 var(--space-1);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-full);
  background: var(--bg-base);

  &:focus-within {
    border-color: var(--border-brand);
  }
`;

const SearchSlot = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
`;

const SearchInput = styled.input`
  ${typography.body2}
  flex: 1 1 0;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);

  &::placeholder {
    color: var(--text-tertiary);
  }
`;

const SearchClear = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
`;

/** 가로로 넘기는 필터 칩. Figma Chip 7455:6669 Color=brand. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <Chips role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <FilterChip
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          $selected={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </FilterChip>
      ))}
    </Chips>
  );
}

/* 칩 줄은 화면 가장자리까지 스크롤된다. */
const Chips = styled.div`
  display: flex;
  gap: var(--space-2);
  margin: 0 calc(-1 * ${MOBILE_PAGE_GUTTER});
  padding: 0 ${MOBILE_PAGE_GUTTER};
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FilterChip = styled.button<{ $selected: boolean }>`
  ${typography.label2}
  flex-shrink: 0;
  height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid
    ${({ $selected }) =>
      $selected ? "var(--border-brand-subtle)" : "var(--border-default)"};
  border-radius: var(--radius-full);
  background: ${({ $selected }) =>
    $selected ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-brand)" : "var(--text-secondary)"};
  white-space: nowrap;
  cursor: pointer;
`;

export type TagTone = "brand" | "neutral" | "danger" | "warn" | "success";

const TAG_TONES: Record<TagTone, ReturnType<typeof css>> = {
  brand: css`
    background: var(--bg-brand);
    color: var(--text-brand);
  `,
  neutral: css`
    background: var(--bg-muted);
    color: var(--text-secondary);
  `,
  danger: css`
    background: var(--bg-error);
    color: var(--text-error);
  `,
  warn: css`
    background: var(--bg-warn);
    color: var(--text-warn);
  `,
  success: css`
    background: var(--bg-success);
    color: var(--green-700);
  `,
};

/** Figma Badge 7456:6589 Size=M. */
export const Tag = styled.span<{ $tone?: TagTone }>`
  ${typography.label3}
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-full);
  white-space: nowrap;
  ${({ $tone = "brand" }) => TAG_TONES[$tone]}
`;

export type PillTone = "primary" | "brand" | "secondary" | "danger" | "outline";

interface PillButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: PillTone;
  /** L: 높이 48, M: 높이 44 (Figma Button 6807:19736) */
  size?: "L" | "M";
  full?: boolean;
  loading?: boolean;
}

export function PillButton({
  tone = "brand",
  size = "M",
  full = false,
  loading = false,
  disabled,
  type = "button",
  children,
  ...props
}: PillButtonProps) {
  return (
    <PillRoot
      type={type}
      $tone={tone}
      $size={size}
      $full={full}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading && <Spinner aria-hidden />}
      {children}
    </PillRoot>
  );
}

const PILL_TONES: Record<PillTone, ReturnType<typeof css>> = {
  primary: css`
    background: var(--interactive-primary);
    color: var(--text-on-brand);
    &:active:not(:disabled) {
      background: var(--interactive-primary-pressed);
    }
  `,
  brand: css`
    background: var(--bg-brand);
    color: var(--text-brand);
  `,
  secondary: css`
    background: var(--bg-muted);
    color: var(--text-secondary);
  `,
  danger: css`
    background: var(--bg-error);
    color: var(--text-error);
  `,
  outline: css`
    border-color: var(--border-default);
    background: var(--bg-base);
    color: var(--text-secondary);
  `,
};

const PillRoot = styled.button<{
  $tone: PillTone;
  $size: "L" | "M";
  $full: boolean;
}>`
  ${({ $size }) => ($size === "L" ? typography.title3 : typography.label2)}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  flex: ${({ $full }) => ($full ? "1 1 0" : "0 0 auto")};
  width: ${({ $full }) => ($full ? "100%" : "auto")};
  min-width: 0;
  height: ${({ $size }) => ($size === "L" ? "48px" : "44px")};
  padding: 0 ${({ $size }) => ($size === "L" ? "24px" : "16px")};
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: var(--radius-full);
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.1s ease;
  -webkit-tap-highlight-color: transparent;
  ${({ $tone }) => PILL_TONES[$tone]}

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    background: var(--bg-disabled);
    color: var(--text-disabled);
    cursor: not-allowed;
  }
`;

const spin = keyframes`
  to { transform: rotate(360deg); }
`;

const Spinner = styled.span`
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: var(--radius-full);
  animation: ${spin} 0.8s linear infinite;
`;

/** 버튼 여러 개를 같은 너비로. */
export const PillRow = styled.div`
  display: flex;
  gap: var(--space-2);
  width: 100%;
`;

interface EmptyViewProps {
  icon?: FontelloIconName;
  /** 아이콘 대신 넣는 그림 (예: PortalLookupIllustration) */
  visual?: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  /** 이것 하나만 있는 화면. 시안처럼 남은 높이의 가운데에 둔다. */
  fill?: boolean;
}

/** 빈 화면. Figma 피드백 / 내 의견 목록 / 빈상태 5610:17307. 카드에 넣지 않고 바닥에 바로 둔다. */
export function EmptyView({
  icon,
  visual,
  title,
  description,
  action,
  fill = false,
}: EmptyViewProps) {
  return (
    <EmptyRoot $fill={fill}>
      {visual ??
        (icon && (
          <EmptyIcon>
            <Icon name={icon} size={32} color="var(--text-disabled)" />
          </EmptyIcon>
        ))}
      <EmptyText>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyText>
      {action && (
        <EmptyAction type="button" onClick={action.onClick}>
          {action.label}
        </EmptyAction>
      )}
    </EmptyRoot>
  );
}

const EmptyRoot = styled.div<{ $fill: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-5);
  width: 100%;
  box-sizing: border-box;
  padding: 40px 16px;
  text-align: center;

  ${({ $fill }) =>
    $fill &&
    css`
      justify-content: center;
      /* 헤더·아래 안내 영역과 Page 위아래 여백을 뺀 높이 */
      min-height: calc(100dvh - 200px - ${SAFE_AREA.BOTTOM});
    `}
`;

const EmptyIcon = styled.span`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
`;

const EmptyText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

const EmptyTitle = styled.p`
  ${typography.heading2}
  margin: 0;
  color: var(--text-secondary);
  word-break: keep-all;
`;

const EmptyDescription = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--text-tertiary);
  white-space: pre-line;
  word-break: keep-all;
  text-wrap: balance;
`;

const EmptyAction = styled.button`
  ${typography.heading2}
  height: 48px;
  padding: 0 24px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: var(--radius-full);
  background: var(--bg-brand);
  color: var(--text-brand);
  cursor: pointer;
`;

/** 목록 안 한 줄짜리 빈 상태. */
export const EmptyLine = styled.p`
  ${typography.body2}
  margin: 0;
  padding: 24px 16px;
  color: var(--text-tertiary);
  text-align: center;
  word-break: keep-all;
`;
