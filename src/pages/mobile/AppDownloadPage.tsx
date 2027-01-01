import { useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { QRCodeSVG } from "qrcode.react";
import { useHeader } from "@/context/HeaderContext";
import { isMobileAppEnvironment } from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import {
  APP_STORE_URL,
  PLAY_STORE_URL,
  buildAppDownloadUrl,
  detectStoreTarget,
  getStoreUrlByTarget,
} from "@/utils/appStoreLinks";
import { mixpanelTrack } from "@/utils/mixpanel";

/**
 * `/app-download` 스마트 앱 다운로드 진입 페이지.
 *
 * - 앱 내부 WebView(Universal Link / App Link): `?from=freshman`이면 로그인 화면의
 *   신입생 인증 시트를 자동 오픈하고, 그 외에는 홈으로 이동한다.
 * - 모바일 웹 브라우저: OS에 맞는 스토어로 자동 이동하며, 인앱 브라우저 등에서
 *   자동 이동이 막힐 때를 대비해 수동 이동 버튼을 함께 제공한다.
 * - PC 웹: QR 코드와 양쪽 스토어 직접 링크를 안내한다.
 */
export default function AppDownloadPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const from = searchParams.get("from") || undefined;

  useHeader({
    title: "인팁 앱 설치",
    hasback: true,
    pageBgColor: "var(--bg-base)",
  });

  const userAgent =
    typeof navigator === "undefined" ? "" : navigator.userAgent || "";
  const target = detectStoreTarget(userAgent);

  const downloadUrl = useMemo(() => {
    if (typeof window === "undefined") {
      return buildAppDownloadUrl("https://portal.inuappcenter.kr", from);
    }
    return buildAppDownloadUrl(window.location.origin, from);
  }, [from]);

  useEffect(() => {
    if (isMobileAppEnvironment()) {
      if (from === "freshman") {
        navigate(`${ROUTES.LOGIN}?freshman=1`, { replace: true });
      } else {
        navigate(ROUTES.HOME, { replace: true });
      }
      return;
    }

    if (target === "ios" || target === "android") {
      mixpanelTrack.promotionClicked(
        "App Download Redirect",
        target === "ios" ? "App Store" : "Google Play",
        from || "Direct",
      );
      window.location.replace(getStoreUrlByTarget(target));
    }
  }, [from, navigate, target]);

  const handleStoreMove = (os: "ios" | "android") => {
    mixpanelTrack.promotionClicked(
      "App Download Redirect",
      os === "ios" ? "App Store" : "Google Play",
      from || "Direct",
    );
    window.location.href = getStoreUrlByTarget(os);
  };

  if (target === "ios" || target === "android") {
    const isIos = target === "ios";
    const primaryOs: "ios" | "android" = isIos ? "ios" : "android";
    const secondaryOs: "ios" | "android" = isIos ? "android" : "ios";

    return (
      <PageWrapper>
        <Content>
          <AppIcon src="/icon.webp" alt="INTIP 앱 아이콘" />
          <Title>스토어로 이동하고 있어요</Title>
          <Description>
            자동으로 열리지 않으면 아래 버튼을 눌러 인팁 앱을 설치해 주세요.
          </Description>
          <PrimaryButton
            type="button"
            onClick={() => handleStoreMove(primaryOs)}
          >
            {isIos ? "App Store에서 설치하기" : "Google Play에서 설치하기"}
          </PrimaryButton>
          <SecondaryLink
            type="button"
            onClick={() => handleStoreMove(secondaryOs)}
          >
            {isIos
              ? "Android 기기인가요? Google Play로 이동"
              : "iPhone인가요? App Store로 이동"}
          </SecondaryLink>
        </Content>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <Content>
        <AppIcon src="/icon.webp" alt="INTIP 앱 아이콘" />
        <Title>인팁 모바일 앱 설치</Title>
        <Description>
          휴대폰 카메라로 QR을 스캔하거나 아래 스토어에서 설치할 수 있어요.
        </Description>
        <QrCard>
          <QRCodeSVG value={downloadUrl} size={180} level="M" />
        </QrCard>
        <StoreButtonGroup>
          <DesktopStoreLink
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              mixpanelTrack.promotionClicked(
                "App Download Redirect",
                "App Store",
                from || "Direct",
              )
            }
          >
            App Store
          </DesktopStoreLink>
          <DesktopStoreLink
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              mixpanelTrack.promotionClicked(
                "App Download Redirect",
                "Google Play",
                from || "Direct",
              )
            }
          >
            Google Play
          </DesktopStoreLink>
        </StoreButtonGroup>
      </Content>
    </PageWrapper>
  );
}

const PageWrapper = styled.main`
  min-height: 100dvh;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 20px
    calc(40px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  box-sizing: border-box;
`;

const Content = styled.div`
  width: 100%;
  max-width: 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
`;

const AppIcon = styled.img`
  width: 64px;
  height: 64px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle, #e5e8eb);
  object-fit: cover;
  margin-bottom: 4px;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.3px;
  color: var(--text-primary, #191f28);
  word-break: keep-all;
`;

const Description = styled.p`
  margin: 0 0 8px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-secondary, #4e5968);
  word-break: keep-all;
`;

const QrCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #ffffff;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-subtle, #e5e8eb);
  margin: 4px 0 8px;
`;

const PrimaryButton = styled.button`
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 14px;
  background-color: var(--blue-800, #191f28);
  color: var(--text-on-brand, #ffffff);
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 160ms ease;

  &:active {
    transform: scale(0.97);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const SecondaryLink = styled.button`
  background: none;
  border: none;
  padding: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-tertiary, #6b7684);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
`;

const StoreButtonGroup = styled.div`
  width: 100%;
  display: flex;
  gap: 12px;
  justify-content: center;
`;

const DesktopStoreLink = styled.a`
  flex: 1;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  border: 1px solid var(--border-default, #d1d6db);
  background-color: var(--bg-surface, #ffffff);
  color: var(--text-primary, #191f28);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 160ms ease;

  &:active {
    transform: scale(0.97);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;
