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
  const departments = place.schoolPlaceInfo ?? [];
  const restInfo = place.restareaInfo;

  const restSpecs = restInfo
    ? [
        { name: "여성용품 비치", ...formatBooleanSpec(restInfo.hasFemaleProducts) },
        { name: "침대·빈백", ...formatBedCount(restInfo.bedCount) },
        { name: "탈의실", ...formatBooleanSpec(restInfo.hasChangingRoom) },
        { name: "샤워실", ...formatBooleanSpec(restInfo.hasShowerRoom) },
      ]
    : [];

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
            <BadgeRow>
              <MetaBadge>{place.category}</MetaBadge>
              {tab !== "학교" && <MetaBadge>{place.location}</MetaBadge>}
              {entry.placeId != null && (
                <MetaBadge>v{entry.currentVersion ?? 1}</MetaBadge>
              )}
            </BadgeRow>
            {entry.placeId != null && entry.lastEditorNickname && (
              <WikiMetaText>최근 수정 · {entry.lastEditorNickname}</WikiMetaText>
            )}
          </HeaderTextGroup>
        </HeaderBlock>

        {entry.placeId != null && (onEditPlace || onOpenRevisions || onReportPlace) && (
          <WikiActionRow>
            {onEditPlace && (
              <WikiActionButton type="button" onClick={() => onEditPlace(entry)}>
                정보 수정
              </WikiActionButton>
            )}
            {onOpenRevisions && (
              <WikiActionButton type="button" onClick={() => onOpenRevisions(entry)}>
                수정 이력
              </WikiActionButton>
            )}
            {onReportPlace && (
              <WikiActionButton
                type="button"
                $danger
                onClick={() => onReportPlace(entry)}
              >
                신고
              </WikiActionButton>
            )}
          </WikiActionRow>
        )}

        {tab === "학교" && departments.length > 0 && (
          <Section>
            <SectionTitle>학과</SectionTitle>
            <DepartmentGrid>
              {departments.map((dept, index) => (
                <DepartmentChip key={`${dept.name}-${index}`}>
                  {dept.name}
                </DepartmentChip>
              ))}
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

        {place.note.trim().length > 0 && (
          <Section>
            <SectionTitle>안내</SectionTitle>
            <NoteText>{place.note}</NoteText>
          </Section>
        )}
      </ScrollBody>

      <CtaBar>
        <DirectionsLink
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>카카오맵으로 길찾기</span>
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
`;

const DirectionsLink = styled.a`
  width: 100%;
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

const WikiMetaText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.4;
`;

const WikiActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const WikiActionButton = styled.button<{ $danger?: boolean }>`
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: ${({ $danger }) => ($danger ? "var(--text-error)" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, background-color 0.12s ease;

  &:active {
    transform: scale(0.97);
    background: var(--bg-subtle);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;
