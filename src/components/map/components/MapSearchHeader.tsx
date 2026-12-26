import { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Search, X } from "lucide-react";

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const searchResults = useMemo(
    () => searchCampusPlaces(searchQuery, allEntries),
    [searchQuery, allEntries],
  );

  const hasQuery = searchQuery.trim().length > 0;
  const showResults = isDropdownOpen && hasQuery;

  useEffect(() => {
    const handleOutsidePointerDown = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsidePointerDown);
    document.addEventListener("touchstart", handleOutsidePointerDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsidePointerDown);
      document.removeEventListener("touchstart", handleOutsidePointerDown);
    };
  }, []);

  const handleClearSearch = () => {
    onChangeSearchQuery("");
    setIsDropdownOpen(false);
    inputRef.current?.focus();
  };

  const handleSelectResult = (entry: CampusPlaceEntry) => {
    setIsDropdownOpen(false);
    onSelectSearchResult(entry);
  };

  return (
    <Wrapper ref={containerRef} $isDesktop={isDesktop}>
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
          onChange={(e) => {
            onChangeSearchQuery(e.target.value);
            setIsDropdownOpen(true);
          }}
          onFocus={() => {
            onSearchFocus?.();
            if (hasQuery) {
              setIsDropdownOpen(true);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsDropdownOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="호관, 건물명, 학과, 카페 검색"
          aria-label="캠퍼스 장소 검색"
          aria-expanded={showResults}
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
        <ResultsDropdown role="listbox" aria-label="검색 결과">
          {searchResults.length > 0 ? (
            searchResults.map((entry) => (
              <ResultItem
                key={entry.id}
                type="button"
                role="option"
                onClick={() => handleSelectResult(entry)}
              >
                <ResultTextGroup>
                  <ResultTitle>{entry.title}</ResultTitle>
                  <ResultSubtitle>{entry.subtitle}</ResultSubtitle>
                </ResultTextGroup>
                <CategoryBadge>{TAB_BADGE_LABEL[entry.tab]}</CategoryBadge>
              </ResultItem>
            ))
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

      <ChipRow role="tablist" aria-label="장소 카테고리">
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
      </ChipRow>

      {(selectedTab === "학교" || selectedTab === "AED") && (
        <CampusFilterRow role="group" aria-label="캠퍼스 구분">
          {CAMPUS_FILTER_OPTIONS.map((option) => {
            const isSelected = campusFilter === option.id;
            return (
              <CampusChip
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                $active={isSelected}
                onClick={() => onSelectCampusFilter(option.id)}
              >
                {option.label}
              </CampusChip>
            );
          })}
        </CampusFilterRow>
      )}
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
        margin-bottom: 12px;
        flex-shrink: 0;
      `
      : `
        position: absolute;
        top: calc(var(--header-height, 76px) + 4px);
        left: 16px;
        right: 16px;
        z-index: 45;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;

        & > * {
          pointer-events: auto;
        }
      `}
`;

const SearchFieldBox = styled.div<{ $isDesktop: boolean }>`
  display: flex;
  align-items: center;
  height: 46px;
  padding: 0 8px 0 14px;
  border-radius: 14px;
  background: ${({ $isDesktop }) => ($isDesktop ? "var(--bg-subtle)" : "var(--bg-base)")};
  border: 1px solid var(--border-default);
  box-shadow: ${({ $isDesktop }) =>
    $isDesktop ? "none" : "0 4px 14px rgba(25, 31, 40, 0.08)"};
  transition: border-color 0.15s ease;

  &:focus-within {
    border-color: var(--interactive-primary);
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
  max-height: min(48dvh, 340px);
  overflow-y: auto;
  border-radius: 16px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  box-shadow: 0 12px 28px rgba(25, 31, 40, 0.14);
  z-index: 30;
`;

const ResultItem = styled.button`
  width: 100%;
  min-height: 56px;
  padding: 10px 14px;
  border: none;
  border-bottom: 1px solid var(--border-default);
  background: var(--bg-base);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
  cursor: pointer;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--bg-subtle);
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
`;

const ChipRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px 0;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const CategoryChip = styled.button<{ $active: boolean; $isDesktop: boolean }>`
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
    $isDesktop || $active ? "none" : "0 2px 8px rgba(25, 31, 40, 0.06)"};
  transition: transform 0.15s ease, background-color 0.15s ease, color 0.15s ease;

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const CampusFilterRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const CampusChip = styled.button<{ $active: boolean }>`
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--gray-900)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--gray-900)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-inverse)" : "var(--text-tertiary)")};
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
