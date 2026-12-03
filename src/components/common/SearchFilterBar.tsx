import styled from "styled-components";
import { Search, X } from "lucide-react";
import { typography } from "@/styles/typography";

export interface FilterChipOption<T extends string> {
  key: T;
  label: string;
}

interface SearchFilterBarProps<T extends string = string> {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
  searchAriaLabel?: string;
  filterOptions?: ReadonlyArray<FilterChipOption<T>>;
  activeFilter?: T;
  onFilterChange?: (filter: T) => void;
  filterAriaLabel?: string;
}

export default function SearchFilterBar<T extends string = string>({
  searchQuery,
  onSearchChange,
  placeholder,
  searchAriaLabel = "검색",
  filterOptions,
  activeFilter,
  onFilterChange,
  filterAriaLabel = "필터",
}: SearchFilterBarProps<T>) {
  return (
    <FilterArea>
      <SearchBox>
        <Search size={16} color="var(--text-tertiary)" aria-hidden="true" />
        <SearchInput
          type="text"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label={searchAriaLabel}
        />
        {searchQuery && (
          <ClearBtn
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="검색어 지우기"
          >
            <X size={14} aria-hidden="true" />
          </ClearBtn>
        )}
      </SearchBox>

      {filterOptions &&
        filterOptions.length > 0 &&
        activeFilter !== undefined &&
        onFilterChange && (
          <ChipRow role="tablist" aria-label={filterAriaLabel}>
            {filterOptions.map((opt) => {
              const isActive = activeFilter === opt.key;
              return (
                <FilterChip
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  $active={isActive}
                  onClick={() => onFilterChange(opt.key)}
                >
                  {opt.label}
                </FilterChip>
              );
            })}
          </ChipRow>
        )}
    </FilterArea>
  );
}

const FilterArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 2px 6px 2px 12px;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.15s ease;

  &:focus-within {
    border-color: var(--interactive-primary);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SearchInput = styled.input`
  flex: 1;
  border: none;
  background: transparent;
  ${typography.body2}
  color: var(--text-primary);
  outline: none;
  min-width: 0;
  min-height: 40px;

  &::placeholder {
    color: var(--text-tertiary);
  }
`;

const ClearBtn = styled.button`
  background: none;
  border: none;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  cursor: pointer;
  border-radius: var(--radius-full);
  flex-shrink: 0;

  &:hover {
    color: var(--text-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const ChipRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
  width: 100%;
  box-sizing: border-box;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FilterChip = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 14px;
  ${typography.label3}
  font-weight: ${({ $active }) => ($active ? "600" : "500")};
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  background: ${({ $active }) =>
    $active ? "var(--bg-brand)" : "var(--bg-base)"};
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  border-radius: var(--radius-full);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease,
    transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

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
