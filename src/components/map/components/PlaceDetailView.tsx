import { useState } from "react";
import styled from "styled-components";
import { ChevronLeft, ExternalLink, Maximize2, X } from "lucide-react";

import defaultImage from "@/resources/assets/photos/map/default-place.png";
import { getPlaceImage } from "../constants/mapConfig";
import { CampusPlaceEntry, getKakaoMapDirectionsUrl } from "../utils/campusSearch";

interface PlaceDetailViewProps {
  entry: CampusPlaceEntry;
  onBackToList: () => void;
  onClose: () => void;
  onPreviewImage: (imageUrl: string, title: string) => void;
  onEditPlace?: (entry: CampusPlaceEntry) => void;
  onOpenRevisions?: (entry: CampusPlaceEntry) => void;
  onReportPlace?: (entry: CampusPlaceEntry) => void;
}

type SpecTone = "positive" | "muted" | "neutral";

function formatBooleanSpec(value: boolean | "미확인" | undefined): {
  valueLabel: string;
  tone: SpecTone;
} {
  if (value === true) {
    return { valueLabel: "있음", tone: "positive" };
  }
  if (value === false) {
    return { valueLabel: "없음", tone: "muted" };
  }
  return { valueLabel: "미확인", tone: "neutral" };
}

function formatBedCount(value: number | string | "미확인" | undefined): {
  valueLabel: string;
  tone: SpecTone;
} {
  if (typeof value === "number") {
    return { valueLabel: `${value}개`, tone: value > 0 ? "positive" : "muted" };
  }
  if (typeof value === "string" && value.trim() && value !== "미확인") {
    return { valueLabel: value, tone: "positive" };
  }
  return { valueLabel: "미확인", tone: "neutral" };
}

