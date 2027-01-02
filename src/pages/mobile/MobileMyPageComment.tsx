import { useEffect, useState } from "react";
import { getMembersReplies } from "@/apis/members";
import { MembersReplies } from "@/types/members";
import styled from "styled-components";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import Empty from "@/components/mobile/mypage/Empty";
import CardComment from "@/containers/mobile/mypage/CardComment";
import MobileHeader from "../../containers/mobile/common/MobileHeader.tsx";
import { useHeader } from "@/context/HeaderContext";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function MobileMyPageComment() {
  const [replyPost, setReplyPost] = useState<MembersReplies[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const response = await getMembersReplies("date");
      setReplyPost(response.data);
      mixpanelTrack.mypageMenuClicked("작성한 댓글 조회");
    } catch (error) {
      console.error("회원이 작성한 모든 댓글 가져오기 실패", error);
    }
  };

  // 헤더 설정 주입
  useHeader({
    title: "작성한 댓글",
  });

  return (
    <MobileMyPageCommentWrapper>
      <MobileHeader />
      {replyPost.length === 0 ? (
        <Empty />
      ) : (
        <CardComment posts={replyPost} onCommentsUpdate={fetchData} />
      )}
    </MobileMyPageCommentWrapper>
  );
}

const MobileMyPageCommentWrapper = styled.div`
  width: 100%;
  padding-bottom: ${PAGE_BOTTOM_SAFE_PADDING};
`;
