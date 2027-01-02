import { useCallback, useEffect, useState } from "react";
import styled from "styled-components";
import {
  getOsNotificationPermissionFromApp,
  isMobileAppEnvironment,
  openOsNotificationSettingsInApp,
} from "@/apis/mobileAgentBridge";
import Box from "@/components/common/Box";
import CapsuleButton from "@/components/common/CapsuleButton";
import { showToast } from "@/utils/toast";
import { mixpanelTrack } from "@/utils/mixpanel";

export default function OsNotificationPermissionBanner() {
  const isAppEnv = isMobileAppEnvironment();
  const [isDenied, setIsDenied] = useState(false);

  const checkPermission = useCallback(async () => {
    if (!isMobileAppEnvironment()) {
      setIsDenied(false);
      return;
    }
    try {
      const res = await getOsNotificationPermissionFromApp();
      if (res.success && res.data && res.data.granted === false) {
        setIsDenied(true);
      } else {
        setIsDenied(false);
      }
    } catch {
      // 구버전 앱 등 미지원 환경에서는 배너를 숨긴다.
      setIsDenied(false);
    }
  }, []);

  useEffect(() => {
    void checkPermission();
  }, [checkPermission]);

  useEffect(() => {
    if (!isAppEnv) return;
    const handleReturn = () => {
      if (document.visibilityState === "visible") {
        void checkPermission();
      }
    };
    document.addEventListener("visibilitychange", handleReturn);
    window.addEventListener("focus", handleReturn);
    return () => {
      document.removeEventListener("visibilitychange", handleReturn);
      window.removeEventListener("focus", handleReturn);
    };
  }, [isAppEnv, checkPermission]);

  if (!isAppEnv || !isDenied) return null;

  const handleOpenSettings = async () => {
    try {
      const latest = await getOsNotificationPermissionFromApp().catch(() => null);
      if (latest?.success && latest.data?.granted === true) {
        setIsDenied(false);
        mixpanelTrack.nativeUtilEvent("OS 알림 권한 이미 허용됨", {});
        showToast("기기 알림 권한이 허용돼 있어요.");
        return;
      }
      mixpanelTrack.nativeUtilEvent("OS 알림 설정 화면 이동", {});
      await openOsNotificationSettingsInApp();
    } catch (err) {
      mixpanelTrack.nativeUtilFailed("OS 알림 설정 화면 열기 실패", {
        bridgeAction: "openOsNotificationSettings",
        stage: "브릿지_호출",
        errorMessage: err,
        isBridgeAvailable: true,
      });
      showToast("기기 알림 설정을 열지 못했어요.");
    }
  };

  return (
    <BannerSection aria-label="기기 알림 권한 안내">
      <Box style={{ padding: 0, overflow: "hidden" }}>
        <Inner>
          <TextGroup>
            <BannerTitle>기기 알림 권한이 꺼져 있어요</BannerTitle>
            <BannerDesc>
              공지, 채팅, 마감 알림을 받으려면 기기 설정에서 알림을 허용해 주세요.
            </BannerDesc>
          </TextGroup>
          <CapsuleButton
            type="button"
            variant="primary"
            fullWidth
            onClick={() => void handleOpenSettings()}
          >
            기기 알림 설정 열기
          </CapsuleButton>
        </Inner>
      </Box>
    </BannerSection>
  );
}

const BannerSection = styled.section`
  width: 100%;
`;

const Inner = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 14px;
  padding: 18px 20px;
  background-color: var(--bg-base);
  box-sizing: border-box;
`;

const TextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const BannerTitle = styled.div`
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: keep-all;
`;

const BannerDesc = styled.div`
  font-size: 13px;
  line-height: 1.45;
  color: var(--text-tertiary);
  word-break: keep-all;
`;
