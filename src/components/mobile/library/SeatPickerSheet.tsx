import { useMemo, useState } from "react";
import styled from "styled-components";
import { Star } from "lucide-react";
import type { LibrarySeat, LibrarySeatRoom } from "@/apis/library";
import BottomSheet from "@/components/common/BottomSheet";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import { findActiveSeatWatch, type UnifiedWatchJob } from "@/utils/watchJobs";
import { formatRemainingMinutes } from "./libraryTime";
import LibrarySeatMap from "./seatMap/LibrarySeatMap";
import {
  getLayoutCoverage,
  getLibraryRoomLayout,
} from "./seatMap/seatMapLayout";
import { getFloorGuide, getMapLandmarks } from "./seatMap/floorGuides";
import {
  EmptyBox,
  PrimaryActionBtn,
  SecondaryActionBtn,
  SheetContainer,
  SheetHeader,
  SheetSubtitle,
  SheetTitle,
} from "./libraryStyles";

interface SeatPickerSheetProps {
  room: LibrarySeatRoom | null;
  seats: LibrarySeat[];
  favoriteSeatIds: Set<number>;
  activeWatchJobs: UnifiedWatchJob[];
  isLoading: boolean;
  pendingAction: string | null;
  onClose: () => void;
  onAssignSeat: (seat: LibrarySeat) => void;
  onToggleSniper: (seat: LibrarySeat) => void;
  onToggleFavoriteSeat: (seat: LibrarySeat, isFavorite: boolean) => void;
  /** 열자마자 확대·선택할 좌석(좌석 번호 검색 결과) */
  focusSeatCode?: string | null;
  /** 배치도에 "내 자리"로 표시할 좌석 */
  mySeatCode?: string | null;
}

