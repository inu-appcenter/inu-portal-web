import { useState } from "react";
import styled from "styled-components";
import { ChevronLeft, ExternalLink, Maximize2 } from "lucide-react";

import HorizontalScrollStrip from "@/components/common/map/HorizontalScrollStrip";
import defaultImage from "@/resources/assets/photos/map/default-place.png";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { SAFE_AREA } from "@/styles/safeArea";
import { getPlaceImage } from "../constants/mapConfig";
import { CampusPlaceEntry, getKakaoMapDirectionsUrl } from "../utils/campusSearch";

interface PlaceDetailFloatingBackButtonProps {
  onClick: () => void;
}

export const PlaceDetailFloatingBackButton = ({
  onClick,
}: PlaceDetailFloatingBackButtonProps) => (
  <FloatingBackCircle
    type="button"
    onClick={onClick}
    aria-label="목록으로 돌아가기"
  >
    <ChevronLeft size={20} aria-hidden="true" />
  </FloatingBackCircle>
);

interface PlaceDetailFloatingCtaProps {
  entry: CampusPlaceEntry;
  isDesktop: boolean;
  onEditPlace?: (entry: CampusPlaceEntry) => void;
}

export const PlaceDetailFloatingCta = ({
  entry,
  isDesktop,
  onEditPlace,
}: PlaceDetailFloatingCtaProps) => {
  const directionsUrl = getKakaoMapDirectionsUrl(entry.place, entry.title);
  const canEdit = entry.placeId != null && Boolean(onEditPlace);

  return (
    <FloatingCtaGradient $isDesktop={isDesktop}>
      <FloatingCtaRow>
        {canEdit && (
          <EditCtaButton type="button" onClick={() => onEditPlace?.(entry)}>
            정보 수정
          </EditCtaButton>
        )}
        <DirectionsLink
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>{canEdit ? "카카오맵 길찾기" : "카카오맵으로 길찾기"}</span>
          <ExternalLink size={16} aria-hidden="true" />
        </DirectionsLink>
      </FloatingCtaRow>
    </FloatingCtaGradient>
  );
};

interface PlaceDetailViewProps {
  entry: CampusPlaceEntry;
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
      {resolvedImageSrc && (
        <HeroButton
          type="button"
          onClick={() => onPreviewImage(resolvedImageSrc, title)}
          aria-label={`${title} 이미지 크게 보기`}
        >
          <HeroImage
            src={resolvedImageSrc}
            alt={title}
            width={380}
            height={184}
            onError={() => {
              if (imageSrc) {
                setFailedImageSrc(imageSrc);
              }
            }}
          />
          <ExpandBadge aria-hidden="true">
            <Maximize2 size={13} />
          </ExpandBadge>
        </HeroButton>
      )}

      <ContentBody $hasHero={Boolean(resolvedImageSrc)}>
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
                      <ExternalLink size={12} aria-hidden="true" />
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
            <HorizontalScrollStrip
              role="tablist"
              ariaLabel="층 선택"
              refreshKey={`${entry.id}-${floors.length}`}
              stepPx={140}
              gap={6}
            >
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
            </HorizontalScrollStrip>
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
              출입문 위치나 이용 팁 등 알고 있는 정보를 채워주세요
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
      </ContentBody>
    </DetailContainer>
  );
};

export default PlaceDetailView;

const FloatingBackCircle = styled.button`
  position: relative;
  width: 36px;
  height: 36px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(25, 31, 40, 0.08);
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-primary);
  box-shadow: 0 2px 10px rgba(25, 31, 40, 0.16);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  /* 보이는 크기 36px, 터치 영역 44px */
  &::after {
    content: "";
    position: absolute;
    inset: -4px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-base);
    }
  }

  &:active {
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

const FloatingCtaGradient = styled.div<{ $isDesktop: boolean }>`
  padding: ${({ $isDesktop }) =>
    $isDesktop
      ? "28px 20px 16px"
      : `28px 20px calc(16px + ${SAFE_AREA.BOTTOM})`};
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.92) 42%,
    var(--bg-base) 100%
  );
`;

const FloatingCtaRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const DetailContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const HeroButton = styled.button`
  position: relative;
  width: 100%;
  height: 176px;
  padding: 0;
  border: none;
  background: var(--bg-subtle);
  cursor: pointer;
  overflow: hidden;
  display: block;

  @media ${DESKTOP_MEDIA} {
    height: 184px;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: -2px;
  }
`;

const HeroImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const ExpandBadge = styled.span`
  position: absolute;
  right: 12px;
  bottom: 12px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(25, 31, 40, 0.64);
  color: var(--text-inverse);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
`;

const ContentBody = styled.div<{ $hasHero: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: ${({ $hasHero }) => ($hasHero ? "20px 20px 16px" : "12px 20px 16px")};

  @media ${DESKTOP_MEDIA} {
    padding: ${({ $hasHero }) => ($hasHero ? "20px 20px 16px" : "56px 20px 16px")};
  }
`;

const HeaderTextGroup = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const Title = styled.h3`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.02em;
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
  padding: 4px 10px;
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
  gap: 4px;
  transition: background-color 120ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--bg-muted);
    }
  }

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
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

const EditCtaButton = styled.button`
  height: 46px;
  padding: 0 18px;
  border: none;
  border-radius: 14px;
  background: var(--bg-muted);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
  cursor: pointer;
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--border-default);
    }
  }

  &:active {
    transform: scale(0.97);
    background: var(--border-default);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const DirectionsLink = styled.a`
  flex: 1;
  min-width: 0;
  height: 46px;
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
  transition: transform 140ms ease-out, background-color 140ms ease-out;

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--interactive-primary-pressed);
    }
  }

  &:active {
    transform: scale(0.97);
    background: var(--interactive-primary-pressed);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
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
  min-height: 34px;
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

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const WikiFooter = styled.div`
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

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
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

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const FloorTabButton = styled.button<{ $active: boolean }>`
  flex: 0 0 auto;
  min-height: 34px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) =>
    $active ? "var(--text-on-brand)" : "var(--text-secondary)"};
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 600 : 500)};
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background-color 140ms ease-out, color 140ms ease-out, border-color 140ms ease-out;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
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
