import styled, { keyframes } from "styled-components";
import { ChevronRight } from "lucide-react";

import { MAP_TAB_CONFIG } from "../constants/mapConfig";
import { CampusPlaceEntry } from "../utils/campusSearch";

interface PlaceListProps {
  entries: CampusPlaceEntry[];
  selectedEntryId: string | null;
  isLoading?: boolean;
  isCampusFiltered?: boolean;
  onResetCampusFilter?: () => void;
  onSelectEntry: (entry: CampusPlaceEntry, source: "List") => void;
  onHoverEntry?: (entryId: string | null) => void;
}

const SKELETON_COUNT = 5;

const PlaceList = ({
  entries,
  selectedEntryId,
  isLoading = false,
  isCampusFiltered = false,
  onResetCampusFilter,
  onSelectEntry,
  onHoverEntry,
}: PlaceListProps) => {
  if (isLoading) {
    return (
      <ListWrapper aria-busy="true" aria-label="장소 목록을 불러오는 중">
        {Array.from({ length: SKELETON_COUNT }).map((_, index) => (
          <SkeletonRow key={index} aria-hidden="true">
            <SkeletonBadge />
            <SkeletonTextGroup>
              <SkeletonLine $width="58%" />
              <SkeletonLine $width="36%" $small />
            </SkeletonTextGroup>
          </SkeletonRow>
        ))}
      </ListWrapper>
    );
  }

  if (entries.length === 0) {
    return (
      <EmptyContainer>
        <EmptyTitle>표시할 장소가 없어요</EmptyTitle>
        <EmptySubtitle>
          {isCampusFiltered
            ? "선택한 캠퍼스에 등록된 장소가 없어요"
            : "다른 카테고리나 캠퍼스를 선택해보세요"}
        </EmptySubtitle>
        {isCampusFiltered && onResetCampusFilter && (
          <EmptyResetButton type="button" onClick={onResetCampusFilter}>
            전체 캠퍼스로 보기
          </EmptyResetButton>
        )}
      </EmptyContainer>
    );
  }

  return (
    <ListWrapper onMouseLeave={() => onHoverEntry?.(null)}>
      {entries.map((entry) => {
        const isSelected = entry.id === selectedEntryId;
        const iconSrc = MAP_TAB_CONFIG[entry.tab].getIcon(entry.place);

        return (
          <RowButton
            key={entry.id}
            type="button"
            $selected={isSelected}
            onMouseEnter={() => onHoverEntry?.(entry.id)}
            onClick={() => onSelectEntry(entry, "List")}
          >
            {entry.tab === "학교" ? (
              <BuildingCodeBadge $selected={isSelected}>
                {entry.place.location}
              </BuildingCodeBadge>
            ) : iconSrc ? (
              <CategoryIcon
                src={iconSrc}
                alt=""
                aria-hidden="true"
                width={24}
                height={24}
              />
            ) : null}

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

const shimmer = keyframes`
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
`;

const ListWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 20px;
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
  transition: background-color 140ms ease-out;

  &:last-child {
    border-bottom: none;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-subtle);
    }
  }

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const BuildingCodeBadge = styled.span<{ $selected: boolean }>`
  min-width: 56px;
  padding: 6px 8px;
  border-radius: 10px;
  background: ${({ $selected }) =>
    $selected ? "var(--interactive-primary)" : "var(--blue-50)"};
  color: ${({ $selected }) =>
    $selected ? "var(--text-on-brand)" : "var(--interactive-primary)"};
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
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
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 28px 20px;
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

const EmptyResetButton = styled.button`
  margin-top: 8px;
  min-height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-muted);
    }
  }

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const SkeletonRow = styled.div`
  min-height: 60px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--border-default);
  display: flex;
  align-items: center;
  gap: 12px;

  &:last-child {
    border-bottom: none;
  }
`;

const SkeletonBadge = styled.div`
  width: 56px;
  height: 28px;
  border-radius: 10px;
  background: var(--bg-muted);
  flex-shrink: 0;
  animation: ${shimmer} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const SkeletonTextGroup = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const SkeletonLine = styled.div<{ $width: string; $small?: boolean }>`
  width: ${({ $width }) => $width};
  height: ${({ $small }) => ($small ? "12px" : "15px")};
  border-radius: 6px;
  background: var(--bg-muted);
  animation: ${shimmer} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
