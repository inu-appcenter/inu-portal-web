import { useEffect, useState } from "react";
import styled from "styled-components";
import { MessageCircle } from "lucide-react";

interface OpenChatThumbnailProps {
  roomId: number | string;
  thumbnailUrl?: string | null;
  size?: number;
  borderRadius?: number;
}

const THUMBNAIL_PALETTE = [
  { bg: "rgba(37, 99, 235, 0.11)", fg: "#2563EB" },
  { bg: "rgba(5, 150, 105, 0.11)", fg: "#059669" },
  { bg: "rgba(217, 119, 6, 0.12)", fg: "#D97706" },
  { bg: "rgba(13, 148, 136, 0.11)", fg: "#0D9488" },
  { bg: "rgba(225, 29, 72, 0.10)", fg: "#E11D48" },
  { bg: "rgba(71, 85, 105, 0.12)", fg: "#475569" },
] as const;

function resolveThumbnailUrl(thumbnailUrl?: string | null): string | null {
  if (!thumbnailUrl || !thumbnailUrl.trim()) {
    return null;
  }
  const trimmed = thumbnailUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
  return `${baseUrl}${trimmed}`.replace(/(?<!:)\/\/+/g, "/");
}

export default function OpenChatThumbnail({
  roomId,
  thumbnailUrl,
  size = 56,
  borderRadius = 16,
}: OpenChatThumbnailProps) {
  const resolvedUrl = resolveThumbnailUrl(thumbnailUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const numericId = Number(roomId);
  const colorIndex = Number.isFinite(numericId)
    ? Math.abs(Math.trunc(numericId)) % THUMBNAIL_PALETTE.length
    : 0;
  const palette = THUMBNAIL_PALETTE[colorIndex];
  const iconSize = Math.round(size * 0.43);

  return (
    <ThumbnailBox $size={size} $borderRadius={borderRadius} $bg={palette.bg}>
      {resolvedUrl && !imgFailed ? (
        <ThumbnailImage
          src={resolvedUrl}
          alt=""
          $borderRadius={borderRadius}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <MessageCircle size={iconSize} strokeWidth={1.9} color={palette.fg} />
      )}
    </ThumbnailBox>
  );
}

const ThumbnailBox = styled.div<{
  $size: number;
  $borderRadius: number;
  $bg: string;
}>`
  width: ${(props) => props.$size}px;
  height: ${(props) => props.$size}px;
  border-radius: ${(props) => props.$borderRadius}px;
  background-color: ${(props) => props.$bg};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  position: relative;
`;

const ThumbnailImage = styled.img<{ $borderRadius: number }>`
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: ${(props) => props.$borderRadius}px;
  border: 1px solid var(--border-default);
  box-sizing: border-box;
`;
