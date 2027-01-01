import { useMemo } from "react";
import styled from "styled-components";
import { RefreshCw } from "lucide-react";
import type { LibrarySeat, LibrarySeatRoom } from "@/apis/library";
import Box from "@/components/common/Box";
import SearchFilterBar, {
  type FilterChipOption,
} from "@/components/common/SearchFilterBar";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import { findActiveRoomWatch, type UnifiedWatchJob } from "@/utils/watchJobs";
import FavoriteSeatGrid from "./FavoriteSeatGrid";
import { searchSeatsByCode } from "./seatMap/seatMapLayout";
import {
  CardGrid,
  EmptyBox,
  EmptyDesc,
  EmptyTitle,
  RefreshButton,
  SecondaryActionBtn,
  Section,
  SectionHeader,
  SectionTitle,
  SubTitle,
} from "./libraryStyles";

export type SeatFilterType = "all" | "available" | "laptop";

const SEAT_FILTER_OPTIONS: ReadonlyArray<FilterChipOption<SeatFilterType>> = [
  { key: "all", label: "전체" },
  { key: "available", label: "잔여석 있음" },
  { key: "laptop", label: "노트북석" },
];

interface ReadingRoomsTabProps {
  rooms: LibrarySeatRoom[];
  filteredRooms: LibrarySeatRoom[];
  favoriteSeats: LibrarySeat[];
  activeWatchJobs: UnifiedWatchJob[];
  searchQuery: string;
  filter: SeatFilterType;
  isLoading: boolean;
  pendingAction: string | null;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: SeatFilterType) => void;
  onRefresh: () => void;
  onOpenSeatPicker: (room: LibrarySeatRoom) => void;
  /** 좌석 번호 검색 결과를 누르면 그 열람실 배치도를 그 좌석으로 연다 */
  onOpenSeatInRoom: (room: LibrarySeatRoom, seatCode: string) => void;
  onToggleRoomSniper: (room: LibrarySeatRoom) => void;
  onAssignSeat: (seat: LibrarySeat) => void;
  onToggleSeatSniper: (seat: LibrarySeat) => void;
  onRemoveFavoriteSeat: (seatId: number) => void;
}

