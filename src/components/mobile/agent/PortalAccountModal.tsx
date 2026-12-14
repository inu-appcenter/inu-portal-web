import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { X } from "lucide-react";
import PortalAccountForm from "@/components/common/PortalAccountForm";
import { typography } from "@/styles/typography";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const PortalAccountModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  return (
    <Overlay onClick={handleClose} role="dialog" aria-modal="true" aria-labelledby="portal-account-modal-title">
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <Header>
          <HeaderText>
            <Title id="portal-account-modal-title">포털 계정 연결</Title>
            <Subtitle>
              한 번 연결하면 학적, 이러닝, 도서관을 바로 확인할 수 있어요.
            </Subtitle>
          </HeaderText>
          <CloseButton
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="닫기"
          >
            <X size={20} color="var(--text-tertiary)" />
          </CloseButton>
        </Header>

        <PortalAccountForm
          mode="modal"
          onSubmittingChange={setIsSubmitting}
          onSuccess={() => {
            onSuccess?.();
            onClose();
          }}
        />
      </ModalContainer>
    </Overlay>
  );
};

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  padding: 20px;
`;

const ModalContainer = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-xl);
  width: 100%;
  max-width: 360px;
  padding: 20px;
  box-shadow: var(--elevation-1-shadow);
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
`;

const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
`;

const HeaderText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const Title = styled.h3`
  margin: 0;
  ${typography.heading2}
  color: var(--text-primary);
`;

const Subtitle = styled.p`
  margin: 0;
  ${typography.caption1}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const CloseButton = styled.button`
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin: -10px -12px -10px 0;
  border: none;
  background: transparent;
  border-radius: var(--radius-full);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--bg-muted);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`;
