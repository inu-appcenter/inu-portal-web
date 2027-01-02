import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import styled from "styled-components";
import {
  ANONYMOUS_PROFILE_IMAGE_ID,
  resolveProfileImageUrl,
} from "@/utils/userInfo";
import { trackEvent } from "@/utils/mixpanel";

interface ProfileImageProps {
  fireId: number;
  clickable?: boolean;
}

export default function ProfileImage({
  fireId,
  clickable = true,
}: ProfileImageProps) {
  const navigate = useNavigate();
  const isAnonymous = fireId === ANONYMOUS_PROFILE_IMAGE_ID;
  const isClickable = clickable && !isAnonymous;

  const handleClick = () => {
    trackEvent("[공통] 프로필 이미지 클릭");
    navigate(ROUTES.MYPAGE.ROOT);
  };

  return (
    <ProfileImg
      src={resolveProfileImageUrl(fireId, isAnonymous)}
      alt={isAnonymous ? "익명 프로필" : "Profile Image"}
      onClick={isClickable ? handleClick : undefined}
      $clickable={isClickable}
    />
  );
}

const ProfileImg = styled.img<{ $clickable: boolean }>`
  width: 30px;
  height: 30px;
  border-radius: 100%;
  border: 2px solid var(--border-strong);
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};
`;
