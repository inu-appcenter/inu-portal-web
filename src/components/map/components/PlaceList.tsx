import { useLayoutEffect, useRef } from "react";
import styled from "styled-components";
import { ChevronRight } from "lucide-react";

import { MAP_TAB_CONFIG } from "../constants/mapConfig";
import { CampusPlaceEntry } from "../utils/campusSearch";

interface PlaceListProps {
  entries: CampusPlaceEntry[];
  selectedEntryId: string | null;
  onSelectEntry: (entry: CampusPlaceEntry, source: "List") => void;
  getInitialScrollTop?: () => number;
  onScrollPositionChange?: (scrollTop: number) => void;
}

const PlaceList = ({
  entries,
  selectedEntryId,
  onSelectEntry,
  getInitialScrollTop,
  onScrollPositionChange,
}: PlaceListProps) => {
  const listRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const savedScrollTop = getInitialScrollTop?.() ?? 0;
    if (listRef.current && savedScrollTop > 0) {
      listRef.current.scrollTop = savedScrollTop;
    }
    // 마운트 시(상세에서 목록 복귀 시) 직전 스크롤 위치 복원
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (entries.length === 0) {
    return (
      <EmptyContainer>
        <EmptyTitle>표시할 장소가 없어요</EmptyTitle>
        <EmptySubtitle>다른 카테고리나 캠퍼스 필터를 선택해보세요.</EmptySubtitle>
      </EmptyContainer>
    );
  }

  return (
    <ListWrapper
      ref={listRef}
      onScroll={(e) => {
        onScrollPositionChange?.(e.currentTarget.scrollTop);
      }}
    >
      {entries.map((entry) => {
        const isSelected = entry.id === selectedEntryId;
        const iconSrc = MAP_TAB_CONFIG[entry.tab].getIcon(entry.place);

        return (
          <RowButton
            key={entry.id}
            type="button"
            $selected={isSelected}
            onClick={() => onSelectEntry(entry, "List")}
          >
            {entry.tab === "학교" ? (
              <BuildingCodeBadge $selected={isSelected}>
                {entry.place.location}
              </BuildingCodeBadge>
            ) : (
              <CategoryIcon src={iconSrc} alt="" aria-hidden="true" />
            )}

            <TextGroup>
              <PlaceTitle>
                {entry.tab === "학교" ? entry.place.place_name : entry.title}
              </PlaceTitle>
              <PlaceSubtitle>{entry.subtitle}</PlaceSubtitle>
            </TextGroup>

            <ChevronWrapper aria-hidden="true">
              <ChevronRight size={18} />
            </ChevronWrapper>
          </RowButton>
        );
      })}
    </ListWrapper>
  );
};

export default PlaceList;

const ListWrapper = styled.div`
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 16px;
  box-sizing: border-box;
`;

const RowButton = styled.button<{ $selected: boolean }>`
  width: 100%;
  min-height: 60px;
  padding: 12px 4px;
  border: none;
  border-bottom: 1px solid var(--border-default);
  background: ${({ $selected }) => ($selected ? "var(--bg-subtle)" : "transparent")};
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: var(--bg-subtle);
  }

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const BuildingCodeBadge = styled.span<{ $selected: boolean }>`
  min-width: 56px;
  padding: 6px 8px;
  border-radius: 10px;
  background: ${({ $selected }) =>
    $selected ? "var(--interactive-primary)" : "var(--bg-subtle)"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-on-brand)" : "var(--interactive-primary)"};
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  flex-shrink: 0;
  white-space: nowrap;
`;

const CategoryIcon = styled.img`
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex-shrink: 0;
`;

const TextGroup = styled.div`
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PlaceTitle = styled.span`
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PlaceSubtitle = styled.span`
  font-size: 12px;
  line-height: 1.35;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ChevronWrapper = styled.span`
  color: var(--text-tertiary);
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
`;

const EmptyContainer = styled.div`
  flex: 1;
  min-height: 160px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 24px 16px;
`;

const EmptyTitle = styled.p`
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
`;

const EmptySubtitle = styled.p`
  margin: 0;
  font-size: 13px;
  color: var(--text-tertiary);
`;