const PlaceDetailView = ({
  entry,
  onBackToList,
  onClose,
  onPreviewImage,
  onEditPlace,
  onOpenRevisions,
  onReportPlace,
}: PlaceDetailViewProps) => {
  const { place, tab, title, subtitle } = entry;
  const serverImage = entry.imageUrls?.[0] ?? null;
  const imageSrc = serverImage || getPlaceImage(tab, place);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const resolvedImageSrc = imageSrc
    ? failedImageSrc === imageSrc
      ? defaultImage
      : imageSrc
    : null;

  const directionsUrl = getKakaoMapDirectionsUrl(place, title);
  const isBuildingTab = tab === "학교" || tab === "AED";
  const departments = place.schoolPlaceInfo ?? [];
  const restInfo = place.restareaInfo;
  const floors = isBuildingTab ? (entry.floors ?? []) : [];
  const aedLocations = isBuildingTab ? (entry.aedLocations ?? []) : [];
  const officialPhone = entry.officialPhone?.trim() || null;
  const dialNumber = officialPhone ? officialPhone.replace(/[^0-9+]/g, "") : "";
  const canDialPhone = /[0-9]/.test(dialNumber);
  const [selectedFloor, setSelectedFloor] = useState<string>("");
  const activeFloor =
    floors.find((f) => f.floor === selectedFloor) ?? floors[0] ?? null;

  const restSpecs = restInfo
    ? [
        { name: "여성용품 비치", ...formatBooleanSpec(restInfo.hasFemaleProducts) },
        { name: "침대·빈백", ...formatBedCount(restInfo.bedCount) },
        { name: "탈의실", ...formatBooleanSpec(restInfo.hasChangingRoom) },
        { name: "샤워실", ...formatBooleanSpec(restInfo.hasShowerRoom) },
      ]
    : [];

  const hasDetailContent =
    (isBuildingTab && (departments.length > 0 || floors.length > 0 || aedLocations.length > 0)) ||
    (tab === "휴게실" && restSpecs.length > 0) ||
    Boolean(officialPhone) ||
    place.note.trim().length > 0;

  const showCategoryBadge = Boolean(place.category && place.category !== subtitle);
  const showLocationBadge = Boolean(
    tab !== "학교" && place.location && place.location !== subtitle,
  );
  const showBadges = showCategoryBadge || showLocationBadge;

  return (
    <DetailContainer>
      <TopBar>
        <BackButton type="button" onClick={onBackToList}>
          <ChevronLeft size={18} />
          <span>목록으로</span>
        </BackButton>
        <CloseButton type="button" onClick={onClose} aria-label="상세 닫기">
          <X size={18} />
        </CloseButton>
      </TopBar>

      <ScrollBody>
        <HeaderBlock>
          {resolvedImageSrc && (
            <ThumbnailButton
              type="button"
              onClick={() => onPreviewImage(resolvedImageSrc, title)}
              aria-label={`${title} 이미지 크게 보기`}
            >
              <Thumbnail
                src={resolvedImageSrc}
                alt={title}
                onError={() => {
                  if (imageSrc) {
                    setFailedImageSrc(imageSrc);
                  }
                }}
              />
              <ExpandBadge aria-hidden="true">
                <Maximize2 size={12} />
              </ExpandBadge>
            </ThumbnailButton>
          )}
          <HeaderTextGroup>
            <Title>{title}</Title>
            <Subtitle>{subtitle}</Subtitle>
            {showBadges && (
              <BadgeRow>
                {showCategoryBadge && <MetaBadge>{place.category}</MetaBadge>}
                {showLocationBadge && <MetaBadge>{place.location}</MetaBadge>}
              </BadgeRow>
            )}
          </HeaderTextGroup>
        </HeaderBlock>

        {isBuildingTab && departments.length > 0 && (
          <Section>
            <SectionTitle>학과</SectionTitle>
            <DepartmentGrid>
              {departments.map((dept, index) => {
                const hasOfficialLink =
                  Boolean(dept.link) &&
                  /^https?:\/\//i.test(dept.link) &&
                  !dept.link.toLowerCase().includes("example.com");

                if (hasOfficialLink) {
                  return (
                    <DepartmentLinkChip
                      key={`${dept.code ?? dept.name}-${index}`}
                      href={dept.link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{dept.name}</span>
                      <ExternalLink size={12} />
                    </DepartmentLinkChip>
                  );
                }

                return (
                  <DepartmentChip key={`${dept.code ?? dept.name}-${index}`}>
                    {dept.name}
                  </DepartmentChip>
                );
              })}
            </DepartmentGrid>
          </Section>
        )}

        {tab === "휴게실" && restSpecs.length > 0 && (
          <Section>
            <SectionTitle>이용 시설</SectionTitle>
            <SpecGrid>
              {restSpecs.map((spec) => (
                <SpecCell key={spec.name}>
                  <SpecLabel>{spec.name}</SpecLabel>
                  <SpecValue $tone={spec.tone}>{spec.valueLabel}</SpecValue>
                </SpecCell>
              ))}
            </SpecGrid>
          </Section>
        )}

        {officialPhone && (
          <Section>
            <SectionTitle>대표 전화</SectionTitle>
            {canDialPhone ? (
              <PhoneLink href={`tel:${dialNumber}`}>{officialPhone}</PhoneLink>
            ) : (
              <NoteText>{officialPhone}</NoteText>
            )}
          </Section>
        )}

        {isBuildingTab && aedLocations.length > 0 && (
          <Section>
            <SectionTitle>자동심장충격기</SectionTitle>
            <BadgeRow>
              {aedLocations.map((location, index) => (
                <MetaBadge key={`${location}-${index}`}>{location}</MetaBadge>
              ))}
            </BadgeRow>
          </Section>
        )}

        {isBuildingTab && floors.length > 0 && activeFloor && (
          <Section>
            <SectionTitle>층별 안내</SectionTitle>
            <FloorTabs role="tablist" aria-label="층 선택">
              {floors.map((floor) => {
                const isActive = floor.floor === activeFloor.floor;
                return (
                  <FloorTabButton
                    key={floor.floor}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    $active={isActive}
                    onClick={() => setSelectedFloor(floor.floor)}
                  >
                    {floor.floor}
                  </FloorTabButton>
                );
              })}
            </FloorTabs>
            <RoomList role="tabpanel" aria-label={`${activeFloor.floor} 호실 목록`}>
              {activeFloor.rooms.map((room, index) => (
                <RoomRow key={`${activeFloor.floor}-${room.room}-${room.name}-${index}`}>
                  <RoomNumber>{room.room || "-"}</RoomNumber>
                  <RoomName>{room.name || "시설"}</RoomName>
                </RoomRow>
              ))}
            </RoomList>
          </Section>
        )}

        {place.note.trim().length > 0 && (
          <Section>
            <SectionTitle>안내</SectionTitle>
            <NoteText>{place.note}</NoteText>
          </Section>
        )}

        {!hasDetailContent && entry.placeId != null && onEditPlace && (
          <EmptyGuideBox>
            <EmptyGuideTitle>아직 등록된 안내가 없어요</EmptyGuideTitle>
            <EmptyGuideDesc>
              출입문 위치나 이용 팁 등 알고 있는 정보를 채워주세요.
            </EmptyGuideDesc>
            <EmptyGuideAction type="button" onClick={() => onEditPlace(entry)}>
              안내 추가하기
            </EmptyGuideAction>
          </EmptyGuideBox>
        )}

        {entry.placeId != null && (
          <WikiFooter>
            <WikiFooterMeta>
              최근 수정 {entry.lastEditorNickname || "학우"}
            </WikiFooterMeta>
            <WikiFooterLinks>
              {onOpenRevisions && (
                <WikiFooterLink type="button" onClick={() => onOpenRevisions(entry)}>
                  수정 이력
                </WikiFooterLink>
              )}
              {onOpenRevisions && onReportPlace && (
                <FooterDot aria-hidden="true">·</FooterDot>
              )}
              {onReportPlace && (
                <WikiFooterLink type="button" onClick={() => onReportPlace(entry)}>
                  잘못된 정보 신고
                </WikiFooterLink>
              )}
            </WikiFooterLinks>
          </WikiFooter>
        )}
      </ScrollBody>

      <CtaBar>
        {entry.placeId != null && onEditPlace && (
          <EditCtaButton type="button" onClick={() => onEditPlace(entry)}>
            정보 수정
          </EditCtaButton>
        )}
        <DirectionsLink
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>
            {entry.placeId != null && onEditPlace
              ? "카카오맵 길찾기"
              : "카카오맵으로 길찾기"}
          </span>
          <ExternalLink size={16} />
        </DirectionsLink>
      </CtaBar>
    </DetailContainer>
  );
};

export default PlaceDetailView;

const DetailContainer = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  width: 100%;
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  flex-shrink: 0;
`;

const BackButton = styled.button`
  min-height: 40px;
  padding: 0 8px 0 2px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const CloseButton = styled.button`
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--text-tertiary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const ScrollBody = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 4px 0 16px;
`;

const HeaderBlock = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 16px;
`;

const ThumbnailButton = styled.button`
  position: relative;
  width: 72px;
  height: 72px;
  padding: 0;
  border: none;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--bg-subtle);
  cursor: pointer;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const Thumbnail = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const ExpandBadge = styled.span`
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(25, 31, 40, 0.68);
  color: var(--text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
`;

