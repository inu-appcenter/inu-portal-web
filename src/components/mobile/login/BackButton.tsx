import styled from "styled-components";
import Icon from "@/components/common/Icon";
import { useNavigate } from "react-router-dom";
import { ButtonHTMLAttributes } from "react";
import Ripple from "@/components/common/Ripple";
import { trackEvent } from "@/utils/mixpanel";

interface BackButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  onClick?: () => void;
  $isScrolled?: boolean; // 스크롤 상태 프롭
}

export default function BackButton({
  onClick,
  $isScrolled,
  ...props
}: BackButtonProps) {
  const navigate = useNavigate();

  return (
    <Button
      type="button"
      aria-label={props["aria-label"] ?? "뒤로 가기"}
      $isScrolled={$isScrolled}
      onClick={
        onClick
          ? onClick
          : () => {
              trackEvent("[로그인] 뒤로가기 클릭");
              navigate(-1);
            }
      }
      {...props}
    >
      <Ripple />
      <Icon name="chevron-left" size={20} label="뒤로 가기" />
    </Button>
  );
}

const Button = styled.button<{ $isScrolled?: boolean }>`
  border: none;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;

  width: 100%;
  height: 100%;
  background: transparent;
  border-radius: 999px;
  position: relative;
  overflow: hidden;
  outline: none;
  transition:
    background-color 0.2s ease-in-out,
    color 0.2s ease-in-out,
    transform 0.16s ease-out;

  color: var(--text-primary);
`;