export default function SeatPickerSheet({
  room,
  seats,
  favoriteSeatIds,
  activeWatchJobs,
  isLoading,
  pendingAction,
  onClose,
  onAssignSeat,
  onToggleSniper,
  onToggleFavoriteSeat,
  focusSeatCode = null,
  mySeatCode = null,
}: SeatPickerSheetProps) {
  const [selectedSeat, setSelectedSeat] = useState<LibrarySeat | null>(null);

  // 다른 열람실·다른 검색 좌석으로 다시 열면 이전 선택을 지운다
  const selectionKey = `${room?.id ?? ""}:${focusSeatCode ?? ""}`;
  const [prevSelectionKey, setPrevSelectionKey] = useState(selectionKey);
  if (prevSelectionKey !== selectionKey) {
    setPrevSelectionKey(selectionKey);
    setSelectedSeat(null);
  }

  // 좌석 목록이 바뀌거나 닫힐 때 현재 목록에 존재하는 좌석만 선택 상태로 유지.
  // 고른 좌석이 없으면 검색으로 들어온 좌석을 선택해 둔다.
  const activeSeat = !room
    ? null
    : selectedSeat
      ? (seats.find((s) => s.id === selectedSeat.id) ?? null)
      : focusSeatCode && focusSeatCode !== mySeatCode
        ? (seats.find((s) => s.code === focusSeatCode) ?? null)
        : null;

  const isSelectedAvailable = activeSeat
    ? !activeSeat.isOccupied && activeSeat.isActive !== false
    : false;
  const isSelectedFavorite = activeSeat
    ? favoriteSeatIds.has(activeSeat.id)
    : false;
  const isSelectedWatchActive = activeSeat
    ? Boolean(findActiveSeatWatch(activeWatchJobs, activeSeat.id))
    : false;
  const remainingText = activeSeat
    ? formatRemainingMinutes(activeSeat.remainingTime)
    : null;
  const isBusy = pendingAction !== null;

  // 배치를 아는 열람실이면 실제 배치도로, 모르거나 좌석이 많이 바뀌었으면 목록으로 보여준다.
  const layout = useMemo(() => {
    if (!room) return null;
    const found = getLibraryRoomLayout(room.id);
    if (!found || seats.length === 0) return found;
    const coverage = getLayoutCoverage(
      found,
      seats.map((s) => s.code),
    );
    return coverage >= MIN_LAYOUT_COVERAGE ? found : null;
  }, [room, seats]);

  return (
    <BottomSheet
      open={Boolean(room)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      height="85%"
      maxHeight="92%"
      showCloseButton={true}
    >
      <SheetContainer>
        <SheetHeader>
          <SheetTitle>{room?.name} 좌석 선택</SheetTitle>
          <SheetSubtitle>
            좌석을 선택하면 아래에서 배정하거나 빈자리 알림을 켤 수 있어요.
            배치도는 두 손가락으로 확대할 수 있어요.
          </SheetSubtitle>
        </SheetHeader>

        {isLoading ? (
          <SeatGridContainer style={{ minHeight: "260px" }}>
            {Array.from({ length: 24 }).map((_, i) => (
              <Skeleton key={i} height="48px" style={{ borderRadius: "8px" }} />
            ))}
          </SeatGridContainer>
        ) : seats.length === 0 ? (
          <EmptyBox style={{ margin: "20px 0" }}>
            조회된 좌석이 없어요.
          </EmptyBox>
        ) : (
          <>
            <SeatLegendRow>
              <SeatLegendItem>
                <SeatLegendBox $state="avail" />
                <span>배정 가능</span>
              </SeatLegendItem>
              <SeatLegendItem>
                <SeatLegendBox $state="occ" />
                <span>이용 중</span>
              </SeatLegendItem>
              <SeatLegendItem>
                <SeatLegendBox $state="selected" />
                <span>선택됨</span>
              </SeatLegendItem>
              <SeatLegendItem>
                <SeatLegendBox $state="disabled" />
                <span>이용 불가</span>
              </SeatLegendItem>
            </SeatLegendRow>

            {layout ? (
              <LibrarySeatMap
                layout={layout}
                seats={seats}
                selectedSeatId={activeSeat?.id ?? null}
                favoriteSeatIds={favoriteSeatIds}
                onSelectSeat={setSelectedSeat}
                focusSeatCode={focusSeatCode}
                mySeatCode={mySeatCode}
                floorGuide={room ? getFloorGuide(room.id) : null}
                landmarks={room ? getMapLandmarks(room.id) : []}
              />
            ) : (
              <SeatGridContainer>
                {seats.map((seat) => {
                  const isAvailable =
                    !seat.isOccupied && seat.isActive !== false;
                  const isSelected = activeSeat?.id === seat.id;
                  const isFav = favoriteSeatIds.has(seat.id);

                  return (
                    <SeatButton
                      key={seat.id}
                      type="button"
                      $isOccupied={seat.isOccupied}
                      $isReservable={isAvailable}
                      $isDisabled={seat.isActive === false}
                      $isSelected={isSelected}
                      disabled={seat.isActive === false}
                      onClick={() => setSelectedSeat(seat)}
                      aria-pressed={isSelected}
                    >
                      <span>{seat.code}</span>
                      {isFav && (
                        <FavCornerIcon aria-label="선호좌석">
                          <Star
                            size={10}
                            fill="var(--orange-500)"
                            color="var(--orange-500)"
                          />
                        </FavCornerIcon>
                      )}
                    </SeatButton>
                  );
                })}
              </SeatGridContainer>
            )}

            {activeSeat ? (
              <SelectionActionBar>
                <SelectionInfo>
                  <SelectionHeading>
                    <SelectionRoom>{room?.name}</SelectionRoom>
                    <SelectionTitle>{activeSeat.code}</SelectionTitle>
                  </SelectionHeading>
                  <SelectionSide>
                    <SelectionStatus $avail={isSelectedAvailable}>
                      {isSelectedAvailable ? "배정 가능" : "이용 중"}
                    </SelectionStatus>
                    {!isSelectedAvailable && remainingText && (
                      <SelectionMeta>예상 잔여 {remainingText}</SelectionMeta>
                    )}
                  </SelectionSide>
                </SelectionInfo>
                <SelectionBtnRow>
                  <FavToggleBtn
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      onToggleFavoriteSeat(activeSeat, isSelectedFavorite)
                    }
                    aria-label={
                      isSelectedFavorite ? "선호좌석 해제" : "선호좌석 등록"
                    }
                    title={
                      isSelectedFavorite ? "선호좌석 해제" : "선호좌석 등록"
                    }
                  >
                    <Star
                      size={18}
                      color={
                        isSelectedFavorite
                          ? "var(--orange-500)"
                          : "var(--text-tertiary)"
                      }
                      fill={isSelectedFavorite ? "var(--orange-500)" : "none"}
                    />
                  </FavToggleBtn>
                  {isSelectedAvailable ? (
                    <PrimaryActionBtn
                      type="button"
                      disabled={isBusy}
                      onClick={() => onAssignSeat(activeSeat)}
                    >
                      {pendingAction === "assign-seat"
                        ? "배정 중..."
                        : "좌석 배정하기"}
                    </PrimaryActionBtn>
                  ) : (
                    <SecondaryActionBtn
                      type="button"
                      $active={isSelectedWatchActive}
                      disabled={isBusy}
                      onClick={() => onToggleSniper(activeSeat)}
                      style={{ flex: 1 }}
                    >
                      {pendingAction === `seat-sniper-${activeSeat.id}`
                        ? "알림 등록 중..."
                        : isSelectedWatchActive
                          ? "빈자리 알림 켜짐"
                          : "빈자리 알림 받기"}
                    </SecondaryActionBtn>
                  )}
                </SelectionBtnRow>
              </SelectionActionBar>
            ) : (
              <SelectionPlaceholder>
                좌석을 눌러 상태를 확인하고 배정해 보세요.
              </SelectionPlaceholder>
            )}
          </>
        )}
      </SheetContainer>
    </BottomSheet>
  );
}

