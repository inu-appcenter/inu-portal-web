import styled from "styled-components";
import Icon from "@/components/common/Icon";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/utils/mixpanel";

export default function BackButton() {
  const navigate = useNavigate();

  return (
    <Img
      name="chevron-left"
      size={23}
      label="뒤로가기"
      onClick={() => {
        trackEvent("[내정보] 뒤로가기 클릭");
        navigate(`/mypage`);
      }}
    />
  );
}

const Img = styled(Icon)``;
