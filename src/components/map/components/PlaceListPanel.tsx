import { useEffect, useRef } from "react";
import styled from "styled-components";
import { Drawer } from "vaul";

import { SAFE_AREA } from "@/styles/safeArea";
import { BOTTOM_SHEET_HEIGHT, TabType } from "../constants/mapConfig";
import { CampusFilterType, CampusPlaceEntry } from "../utils/campusSearch";
import MapSearchHeader from "./MapSearchHeader";
import PlaceDetailView from "./PlaceDetailView";
import PlaceList from "./PlaceList";

interface PlaceListPanelProps {
  isOpen: boolean;
  isDesktop: boolean;
  entries: CampusPlaceEntry[];
  allEntries?: CampusPlaceEntry[];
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
  onBackToList: () => void;
  onCloseDetail: () => void;
  onPreviewImage: (imageUrl: string, title: string) => void;
  onEditPlace?: (entry: CampusPlaceEntry) => void;
  onOpenRevisions?: (entry: CampusPlaceEntry) => void;
  onReportPlace?: (entry: CampusPlaceEntry) => void;
  snap: string | number | null;
  setSnap: (snap: string | number | null) => void;
}

const PlaceListPanel = ({
  isOpen,
  isDesktop,
  entries,
  allEntries,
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
  onBackToList,
  onCloseDetail,
  onPreviewImage,
  onEditPlace,
  onOpenRevisions,
  onReportPlace,
  snap,
  setSnap,
}: PlaceListPanelProps) => {
  const activeSnap =
    typeof snap === "number" ? snap : BOTTOM_SHEET_HEIGHT.DEFAULT;
  const listScrollTopRef = useRef(0);

  useEffect(() => {
    listScrollTopRef.current = 0;
  }, [selectedTab, campusFilter]);

  const panelContent = (
    <PanelSurface $isDesktop={isDesktop}>
      <PlaceListPanelWrapper $isDesktop={isDesktop} $activeSnap={activeSnap}>
        {!isDesktop && (
          <DragHeader>
            <HandleWrapper>
              <HandleBar />
            </HandleWrapper>
          </DragHeader>
        )}

        {isDesktop && (
          <>
            <DesktopPanelHeader>
              <DesktopPanelTitle>캠퍼스맵</DesktopPanelTitle>
            </DesktopPanelHeader>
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
          </>
        )}

        <ListViewport
          $isDesktop={isDesktop}
          data-vaul-no-drag={isDesktop ? undefined : ""}
        >
          {selectedEntry ? (
            <PlaceDetailView
              key={selectedEntry.id}
              entry={selectedEntry}
              onBackToList={onBackToList}
              onClose={onCloseDetail}
              onPreviewImage={onPreviewImage}
              onEditPlace={onEditPlace}
              onOpenRevisions={onOpenRevisions}
              onReportPlace={onReportPlace}
            />
          ) : (
            <PlaceList
              entries={entries}
              selectedEntryId={null}
              onSelectEntry={onSelectEntry}
              getInitialScrollTop={() => listScrollTopRef.current}
              onScrollPositionChange={(scrollTop) => {
                listScrollTopRef.current = scrollTop;
              }}
            />
          )}
        </ListViewport>
      </PlaceListPanelWrapper>
    </PanelSurface>
  );

  if (isDesktop) {
    return <DesktopPanelShell>{panelContent}</DesktopPanelShell>;
  }

  return (
    <Drawer.Root
      open={isOpen}
      dismissible={false}
      modal={false}
      repositionInputs={false}
      snapPoints={[
        BOTTOM_SHEET_HEIGHT.MIN,
        BOTTOM_SHEET_HEIGHT.DEFAULT,
        BOTTOM_SHEET_HEIGHT.MAX,
      ]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
    >
      <Drawer.Portal>
        <DrawerContent
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {panelContent}
        </DrawerContent>
      </Drawer.Portal>
    </Drawer.Root>
  );
};

export default PlaceListPanel;

const DesktopPanelShell = styled.aside`
  min-width: 0;
  height: 100%;
  min-height: 0;
`;

const PanelSurface = styled.div<{ $isDesktop: boolean }>`
  background: var(--bg-base);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;

  ${({ $isDesktop }) =>
    $isDesktop
      ? `
        border-radius: 28px;
        border: 1px solid var(--border-default);
      `
      : `
        border-top-left-radius: 24px;
        border-top-right-radius: 24px;
        box-shadow: 0 -6px 24px rgba(25, 31, 40, 0.08);
      `}
`;

const DrawerContent = styled(Drawer.Content)`
  height: 100dvh;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  outline: none;
  z-index: 40;
  margin-left: auto;
  margin-right: auto;
`;

const DragHeader = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
`;

const HandleWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  height: 24px;
  flex-shrink: 0;
`;

const HandleBar = styled.div`
  width: 40px;
  height: 4px;
  background: var(--gray-200);
  border-radius: 999px;
`;

const PlaceListPanelWrapper = styled.div<{
  $isDesktop: boolean;
  $activeSnap: number;
}>`
  width: 100%;
  padding: ${({ $isDesktop }) =>
    $isDesktop
      ? "24px 20px 20px"
      : `0 20px calc(16px + ${SAFE_AREA.BOTTOM})`};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  ${({ $isDesktop, $activeSnap }) =>
    $isDesktop
      ? `
        flex: 1;
        height: 100%;
      `
      : `
        flex: 0 0 auto;
        height: calc(${$activeSnap * 100}dvh);
        transition: height 0.3s cubic-bezier(0.32, 0.72, 0, 1);

        @media (prefers-reduced-motion: reduce) {
          transition: none;
        }
      `}
`;

const DesktopPanelHeader = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: 14px;
  flex-shrink: 0;
`;

const DesktopPanelTitle = styled.h2`
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--text-primary);
`;

const ListViewport = styled.div<{ $isDesktop: boolean }>`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;