/** 받아 온 좌석 중 이 비율 이상이 배치에 있어야 배치도로 보여준다 */
const MIN_LAYOUT_COVERAGE = 0.8;

const SeatLegendRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  ${typography.caption1}
  color: var(--text-secondary);
`;

const SeatLegendItem = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const SeatLegendBox = styled.div<{
  $state: "avail" | "occ" | "selected" | "disabled";
}>`
  width: 12px;
  height: 12px;
  border-radius: 4px;
  ${({ $state }) => {
    switch ($state) {
      case "avail":
        return "background: var(--bg-brand); border: 1.5px solid var(--border-brand-subtle);";
      case "occ":
        return "background: var(--bg-muted);";
      case "selected":
        return "background: var(--interactive-primary);";
      default:
        return "border: 1.5px dashed var(--border-default);";
    }
  }}
`;

const SeatGridContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  max-height: 360px;
  overflow-y: auto;
  padding: 4px;
`;

const SeatButton = styled.button<{
  $isOccupied: boolean;
  $isReservable: boolean;
  $isDisabled: boolean;
  $isSelected: boolean;
}>`
  position: relative;
  aspect-ratio: 1;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  ${typography.caption1}
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  border: ${({ $isSelected }) => ($isSelected ? "2px solid" : "1px solid")}
    ${({ $isSelected, $isReservable, $isOccupied }) =>
      $isSelected
        ? "var(--interactive-primary)"
        : $isReservable
          ? "var(--border-brand-subtle)"
          : $isOccupied
            ? "transparent"
            : "var(--border-default)"};
  background: ${({ $isSelected, $isReservable, $isOccupied }) =>
    $isSelected
      ? "var(--interactive-primary)"
      : $isReservable
        ? "var(--bg-brand)"
        : $isOccupied
          ? "var(--bg-muted)"
          : "transparent"};
  color: ${({ $isSelected, $isReservable, $isOccupied }) =>
    $isSelected
      ? "var(--text-on-brand)"
      : $isReservable
        ? "var(--text-brand)"
        : $isOccupied
          ? "var(--text-tertiary)"
          : "var(--text-disabled)"};
  cursor: ${({ $isDisabled }) => ($isDisabled ? "not-allowed" : "pointer")};
  transition:
    transform 0.1s ease,
    background-color 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.95);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const FavCornerIcon = styled.span`
  position: absolute;
  top: 3px;
  right: 3px;
  display: flex;
  pointer-events: none;
`;

const SelectionActionBar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  background: var(--bg-base);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-1-shadow);
`;

const SelectionInfo = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
`;

const SelectionHeading = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const SelectionRoom = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

/** 고른 좌석 번호를 크게 보여준다 */
const SelectionTitle = styled.div`
  ${typography.title1}
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
`;

const SelectionSide = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
`;

const SelectionStatus = styled.span<{ $avail: boolean }>`
  ${typography.caption1}
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: ${({ $avail }) =>
    $avail ? "var(--bg-brand)" : "var(--bg-muted)"};
  color: ${({ $avail }) =>
    $avail ? "var(--text-brand)" : "var(--text-secondary)"};
`;

const SelectionMeta = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const SelectionBtnRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const FavToggleBtn = styled.button`
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const SelectionPlaceholder = styled.div`
  padding: 14px 16px;
  text-align: center;
  ${typography.caption1}
  color: var(--text-tertiary);
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
`;
