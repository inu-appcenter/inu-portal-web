import styled, { keyframes } from "styled-components";

import { DESKTOP_MEDIA } from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const slideUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const skeletonPulse = keyframes`
  0%, 100% { opacity: 0.6; }
  50% { opacity: 1; }
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(25, 31, 40, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  animation: ${fadeIn} 200ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media ${DESKTOP_MEDIA} {
    align-items: center;
    padding: 24px;
  }
`;

export const SheetSurface = styled.div`
  width: 100%;
  max-height: 88dvh;
  background: var(--bg-base);
  border-radius: 20px 20px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding-bottom: ${SAFE_AREA.BOTTOM};
  box-shadow: 0 -8px 28px rgba(25, 31, 40, 0.14);
  animation: ${slideUp} 260ms cubic-bezier(0.16, 1, 0.3, 1);

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media ${DESKTOP_MEDIA} {
    max-width: 520px;
    max-height: 84dvh;
    border-radius: 20px;
    padding-bottom: 0;
    box-shadow: 0 16px 40px rgba(25, 31, 40, 0.2);
  }
`;

export const SheetHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--border-default);
  flex-shrink: 0;
`;

export const SheetTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.3;
`;

export const IconCloseButton = styled.button`
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-tertiary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

export const SheetBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 16px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const SheetFooter = styled.div`
  padding: 12px 20px 16px;
  border-top: 1px solid var(--border-default);
  background: var(--bg-base);
  display: flex;
  gap: 8px;
  flex-shrink: 0;
`;

export const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const FieldLabel = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
`;

export const TextInput = styled.input`
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 14px;
  font-family: inherit;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    background: var(--bg-base);
  }
`;

export const SelectInput = styled.select`
  width: 100%;
  height: 44px;
  padding: 0 36px 0 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-subtle);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%238b95a1' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 16px;
  color: var(--text-primary);
  font-size: 14px;
  font-family: inherit;
  line-height: normal;
  appearance: none;
  -webkit-appearance: none;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    background-color: var(--bg-base);
  }
`;

export const TextAreaInput = styled.textarea`
  width: 100%;
  min-height: 84px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 14px;
  font-family: inherit;
  line-height: 1.5;
  resize: vertical;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    background: var(--bg-base);
  }
`;

export const TwoColumnRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
`;

export const PrimaryButton = styled.button`
  flex: 1;
  height: 48px;
  border: none;
  border-radius: 14px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, opacity 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

export const SecondaryButton = styled.button`
  height: 48px;
  padding: 0 16px;
  border: 1px solid var(--border-default);
  border-radius: 14px;
  background: var(--bg-base);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, background-color 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
    background: var(--bg-subtle);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const InlineBanner = styled.div<{ $tone?: "error" | "warn" | "info" }>`
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: ${({ $tone }) =>
    $tone === "error"
      ? "var(--red-50)"
      : $tone === "warn"
        ? "var(--orange-50)"
        : "var(--bg-subtle)"};
  color: ${({ $tone }) =>
    $tone === "error"
      ? "var(--text-error)"
      : $tone === "warn"
        ? "var(--orange-800)"
        : "var(--text-secondary)"};
  border: 1px solid
    ${({ $tone }) =>
      $tone === "error"
        ? "var(--border-error-subtle)"
        : $tone === "warn"
          ? "var(--border-warn-subtle)"
          : "var(--border-default)"};
`;

export const ValidationHint = styled.p`
  margin: 0;
  padding: 0 20px 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
  flex-shrink: 0;
`;

export const SkeletonStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export const SkeletonCard = styled.div`
  height: 84px;
  border-radius: 14px;
  background: var(--bg-subtle);
  animation: ${skeletonPulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
