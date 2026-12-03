import styled from "styled-components";
import { RefreshCw, Search, X } from "lucide-react";
import type { LibraryStudyRoom, StudyRoomDetail } from "@/apis/library";
import Box from "@/components/common/Box";
import Skeleton from "@/components/common/Skeleton";
import { computeStudyRoom2HourStatus, type Study2HourOccupancyInfo } from "./libraryTime";
import {
  CardGrid,
  ChipRow,
  ClearBtn,
  EmptyBox,
  EmptyDesc,
  EmptyTitle,
  FilterArea,
  FilterChip,
  RefreshButton,
  SearchBox,
  SearchInput,
  Section,
  SectionHeader,
  SectionTitle,
} from "./libraryStyles";

export type StudyFilterType = "all" | "available" | "small" | "large";

interface StudyRoomsTabProps {
  studyRooms: LibraryStudyRoom[];
  filteredStudyRooms: LibraryStudyRoom[];
  studyDetailsMap: Record<number, StudyRoomDetail>;
  isAppEnv: boolean;
  searchQuery: string;
  filter: StudyFilterType;
  isLoading: boolean;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: StudyFilterType) => void;
  onRefresh: () => void;
  onOpenStudyBooking: (room: LibraryStudyRoom) => void;
}

export default function StudyRoomsTab({
  studyRooms,
  filteredStudyRooms,
  studyDetailsMap,
  isAppEnv,
  searchQuery,
  filter,
  isLoading,
  onSearchChange,
  onFilterChange,
  onRefresh,
  onOpenStudyBooking,
}: StudyRoomsTabProps) {
  const hasActiveFilter = Boolean(searchQuery.trim()) || filter !== "all";

  return (
    <Section>
      <SectionHeader>
        <SectionTitle>스터디룸 현황 및 예약 ({filteredStudyRooms.length})</SectionTitle>
        <RefreshButton type="button" onClick={onRefresh} disabled={isLoading}>
          <RefreshCw size={14} />
          <span>새로고침</span>
        </RefreshButton>
      </SectionHeader>

      <FilterArea>
        <SearchBox>
          <Search size={16} color="var(--text-tertiary)" />
          <SearchInput
            type="text"
            placeholder="스터디룸 이름 또는 위치 검색"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {searchQuery && (
            <ClearBtn
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="검색어 지우기"
            >
              <X size={14} />
            </ClearBtn>
          )}
        </SearchBox>
        <ChipRow>
          <FilterChip
            type="button"
            $active={filter === "all"}
            onClick={() => onFilterChange("all")}
          >
            전체
          </FilterChip>
          <FilterChip
            type="button"
            $active={filter === "available"}
            onClick={() => onFilterChange("available")}
          >
            예약 가능
          </FilterChip>
          <FilterChip
            type="button"
            $active={filter === "small"}
            onClick={() => onFilterChange("small")}
          >
            2~4인실
          </FilterChip>
          <FilterChip
            type="button"
            $active={filter === "large"}
            onClick={() => onFilterChange("large")}
          >
            5인 이상
          </FilterChip>
        </ChipRow>
      </FilterArea>

      {isLoading ? (
        <CardGrid>
          {[1, 2, 3, 4].map((i) => (
            <Box key={i} style={{ padding: "16px", width: "100%" }}>
              <SkeletonRow>
                <Skeleton width="40%" height="22px" style={{ borderRadius: "6px" }} />
                <Skeleton width="72px" height="22px" style={{ borderRadius: "6px" }} />
              </SkeletonRow>
              <Skeleton width="50%" height="14px" style={{ marginBottom: "12px" }} />
              <Skeleton width="100%" height="44px" style={{ borderRadius: "8px" }} />
            </Box>
          ))}
        </CardGrid>
      ) : studyRooms.length === 0 ? (
        <EmptyBox>
          <EmptyTitle>조회 가능한 스터디룸이 없어요</EmptyTitle>
          <EmptyDesc>잠시 후 새로고침해 주세요.</EmptyDesc>
        </EmptyBox>
      ) : filteredStudyRooms.length === 0 ? (
        <EmptyBox>
          <EmptyTitle>일치하는 스터디룸이 없어요</EmptyTitle>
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
      ) : (
        <CardGrid>
          {filteredStudyRooms.map((s) => {
            const occInfo = computeStudyRoom2HourStatus(studyDetailsMap[s.id], isAppEnv);
            return (
              <StudyCardBox
                key={s.id}
                onClick={() => onOpenStudyBooking(s)}
                style={{ padding: "16px" }}
              >
                <StudyHeader>
                  <StudyHeaderLeft>
                    <StudyTitleRow>
                      <StudyName>{s.name}</StudyName>
                      {s.quota && <QuotaBadge>{s.quota}</QuotaBadge>}
                    </StudyTitleRow>
                    {s.location && <StudyLocation>{s.location}</StudyLocation>}
                  </StudyHeaderLeft>
                  {occInfo.badgeLabel && (
                    <StudyOccupancyBadge $type={occInfo.badgeType}>
                      {occInfo.badgeLabel}
                    </StudyOccupancyBadge>
                  )}
                </StudyHeader>

                {occInfo.previewSlots.length > 0 && (
                  <StudyPreviewBarBox>
                    <StudyPreviewSlotRow>
                      {occInfo.previewSlots.map((slot, sIdx) => (
                        <StudyPreviewSlot
                          key={sIdx}
                          $type={slot.type}
                          title={slot.label}
                        />
                      ))}
                    </StudyPreviewSlotRow>
                    <StudyPreviewTimeLabels>
                      <span>지금</span>
                      <span>+1시간</span>
                      <span>+2시간</span>
                    </StudyPreviewTimeLabels>
                  </StudyPreviewBarBox>
                )}

                {s.tags && s.tags.length > 0 && (
                  <TagRow>
                    {s.tags.map((t, idx) => (
                      <TagChip key={idx}>{t}</TagChip>
                    ))}
                  </TagRow>
                )}
              </StudyCardBox>
            );
          })}
        </CardGrid>
      )}
    </Section>
  );
}

