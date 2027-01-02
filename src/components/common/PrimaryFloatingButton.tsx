import type { ReactNode } from "react";
import styled from "styled-components";

interface PrimaryFloatingButtonProps {
  icon: ReactNode;
  label: string;
  expanded?: boolean;
  onClick: () => void;
  ariaLabel?: string;
  type?: "button" | "submit" | "reset";
  className?: string;
}

const PrimaryFloatingButton = ({
  icon,
  label,
  expanded = true,
  onClick,
  ariaLabel,
  type = "button",
  className,
}: PrimaryFloatingButtonProps) => {
  return (
    <Button
      type={type}
      className={className}
      $expanded={expanded}
      onClick={onClick}
      aria-label={ariaLabel ?? label}
    >
      <IconSlot>{icon}</IconSlot>
      <Label $expanded={expanded}>{label}</Label>
    </Button>
  );
};

export default PrimaryFloatingButton;

const Button = styled.button<{ $expanded: boolean }>`
  height: 48px;
  border-radius: 24px;
  background-color: var(--interactive-primary);
  border: none;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);
  cursor: pointer;
  z-index: 10;

  display: grid;
  grid-template-columns: auto ${({ $expanded }) => ($expanded ? "1fr" : "0fr")};
  align-items: center;
  justify-items: center;

  padding: ${({ $expanded }) => ($expanded ? "0 16px 0 14px" : "0 14px")};

  transition:
    grid-template-columns 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.2s;

  &:active {
    transform: scale(0.95);
  }
`;

const IconSlot = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const Label = styled.span<{ $expanded: boolean }>`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-on-brand);
  white-space: nowrap;
  overflow: hidden;

  margin-left: ${({ $expanded }) => ($expanded ? "5px" : "0px")};
  opacity: ${({ $expanded }) => ($expanded ? 1 : 0)};

  transition:
    margin-left 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    opacity ${({ $expanded }) => ($expanded ? "0.2s" : "0.12s")}
      cubic-bezier(0.4, 0, 0.2, 1);
`;
