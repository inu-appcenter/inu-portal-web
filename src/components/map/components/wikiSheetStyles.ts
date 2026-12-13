import styled from "styled-components";

import { DESKTOP_MEDIA } from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 95;
  background: rgba(25, 31, 40, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;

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
