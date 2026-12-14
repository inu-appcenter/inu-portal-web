import styled from "styled-components";
import { X } from "lucide-react";
import type { LibrarySeat } from "@/apis/library";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { typography } from "@/styles/typography";
import {
  findActiveSeatWatch,
  type UnifiedWatchJob,
} from "@/utils/watchJobs";

interface FavoriteSeatGridProps {
  favoriteSeats: LibrarySeat[];
  activeWatchJobs: UnifiedWatchJob[];
  pendingAction: string | null;
  onAssignSeat: (seat: LibrarySeat) => void;
  onToggleSniper: (seat: LibrarySeat) => void;
  onRemoveFavorite: (seatId: number) => void;
}

export default function FavoriteSeatGrid({
  favoriteSeats,
  activeWatchJobs,
  pendingAction,
  onAssignSeat,
  onToggleSniper,
  onRemoveFavorite,
}: FavoriteSeatGridProps) {
  return (
    <FavGrid>
      {favoriteSeats.map((fav) => {
        const isBusy = pendingAction !== null;
        const isWatchActive = Boolean(
          findActiveSeatWatch(activeWatchJobs, fav.id),
        );

        return (
          <FavCard key={fav.id}>
            <FavCardTop>
              <FavName title={fav.name || fav.code}>
                {fav.name || `${fav.code}번`}
              </FavName>
              <FavBadge $isAvail={!fav.isOccupied}>
                {!fav.isOccupied ? "배정 가능" : "이용 중"}
              </FavBadge>
            </FavCardTop>
            <FavBtnRow>
              {!fav.isOccupied ? (
                <FavActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAssignSeat(fav)}
                >
                  배정하기
                </FavActionBtn>
              ) : (
                <FavActionBtn
                  type="button"
                  $active={isWatchActive}
                  disabled={isBusy}
                  onClick={() => onToggleSniper(fav)}
                >
                  {isWatchActive ? "알림 켜짐" : "빈자리 알림"}
                </FavActionBtn>
              )}
              <FavDeleteBtn
                type="button"
                disabled={isBusy}
                onClick={() => onRemoveFavorite(fav.id)}
                aria-label="선호좌석 해제"
                title="선호좌석 해제"
              >
                <X size={16} aria-hidden="true" />
              </FavDeleteBtn>
            </FavBtnRow>
          </FavCard>
        );
      })}
    </FavGrid>
  );
}

const FavGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;

  @media ${DESKTOP_MEDIA} {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 12px;
  }
`;

const FavCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FavCardTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
`;

const FavName = styled.div`
  ${typography.label2}
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
`;

const FavBadge = styled.span<{ $isAvail: boolean }>`
  flex-shrink: 0;
  ${typography.caption1}
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: ${({ $isAvail }) =>
    $isAvail ? "var(--bg-success)" : "var(--bg-error)"};
  color: ${({ $isAvail }) =>
    $isAvail ? "var(--text-success)" : "var(--text-error)"};
`;

const FavBtnRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const FavActionBtn = styled.button<{ $active?: boolean }>`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 6px 8px;
  ${typography.label3}
  font-weight: 600;
  color: ${({ $active }) =>
    $active ? "var(--text-success)" : "var(--text-brand)"};
  background: ${({ $active }) =>
    $active ? "var(--bg-success)" : "var(--bg-brand)"};
  border: 1px solid
    ${({ $active }) => ($active ? "var(--border-success)" : "transparent")};
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: opacity 0.12s ease, transform 0.12s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const FavDeleteBtn = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: var(--text-tertiary);
  background: var(--bg-muted);
  border: none;
  border-radius: var(--radius-sm);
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
