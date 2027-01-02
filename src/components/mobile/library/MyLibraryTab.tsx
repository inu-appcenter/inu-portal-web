import styled from "styled-components";
import { RefreshCw } from "lucide-react";
import type {
  CurrentSeatInfo,
  LibrarySeat,
  StudyRoomReservation,
} from "@/apis/library";
import Box from "@/components/common/Box";
import Icon from "@/components/common/Icon";
import CapsuleButton from "@/components/common/CapsuleButton";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import type { UnifiedWatchJob } from "@/utils/watchJobs";
import FavoriteSeatGrid from "./FavoriteSeatGrid";
import { trackEvent } from "@/utils/mixpanel";
import {
  CardGrid,
  DangerActionBtn,
  EmptyBox,
  EmptyDesc,
  EmptyTitle,
  PrimaryActionBtn,
  RefreshButton,
  SecondaryActionBtn,
  Section,
  SectionHeader,
  SectionTitle,
  SubTitle,
} from "./libraryStyles";

interface MyLibraryTabProps {
  isAppEnv: boolean;
  isLinked: boolean | null;
  isLoadingMy: boolean;
  mySeat: CurrentSeatInfo | null;
  remainingCheckinSec: number | null;
  myStudyReservations: StudyRoomReservation[];
  favoriteSeats: LibrarySeat[];
  activeWatchJobs: UnifiedWatchJob[];
  isSeatReminderActive: boolean;
  pendingAction: string | null;
  onRefresh: () => void;
  onOpenApp: () => void;
  onLinkPortal: () => void;
  onCheckinSeat: () => void;
  onRenewSeat: () => void;
  onReturnSeat: () => void;
  onToggleFavoriteSeat: () => void;
  onToggleSeatReminder: () => void;
  onCheckinStudyReservation: (bookingId: number) => void;
  onCancelStudyReservation: (bookingId: number, roomName: string) => void;
  onAssignFavoriteSeat: (seat: LibrarySeat) => void;
  onToggleFavoriteSniper: (seat: LibrarySeat) => void;
  onRemoveFavoriteSeat: (seatId: number) => void;
  /** 배치도를 아는 열람실일 때만 넘긴다: 배치도에서 내 자리를 보여준다 */
  onShowMySeatOnMap?: () => void;
}

