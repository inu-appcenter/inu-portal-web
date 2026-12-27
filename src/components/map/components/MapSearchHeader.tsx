import { useEffect, useId, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Check, ChevronDown, Search, X } from "lucide-react";

import HorizontalScrollStrip from "@/components/common/map/HorizontalScrollStrip";
import { MAP_TABS, TabType } from "../constants/mapConfig";
import {
  CampusFilterType,
  CampusPlaceEntry,
  searchCampusPlaces,
} from "../utils/campusSearch";

const TAB_BADGE_LABEL: Record<TabType, string> = {
  학교: "학교",
  휴게실: "휴게실",
  카페: "카페",
  식당: "식당·편의점",
  텀블러: "텀블러",
  AED: "AED",
};

const CAMPUS_FILTER_OPTIONS: readonly { id: CampusFilterType; label: string }[] = [
  { id: "전체", label: "전체" },
  { id: "송도캠퍼스", label: "송도" },
  { id: "미추홀캠퍼스", label: "미추홀" },
  { id: "제물포캠퍼스", label: "제물포" },
] as const;

interface MapSearchHeaderProps {
  isDesktop: boolean;
  selectedTab: TabType;
  onSelectTab: (tab: TabType) => void;
  campusFilter: CampusFilterType;
  onSelectCampusFilter: (filter: CampusFilterType) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onSelectSearchResult: (entry: CampusPlaceEntry) => void;
  onSearchFocus?: () => void;
  allEntries?: CampusPlaceEntry[];
}

