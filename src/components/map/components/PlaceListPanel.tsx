import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import styled from "styled-components";
import { ChevronUp } from "lucide-react";
import type { MotionValue } from "motion/react";

import MapSheetShell, { type MapSheetSnap } from "@/components/common/map/MapSheetShell";
import {
  CAMPUS_SHEET_CONFIG,
  hasPlaceHeroImage,
  MAP_TABS,
  TabType,
} from "../constants/mapConfig";
import { CampusFilterType, CampusPlaceEntry } from "../utils/campusSearch";
import MapSearchHeader from "./MapSearchHeader";
import PlaceDetailView, {
  PlaceDetailFloatingBackButton,
  PlaceDetailFloatingCta,
} from "./PlaceDetailView";
import PlaceList from "./PlaceList";

interface PlaceListPanelProps {
  isDesktop: boolean;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  entries: CampusPlaceEntry[];
  allEntries?: CampusPlaceEntry[];
  isLoading?: boolean;
  selectedTab: TabType;
  onSelectTab: (tab: TabType) => void;
  campusFilter: CampusFilterType;
  onSelectCampusFilter: (filter: CampusFilterType) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onSelectSearchResult: (entry: CampusPlaceEntry) => void;
  onSearchFocus?: () => void;
  selectedEntry: CampusPlaceEntry | null;
  onSelectEntry: (entry: CampusPlaceEntry, source: "List") => void;
  onHoverEntry?: (entryId: string | null) => void;
  onBackToList: () => void;
  onPreviewImage: (imageUrl: string, title: string) => void;
  onEditPlace?: (entry: CampusPlaceEntry) => void;
  onOpenRevisions?: (entry: CampusPlaceEntry) => void;
  onReportPlace?: (entry: CampusPlaceEntry) => void;
  snap: MapSheetSnap;
  setSnap: (snap: MapSheetSnap) => void;
  sheetVisibleHeightMv?: MotionValue<number>;
}

function getCountSummaryLabel(
  selectedTab: TabType,
  campusFilter: CampusFilterType,
  count: number,
): string {
  const isCampusScoped = selectedTab === "학교" || selectedTab === "AED";
  const scopeLabel = isCampusScoped
    ? campusFilter === "전체"
      ? "전체 캠퍼스"
      : campusFilter
    : (MAP_TABS.find((t) => t.id === selectedTab)?.label ?? selectedTab);
  return `${scopeLabel} · ${count}곳`;
}