export default function MyLibraryTab({
  isAppEnv,
  isLinked,
  isLoadingMy,
  mySeat,
  remainingCheckinSec,
  myStudyReservations,
  favoriteSeats,
  activeWatchJobs,
  isSeatReminderActive,
  pendingAction,
  onRefresh,
  onOpenApp,
  onLinkPortal,
  onCheckinSeat,
  onRenewSeat,
  onReturnSeat,
  onToggleFavoriteSeat,
  onToggleSeatReminder,
  onCheckinStudyReservation,
  onCancelStudyReservation,
  onAssignFavoriteSeat,
  onToggleFavoriteSniper,
  onRemoveFavoriteSeat,
  onShowMySeatOnMap,
}: MyLibraryTabProps) {
  const isBusy = pendingAction !== null;

  if (!isAppEnv || isLinked === false) {
    return (
      <Section>
        <SectionHeader>
          <SectionTitle>내 도서관 이용 현황</SectionTitle>
        </SectionHeader>
        <SingleGateCard>
          <GateTitle>
            {!isAppEnv
              ? "INTIP 앱에서 이용할 수 있어요"
              : "포털 계정을 연동해 주세요"}
          </GateTitle>
          <GateDesc>
            {!isAppEnv
              ? "배정된 열람실 좌석 연장·반납, 스터디룸 예약 관리, 선호좌석 확인은 모바일 앱에서 지원해요."
              : "포털 계정을 한 번만 연동하면 내 좌석, 스터디룸 예약, 선호좌석을 바로 관리할 수 있어요."}
          </GateDesc>
          <CapsuleButton
            variant="brand"
            fullWidth
            onClick={!isAppEnv ? onOpenApp : onLinkPortal}
          >
            {!isAppEnv ? "INTIP 앱에서 열기" : "포털 계정 연동하기"}
          </CapsuleButton>
        </SingleGateCard>
      </Section>
    );
  }

  return (
    <Section>
      <SectionHeader>
        <SectionTitle>내 도서관 이용 현황</SectionTitle>
        <RefreshButton
          type="button"
          onClick={() => {
            trackEvent("[도서관] 내 도서관 새로고침 클릭");
            onRefresh();
          }}
          disabled={isLoadingMy}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>새로고침</span>
        </RefreshButton>
      </SectionHeader>

      <SubTitle>현재 이용 중인 열람실 좌석</SubTitle>
      {isLoadingMy ? (
        <Box style={{ padding: "16px", width: "100%" }}>
          <SkeletonRow>
            <Skeleton
              width="80px"
              height="24px"
              style={{ borderRadius: "6px" }}
            />
            <Skeleton
              width="120px"
              height="24px"
              style={{ borderRadius: "6px" }}
            />
          </SkeletonRow>
          <Skeleton
            width="60%"
            height="16px"
            style={{ marginBottom: "14px" }}
          />
          <SkeletonBtnRow>
            <Skeleton
              width="100%"
              height="44px"
              style={{ borderRadius: "10px" }}
            />
            <Skeleton
              width="100%"
              height="44px"
              style={{ borderRadius: "10px" }}
            />
          </SkeletonBtnRow>
        </Box>
      ) : mySeat ? (
        <Box style={{ padding: "16px", width: "100%" }}>
          <ActiveSeatHeader>
            <ActiveBadge $isTemp={mySeat.isTempCharge}>
              {mySeat.isTempCharge ? "임시 배정 (미입실)" : "이용 중"}
            </ActiveBadge>
            <SeatRoomTitle>
              {mySeat.roomName} <strong>{mySeat.seatName}</strong>
            </SeatRoomTitle>
          </ActiveSeatHeader>

          {mySeat.isTempCharge && (
            <TempNoticeBox>
              <TempNoticeHeader>
                <TempNoticeTitle>배정 확정 안내</TempNoticeTitle>
                {remainingCheckinSec !== null && (
                  <ExpiryBadge $urgent={remainingCheckinSec < 300}>
                    남은 시간 {Math.floor(remainingCheckinSec / 60)}분{" "}
                    {remainingCheckinSec % 60 < 10
                      ? `0${remainingCheckinSec % 60}`
                      : remainingCheckinSec % 60}
                    초
                  </ExpiryBadge>
                )}
              </TempNoticeHeader>
              <TempNoticeBody>
                도서관 게이트 통과 후 [배정 확정]을 누르면 정상 이용 상태로
                바뀌어요.
              </TempNoticeBody>
              <NoticeBulletList>
                <li>
                  20분 안에 입실하지 않으면 배정이 취소되고, 3회 누적 시 7일간
                  이용이 제한돼요.
                </li>
                <li>
                  이용이 어렵다면 20분 안에 [예약 취소]를 누르면 불이익 없이
                  취소할 수 있어요.
                </li>
              </NoticeBulletList>
            </TempNoticeBox>
          )}

          <SeatTimeInfo>
            이용 시간{" "}
            {mySeat.beginTime
              ? mySeat.beginTime.length >= 16
                ? mySeat.beginTime.slice(11, 16)
                : mySeat.beginTime
              : "-"}
            {" ~ "}
            {mySeat.endTime
              ? mySeat.endTime.length >= 16
                ? mySeat.endTime.slice(11, 16)
                : mySeat.endTime
              : "-"}
          </SeatTimeInfo>

          {onShowMySeatOnMap && (
            <MapLinkButton type="button" onClick={onShowMySeatOnMap}>
              <Icon name="location" size={16} />
              배치도에서 내 자리 보기
            </MapLinkButton>
          )}

          <ActionRow>
            {mySeat.isTempCharge ? (
              <>
                <PrimaryActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={onCheckinSeat}
                >
                  {pendingAction === "checkin-seat"
                    ? "확정 중..."
                    : "배정 확정"}
                </PrimaryActionBtn>
                <SecondaryActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={onToggleFavoriteSeat}
                >
                  {mySeat.isFavoriteSeat ? "선호 해제" : "선호좌석"}
                </SecondaryActionBtn>
                <DangerActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={onReturnSeat}
                >
                  예약 취소
                </DangerActionBtn>
              </>
            ) : (
              <>
                <PrimaryActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    trackEvent("[도서관] 열람실 좌석 1시간 연장 클릭");
                    onRenewSeat();
                  }}
                >
                  {pendingAction === "renew-seat" ? "연장 중..." : "1시간 연장"}
                </PrimaryActionBtn>
                <SecondaryActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={onToggleFavoriteSeat}
                >
                  {mySeat.isFavoriteSeat ? "선호 해제" : "선호좌석"}
                </SecondaryActionBtn>
                <DangerActionBtn
                  type="button"
                  disabled={isBusy}
                  onClick={onReturnSeat}
                >
                  퇴실 반납
                </DangerActionBtn>
              </>
            )}
          </ActionRow>

          <ReminderRow
            type="button"
            $active={isSeatReminderActive}
            disabled={isBusy}
            onClick={onToggleSeatReminder}
          >
            {pendingAction === "seat-reminder"
              ? "알림 등록 중..."
              : isSeatReminderActive
                ? "종료 20분 전 알림 켜짐"
                : "종료 20분 전 알림 받기"}
          </ReminderRow>
        </Box>
      ) : (
        <EmptyBox>
          <EmptyDesc>현재 배정된 열람실 좌석이 없어요.</EmptyDesc>
        </EmptyBox>
      )}

      <SectionDivider />

      <SubTitle>내 스터디룸 예약 내역</SubTitle>
      {isLoadingMy ? (
        <CardGrid>
          {[1, 2].map((i) => (
            <Box key={i} style={{ padding: "16px", width: "100%" }}>
              <SkeletonRow>
                <Skeleton
                  width="40%"
                  height="20px"
                  style={{ borderRadius: "6px" }}
                />
                <Skeleton
                  width="60px"
                  height="18px"
                  style={{ borderRadius: "4px" }}
                />
              </SkeletonRow>
              <Skeleton
                width="60%"
                height="14px"
                style={{ marginBottom: "12px" }}
              />
              <Skeleton
                width="100%"
                height="44px"
                style={{ borderRadius: "8px" }}
              />
            </Box>
          ))}
        </CardGrid>
      ) : myStudyReservations.length > 0 ? (
        <CardGrid>
          {myStudyReservations.map((res) => {
            const isCheckinCompleted =
              res.status === "USE" ||
              res.status === "이용중" ||
              res.status === "입실" ||
              res.status === "CHARGE";

            return (
              <Box key={res.id} style={{ padding: "16px", width: "100%" }}>
                <ReservationTop>
                  <strong>{res.roomName}</strong>
                  <ReservationStatus>
                    {res.status || "예약됨"}
                  </ReservationStatus>
                </ReservationTop>
                <ReservationTime>
                  {res.beginTime} ~ {res.endTime}
                </ReservationTime>
                {res.companionCnt && (
                  <ReservationNote>
                    동반 인원 {res.companionCnt}명
                  </ReservationNote>
                )}

                <ReservationActionRow>
                  {!isCheckinCompleted && (
                    <PrimaryActionBtn
                      type="button"
                      disabled={isBusy}
                      onClick={() => onCheckinStudyReservation(res.id)}
                    >
                      {pendingAction === `checkin-study-${res.id}`
                        ? "체크인 중..."
                        : "입실 체크인"}
                    </PrimaryActionBtn>
                  )}
                  <DangerActionBtn
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      onCancelStudyReservation(res.id, res.roomName)
                    }
                  >
                    예약 취소
                  </DangerActionBtn>
                </ReservationActionRow>
              </Box>
            );
          })}
        </CardGrid>
      ) : (
        <EmptyBox>
          <EmptyDesc>진행 중인 스터디룸 예약이 없어요.</EmptyDesc>
        </EmptyBox>
      )}

      <SectionDivider />

      <SubTitle>내 선호좌석 ({favoriteSeats.length})</SubTitle>
      {favoriteSeats.length > 0 ? (
        <FavoriteSeatGrid
          favoriteSeats={favoriteSeats}
          activeWatchJobs={activeWatchJobs}
          pendingAction={pendingAction}
          onAssignSeat={onAssignFavoriteSeat}
          onToggleSniper={onToggleFavoriteSniper}
          onRemoveFavorite={onRemoveFavoriteSeat}
        />
      ) : (
        <EmptyBox>
          <EmptyTitle>등록된 선호좌석이 없어요</EmptyTitle>
          <EmptyDesc>열람실 좌석을 눌러 ★ 버튼으로 등록할 수 있어요.</EmptyDesc>
        </EmptyBox>
      )}
    </Section>
  );
}

const SingleGateCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px 20px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
`;

const GateTitle = styled.h4`
  margin: 0;
  ${typography.title3}
  color: var(--text-primary);
`;

const GateDesc = styled.p`
  margin: 0 0 4px;
  ${typography.body2}
  color: var(--text-secondary);
`;

const SkeletonRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 12px;
`;

const SkeletonBtnRow = styled.div`
  display: flex;
  gap: 8px;
  width: 100%;
`;

const SectionDivider = styled.hr`
  width: 100%;
  border: none;
  border-top: 1px solid var(--border-default);
  margin: 4px 0;
`;

const ActiveSeatHeader = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
`;

const ActiveBadge = styled.span<{ $isTemp?: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  background: ${({ $isTemp }) =>
    $isTemp ? "var(--bg-warn)" : "var(--bg-success)"};
  color: ${({ $isTemp }) =>
    $isTemp ? "var(--text-warn)" : "var(--text-success)"};
`;

const SeatRoomTitle = styled.div`
  ${typography.body2}
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
  strong {
    ${typography.title3}
    color: var(--text-brand);
  }
`;

const TempNoticeBox = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--bg-warn);
  border: 1px solid var(--border-warn);
  border-radius: var(--radius-md);
  padding: 12px;
  margin-bottom: 12px;