export default function ReadingRoomsTab({
  rooms,
  filteredRooms,
  favoriteSeats,
  activeWatchJobs,
  searchQuery,
  filter,
  isLoading,
  pendingAction,
  onSearchChange,
  onFilterChange,
  onRefresh,
  onOpenSeatPicker,
  onOpenSeatInRoom,
  onToggleRoomSniper,
  onAssignSeat,
  onToggleSeatSniper,
  onRemoveFavoriteSeat,
}: ReadingRoomsTabProps) {
  const hasActiveFilter = Boolean(searchQuery.trim()) || filter !== "all";

  // 열람실 이름 대신 좌석 번호를 친 경우: 층·열람실과 상관없이 그 번호의 좌석을 찾는다
  const seatHits = useMemo(() => {
    const roomById = new Map(rooms.map((room) => [room.id, room]));
    return searchSeatsByCode(
      searchQuery,
      rooms.map((room) => room.id),
    ).flatMap((hit) => {
      const room = roomById.get(hit.roomId);
      return room ? [{ room, code: hit.code }] : [];
    });
  }, [rooms, searchQuery]);

  return (
    <Section>
      {favoriteSeats.length > 0 && (
        <FavSection>
          <SubTitle>내 선호좌석 ({favoriteSeats.length})</SubTitle>
          <FavoriteSeatGrid
            favoriteSeats={favoriteSeats}
            activeWatchJobs={activeWatchJobs}
            pendingAction={pendingAction}
            onAssignSeat={onAssignSeat}
            onToggleSniper={onToggleSeatSniper}
            onRemoveFavorite={onRemoveFavoriteSeat}
          />
        </FavSection>
      )}

      <SectionHeader>
        <SectionTitle>열람실 좌석 현황 ({filteredRooms.length})</SectionTitle>
        <RefreshButton type="button" onClick={onRefresh} disabled={isLoading}>
          <RefreshCw size={14} aria-hidden="true" />
          <span>새로고침</span>
        </RefreshButton>
      </SectionHeader>

      <SearchFilterBar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        placeholder="열람실 이름이나 좌석 번호 검색"
        searchAriaLabel="열람실·좌석 검색"
        filterOptions={SEAT_FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={onFilterChange}
        filterAriaLabel="열람실 필터"
      />

      {seatHits.length > 0 && (
        <SeatHitSection aria-label="좌석 번호 검색 결과">
          <SubTitle>좌석 번호로 찾기</SubTitle>
          <SeatHitList>
            {seatHits.map(({ room, code }) => (
              <li key={`${room.id}-${code}`}>
                <SeatHitButton
                  type="button"
                  onClick={() => onOpenSeatInRoom(room, code)}
                >
                  <SeatHitCode>{code}</SeatHitCode>
                  <SeatHitRoom>{room.name}</SeatHitRoom>
                  <SeatHitAction>배치도에서 보기</SeatHitAction>
                </SeatHitButton>
              </li>
            ))}
          </SeatHitList>
        </SeatHitSection>
      )}

      {isLoading ? (
        <CardGrid>
          {[1, 2, 3, 4].map((i) => (
            <Box key={i} style={{ padding: "16px", width: "100%" }}>
              <SkeletonRow>
                <Skeleton
                  width="45%"
                  height="22px"
                  style={{ borderRadius: "6px" }}
                />
                <Skeleton
                  width="64px"
                  height="22px"
                  style={{ borderRadius: "6px" }}
                />
              </SkeletonRow>
              <Skeleton
                width="100%"
                height="6px"
                style={{ borderRadius: "999px", marginBottom: "8px" }}
              />
              <SkeletonMetaRow>
                <Skeleton width="60px" height="14px" />
                <Skeleton width="100px" height="14px" />
              </SkeletonMetaRow>
            </Box>
          ))}
        </CardGrid>
      ) : rooms.length === 0 ? (
        <EmptyBox>
          <EmptyTitle>조회 가능한 열람실이 없어요</EmptyTitle>
          <EmptyDesc>잠시 후 새로고침해 주세요.</EmptyDesc>
        </EmptyBox>
      ) : filteredRooms.length === 0 ? (
        seatHits.length > 0 ? null : (
          <EmptyBox>
            <EmptyTitle>일치하는 열람실이 없어요</EmptyTitle>
            <EmptyDesc>검색어나 필터 조건을 바꿔 보세요.</EmptyDesc>
            {hasActiveFilter && (
              <ResetFilterBtn
                type="button"
                onClick={() => {
                  onSearchChange("");
                  onFilterChange("all");
                }}
              >
                필터 초기화
              </ResetFilterBtn>
            )}
          </EmptyBox>
        )
      ) : (
        <CardGrid>
          {filteredRooms.map((room) => {
            const total = room.seats?.total ?? room.totalSeats ?? 0;
            const available = room.seats?.available ?? room.availableSeats ?? 0;
            const occupied = room.seats?.occupied ?? room.occupiedSeats ?? 0;
            const occupancyRate =
              total > 0 ? Math.round((occupied / total) * 100) : 0;
            const isFull = available === 0 && total > 0;
            const isSniperPending = pendingAction === `room-sniper-${room.id}`;
            const isWatchActive = Boolean(
              findActiveRoomWatch(activeWatchJobs, room.id),
            );

            return (
              <RoomCardBox
                key={room.id}
                onClick={() => onOpenSeatPicker(room)}
                style={{ padding: "16px" }}
              >
                <RoomHeader>
                  <RoomName>{room.name}</RoomName>
                  <SeatBadge $isFull={isFull}>
                    {isFull ? "만석" : `잔여 ${available}석`}
                  </SeatBadge>
                </RoomHeader>

                <ProgressBarContainer>
                  <ProgressBarFill $rate={occupancyRate} $isFull={isFull} />
                </ProgressBarContainer>

                <SeatStatRow>
                  <span>총 {total}석</span>
                  <span>
                    이용 중 {occupied}석 ({occupancyRate}%)
                  </span>
                </SeatStatRow>

                {(isFull || isWatchActive) && (
                  <SniperBtnRow>
                    <SecondaryActionBtn
                      type="button"
                      $active={isWatchActive}
                      disabled={pendingAction !== null}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleRoomSniper(room);
                      }}
                      style={{ width: "100%" }}
                    >
                      {isSniperPending
                        ? "알림 등록 중..."
                        : isWatchActive
                          ? "빈자리 알림 켜짐"
                          : "빈자리 알림 받기"}
                    </SecondaryActionBtn>
                  </SniperBtnRow>
                )}
              </RoomCardBox>
            );
          })}
        </CardGrid>
      )}
    </Section>
  );
}

const SeatHitSection = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SeatHitList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const SeatHitButton = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--bg-base);
  text-align: left;
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const SeatHitCode = styled.span`
  ${typography.title4}
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
`;

const SeatHitRoom = styled.span`
  flex: 1;
  min-width: 0;
  ${typography.body2}
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const SeatHitAction = styled.span`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-brand);
  flex-shrink: 0;
`;

const FavSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SkeletonRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 12px;
`;

const SkeletonMetaRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
`;

const ResetFilterBtn = styled.button`
  margin-top: 4px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const RoomCardBox = styled(Box)`
  width: 100%;
  cursor: pointer;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.99);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const RoomHeader = styled.div`
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  box-sizing: border-box;
`;

const RoomName = styled.div`
  ${typography.title3}
  color: var(--text-primary);
  flex: 1;
`;

const SeatBadge = styled.span<{ $isFull: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
  background: ${({ $isFull }) =>
    $isFull ? "var(--bg-error)" : "var(--bg-brand)"};
  color: ${({ $isFull }) =>
    $isFull ? "var(--text-error)" : "var(--text-brand)"};
`;

const ProgressBarContainer = styled.div`
  width: 100%;
  height: 6px;
  background: var(--bg-muted);
  border-radius: var(--radius-full);
  overflow: hidden;
  margin-bottom: 8px;
`;

const ProgressBarFill = styled.div<{ $rate: number; $isFull: boolean }>`
  width: ${({ $rate }) => Math.min(100, Math.max(0, $rate))}%;
  height: 100%;
  background: ${({ $isFull }) =>
    $isFull ? "var(--text-error)" : "var(--interactive-primary)"};
  border-radius: var(--radius-full);
  transition: width 0.3s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SeatStatRow = styled.div`
  width: 100%;
  display: flex;
  justify-content: space-between;
  ${typography.caption1}
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
`;

const SniperBtnRow = styled.div`
  width: 100%;
  margin-top: 12px;
`;
