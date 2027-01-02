import styled, { css } from "styled-components";
import { SOFT_PILL_SHADOW } from "@/styles/shadows";
import { ButtonHTMLAttributes } from "react";

import Ripple from "./Ripple";

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  disabled?: boolean;
  as?: React.ElementType;
  href?: string;
  target?: string;
  rel?: string;
}

const StyledButton = styled.button<ActionButtonProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  min-width: 176px;
  border-radius: var(--radius-full);
  padding: 13px 22px;
  background: linear-gradient(180deg, var(--blue-400) 0%, var(--blue-600) 100%);
  color: var(--text-on-brand);
  text-decoration: none;
  font-size: 15px;
  font-weight: 700;
  box-shadow: ${SOFT_PILL_SHADOW};
  transition: all 0.2s ease-in-out;
  cursor: pointer;
  position: relative;
  overflow: hidden;

  &.active-touch {
    transform: scale(0.96);
  }


  /* button 태그 기본 스타일 초기화 */
  border: none;
  outline: none;

  ${(props) =>
    props.disabled &&
    css`
      background: var(--gray-300); // 배경색 회색 처리
      color: var(--text-inverse);
      box-shadow: none; // 그림자 제거
      cursor: not-allowed; // 금지 커서
      pointer-events: none; // 클릭 이벤트 차단
      opacity: 0.7;
    `}
`;

export default function ActionButton({ children, ...props }: ActionButtonProps) {
  return (
    <StyledButton {...props}>
      {!props.disabled && <Ripple color="rgba(255, 255, 255, 0.35)" />}
      {children}
    </StyledButton>
  );
}