const SkeletonRow = styled.div`
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 8px;
`;

const ResetFilterBtn = styled.button`
  margin-top: 4px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
`;

const StudyCardBox = styled(Box)`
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

const StudyHeader = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
`;

const StudyHeaderLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const StudyTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const StudyName = styled.div`
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
`;

const StudyLocation = styled.div`
  font-size: 13px;
  color: var(--text-tertiary);
`;

const QuotaBadge = styled.span`
  font-size: 11px;
  font-weight: 600;
  background: var(--bg-muted);
  color: var(--text-secondary);
  padding: 2px 8px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
`;

const StudyOccupancyBadge = styled.span<{ $type: Study2HourOccupancyInfo["badgeType"] }>`
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 6px;
  background: ${({ $type }) => {
    switch ($type) {
      case "avail":
        return "var(--bg-success)";
      case "warning":
        return "var(--bg-warn)";
      case "occupied":
        return "var(--bg-error)";
      default:
        return "var(--bg-muted)";
    }
  }};
  color: ${({ $type }) => {
    switch ($type) {
      case "avail":
        return "var(--text-success)";
      case "warning":
        return "var(--text-warn)";
      case "occupied":
        return "var(--text-error)";
      default:
        return "var(--text-secondary)";
    }
  }};
`;

const StudyPreviewBarBox = styled.div`
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-subtle);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  margin-bottom: 12px;
`;

const StudyPreviewSlotRow = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  gap: 3px;
  height: 8px;
`;

const StudyPreviewSlot = styled.div<{ $type: string }>`
  flex: 1;
  border-radius: 2px;
  background: ${({ $type }) =>
    $type === "avail"
      ? "var(--border-success)"
      : $type === "occ"
      ? "var(--text-error)"
      : "var(--gray-300)"};
`;

const StudyPreviewTimeLabels = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-tertiary);
  margin-top: 6px;
  font-variant-numeric: tabular-nums;
`;

const TagRow = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const TagChip = styled.span`
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg-muted);
  padding: 2px 8px;
  border-radius: 6px;
`;
