import styled from "styled-components";
import { CalendarDays, Clock } from "lucide-react";
import Icon from "@/components/common/Icon";
import { torchAiLogo as TorchAiLogo } from "@/resources/assets/illustrations/ai";

interface ChatPlusMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectChatbuli: () => void;
  onSelectImage: () => void;
  onSelectFreeTime?: () => void;
  onSelectMeetingTime?: () => void;
}

export default function ChatPlusMenu({
  isOpen,
  onClose,
  onSelectChatbuli,
  onSelectImage,
  onSelectFreeTime,
  onSelectMeetingTime,
}: ChatPlusMenuProps) {
  if (!isOpen) return null;

  return (
    <>
      <MenuBackdrop onClick={onClose} />
      <MenuContainer>
        <MenuItem
          onClick={() => {
            onClose();
            onSelectChatbuli();
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <IconCircle $bg="var(--bg-subtle)">
            <img src={TorchAiLogo} alt="챗불이" width={22} height={22} />
          </IconCircle>
          <ItemLabel>챗불이에게 질문</ItemLabel>
        </MenuItem>

        <MenuItem
          onClick={() => {
            onClose();
            onSelectImage();
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <IconCircle $bg="var(--bg-brand)">
            <Icon name="image" size={20} color="var(--interactive-primary)" />
          </IconCircle>
          <ItemLabel>사진 보내기</ItemLabel>
        </MenuItem>

        {onSelectFreeTime && (
          <MenuItem
            onClick={() => {
              onClose();
              onSelectFreeTime();
            }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <IconCircle $bg="var(--bg-brand)">
              <Clock size={18} color="var(--interactive-primary)" />
            </IconCircle>
            <ItemLabel>겹치는 공강 보기</ItemLabel>
          </MenuItem>
        )}

        {onSelectMeetingTime && (
          <MenuItem
            onClick={() => {
              onClose();
              onSelectMeetingTime();
            }}
            onMouseDown={(e) => e.preventDefault()}
          >
            <IconCircle $bg="var(--bg-subtle)">
              <CalendarDays size={18} color="var(--text-success)" />
            </IconCircle>
            <ItemLabel>회의 시간 맞추기</ItemLabel>
          </MenuItem>
        )}
      </MenuContainer>
    </>
  );
}

const MenuBackdrop = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 105;
`;

const MenuContainer = styled.div`
  position: absolute;
  bottom: 100%;
  left: 8px;
  margin-bottom: 8px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 110;
  min-width: 170px;
  animation: menuFadeIn 0.18s ease-out;

  @media (min-width: 768px) {
    left: clamp(24px, 8vw, 120px);
  }

  @keyframes menuFadeIn {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const MenuItem = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: none;
  background: none;
  cursor: pointer;
  width: 100%;
  text-align: left;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--bg-subtle);
  }

  &:active {
    background-color: var(--bg-muted);
  }
`;

const IconCircle = styled.div<{ $bg: string }>`
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background-color: ${(props) => props.$bg};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  img {
    border-radius: 50%;
    object-fit: contain;
  }
`;

const ItemLabel = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;