const PlaceListPanel = ({
  isDesktop,
  desktopCollapsed,
  onToggleDesktopCollapse,
  entries,
  allEntries,
  isLoading = false,
  selectedTab,
  onSelectTab,
  campusFilter,
  onSelectCampusFilter,
  searchQuery,
  onChangeSearchQuery,
  onSelectSearchResult,
  onSearchFocus,
  selectedEntry,
  onSelectEntry,
  onHoverEntry,
  onBackToList,
  onPreviewImage,
  onEditPlace,
  onOpenRevisions,
  onReportPlace,
  snap,
  setSnap,
  sheetVisibleHeightMv,
}: PlaceListPanelProps) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const listScrollTopRef = useRef(0);
  const handleScrollNodeChange = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
  }, []);
  const isDetailMode = Boolean(selectedEntry);
  const hasHero = selectedEntry
    ? hasPlaceHeroImage(selectedEntry.tab, selectedEntry.place, selectedEntry.imageUrls)
    : false;

  useEffect(() => {
    listScrollTopRef.current = 0;
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [selectedTab, campusFilter]);

  // 상세 진입 시 맨 위로, 목록 복귀 시 직전 스크롤 위치로 복원
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (isDetailMode) {
      el.scrollTop = 0;
    } else {
      el.scrollTop = listScrollTopRef.current;
    }
  }, [isDetailMode, selectedEntry?.id]);

  const countLabel = getCountSummaryLabel(selectedTab, campusFilter, entries.length);

  const peekContent = selectedEntry ? (
    <PeekRow>
      <PeekTextGroup>
        <PeekTitle>{selectedEntry.title}</PeekTitle>
        <PeekSubtitle>{selectedEntry.subtitle}</PeekSubtitle>
      </PeekTextGroup>
      <PeekAction>
        <span>상세 보기</span>
        <ChevronUp size={15} aria-hidden="true" />
      </PeekAction>
    </PeekRow>
  ) : (
    <PeekRow>
      <PeekTitle>{isLoading ? "장소 불러오는 중…" : countLabel}</PeekTitle>
      <PeekAction>
        <span>목록 보기</span>
        <ChevronUp size={15} aria-hidden="true" />
      </PeekAction>
    </PeekRow>
  );

  return (
    <MapSheetShell
      isDesktop={isDesktop}
      snap={snap}
      onSnapChange={setSnap}
      desktopCollapsed={desktopCollapsed}
      onToggleDesktopCollapse={onToggleDesktopCollapse}
      desktopWidth={`${CAMPUS_SHEET_CONFIG.DESKTOP_WIDTH_PX}px`}
      peekHeightPx={CAMPUS_SHEET_CONFIG.PEEK_HEIGHT_PX}
      defaultRatio={CAMPUS_SHEET_CONFIG.DEFAULT_RATIO}
      topClearancePx={CAMPUS_SHEET_CONFIG.TOP_CLEARANCE_PX}
      sheetVisibleHeightMv={sheetVisibleHeightMv}
      peekContent={peekContent}
      mobileHeaderContent={
        !isDetailMode ? (
          <MobileCountBar>{isLoading ? "장소 불러오는 중…" : countLabel}</MobileCountBar>
        ) : undefined
      }
      desktopHeaderContent={
        !isDetailMode ? (
          <DesktopSearchHeaderWrap>
            <MapSearchHeader
              isDesktop
              selectedTab={selectedTab}
              onSelectTab={onSelectTab}
              campusFilter={campusFilter}
              onSelectCampusFilter={onSelectCampusFilter}
              searchQuery={searchQuery}
              onChangeSearchQuery={onChangeSearchQuery}
              onSelectSearchResult={onSelectSearchResult}
              onSearchFocus={onSearchFocus}
              allEntries={allEntries}
            />
            <DesktopCountText>
              {isLoading ? "장소 불러오는 중…" : countLabel}
            </DesktopCountText>
          </DesktopSearchHeaderWrap>
        ) : undefined
      }
      fullBleedTop={isDetailMode && hasHero && (isDesktop || snap !== "min")}
      floatingTopOverlay={
        isDetailMode ? (
          <PlaceDetailFloatingBackButton onClick={onBackToList} />
        ) : undefined
      }
      floatingBottomOverlay={
        selectedEntry ? (
          <PlaceDetailFloatingCta
            entry={selectedEntry}
            isDesktop={isDesktop}
            onEditPlace={onEditPlace}
          />
        ) : undefined
      }
      onScrollNodeChange={handleScrollNodeChange}
      onBodyScroll={(scrollTop) => {
        if (!isDetailMode) {
          listScrollTopRef.current = scrollTop;
        }
      }}
      bodyBottomPaddingPx={isDetailMode ? 88 : 16}
    >
      {selectedEntry ? (
        <PlaceDetailView
          key={selectedEntry.id}
          entry={selectedEntry}
          onPreviewImage={onPreviewImage}
          onEditPlace={onEditPlace}
          onOpenRevisions={onOpenRevisions}
          onReportPlace={onReportPlace}
        />
      ) : (
        <PlaceList
          entries={entries}
          selectedEntryId={null}
          isLoading={isLoading}
          onSelectEntry={onSelectEntry}
          onHoverEntry={isDesktop ? onHoverEntry : undefined}
        />
      )}
    </MapSheetShell>
  );
};

export default PlaceListPanel;

const DesktopSearchHeaderWrap = styled.div`
  padding: 16px 20px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid var(--border-default);
`;

const DesktopCountText = styled.p`
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--text-tertiary);
`;

const MobileCountBar = styled.div`
  width: 100%;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-tertiary);
  text-align: left;
`;

const PeekRow = styled.div`
  width: 100%;
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const PeekTextGroup = styled.div`
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PeekTitle = styled.span`
  font-size: 15px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PeekSubtitle = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PeekAction = styled.span`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-tertiary);
`;