`;

const TempNoticeHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
`;

const TempNoticeTitle = styled.strong`
  ${typography.label3}
  font-weight: 700;
  color: var(--text-warn);
`;

const TempNoticeBody = styled.span`
  ${typography.caption1}
  color: var(--text-warn);
`;

const ExpiryBadge = styled.span<{ $urgent?: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  font-variant-numeric: tabular-nums;
  background: ${({ $urgent }) =>
    $urgent ? "var(--bg-error)" : "var(--bg-warn-subtle)"};
  color: ${({ $urgent }) =>
    $urgent ? "var(--text-error)" : "var(--text-warn)"};
`;

const NoticeBulletList = styled.ul`
  margin: 2px 0 0;
  padding-left: 16px;
  ${typography.caption1}
  color: var(--text-warn);
`;

const SeatTimeInfo = styled.div`
  width: 100%;
  box-sizing: border-box;
  ${typography.label2}
  color: var(--text-secondary);
  margin-bottom: 14px;
  font-variant-numeric: tabular-nums;
`;

const MapLinkButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  margin-bottom: 10px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-brand);
  ${typography.label2}
  font-weight: 600;
  color: var(--text-brand);
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const ActionRow = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
`;

const ReminderRow = styled.button<{ $active?: boolean }>`
  width: 100%;
  min-height: 40px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--border-success)" : "transparent")};
  border-radius: var(--radius-sm);
  background: ${({ $active }) =>
    $active ? "var(--bg-success)" : "var(--bg-warn)"};
  color: ${({ $active }) =>
    $active ? "var(--text-success)" : "var(--text-warn)"};
  ${typography.label3}
  font-weight: 600;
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

const ReservationTop = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  strong {
    ${typography.heading2}
    color: var(--text-primary);
  }
`;

const ReservationStatus = styled.span`
  ${typography.caption1}
  font-weight: 600;
  background: var(--bg-brand);
  color: var(--text-brand);
  padding: 2px 8px;
  border-radius: 4px;
`;

const ReservationTime = styled.div`
  width: 100%;
  ${typography.body2}
  color: var(--text-secondary);
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
`;

const ReservationNote = styled.div`
  width: 100%;
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const ReservationActionRow = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-default);
`;
