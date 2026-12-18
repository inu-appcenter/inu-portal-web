import styled, { keyframes } from "styled-components";
import Icon from "@/components/common/Icon";
import { typography } from "@/styles/typography";
import { FACILITY_LABELS, type FloorGuide } from "./floorGuides";

/** 툴바의 층 안내도 버튼. 작은 썸네일과 층 이름을 보여준다. */
export function FloorGuideButton({
  guide,
  onClick,
}: {
  guide: FloorGuide;
  onClick: () => void;
}) {
  return (
    <ThumbButton
      type="button"
      onClick={onClick}
      aria-label={`${guide.building} ${guide.floor} 층 안내도 보기`}
    >
      <Thumb>
        <GuideImage guide={guide} />
      </Thumb>
      <ThumbText>
        <strong>
          {guide.building} {guide.floor}
        </strong>
        <span>
          {guide.building === "중앙관"
            ? "화장실·엘리베이터 위치"
            : "층에서 위치 보기"}
        </span>
      </ThumbText>
    </ThumbButton>
  );
}

/**
 * 배치도 자리에 크게 펼치는 층 안내도.
 * 열람실이 층 어디에 있는지와 화장실·엘리베이터·계단을 함께 보여준다.
 */
export function FloorGuideOverlay({
  guide,
  onClose,
}: {
  guide: FloorGuide;
  onClose: () => void;
}) {
  const title = `${guide.building} ${guide.floor}`;
  return (
    <Expanded role="dialog" aria-label={`${title} 층 안내도`}>
      <ExpandedHeader>
        <ExpandedTitle>
          {title}
          {guide.label && guide.markers.length > 0 && (
            <ExpandedSub> · {guide.label}</ExpandedSub>
          )}
        </ExpandedTitle>
        <CloseButton
          type="button"
          onClick={onClose}
          aria-label="층 안내도 닫기"
        >
          <Icon name="close-md" size={18} />
        </CloseButton>
      </ExpandedHeader>

      <ExpandedImage>
        {/* 평면도(중앙관)만 살짝 눕혀 입체로. 이룸관은 이미 조감도다 */}
        <GuideImage
          guide={guide}
          showFacilityPins
          tilted={guide.building === "중앙관"}
        />
      </ExpandedImage>

      <Legend>
        {guide.markers.length > 0 && (
          <LegendItem>
            <LegendDot />
            지금 보는 열람실
          </LegendItem>
        )}
        {guide.facilities.map((kind) => (
          <LegendItem key={kind}>{FACILITY_LABELS[kind]}</LegendItem>
        ))}
      </Legend>
      <LegendNote>
        {guide.building === "중앙관"
          ? "남·여 화장실, 엘리베이터, 계단은 안내도의 아이콘으로 표시돼요."
          : "이룸관 안내도에는 화장실 표시가 없어요. 구관 연결 출입구로 중앙관과 이어져요."}
      </LegendNote>
    </Expanded>
  );
}

function GuideImage({
  guide,
  showFacilityPins = false,
  tilted = false,
}: {
  guide: FloorGuide;
  showFacilityPins?: boolean;
  tilted?: boolean;
}) {
  return (
    <ImageBox
      $tilted={tilted}
      data-tilted={tilted}
      style={{ aspectRatio: `${guide.width} / ${guide.height}` }}
    >
      <img src={guide.src} alt="" draggable={false} />
      {showFacilityPins &&
        guide.facilityPins?.map((pin, i) => (
          <FacilityPin
            key={`facility-${i}`}
            aria-hidden
            style={{
              left: `${(pin.x / guide.width) * 100}%`,
              top: `${(pin.y / guide.height) * 100}%`,
            }}
          >
            {FACILITY_LABELS[pin.kind]}
          </FacilityPin>
        ))}
      {guide.markers.map((m, i) => (
        <Marker
          key={i}
          aria-hidden
          style={{
            left: `${(m.x / guide.width) * 100}%`,
            top: `${(m.y / guide.height) * 100}%`,
          }}
        />
      ))}
    </ImageBox>
  );
}

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--interactive-primary) 45%, transparent); }
  100% { box-shadow: 0 0 0 10px color-mix(in srgb, var(--interactive-primary) 0%, transparent); }
`;

const ThumbButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 10px 4px 4px;
  border: none;
  border-radius: 12px;
  background: var(--bg-subtle);
  text-align: left;
  cursor: pointer;

  &:active {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const Thumb = styled.span`
  display: block;
  width: 44px;
  flex-shrink: 0;
  padding: 2px;
  border-radius: 8px;
  background: var(--bg-base);
`;

const ThumbText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    ${typography.caption1}
    font-weight: 700;
    color: var(--text-primary);
  }

  span {
    ${typography.caption1}
    color: var(--text-tertiary);
    white-space: nowrap;
  }
`;

/** 눕힐 때 기울기. 핀은 같은 각도로 되세워 바닥에 꽂힌 것처럼 보이게 한다. */
const TILT = "rotateX(38deg)";
const STAND_UP = "rotateX(-38deg)";

const ImageBox = styled.div<{ $tilted: boolean }>`
  position: relative;
  width: 100%;
  border-radius: 8px;

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 8px;
    user-select: none;
  }

  ${({ $tilted }) =>
    $tilted
      ? `
        transform: perspective(900px) ${TILT};
        transform-origin: 50% 60%;
        transform-style: preserve-3d;
        img {
          background: var(--bg-base);
          box-shadow:
            0 6px 0 0 var(--gray-300),
            0 18px 28px 0 color-mix(in srgb, var(--gray-800) 22%, transparent);
        }
      `
      : "overflow: hidden;"}
`;

const Marker = styled.span`
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--bg-base);
  background: var(--interactive-primary);
  transform: translate(-50%, -50%);
  ${ImageBox}[data-tilted="true"] & {
    transform: translate(-50%, -100%) ${STAND_UP};
    transform-origin: 50% 100%;
  }
  animation: ${pulse} 1.4s ease-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const FacilityPin = styled.span`
  position: absolute;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--gray-800);
  color: var(--text-inverse);
  ${typography.caption1}
  font-weight: 700;
  white-space: nowrap;
  transform: translate(-50%, 14px);
  pointer-events: none;
  ${ImageBox}[data-tilted="true"] & {
    transform: translate(-50%, -100%) ${STAND_UP} translateY(-14px);
    transform-origin: 50% 100%;
  }
`;

const Expanded = styled.div`
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: var(--bg-base);
`;

const ExpandedHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const ExpandedTitle = styled.div`
  ${typography.label1}
  font-weight: 700;
  color: var(--text-primary);
`;

const ExpandedSub = styled.span`
  font-weight: 500;
  color: var(--text-secondary);
`;

const CloseButton = styled.button`
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 999px;
  background: var(--bg-subtle);
  color: var(--text-secondary);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const ExpandedImage = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  ${ImageBox} {
    width: auto;
    height: 100%;
    max-width: 100%;
  }
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const LegendItem = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--bg-subtle);
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-secondary);
`;

const LegendDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--interactive-primary);
`;

const LegendNote = styled.p`
  margin: 0;
  ${typography.caption1}
  color: var(--text-tertiary);
`;
