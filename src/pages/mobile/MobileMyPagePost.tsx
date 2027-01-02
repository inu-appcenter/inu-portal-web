import { useEffect, useState } from "react";
import { getMembersPosts } from "@/apis/members";
import styled from "styled-components";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import Card from "@/containers/mobile/mypage/Card";
import Empty from "@/components/mobile/mypage/Empty";
import { Post } from "@/types/posts";
import MobileHeader from "../../containers/mobile/common/MobileHeader.tsx";
import { useHeader } from "@/context/HeaderContext";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileMyPagePost() {
  const [postPost, setPostPost] = useState<Post[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const response = await getMembersPosts("date");
      setPostPost(response.data);
      mixpanelTrack.mypageMenuClicked("내가 쓴 글 조회");
    } catch (error) {
      console.error("회원이 작성한 모든 글 가져오기 실패", error);
    }
  };

  // 헤더 설정 주입
  useHeader({
    title: "내가 쓴 글",
  });

  return (
    <MobileMyPagePostWrapper>
      <MobileHeader />
      {postPost.length === 0 ? (
        <Empty />
      ) : (
        <Card post={postPost} onUpdate={fetchData} type="post" />
      )}
    </MobileMyPagePostWrapper>
  );
}

const MobileMyPagePostWrapper = styled.div`
  width: 100%;
  padding-bottom: ${PAGE_BOTTOM_SAFE_PADDING};
`;
