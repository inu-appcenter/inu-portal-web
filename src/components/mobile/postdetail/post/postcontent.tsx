import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { LuChevronRight, LuExternalLink } from "react-icons/lu";
import ImageModal from "@/components/mobile/chat/ImageModal";
import { trackEvent } from "@/utils/mixpanel";

interface ParsedReference {
  label: string;
  target: string;
  isInternal: boolean;
}

const REFERENCE_MARKER = "[참고 자료]";

function parseContentAndReferences(raw: string): {
  body: string;
  references: ParsedReference[];
} {
  const idx = raw.indexOf(REFERENCE_MARKER);
  if (idx === -1) {
    return { body: raw, references: [] };
  }
  const body = raw.slice(0, idx).trimEnd();
  const refSection = raw.slice(idx + REFERENCE_MARKER.length).trim();
  const references: ParsedReference[] = [];

  for (const rawLine of refSection.split("\n")) {
    const line = rawLine.trim().replace(/^[-*·]\s*/, "");
    if (!line) continue;
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const label = line.slice(0, colonIdx).trim();
    const target = line.slice(colonIdx + 1).trim();
    if (!target) continue;
    const isInternal =
      target.startsWith("/home/notice/") ||
      target.startsWith("/councilnoticedetail");
    const isExternal = target.startsWith("https://");
    if (!isInternal && !isExternal) continue;
    references.push({ label: label || "참고 자료", target, isInternal });
  }

  return { body, references };
}

interface PostContentProps {
  id: number;
  content: string;
  imageCount: number;
  type: string;
  modifiedDate: string;
}

export default function PostContent({
  id,
  content,
  imageCount,
  type,
  modifiedDate,
}: PostContentProps) {
  const navigate = useNavigate();
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { body: parsedBody, references } = parseContentAndReferences(content);

  const imageUrls = Array.from({ length: imageCount }, (_, index) => {
    return type === "TIPS"
      ? `https://portal.inuappcenter.kr/images/post/${id}-${
          index + 1
        }?v=${modifiedDate}`
      : type === "COUNCILNOTICE"
        ? `https://portal.inuappcenter.kr/images/councilNotice/${id}-${
            index + 1
          }?v=${modifiedDate}`
        : type === "PETITION"
          ? `https://portal.inuappcenter.kr/images/petition/${id}-${
              index + 1
            }?v=${modifiedDate}`
          : "";
  }).filter(Boolean);

  const handleImageClick = (url: string) => {
    trackEvent("[게시판] 본문 이미지 확대", {
      게시글_id: id,
      게시판_유형: type,
    });
    setSelectedImageUrl(url);
    setIsModalOpen(true);
  };

  return (
    <>
      <PostContentWrapper className="post-contents">
        <ContentText>{parsedBody}</ContentText>

        {references.length > 0 && (
          <ReferenceSection>
            <ReferenceTitle>참고 자료</ReferenceTitle>
            <ReferenceList>
              {references.map((ref, idx) =>
                ref.isInternal ? (
                  <ReferenceButton
                    key={`${ref.target}-${idx}`}
                    type="button"
                    onClick={() => {
                      trackEvent("[게시판] 참고 자료 클릭", {
                        게시글_id: id,
                        게시판_유형: type,
                        링크_유형: "내부",
                      });
                      navigate(ref.target);
                    }}
                  >
                    <ReferenceLabel>{ref.label}</ReferenceLabel>
                    <ReferenceIcon>
                      <LuChevronRight size={16} />
                    </ReferenceIcon>
                  </ReferenceButton>
                ) : (
                  <ReferenceLink
                    key={`${ref.target}-${idx}`}
                    href={ref.target}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ReferenceLabel>{ref.label}</ReferenceLabel>
                    <ReferenceIcon>
                      <LuExternalLink size={15} />
                    </ReferenceIcon>
                  </ReferenceLink>
                ),
              )}
            </ReferenceList>
          </ReferenceSection>
        )}

        {imageCount === 1 && imageUrls.length > 0 && (
          <SingleImageWrapper>
            <SingleImage
              src={imageUrls[0]}
              alt="게시글 이미지 1"
              onClick={() => handleImageClick(imageUrls[0])}
            />
          </SingleImageWrapper>
        )}

        {imageCount >= 2 && imageUrls.length > 0 && (
          <MultiImageScrollContainer>
            {imageUrls.map((url, index) => (
              <ThumbnailImage
                key={index}
                src={url}
                alt={`게시글 이미지 ${index + 1}`}
                onClick={() => handleImageClick(url)}
              />
            ))}
          </MultiImageScrollContainer>
        )}
      </PostContentWrapper>

      <ImageModal
        imageUrl={selectedImageUrl}
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
      />
    </>
  );
}

const PostContentWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const ContentText = styled.div`
  white-space: pre-wrap;
  word-break: break-word;
  font-family: Pretendard, sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 1.6;
  color: var(--text-primary);
`;

const ReferenceSection = styled.div`
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const ReferenceTitle = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-tertiary);
`;

const ReferenceList = styled.div`
  display: flex;
  flex-direction: column;
  background: var(--bg-subtle);
  border-radius: 12px;
  overflow: hidden;
`;

const sharedRefItemStyle = `
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
  padding: 13px 16px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.12s ease-in-out;

  &:not(:last-child) {
    border-bottom: 1px solid var(--border-default);
  }

  &:active {
    background: var(--bg-muted);
  }
`;

const ReferenceButton = styled.button`
  ${sharedRefItemStyle}
  text-align: left;
`;

const ReferenceLink = styled.a`
  ${sharedRefItemStyle}
`;

const ReferenceLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ReferenceIcon = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--text-tertiary);
`;

const SingleImageWrapper = styled.div`
  margin-top: 16px;
  width: 100%;
`;

const SingleImage = styled.img`
  max-width: 100%;
  border-radius: 16px;
  cursor: pointer;
  object-fit: cover;
  transition: opacity 0.15s ease-in-out;

  &:active {
    opacity: 0.85;
  }
`;

const MultiImageScrollContainer = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin-top: 16px;
  padding-bottom: 6px;
  width: 100%;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    height: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.12);
    border-radius: 4px;
  }
`;

const ThumbnailImage = styled.img`
  width: 128px;
  height: 128px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 16px;
  cursor: pointer;
  transition: transform 0.12s ease-in-out, opacity 0.12s ease-in-out;

  &:active {
    transform: scale(0.96);
    opacity: 0.85;
  }
`;
