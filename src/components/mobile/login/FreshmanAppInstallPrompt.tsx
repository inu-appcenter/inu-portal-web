import { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { QRCodeSVG } from "qrcode.react";
import BottomSheet from "@/components/common/BottomSheet";
import Modal from "@/components/common/Modal";
import {
  APP_STORE_URL,
  PLAY_STORE_URL,
  buildAppDownloadUrl,
  detectStoreTarget,
  getStoreUrlByTarget,
} from "@/utils/appStoreLinks";
import { mixpanelTrack } from "@/utils/mixpanel";

interface FreshmanAppInstallPromptProps {
  isOpen: boolean;
  onClose: () => void;
}

const PROMO_NAME = "Freshman App Install Prompt";
const PROMO_LOCATION = "Login";

/**
 * 비앱 환경(모바일 브라우저·PC 웹)에서 신입생 로그인 진입 시 띄우는 앱 설치 안내.
 *
 * - 모바일 웹: 하단 바텀시트 + OS 맞춤 스토어 버튼 (QR 스캔 불가 환경)
 * - PC 웹: 중앙 모달 + 단일 스마트 QR (`/app-download?from=freshman`) + 직접 링크/복사
 */
export default function FreshmanAppInstallPrompt({
  isOpen,
  onClose,
}: FreshmanAppInstallPromptProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const userAgent =
    typeof navigator === "undefined" ? "" : navigator.userAgent || "";
  const target = detectStoreTarget(userAgent);

  const downloadUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return buildAppDownloadUrl("https://portal.inuappcenter.kr", "freshman");
    }
    return buildAppDownloadUrl(window.location.origin, "freshman");
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    mixpanelTrack.freshmanLoginOpened({ isAppEnv: false });
    mixpanelTrack.promotionImpression(PROMO_NAME, PROMO_LOCATION);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleMobileStoreClick = (os: "ios" | "android") => {
    mixpanelTrack.promotionClicked(
      PROMO_NAME,
      os === "ios" ? "App Store" : "Google Play",
      PROMO_LOCATION,
    );
    // 카카오톡·인스타 등 인앱 브라우저에서 팝업 차단을 피하기 위해 같은 창 이동 사용
    window.location.href = getStoreUrlByTarget(os);
  };

  const handleDesktopStoreClick = (os: "ios" | "android") => {
    mixpanelTrack.promotionClicked(
      PROMO_NAME,
      os === "ios" ? "App Store" : "Google Play",
      PROMO_LOCATION,
    );
  };

  const handleCopyLink = async () => {
    mixpanelTrack.promotionClicked(PROMO_NAME, "Copy Link", PROMO_LOCATION);
    let success = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(downloadUrl);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success && typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = downloadUrl;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand("copy");
      } catch {
        success = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (!success) return;

    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  if (target === "ios" || target === "android") {
    const isIos = target === "ios";
    const primaryOs: "ios" | "android" = isIos ? "ios" : "android";
    const secondaryOs: "ios" | "android" = isIos ? "android" : "ios";
    const primaryLabel = isIos
      ? "App Store에서 설치하기"
      : "Google Play에서 설치하기";
    const secondaryLabel = isIos
      ? "Android 기기인가요? Google Play로 이동"
      : "iPhone인가요? App Store로 이동";

    return (
      <BottomSheet
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        showCloseButton
      >
        <SheetBody>
          <SheetIcon src="/icon.webp" alt="INTIP 앱 아이콘" />
          <SheetTitle>인팁 앱에서 신입생 로그인을 지원해요</SheetTitle>
          <SheetDescription>
            수험번호 본인인증은 보안상 모바일 앱에서만 진행할 수 있어요. 앱을
            설치한 뒤 로그인해 주세요.
          </SheetDescription>
          <PrimaryActionButton
            type="button"
            onClick={() => handleMobileStoreClick(primaryOs)}
          >
            {primaryLabel}
          </PrimaryActionButton>
          <SecondaryLinkButton
            type="button"
            onClick={() => handleMobileStoreClick(secondaryOs)}
          >
            {secondaryLabel}
          </SecondaryLinkButton>
        </SheetBody>
      </BottomSheet>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="인팁 앱에서 신입생 로그인을 지원해요"
      description="휴대폰 카메라로 아래 QR을 스캔해 인팁 앱을 설치한 뒤 로그인해 주세요."
      primaryButton={{
        text: "닫기",
        onClick: onClose,
        variant: "secondary",
      }}
    >
      <DesktopContent>
        <ModalIcon src="/icon.webp" alt="INTIP 앱 아이콘" />
        <QrCard>
          <QRCodeSVG value={downloadUrl} size={168} level="M" />
        </QrCard>
        <HelperText>이미 앱이 설치되어 있다면 스캔 시 바로 열려요</HelperText>
        <LinkRow>
          <StoreTextLink
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleDesktopStoreClick("ios")}
          >
            App Store
          </StoreTextLink>
          <Divider aria-hidden="true">·</Divider>
          <StoreTextLink
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleDesktopStoreClick("android")}
          >
            Google Play
          </StoreTextLink>
          <Divider aria-hidden="true">·</Divider>
          <CopyTextButton type="button" onClick={() => void handleCopyLink()}>
            {copied ? "복사됐어요" : "링크 복사"}
          </CopyTextButton>
        </LinkRow>
      </DesktopContent>
    </Modal>
  );
}

const SheetBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 8px 0 12px;
  gap: 12px;
`;

const SheetIcon = styled.img`
  width: 56px;
  height: 56px;
  border-radius: 14px;
  border: 1px solid var(--border-subtle, #e5e8eb);
  object-fit: cover;
  margin-bottom: 4px;
`;

const SheetTitle = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.3px;
  color: var(--text-primary, #191f28);
  word-break: keep-all;
`;

const SheetDescription = styled.p`
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.55;
  color: var(--text-secondary, #4e5968);
  word-break: keep-all;
  max-width: 300px;
`;

const PrimaryActionButton = styled.button`
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 14px;
  background-color: var(--blue-800, #191f28);
  color: var(--text-on-brand, #ffffff);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.2px;
  cursor: pointer;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 160ms ease;

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--blue-400, #3182f6);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SecondaryLinkButton = styled.button`
  background: none;
  border: none;
  padding: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary, #6b7684);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), color 160ms ease;

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid var(--blue-400, #3182f6);
    outline-offset: 2px;
    border-radius: 4px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const DesktopContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
`;

const ModalIcon = styled.img`
  width: 48px;
  height: 48px;
  border-radius: 12px;
  border: 1px solid var(--border-subtle, #e5e8eb);
  object-fit: cover;
`;

const QrCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #ffffff;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle, #e5e8eb);
`;

const HelperText = styled.p`
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-tertiary, #6b7684);
  text-align: center;
  word-break: keep-all;
`;

const LinkRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const StoreTextLink = styled.a`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary, #4e5968);
  text-decoration: underline;
  text-underline-offset: 3px;
  padding: 4px 2px;

  &:focus-visible {
    outline: 2px solid var(--blue-400, #3182f6);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const CopyTextButton = styled.button`
  background: none;
  border: none;
  padding: 4px 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary, #4e5968);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--blue-400, #3182f6);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const Divider = styled.span`
  font-size: 12px;
  color: var(--text-disabled, #b0b8c1);
`;