const HeaderTextGroup = styled.div`
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Title = styled.h3`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--text-primary);
  word-break: keep-all;
`;

const Subtitle = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-tertiary);
`;

const BadgeRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
`;

const MetaBadge = styled.span`
  padding: 4px 8px;
  border-radius: 8px;
  background: var(--bg-muted);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
`;

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const SectionTitle = styled.h4`
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
`;

const DepartmentGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const DepartmentChip = styled.span`
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
`;

const DepartmentLinkChip = styled.a`
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background-color 0.12s ease;

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const SpecGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 14px;
  border-radius: 14px;
  background: var(--bg-subtle);
`;

const SpecCell = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const SpecLabel = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const SpecValue = styled.span<{ $tone: SpecTone }>`
  font-size: 14px;
  font-weight: 700;
  color: ${({ $tone }) =>
    $tone === "positive"
      ? "var(--interactive-primary)"
      : $tone === "muted"
        ? "var(--text-secondary)"
        : "var(--text-tertiary)"};
`;

const NoteText = styled.p`
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-secondary);
`;

const CtaBar = styled.div`
  flex-shrink: 0;
  padding-top: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const EditCtaButton = styled.button`
  height: 48px;
  padding: 0 18px;
  border: none;
  border-radius: 14px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 0.15s ease, background-color 0.15s ease;

  &:active {
    transform: scale(0.98);
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const DirectionsLink = styled.a`
  flex: 1;
  min-width: 0;
  height: 48px;
  border-radius: 14px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: transform 0.15s ease, background-color 0.15s ease;

  &:active {
    transform: scale(0.98);
    background: var(--interactive-primary-pressed);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const EmptyGuideBox = styled.div`
  padding: 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
`;

const EmptyGuideTitle = styled.strong`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
`;

const EmptyGuideDesc = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--text-tertiary);
`;

const EmptyGuideAction = styled.button`
  margin-top: 4px;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    background: var(--bg-muted);
  }
`;

const WikiFooter = styled.div`
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border-default);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const WikiFooterMeta = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const WikiFooterLinks = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const WikiFooterLink = styled.button`
  padding: 4px 2px;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    color: var(--text-primary);
  }
`;

const FooterDot = styled.span`
  font-size: 12px;
  color: var(--text-disabled);
`;

const PhoneLink = styled.a`
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  text-decoration: none;
  width: fit-content;

  &:active {
    background: var(--bg-muted);
  }
`;

const FloorTabs = styled.div`
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FloorTabButton = styled.button<{ $active: boolean }>`
  flex: 0 0 auto;
  min-height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "#FFFFFF" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 600 : 500)};
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
`;

const RoomList = styled.div`
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  background: var(--bg-subtle);
  overflow: hidden;
`;

const RoomRow = styled.div`
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-default);
  align-items: baseline;

  &:last-child {
    border-bottom: none;
  }
`;

const RoomNumber = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
`;

const RoomName = styled.span`
  font-size: 13px;
  line-height: 1.4;
  color: var(--text-primary);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;
