import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import styled from "styled-components";
import { Check, ChevronDown } from "lucide-react";

import type { CampusFilterType } from "../utils/campusSearch";

const CAMPUS_OPTIONS: readonly {
  id: CampusFilterType;
  titleLabel: string;
  fullLabel: string;
}[] = [
  { id: "전체", titleLabel: "캠퍼스맵", fullLabel: "전체 캠퍼스" },
  { id: "송도캠퍼스", titleLabel: "송도캠퍼스", fullLabel: "송도캠퍼스" },
  { id: "미추홀캠퍼스", titleLabel: "미추홀캠퍼스", fullLabel: "미추홀캠퍼스" },
  { id: "제물포캠퍼스", titleLabel: "제물포캠퍼스", fullLabel: "제물포캠퍼스" },
] as const;

interface CampusHeaderTitleProps {
  campusFilter: CampusFilterType;
  onSelectCampusFilter: (filter: CampusFilterType) => void;
}

/**
 * 캠퍼스맵 상단 투명 헤더 타이틀 겸 캠퍼스 선택 스위처.
 * 칩/그림자 없이 순수 텍스트와 화살표로 구성하고,
 * MobileHeader의 overflow: hidden에 잘리지 않도록 드롭다운 메뉴는 Portal로 body에 띄운다.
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
      top: Math.round(rect.bottom + 2),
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

  return (
    <>
      <TitleButton
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={`${currentOption.titleLabel}, 캠퍼스 변경`}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span>{currentOption.titleLabel}</span>
        <ChevronDown
          size={18}
          strokeWidth={2.2}
          aria-hidden="true"
          style={{
            flexShrink: 0,
            transform: isOpen ? "rotate(180deg)" : "none",
            transition: "transform 160ms ease-out",
          }}
        />
      </TitleButton>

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
    </>
  );
};

export default CampusHeaderTitle;

const TitleButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  margin: -8px 0;
  padding: 0 4px 0 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  box-shadow: none;
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  transition: opacity 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      opacity: 0.72;
    }
  }

  &:active {
    opacity: 0.6;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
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