const MapSearchHeader = ({
  isDesktop,
  selectedTab,
  onSelectTab,
  campusFilter,
  onSelectCampusFilter,
  searchQuery,
  onChangeSearchQuery,
  onSelectSearchResult,
  onSearchFocus,
  allEntries,
}: MapSearchHeaderProps) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCampusMenuOpen, setIsCampusMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const campusMenuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const campusMenuId = useId();

  const searchResults = useMemo(
    () => searchCampusPlaces(searchQuery, allEntries),
    [searchQuery, allEntries],
  );

  const hasQuery = searchQuery.trim().length > 0;
  const showResults = isDropdownOpen && hasQuery;
  const showCampusFilter = selectedTab === "학교" || selectedTab === "AED";
  const currentCampusLabel =
    CAMPUS_FILTER_OPTIONS.find((option) => option.id === campusFilter)?.label ?? "전체";

  useEffect(() => {
    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target)) {
        setIsDropdownOpen(false);
      }
      if (!campusMenuRef.current?.contains(target)) {
        setIsCampusMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsidePointerDown);
    document.addEventListener("touchstart", handleOutsidePointerDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsidePointerDown);
      document.removeEventListener("touchstart", handleOutsidePointerDown);
    };
  }, []);

  // PC에서 '/' 단축키로 검색창 즉시 포커스
  useEffect(() => {
    if (!isDesktop) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isDesktop]);

  const handleClearSearch = () => {
    onChangeSearchQuery("");
    setIsDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleSelectResult = (entry: CampusPlaceEntry) => {
    setIsDropdownOpen(false);
    setActiveIndex(-1);
    onSelectSearchResult(entry);
  };

  const activeDescendantId =
    showResults && activeIndex >= 0 && activeIndex < searchResults.length
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  return (
    <Wrapper ref={containerRef} $isDesktop={isDesktop}>
      <SearchArea>
        <SearchFieldBox
          $isDesktop={isDesktop}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("button")) {
              return;
            }
            inputRef.current?.focus();
          }}
        >
          <SearchIconWrapper aria-hidden="true">
            <Search size={18} />
          </SearchIconWrapper>
          <SearchInput
            ref={inputRef}
            type="text"
            value={searchQuery}
            autoComplete="off"
            onChange={(e) => {
              onChangeSearchQuery(e.target.value);
              setIsDropdownOpen(true);
              setActiveIndex(-1);
            }}
            onFocus={() => {
              onSearchFocus?.();
              setActiveIndex(-1);
              if (hasQuery) {
                setIsDropdownOpen(true);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setIsDropdownOpen(false);
                setActiveIndex(-1);
                inputRef.current?.blur();
                return;
              }
              if (!showResults || searchResults.length === 0) {
                return;
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  prev < searchResults.length - 1 ? prev + 1 : 0,
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  prev > 0 ? prev - 1 : searchResults.length - 1,
                );
              } else if (e.key === "Enter" && activeIndex >= 0) {
                e.preventDefault();
                const picked = searchResults[activeIndex];
                if (picked) {
                  handleSelectResult(picked);
                }
              }
            }}
            placeholder="호관, 건물명, 학과, 카페 검색"
            aria-label="캠퍼스 장소 검색"
            aria-autocomplete="list"
            aria-controls={showResults ? listboxId : undefined}
            aria-expanded={showResults}
            aria-activedescendant={activeDescendantId}
          />
          {hasQuery && (
            <ClearButton
              type="button"
              onClick={handleClearSearch}
              aria-label="검색어 지우기"
            >
              <X size={16} />
            </ClearButton>
          )}
        </SearchFieldBox>

        {showResults && (
          <ResultsDropdown id={listboxId} role="listbox" aria-label="검색 결과">
            {searchResults.length > 0 ? (
              searchResults.map((entry, index) => {
                const isActive = index === activeIndex;
                return (
                  <ResultItem
                    key={entry.id}
                    id={`${listboxId}-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    $active={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelectResult(entry)}
                  >
                    <ResultTextGroup>
                      <ResultTitle>{entry.title}</ResultTitle>
                      <ResultSubtitle>{entry.subtitle}</ResultSubtitle>
                    </ResultTextGroup>
                    <CategoryBadge>{TAB_BADGE_LABEL[entry.tab]}</CategoryBadge>
                  </ResultItem>
                );
              })
            ) : (
              <EmptyResultBox>
                <EmptyResultTitle>검색 결과가 없어요</EmptyResultTitle>
                <EmptyResultHint>
                  호관 번호(예: 7호관)나 강의실 코드(예: 07-407)로 찾아보세요
                </EmptyResultHint>
                <EmptyClearButton type="button" onClick={handleClearSearch}>
                  검색어 지우기
                </EmptyClearButton>
              </EmptyResultBox>
            )}
          </ResultsDropdown>
        )}
      </SearchArea>

      <FilterStripRow>
        {showCampusFilter && (
          <CampusDropdownAnchor ref={campusMenuRef}>
            <CampusTriggerChip
              type="button"
              aria-haspopup="menu"
              aria-expanded={isCampusMenuOpen}
              aria-controls={isCampusMenuOpen ? campusMenuId : undefined}
              onClick={() => setIsCampusMenuOpen((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsCampusMenuOpen(false);
                }
              }}
            >
              <span>{currentCampusLabel}</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                style={{
                  transform: isCampusMenuOpen ? "rotate(180deg)" : "none",
                  transition: "transform 160ms ease-out",
                }}
              />
            </CampusTriggerChip>

            {isCampusMenuOpen && (
              <CampusMenu
                id={campusMenuId}
                role="menu"
                aria-label="캠퍼스 구분"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsCampusMenuOpen(false);
                  }
                }}
              >
                {CAMPUS_FILTER_OPTIONS.map((option) => {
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
                        setIsCampusMenuOpen(false);
                      }}
                    >
                      <span>{option.label === "전체" ? "전체 캠퍼스" : `${option.label}캠퍼스`}</span>
                      {isSelected && <Check size={14} aria-hidden="true" />}
                    </CampusMenuItem>
                  );
                })}
              </CampusMenu>
            )}
          </CampusDropdownAnchor>
        )}

        <HorizontalScrollStrip
          role="tablist"
          ariaLabel="장소 카테고리"
          refreshKey={selectedTab}
          gap={6}
        >
          {MAP_TABS.map((tab) => {
            const isSelected = selectedTab === tab.id;
            return (
              <CategoryChip
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                $active={isSelected}
                $isDesktop={isDesktop}
                onClick={() => onSelectTab(tab.id)}
              >
                {tab.label}
              </CategoryChip>
            );
          })}
        </HorizontalScrollStrip>
      </FilterStripRow>
    </Wrapper>
  );
};

export default MapSearchHeader;

const Wrapper = styled.div<{ $isDesktop: boolean }>`
  ${({ $isDesktop }) =>
    $isDesktop
      ? `
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 10px;
        flex-shrink: 0;
      `
      : `
        position: absolute;
        top: calc(var(--header-height, 76px) - 10px);
        left: 16px;
        right: 16px;
        z-index: 30;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;

        & > * {
          pointer-events: auto;
        }
      `}
`;

const SearchArea = styled.div`
  position: relative;
`;

const SearchFieldBox = styled.div<{ $isDesktop: boolean }>`
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 6px 0 14px;
  border-radius: 12px;
  background: ${({ $isDesktop }) => ($isDesktop ? "var(--bg-subtle)" : "var(--bg-base)")};
  border: 1px solid var(--border-default);
  box-shadow: ${({ $isDesktop }) =>
    $isDesktop ? "none" : "0 4px 14px rgba(25, 31, 40, 0.1)"};
  transition: border-color 150ms ease-out;

  &:focus-within {
    border-color: var(--interactive-primary);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SearchIconWrapper = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  flex-shrink: 0;
  margin-right: 8px;
`;

const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  height: 100%;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  outline: none;

  &::placeholder {
    color: var(--text-tertiary);
    font-weight: 400;
  }
`;

const ClearButton = styled.button`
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
  flex-shrink: 0;

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 1px;
  }
`;

const ResultsDropdown = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  max-height: min(48dvh, 340px);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 16px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 12px 28px rgba(25, 31, 40, 0.14);
  z-index: 45;
`;

const ResultItem = styled.button<{ $active: boolean }>`
  width: 100%;
  min-height: 56px;
  padding: 10px 14px;
  border: none;
  border-bottom: 1px solid var(--border-default);
  background: ${({ $active }) => ($active ? "var(--bg-subtle)" : "var(--bg-base)")};
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
  cursor: pointer;

  &:last-child {
    border-bottom: none;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const ResultTextGroup = styled.div`
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const ResultTitle = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ResultSubtitle = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const CategoryBadge = styled.span`
  flex-shrink: 0;
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
`;

const EmptyResultBox = styled.div`
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
`;

const EmptyResultTitle = styled.p`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
`;

const EmptyResultHint = styled.p`
  margin: 0;
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.45;
`;

const EmptyClearButton = styled.button`
  margin-top: 6px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const FilterStripRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const CampusDropdownAnchor = styled.div`
  position: relative;
  flex-shrink: 0;
  z-index: 5;
`;

const CampusTriggerChip = styled.button`
  position: relative;
  height: 36px;
  padding: 0 10px 0 12px;
  border-radius: 999px;
  border: 1px solid var(--gray-900);
  background: var(--gray-900);
  color: var(--text-inverse);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(25, 31, 40, 0.12);
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  /* 보이는 높이 36px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }

  &:active {
    transform: scale(0.97);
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
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 148px;
  padding: 6px;
  border-radius: 14px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 10px 28px rgba(25, 31, 40, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 40;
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

const CategoryChip = styled.button<{ $active: boolean; $isDesktop: boolean }>`
  position: relative;
  flex-shrink: 0;
  height: 36px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) => ($active ? "var(--text-on-brand)" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: ${({ $isDesktop, $active }) =>
    $isDesktop || $active ? "none" : "0 2px 8px rgba(25, 31, 40, 0.08)"};
  transition: transform 140ms ease-out, background-color 140ms ease-out, color 140ms ease-out;

  &::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
