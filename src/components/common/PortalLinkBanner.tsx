import React, { useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import useUserStore from "@/stores/useUserStore";
import { isMobileAppEnvironment } from "@/apis/mobileAgentBridge";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { typography } from "@/styles/typography";
import { mixpanelTrack } from "@/utils/mixpanel";

export interface PortalLinkBannerProps {
  title?: string;
  description?: string;
  actionText?: string;
  onAction?: () => void;
  onClose?: () => void;
  dismissKey?: string;
  hideCloseButton?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export default function PortalLinkBanner({
  title,
  description,
  actionText,
  onAction,
  onClose,
  dismissKey = "dismiss_portal_link_banner",
  hideCloseButton = false,
  style,
  className,
}: PortalLinkBannerProps) {
  const navigate = useNavigate();
  const { userInfo } = useUserStore();
  const [isDismissed, setIsDismissed] = useState(() => {
    if (!dismissKey || typeof window === "undefined") return false;
    return sessionStorage.getItem(dismissKey) === "true";
  });
  const inApp = isMobileAppEnvironment();

  if (isDismissed) {
    return null;
  }

  const resolvedTitle =
    title || (inApp ? "포털 계정 연결 필요" : "INTIP 앱에서 이용 가능");

  const resolvedDescription =
    description ||
    (inApp
      ? userInfo?.nickname
        ? `${userInfo.nickname}님, 학적·이러닝·도서관을 연결해요`
        : "학적·이러닝·도서관 기능을 한 번에 연결해요"
      : "이러닝 및 도서관 기능은 INTIP 모바일 앱에서 이용할 수 있어요.");

  const resolvedActionText =
    actionText || (inApp ? "연결" : "앱 열기");

  const handleAction = () => {
    mixpanelTrack.portalScrapingEvent("연동 배너 클릭", {
      버튼_문구: resolvedActionText,
      앱_환경_여부: inApp,
    });
    if (onAction) {
      onAction();
    } else if (inApp) {
      navigate(ROUTES.MYPAGE.PORTAL_ACCOUNT);
    } else {
      openIntipAppOrStore();
    }
  };

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    mixpanelTrack.portalScrapingEvent("연동 배너 닫기", {
      배너_제목: resolvedTitle,
    });
    if (dismissKey) {
      sessionStorage.setItem(dismissKey, "true");
    }
    setIsDismissed(true);
    onClose?.();
  };

  return (
    <BannerWrapper style={style} className={className}>
      {!hideCloseButton && (
        <CloseButton onClick={handleClose} type="button" aria-label="닫기">
          <CloseIconCircle>
            <X size={14} color="var(--text-tertiary)" />
          </CloseIconCircle>
        </CloseButton>
      )}
      <TextContent>
        <Title>{resolvedTitle}</Title>
        <Description>{resolvedDescription}</Description>
      </TextContent>
      <ActionButton type="button" onClick={handleAction}>
        {resolvedActionText}
      </ActionButton>
    </BannerWrapper>
  );
}

const BannerWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-xl);
  padding: 16px 20px;
  box-shadow: var(--elevation-1-shadow);
  width: 100%;
  box-sizing: border-box;
  margin-bottom: 16px;
`;

const CloseButton = styled.button`
  position: absolute;
  top: 0;
  right: 0;
  width: 44px;
  height: 44px;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.92);
  }
`;

const CloseIconCircle = styled.span`
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  background: var(--bg-muted);
  display: flex;
  align-items: center;
  justify-content: center;
`;

const TextContent = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 16px;
`;

const Title = styled.h4`
  margin: 0;
  ${typography.heading3}
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Description = styled.p`
  margin: 0;
  ${typography.caption1}
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ActionButton = styled.button`
  flex-shrink: 0;
  min-height: 44px;
  background: var(--bg-brand);
  color: var(--text-brand);
  border: none;
  border-radius: var(--radius-md);
  padding: 0 16px;
  ${typography.label2}
  cursor: pointer;
  transition: background-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: rgba(0, 97, 255, 0.12);
  }

  &:active {
    background: rgba(0, 97, 255, 0.18);
    transform: scale(0.96);
  }
`;
