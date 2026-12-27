import styled from "styled-components";
import Icon from "@/components/common/Icon";
import { formatTimeAgo } from "@/utils/date";
import {
  OFFICIAL_AI_PROFILE_IMAGE_ID,
  resolveProfileImageUrl,
} from "@/utils/userInfo";

interface PostTitleProps {
  id: number;
  title: string;
  createDate: string;
  view?: number;
  writer?: string;
  like?: number;
  isLiked?: boolean;
  scrap?: number;
  isScraped?: boolean;
  memberId?: number | null;
  fireId?: number | null;
  replyCount?: number;
}

export default function PostTitle({
  title,
  createDate,
  view,
  writer,
  fireId = 1,
}: PostTitleProps) {
  const isOfficialAi =
    fireId === OFFICIAL_AI_PROFILE_IMAGE_ID || writer === "횃불이 AI";
  const isAnonymous = !isOfficialAi && (fireId === -1 || writer === "익명");
  const profileImgUrl = resolveProfileImageUrl(
    isOfficialAi ? OFFICIAL_AI_PROFILE_IMAGE_ID : fireId,
    isAnonymous,
  );

  return (
    <HeaderContainer>
      <TitleText>{title}</TitleText>

      <AuthorRowContainer>
        <AuthorInfoLeft>
          <AvatarCircle $isOfficialAi={isOfficialAi}>
            <AvatarImg src={profileImgUrl} alt={writer || "작성자"} $isOfficialAi={isOfficialAi} />
          </AvatarCircle>
          <AuthorDetailColumn>
            <AuthorName $isOfficialAi={isOfficialAi}>{writer || "익명"}</AuthorName>
            <DateText>{formatTimeAgo(createDate)}</DateText>
          </AuthorDetailColumn>
        </AuthorInfoLeft>

        {view !== undefined && (
          <ViewCountRow>
            <Icon name="eye" size={16} color="var(--text-tertiary)" />
            <span>{view}</span>
          </ViewCountRow>
        )}
      </AuthorRowContainer>
    </HeaderContainer>
  );
}

const HeaderContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
`;

const TitleText = styled.h1`
  font-family: Pretendard, sans-serif;
  font-size: 24px;
  font-weight: 700;
  line-height: 32px;
  letter-spacing: -0.2px;
  color: var(--text-secondary);
  word-break: break-word;
  margin: 0;
`;

const AuthorRowContainer = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  width: 100%;
`;

const AuthorInfoLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const AvatarCircle = styled.div<{ $isOfficialAi?: boolean }>`
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ $isOfficialAi }) =>
    $isOfficialAi
      ? "linear-gradient(270deg, var(--bg-brand) 0%, var(--blue-50) 67.31%, var(--border-warn-subtle) 100%)"
      : "transparent"};
  border: ${({ $isOfficialAi }) =>
    $isOfficialAi ? "1px solid var(--border-default)" : "none"};
  box-sizing: border-box;
`;

const AvatarImg = styled.img<{ $isOfficialAi?: boolean }>`
  width: 100%;
  height: 100%;
  object-fit: ${({ $isOfficialAi }) => ($isOfficialAi ? "contain" : "cover")};
  transform: ${({ $isOfficialAi }) => ($isOfficialAi ? "scale(1.28)" : "none")};
`;

const AuthorDetailColumn = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
`;

const AuthorName = styled.div<{ $isOfficialAi?: boolean }>`
  font-family: Pretendard, sans-serif;
  font-size: 14px;
  font-weight: ${({ $isOfficialAi }) => ($isOfficialAi ? 600 : 400)};
  line-height: 1.6;
  color: ${({ $isOfficialAi }) =>
    $isOfficialAi ? "var(--text-primary)" : "var(--text-secondary)"};
`;

const DateText = styled.div`
  font-family: Pretendard, sans-serif;
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  color: var(--text-tertiary);
`;

const ViewCountRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;

  span {
    font-family: Pretendard, sans-serif;
    font-size: 12px;
    font-weight: 400;
    line-height: 16px;
    color: var(--text-tertiary);
  }
`;
