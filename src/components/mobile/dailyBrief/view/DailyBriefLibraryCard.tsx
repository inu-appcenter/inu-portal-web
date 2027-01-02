import { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { getReadingRooms, type LibrarySeatRoom } from "@/apis/library";
import { getLocalDailyBriefCardSettings } from "@/apis/dailyBrief";
import { ROUTES } from "@/constants/routes";
import Icon from "@/components/common/Icon";
import Skeleton from "@/components/common/Skeleton";
import { trackEvent } from "@/utils/mixpanel";

let cachedRooms: LibrarySeatRoom[] = [];

export default function DailyBriefLibraryCard() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<LibrarySeatRoom[]>(cachedRooms);
  const [isLoading, setIsLoading] = useState(cachedRooms.length === 0);
  const [selectedRooms, setSelectedRooms] = useState<string[]>(() => {
    return (
      getLocalDailyBriefCardSettings().details?.library?.selectedRooms || [
        "제1열람실",
        "제2열람실",
        "제3열람실",
        "힐링존",
      ]
    );
  });

  useEffect(() => {
    const handleSettingsChange = () => {
      setSelectedRooms(
        getLocalDailyBriefCardSettings().details?.library?.selectedRooms || [
          "제1열람실",
          "제2열람실",
          "제3열람실",
          "힐링존",
        ]
      );
    };
    window.addEventListener("daily_brief_settings_changed", handleSettingsChange);
    return () => {
      window.removeEventListener("daily_brief_settings_changed", handleSettingsChange);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    void getReadingRooms()
      .then((data) => {
        const filtered = (data || []).filter((r) => {
          const name = r.name || "";
          return (
            name.includes("열람실") ||
            name.includes("자료실") ||
            name.includes("이룸관") ||
            name.includes("노트북")
          );
        });
        const finalRooms = filtered.length > 0 ? filtered : data || [];
        cachedRooms = finalRooms;
        if (isMounted) {
          setRooms(finalRooms);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.warn("도서관 열람실 조회 실패:", err);
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const getSeatMetrics = (room: LibrarySeatRoom) => {
    const total = room.seats?.total ?? room.totalSeats ?? 0;
    const occupied = room.seats?.occupied ?? room.occupiedSeats ?? 0;
    const available =
      room.seats?.available ??
      room.availableSeats ??
      Math.max(total - occupied, 0);

    const percent = total > 0 ? Math.round((occupied / total) * 100) : 0;
    let status = "여유";
    let statusColor = "var(--text-success)";
    let statusBg = "var(--bg-success)";

    if (percent >= 85) {
      status = "혼잡";
      statusColor = "var(--text-error)";
      statusBg = "var(--bg-error)";
    } else if (percent >= 60) {
      status = "보통";
      statusColor = "var(--text-brand)";
      statusBg = "var(--bg-brand)";
    }

    return { total, occupied, available, percent, status, statusColor, statusBg };
  };

  const displayRooms = useMemo(() => {
    if (!selectedRooms || selectedRooms.length === 0) {
      return rooms.slice(0, 4);
    }
    const matched = rooms.filter((r) => {
      const roomName = r.name || "";
      return selectedRooms.some(
        (sel) => roomName.includes(sel) || sel.includes(roomName)
      );
    });
    return matched.length > 0 ? matched : rooms.slice(0, 4);
  }, [rooms, selectedRooms]);

  const totalAvailable = rooms.reduce((acc, r) => {
    const m = getSeatMetrics(r);
    return acc + m.available;
  }, 0);

  return (
    <SectionWrapper>
      <ContextIntro>
        {isLoading
          ? "학산도서관 좌석 현황을 불러오고 있어요."
          : totalAvailable > 0
          ? `학산도서관에 지금 ${totalAvailable}석의 빈 좌석이 있어요.`
          : "학산도서관 열람실 좌석 현황을 확인해 보세요."}
      </ContextIntro>
      <CardContainer
        onClick={() => {
          trackEvent("[데일리브리핑] 도서관 카드 클릭", {
            빈_좌석_수: totalAvailable,
            열람실_수: displayRooms.length,
          });
          navigate(ROUTES.SERVICES.LIBRARY);
        }}
      >
        <CardHeader>
          <CardTitle>학산도서관 열람실</CardTitle>
          <HeaderRightBadge>
            <span>좌석 보기</span>
            <Icon name="chevron-right" size={14} color="var(--interactive-primary)" />
          </HeaderRightBadge>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <LoadingList>
              {[1, 2, 3].map((i) => (
                <SkeletonRow key={i}>
                  <Skeleton width="42%" height="18px" style={{ borderRadius: "6px" }} />
                  <Skeleton width="30%" height="18px" style={{ borderRadius: "6px" }} />
                </SkeletonRow>
              ))}
            </LoadingList>
          ) : displayRooms.length === 0 ? (
            <EmptyWrapper>
              <EmptyText>현재 운영 중인 열람실 정보가 없어요</EmptyText>
            </EmptyWrapper>
          ) : (
            <RoomList>
              {displayRooms.map((room) => {
                const {
                  total,
                  available,
                  percent,
                  status,
                  statusColor,
                  statusBg,
                } = getSeatMetrics(room);

                return (
                  <RoomItem key={room.id}>
                    <RoomHeaderRow>
                      <RoomName>{room.name}</RoomName>
                      <RoomSeatCount>
                        <AvailableHighlight>{available}</AvailableHighlight>
                        <TotalText> / {total}석</TotalText>
                        <StatusBadge $color={statusColor} $bg={statusBg}>
                          {status}
                        </StatusBadge>
                      </RoomSeatCount>
                    </RoomHeaderRow>

                    <ProgressBarTrack>
                      <ProgressBarFill $percent={percent} $color={statusColor} />
                    </ProgressBarTrack>
                  </RoomItem>
                );
              })}
            </RoomList>
          )}
        </CardContent>
      </CardContainer>
    </SectionWrapper>
  );
}

const SectionWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 24px;
`;

const ContextIntro = styled.p`
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
  padding: 0 4px;
  letter-spacing: -0.3px;
  font-variant-numeric: tabular-nums;
`;

const CardContainer = styled.div`
  background: var(--bg-base);
  border-radius: var(--radius-xl);
  padding: 20px;
  border: 1px solid var(--border-default);
  box-shadow: var(--elevation-1-shadow);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 16px;
  transition: transform 0.12s ease;

  &:active {
    transform: scale(0.99);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const CardTitle = styled.h2`
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.3px;
  margin: 0;
`;

const HeaderRightBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-brand);
`;

const CardContent = styled.div`
  display: flex;
  flex-direction: column;
`;

const LoadingList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const SkeletonRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const RoomList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const RoomItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: var(--bg-subtle);
  padding: 12px 14px;
  border-radius: var(--radius-md);
`;

const RoomHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const RoomName = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
`;

const RoomSeatCount = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-variant-numeric: tabular-nums;
`;

const AvailableHighlight = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const TotalText = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary);
`;

const StatusBadge = styled.span<{ $color: string; $bg: string }>`
  font-size: 11px;
  font-weight: 700;
  color: ${({ $color }) => $color};
  background-color: ${({ $bg }) => $bg};
  padding: 2px 6px;
  border-radius: 6px;
`;

const ProgressBarTrack = styled.div`
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background-color: var(--gray-200);
  overflow: hidden;
`;

const ProgressBarFill = styled.div<{ $percent: number; $color: string }>`
  width: ${({ $percent }) => Math.min(Math.max($percent, 0), 100)}%;
  height: 100%;
  background-color: ${({ $color }) => $color};
  border-radius: 3px;
  transition: width 0.3s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const EmptyWrapper = styled.div`
  padding: 16px 0;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const EmptyText = styled.p`
  font-size: 14px;
  color: var(--text-tertiary);
  margin: 0;
`;
