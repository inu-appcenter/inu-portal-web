import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import BottomSheet from "@/components/common/BottomSheet";
import CapsuleButton from "@/components/common/CapsuleButton";
import { checkPortalAccountLinked } from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import { useFirstTimePromotion } from "@/hooks/useFirstTimePromotion";
import { typography } from "@/styles/typography";
import { PROMOTIONS } from "@/utils/promotion/registry";
import { SEEN_PROMOTIONS } from "@/utils/promotion/seenStorage";
import { mixpanelTrack } from "@/utils/mixpanel";

/** 포털·도서관 정보를 앱이 대신 불러오는 기능이 처음 들어간 앱 버전 */
const PORTAL_AUTO_SYNC_MIN_APP_VERSION = "3.0.14";

const HIGHLIGHTS = [
  {
    title: "도서관 좌석·스터디룸",
    desc: "빈자리를 바로 확인하고 앱에서 예약까지 끝내요",
  },
  {
    title: "이러닝 과제 마감",
    desc: "마감이 다가오는 과제를 모아서 놓치지 않게 알려드려요",
  },
  {
    title: "수강 과목·성적",
    desc: "이번 학기 수강 과목과 성적을 알아서 불러와요",
  },
  {
    title: "포털 시간표",
    desc: "포털에 있는 시간표를 그대로 가져와 내 시간표로 만들어요",
  },
] as const;

interface PortalAutoSyncSheetProps {
  /** 지금 이 안내를 띄워도 되는 상황인지(로그인 여부, 홈 화면 여부 등) */
  enabled?: boolean;
}

/**
 * 앱 3.0.14부터 들어간 "포털·도서관 정보 자동 불러오기"를 처음 한 번만 소개하는 시트.
 */
export default function PortalAutoSyncSheet({
  enabled = true,
}: PortalAutoSyncSheetProps) {
  const navigate = useNavigate();

  const [isLinked, setIsLinked] = useState(false);

  const { isVisible, dismiss, accept } = useFirstTimePromotion(
    PROMOTIONS.PORTAL_AUTO_SYNC,
    SEEN_PROMOTIONS.PORTAL_AUTO_SYNC_INTRO,
    { enabled, minAppVersion: PORTAL_AUTO_SYNC_MIN_APP_VERSION },
  );

  useEffect(() => {
    if (!isVisible) return;

    let cancelled = false;
    void checkPortalAccountLinked().then((linked) => {
      if (!cancelled) setIsLinked(linked);
    });
    return () => {
      cancelled = true;
    };
  }, [isVisible]);

  const handlePrimary = () => {
    if (isLinked) {
      mixpanelTrack.promotionClicked("포털 자동 연동 안내", "도서관 바로 가기", "홈 시트");
      accept("Open Library");
      navigate(ROUTES.SERVICES.LIBRARY);
      return;
    }
    mixpanelTrack.promotionClicked("포털 자동 연동 안내", "포털 계정 연결하기", "홈 시트");
    accept("Link Portal Account");
    navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
  };

  return (
    <BottomSheet
      open={isVisible}
      onOpenChange={(open) => {
        if (!open) {
          dismiss();
        }
      }}
    >
      <Content>
        <Heading>
          <Title>
            학교 사이트, 이제
            <br />
            일일이 안 들어가도 돼요
          </Title>
          <Subtitle>
            포털 계정을 한 번만 연결하면 필요한 정보를 인팁이 자동으로 불러와 드려요.
          </Subtitle>
        </Heading>

        <Highlights>
          {HIGHLIGHTS.map(({ title, desc }) => (
            <HighlightItem key={title}>
              <HighlightTitle>{title}</HighlightTitle>
              <HighlightDescription>{desc}</HighlightDescription>
            </HighlightItem>
          ))}
        </Highlights>

        <Reassurance>
          포털 비밀번호와 불러온 정보는 이 휴대폰에만 보관해요.
        </Reassurance>

        <Footer>
          <CapsuleButton variant="primary" fullWidth onClick={handlePrimary}>
            {isLinked ? "도서관 바로 가기" : "포털 계정 연결하기"}
          </CapsuleButton>
          <LaterButton
            type="button"
            onClick={() => {
              mixpanelTrack.promotionClicked("포털 자동 연동 안내", "나중에 하기", "홈 시트");
              dismiss();
            }}
          >
            나중에 할게요
          </LaterButton>
        </Footer>
      </Content>
    </BottomSheet>
  );
}

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 8px 20px 8px;
`;

const Heading = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
`;

const Title = styled.h2`
  margin: 0;
  ${typography.title2}
  color: var(--text-primary);
  word-break: keep-all;
`;

const Subtitle = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const Highlights = styled.ul`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--border-default);
`;

const HighlightItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-default);
`;

const HighlightTitle = styled.span`
  ${typography.heading3}
  color: var(--text-primary);
`;

const HighlightDescription = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  word-break: keep-all;
`;

const Reassurance = styled.p`
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  background: var(--bg-muted);
  ${typography.caption1}
  color: var(--text-secondary);
  word-break: keep-all;
`;

const Footer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
`;

const LaterButton = styled.button`
  min-height: 44px;
  padding: 12px;
  border: none;
  background: transparent;
  ${typography.label2}
  color: var(--text-tertiary);
  cursor: pointer;
`;
