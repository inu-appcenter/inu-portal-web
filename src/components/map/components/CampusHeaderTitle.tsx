import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import styled from "styled-components";
import { Check, ChevronDown } from "lucide-react";

import type { CampusFilterType } from "../utils/campusSearch";

const CAMPUS_OPTIONS: readonly {
  id: CampusFilterType;
  shortLabel: string;
  fullLabel: string;
}[] = [
  { id: "전체", shortLabel: "전체", fullLabel: "전체 캠퍼스" },
  { id: "송도캠퍼스", shortLabel: "송도", fullLabel: "송도캠퍼스" },
  { id: "미추홀캠퍼스", shortLabel: "미추홀", fullLabel: "미추홀캠퍼스" },
  { id: "제물포캠퍼스", shortLabel: "제물포", fullLabel: "제물포캠퍼스" },
] as const;

interface CampusHeaderTitleProps {
  campusFilter: CampusFilterType;
  onSelectCampusFilter: (filter: CampusFilterType) => void;
}

/**
 * 캠퍼스맵 상단 투명 헤더 타이틀 및 캠퍼스 범위 선택 스위처.
 * MobileHeader의 TitleWrapper가 overflow: hidden이므로 드롭다운 메뉴는 Portal로 body에 띄운다.
 */
const CampusHeaderTitle = ({
  campusFilter,
  onSelectCampusFilter,
}: CampusHeaderTitleProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const currentOption =
    CAMPUS_OPTIONS.find((option) => option.id === campusFilter) ?? CAMPUS_OPTIONS[0];

  const syncMenuPosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    setMenuPos({
      top: Math.round(rect.bottom + 8),
      left: Math.round(Math.max(12, Math.min(rect.left, window.innerWidth - 172))),
    });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    syncMenuPosition();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleResize = () => {
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsidePointerDown);
    document.addEventListener("touchstart", handleOutsidePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("mousedown", handleOutsidePointerDown);
      document.removeEventListener("touchstart", handleOutsidePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [isOpen]);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
  };

  return (
    <TitleContainer>
      <TitleLabel>캠퍼스맵</TitleLabel>
      <SwitcherButton
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={`캠퍼스 선택, 현재 ${currentOption.fullLabel}`}
        onClick={handleToggle}
      >
        <span>{currentOption.shortLabel}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          style={{
            transform: isOpen ? "rotate(180deg)" : "none",
            transition: "transform 160ms ease-out",
          }}
        />
      </SwitcherButton>

      {isOpen &&
        menuPos &&
        ReactDOM.createPortal(
          <CampusMenu
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label="캠퍼스 구분"
            style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px` }}
          >
            {CAMPUS_OPTIONS.map((option) => {
              const isSelected = campusFilter === option.id;
              return (
                <CampusMenuItem
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  $active={isSelected}
                  onClick={() => {
                    onSelectCampusFilter(option.id);
                    setIsOpen(false);
                  }}
                >
                  <span>{option.fullLabel}</span>
                  {isSelected && <Check size={14} aria-hidden="true" />}
                </CampusMenuItem>
              );
            })}
          </CampusMenu>,
          document.body,
        )}
    </TitleContainer>
  );
};

export default CampusHeaderTitle;

const TitleContainer = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
`;

const TitleLabel = styled.span`
  flex-shrink: 0;
  white-space: nowrap;
`;

const SwitcherButton = styled.button`
  position: relative;
  flex-shrink: 0;
  height: 28px;
  padding: 0 8px 0 10px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 2px 6px rgba(25, 31, 40, 0.08);
  transition: transform 140ms ease-out, background-color 140ms ease-out, border-color 140ms ease-out;

  /* 보이는 높이 28px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -8px -4px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
      border-color: var(--border-strong);
    }
  }

  &:active {
    transform: scale(0.96);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CampusMenu = styled.div`
  position: fixed;
  z-index: 1050;
  min-width: 156px;
  padding: 6px;
  border-radius: 14px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 10px 28px rgba(25, 31, 40, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const CampusMenuItem = styled.button<{ $active: boolean }>`
  width: 100%;
  min-height: 40px;
  padding: 0 10px;
  border: none;
  border-radius: 10px;
  background: ${({ $active }) => ($active ? "var(--blue-50)" : "transparent")};
  color: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--text-primary)")};
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 600 : 500)};
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${({ $active }) => ($active ? "var(--blue-50)" : "var(--bg-subtle)")};
    }
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;
