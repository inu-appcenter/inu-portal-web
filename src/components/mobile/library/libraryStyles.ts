import styled from "styled-components";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import { typography } from "@/styles/typography";

export const PageContainer = styled.div`
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};
  max-width: 600px;
  margin: 0 auto;
  min-height: 100dvh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
    padding: 24px 0 ${PAGE_BOTTOM_SAFE_PADDING};
  }
`;

export const WebEnvBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
`;

export const WebEnvText = styled.span`
  ${typography.caption1}
  font-weight: 500;
  color: var(--text-secondary);
`;

export const WebEnvActionBtn = styled.button`
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.12s ease;

  &:active {
    transform: scale(0.97);
    background: var(--interactive-primary-pressed);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const Section = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
`;

export const SectionTitle = styled.h3`
  ${typography.title3}
  color: var(--text-primary);
  margin: 0;
  font-variant-numeric: tabular-nums;
`;

export const SubTitle = styled.h4`
  ${typography.title4}
  color: var(--text-secondary);
  margin: 0;
  padding: 0 4px;
  font-variant-numeric: tabular-nums;
`;

export const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 8px;
  background: none;
  border: none;
  ${typography.label3}
  color: var(--text-tertiary);
  cursor: pointer;
  border-radius: var(--radius-sm);

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

export const CardGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;

  @media ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 16px;
  }
`;

export const EmptyBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 36px 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  ${typography.body2}
  color: var(--text-secondary);
  text-align: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
`;

export const EmptyTitle = styled.div`
  ${typography.heading2}
  color: var(--text-primary);
`;

export const EmptyDesc = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  line-height: 1.5;
`;

export const PrimaryActionBtn = styled.button`
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 10px 14px;
  ${typography.label2}
  font-weight: 600;
  color: var(--text-on-brand);
  background: var(--interactive-primary);
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background-color 0.12s ease, transform 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
    background: var(--interactive-primary-pressed);
  }

  &:disabled {
    background: var(--interactive-primary-disabled);
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const SecondaryActionBtn = styled.button<{ $active?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 10px 14px;
  ${typography.label2}
  font-weight: 600;
  color: ${({ $active }) =>
    $active ? "var(--text-success)" : "var(--text-secondary)"};
  background: ${({ $active }) =>
    $active ? "var(--bg-success)" : "var(--bg-muted)"};
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--border-success)" : "var(--border-default)"};
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background-color 0.12s ease, transform 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const DangerActionBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 10px 14px;
  ${typography.label2}
  font-weight: 600;
  color: var(--text-error);
  background: var(--bg-error);
  border: none;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: opacity 0.12s ease, transform 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const SheetContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
`;

export const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const SheetTitle = styled.h2`
  margin: 0;
  ${typography.title2}
  color: var(--text-primary);
`;

export const SheetSubtitle = styled.div`
  ${typography.body2}
  color: var(--text-secondary);
`;
