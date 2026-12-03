import styled from "styled-components";
import { X } from "lucide-react";
import type { LibrarySeat } from "@/apis/library";
import { DESKTOP_MEDIA } from "@/styles/responsive";

interface FavoriteSeatGridProps {
  favoriteSeats: LibrarySeat[];
  pendingAction: string | null;
  onAssignSeat: (seat: LibrarySeat) => void;
  onRegisterSniper: (seat: LibrarySeat) => void;
  onRemoveFavorite: (seatId: number) => void;
}

export default function FavoriteSeatGrid({
  favoriteSeats,
  pendingAction,
  onAssignSeat,
  onRegisterSniper,
  onRemoveFavorite,
}: FavoriteSeatGridProps) {
  return (
    <FavGrid>
      {favoriteSeats.map((fav) => {
        const isBusy = pendingAction !== null;
        return (
          <FavCard key={fav.id}>
            <FavCardTop>
              <FavName title={fav.name || fav.code}>{fav.name || `${fav.code}번`}</FavName>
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
                  disabled={isBusy}
                  onClick={() => onRegisterSniper(fav)}
                >
                  빈자리 알림
                </FavActionBtn>
              )}
              <FavDeleteBtn
                type="button"
                disabled={isBusy}
                onClick={() => onRemoveFavorite(fav.id)}
                aria-label="선호좌석 해제"
                title="선호좌석 해제"
              >
                <X size={16} />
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
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
`;

const FavBadge = styled.span<{ $isAvail: boolean }>`
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: ${({ $isAvail }) => ($isAvail ? "var(--bg-success)" : "var(--bg-error)")};
  color: ${({ $isAvail }) => ($isAvail ? "var(--text-success)" : "var(--text-error)")};
`;

const FavBtnRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const FavActionBtn = styled.button`
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  padding: 6px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  border: none;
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
`;
