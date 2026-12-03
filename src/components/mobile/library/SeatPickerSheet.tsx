import { useState } from "react";
import styled from "styled-components";
import { Star } from "lucide-react";
import type { LibrarySeat, LibrarySeatRoom } from "@/apis/library";
import BottomSheet from "@/components/common/BottomSheet";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import {
  findActiveSeatWatch,
  type UnifiedWatchJob,
} from "@/utils/watchJobs";
import { formatRemainingMinutes } from "./libraryTime";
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
}: SeatPickerSheetProps) {
  const [selectedSeat, setSelectedSeat] = useState<LibrarySeat | null>(null);

  // 좌석 목록이 바뀌거나 닫힐 때 현재 목록에 존재하는 좌석만 선택 상태로 유지
  const activeSeat =
    room && selectedSeat
      ? (seats.find((s) => s.id === selectedSeat.id) ?? null)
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

            {activeSeat ? (
              <SelectionActionBar>
                <SelectionInfo>
                  <SelectionTitle>
                    {room?.name} {activeSeat.code}번
                    <SelectionStatus $avail={isSelectedAvailable}>
                      {isSelectedAvailable ? "배정 가능" : "이용 중"}
                    </SelectionStatus>
                  </SelectionTitle>
                  {!isSelectedAvailable && remainingText && (
                    <SelectionMeta>예상 잔여 {remainingText}</SelectionMeta>
                  )}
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
  width: 14px;
  height: 14px;
  border-radius: 4px;
  background: ${({ $state }) => {
    switch ($state) {
      case "avail":
        return "var(--bg-brand)";
      case "occ":
        return "var(--bg-error)";
      case "selected":
        return "var(--interactive-primary)";
      default:
        return "var(--bg-muted)";
    }
  }};
  border: 1px solid
    ${({ $state }) => {
      switch ($state) {
        case "avail":
          return "var(--border-brand-subtle)";
        case "occ":
          return "var(--border-error-subtle)";
        case "selected":
          return "var(--interactive-primary)";
        default:
          return "var(--border-default)";
      }
    }};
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
            ? "var(--border-error-subtle)"
            : "var(--border-default)"};
  background: ${({ $isSelected, $isReservable, $isOccupied }) =>
    $isSelected
      ? "var(--interactive-primary)"
      : $isReservable
        ? "var(--bg-brand)"
        : $isOccupied
          ? "var(--bg-error)"
          : "var(--bg-muted)"};
  color: ${({ $isSelected, $isReservable, $isOccupied }) =>
    $isSelected
      ? "var(--text-on-brand)"
      : $isReservable
        ? "var(--text-brand)"
        : $isOccupied
          ? "var(--text-error)"
          : "var(--text-tertiary)"};
  cursor: ${({ $isDisabled }) => ($isDisabled ? "not-allowed" : "pointer")};
  transition: transform 0.1s ease, background-color 0.12s ease;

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
  gap: 12px;
  padding: 14px 16px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
`;

const SelectionInfo = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SelectionTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  ${typography.title4}
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
`;

const SelectionStatus = styled.span<{ $avail: boolean }>`
  ${typography.caption1}
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: ${({ $avail }) =>
    $avail ? "var(--bg-success)" : "var(--bg-error)"};
  color: ${({ $avail }) =>
    $avail ? "var(--text-success)" : "var(--text-error)"};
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
