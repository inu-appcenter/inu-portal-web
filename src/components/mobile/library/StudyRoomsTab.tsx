import styled from "styled-components";
import { RefreshCw } from "lucide-react";
import type { LibraryStudyRoom, StudyRoomDetail } from "@/apis/library";
import Box from "@/components/common/Box";
import SearchFilterBar, {
  type FilterChipOption,
} from "@/components/common/SearchFilterBar";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import {
  computeStudyRoom2HourStatus,
  type Study2HourOccupancyInfo,
} from "./libraryTime";
import {
  CardGrid,
  EmptyBox,
  EmptyDesc,
  EmptyTitle,
  RefreshButton,
  Section,
  SectionHeader,
  SectionTitle,
} from "./libraryStyles";

export type StudyFilterType = "all" | "available" | "small" | "large";

const STUDY_FILTER_OPTIONS: ReadonlyArray<FilterChipOption<StudyFilterType>> = [
  { key: "all", label: "전체" },
  { key: "available", label: "예약 가능" },
  { key: "small", label: "2~4인실" },
  { key: "large", label: "5인 이상" },
];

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
        <SectionTitle>
          스터디룸 현황 및 예약 ({filteredStudyRooms.length})
        </SectionTitle>
        <RefreshButton type="button" onClick={onRefresh} disabled={isLoading}>
          <RefreshCw size={14} aria-hidden="true" />
          <span>새로고침</span>
        </RefreshButton>
      </SectionHeader>

      <SearchFilterBar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        placeholder="스터디룸 이름 또는 위치 검색"
        searchAriaLabel="스터디룸 검색"
        filterOptions={STUDY_FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={onFilterChange}
        filterAriaLabel="스터디룸 필터"
      />

      {isLoading ? (
        <CardGrid>
          {[1, 2, 3, 4].map((i) => (
            <Box key={i} style={{ padding: "16px", width: "100%" }}>
              <SkeletonRow>
                <Skeleton
                  width="40%"
                  height="22px"
                  style={{ borderRadius: "6px" }}
                />
                <Skeleton
                  width="72px"
                  height="22px"
                  style={{ borderRadius: "6px" }}
                />
              </SkeletonRow>
              <Skeleton
                width="50%"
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
            const occInfo = computeStudyRoom2HourStatus(
              studyDetailsMap[s.id],
              isAppEnv,
            );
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
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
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
  ${typography.title3}
  color: var(--text-primary);
`;

const StudyLocation = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const QuotaBadge = styled.span`
  ${typography.caption1}
  font-weight: 600;
  background: var(--bg-muted);
  color: var(--text-secondary);
  padding: 2px 8px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
`;

const StudyOccupancyBadge = styled.span<{
  $type: Study2HourOccupancyInfo["badgeType"];
}>`
  flex-shrink: 0;
  ${typography.caption1}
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
  ${typography.caption1}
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
  ${typography.caption1}
  color: var(--text-secondary);
  background: var(--bg-muted);
  padding: 2px 8px;
  border-radius: 6px;
`;
