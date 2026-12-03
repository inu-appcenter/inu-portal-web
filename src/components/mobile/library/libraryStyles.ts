import styled from "styled-components";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";

export const PageContainer = styled.div`
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};
  max-width: 600px;
  margin: 0 auto;
  min-height: 100dvh;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
    padding: 24px 0 ${PAGE_BOTTOM_SAFE_PADDING};
  }
`;

export const HeaderManageBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-full);
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, transform 0.12s ease;

  &:active {
    transform: scale(0.97);
    background: var(--bg-muted);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const TabBar = styled.div`
  display: flex;
  background: var(--bg-muted);
  padding: 4px;
  border-radius: var(--radius-md);
  margin-bottom: 16px;
`;

export const TabItem = styled.button<{ $active: boolean }>`
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 4px;
  font-size: 14px;
  font-weight: ${({ $active }) => ($active ? "700" : "500")};
  color: ${({ $active }) => ($active ? "var(--text-primary)" : "var(--text-tertiary)")};
  background: ${({ $active }) => ($active ? "var(--bg-base)" : "transparent")};
  border-radius: var(--radius-sm);
  border: none;
  cursor: pointer;
  box-shadow: ${({ $active }) => ($active ? "0 1px 3px rgba(0, 0, 0, 0.06)" : "none")};
  transition: background-color 0.15s ease, color 0.15s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const TabIndicatorDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--interactive-primary);
  flex-shrink: 0;
`;

export const WebEnvBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
`;

export const WebEnvText = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  line-height: 1.4;
`;

export const WebEnvActionBtn = styled.button`
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.12s ease;

  &:active {
    transform: scale(0.97);
    background: var(--interactive-primary-pressed);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const FloatingToast = styled.div`
  position: fixed;
  left: 50%;
  bottom: calc(24px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%);
  z-index: 25000;
  max-width: calc(100vw - 32px);
  width: max-content;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  background: var(--gray-900);
  color: var(--gray-0);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  box-shadow: var(--elevation-1-shadow);
  pointer-events: none;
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
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  font-variant-numeric: tabular-nums;
`;

export const SubTitle = styled.h4`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0;
  padding: 0 4px;
  font-variant-numeric: tabular-nums;
`;

export const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 0 8px;
  background: none;
  border: none;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary);
  cursor: pointer;
  border-radius: var(--radius-sm);

  &:active {
    background: var(--bg-muted);
  }
`;

export const FilterArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
`;

export const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  min-height: 44px;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.15s ease;

  &:focus-within {
    border-color: var(--interactive-primary);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const SearchInput = styled.input`
  flex: 1;
  border: none;
  background: transparent;
  font-size: 14px;
  color: var(--text-primary);
  outline: none;
  min-width: 0;

  &::placeholder {
    color: var(--text-tertiary);
  }
`;

export const ClearBtn = styled.button`
  background: none;
  border: none;
  width: 32px;
  height: 32px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-disabled);
  cursor: pointer;
  border-radius: 50%;

  &:hover {
    color: var(--text-primary);
  }
`;

export const ChipRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;
  width: 100%;
  box-sizing: border-box;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
`;

export const FilterChip = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? "600" : "500")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-muted)")};
  border: 1px solid ${({ $active }) => ($active ? "var(--border-brand)" : "var(--border-default)")};
  border-radius: var(--radius-full);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.12s ease, border-color 0.12s ease, transform 0.12s ease;

  &:active {
    transform: scale(0.97);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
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
  font-size: 14px;
  color: var(--text-secondary);
  text-align: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
`;

export const EmptyTitle = styled.div`
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
`;

export const EmptyDesc = styled.div`
  font-size: 13px;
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
  font-size: 14px;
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

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export const SecondaryActionBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-muted);
  border: 1px solid var(--border-default);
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
  font-size: 14px;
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
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
`;

export const SheetSubtitle = styled.div`
  font-size: 13px;
  color: var(--text-secondary);
`;
