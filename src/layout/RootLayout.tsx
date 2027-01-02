import { Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router-dom";
import styled from "styled-components";

import { getMembers, postApiLogs, postFcmToken } from "@/apis/members";
import { ROUTES } from "@/constants/routes";
import { HeaderProvider } from "@/context/HeaderContext";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import useAppStateStore from "@/stores/useAppStateStore";
import useUserStore from "@/stores/useUserStore";
import ScrollBarStyles from "@/styles/ScrollBarStyles";
import { mixpanelTrack, trackPageView } from "@/utils/mixpanel";
import { resolvePageMeta } from "@/utils/mixpanelPageMap";
import {
  clearPendingReturnPath,
  setPendingReturnPath,
} from "@/utils/pendingReturnPath";
import {
  getBootstrappedFcmToken,
  getFcmDeviceType,
  saveLastFcmSyncState,
  shouldSyncFcmToken,
  subscribeToFcmToken,
} from "@/utils/fcm";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import AIChatFloatingButton from "@/components/common/AIChatFloatingButton";
import { getAppEnvironmentStatus } from "@/utils/getMobilePlatform";
import AppUpdateModal from "@/components/common/AppUpdateModal";
import FeatureTourSheet from "@/components/common/FeatureTourSheet";
import PortalAutoSyncSheet from "@/components/common/PortalAutoSyncSheet";
import PortalSyncConsentHost from "@/components/common/PortalSyncConsentSheet";
import LiveActivitySheet from "@/components/common/LiveActivitySheet";
import AppInstallBanner from "@/components/common/AppInstallBanner";
import SafeAreaDebugOverlay from "@/components/common/SafeAreaDebugOverlay";
import BottomScrollEdgeFade from "@/components/common/BottomScrollEdgeFade";
import RouteLoadingSpinner from "@/components/common/RouteLoadingSpinner";
import { showAlert } from "@/stores/useDialogStore";
import { safeLocalStorage } from "@/utils/safeStorage";


type MainTabPath = "/" | "/home" | "/save" | "/mypage" | "/bus";

export default function RootLayout() {
  const outlet = useOutlet();
  const navigate = useNavigate();
  const location = useLocation();

  useFeatureFlags();

  const { tokenInfo, userInfo, setUserInfo } = useUserStore();
  const { setIsAppUrl } = useAppStateStore();

  const [fcmToken, setFcmToken] = useState<string | null>(() =>
    getBootstrappedFcmToken(),
  );
  const deptRedirectAlertShownRef = useRef(false);

  useEffect(() => {
    setIsAppUrl(ROUTES.ROOT as MainTabPath);
  }, [setIsAppUrl]);

  useEffect(() => {
    if (!tokenInfo.accessToken) {
      return;
    }

    void (async () => {
      try {
        const { data } = await getMembers();
        setUserInfo(data);
      } catch (error) {
        console.error("회원 조회 실패", error);
      }
    })();
  }, [setUserInfo, tokenInfo.accessToken]);

  useEffect(() => {
    if (!tokenInfo.accessToken || userInfo.id === 0) {
      return;
    }

    // 온보딩이 완료되지 않은 회원(신규 가입자, 닉네임이 학번인 기존 회원 등)은
    // 6단계 온보딩 화면으로 강제 이동하여 학적 연동, 닉네임, 프로필 캐릭터를 설정하도록 한다.
    if (userInfo.needsOnboarding) {
      if (location.pathname !== ROUTES.ONBOARDING) {
        navigate(ROUTES.ONBOARDING, { replace: true });
      }
      return;
    }

    // 최초 로그인(학과 미등록) 사용자는 학과 등록과 이용약관(EULA) 동의를 마쳐야
    // 서비스를 이용할 수 있다. (App Store 가이드라인 1.2 UGC 대응)
    // 이미 학과가 등록된 기존 사용자에게는 동의 절차를 강제하지 않는다.
    if (userInfo.department == null || userInfo.department === "") {
      if (
        location.pathname !== ROUTES.MYPAGE.PROFILE &&
        !deptRedirectAlertShownRef.current
      ) {
        deptRedirectAlertShownRef.current = true;
        void (async () => {
          await showAlert(
            "학과 정보 등록과 이용약관 동의가 필요해요. 설정 화면으로 이동할게요.",
          );
          navigate(ROUTES.MYPAGE.PROFILE);
          deptRedirectAlertShownRef.current = false;
        })();
      }
      return;
    }

    if (location.pathname === ROUTES.LOGIN) {
      const redirect = new URLSearchParams(location.search).get("redirect");
      const safeRedirect =
        redirect &&
        redirect.startsWith("/") &&
        !redirect.startsWith("//") &&
        redirect !== ROUTES.LOGIN
          ? redirect
          : ROUTES.HOME;
      navigate(safeRedirect, { replace: true });
      return;
    }

    // 닉네임이 학번 그대로이고 실명이 없는 회원은 이름 설정 화면으로 한 번만 보낸다(FR-091).
    // 대상 판정은 서버가 내려 주는 needsRealName만 따른다 — 서버에서 끄면 여기도 꺼진다.
    if (userInfo.needsRealName && location.pathname !== ROUTES.MYPAGE.PROFILE) {
      const promptedKey = `intipRealNamePrompted:${userInfo.id}`;
      if (safeLocalStorage.getItem(promptedKey) !== "1") {
        safeLocalStorage.setItem(promptedKey, "1");
        setPendingReturnPath(`${location.pathname}${location.search}`);
        mixpanelTrack.realNamePromptShown("FORCED_REDIRECT");
        navigate(ROUTES.MYPAGE.PROFILE);
        return;
      }
    }

    // 프로필 설정으로 보내질 일이 없는 화면에 있으면 기억해 둔 복귀 경로는 더 쓸 일이 없다.
    // 남겨 두면 나중에 프로필을 저장할 때 엉뚱한 화면으로 간다(저장하지 않고 나간 경우 포함).
    if (location.pathname !== ROUTES.MYPAGE.PROFILE) {
      clearPendingReturnPath();
    }
  }, [location.pathname, location.search, navigate, tokenInfo.accessToken, userInfo]);

  useEffect(() => {
    const initialToken = getBootstrappedFcmToken();
    if (initialToken) {
      setFcmToken(initialToken);
    }

    return subscribeToFcmToken((token) => {
      setFcmToken((currentToken) => (currentToken === token ? currentToken : token));
    });
  }, []);

  useEffect(() => {
    if (!fcmToken) {
      return;
    }

    const hasPersistedAuth = Boolean(safeLocalStorage.getItem("tokenInfo"));
    const isAuthenticated = Boolean(tokenInfo.accessToken);

    if (!isAuthenticated && hasPersistedAuth) {
      return;
    }

    if (!shouldSyncFcmToken(fcmToken, isAuthenticated)) {
      return;
    }

    const deviceType = getFcmDeviceType();

    void (async () => {
      try {
        await postFcmToken(fcmToken, deviceType);

        const log = {
          status: "success",
          timestamp: new Date().toLocaleString(),
          token: fcmToken,
          deviceType,
          authState: isAuthenticated ? "authenticated" : "anonymous",
        };

        saveLastFcmSyncState({
          token: fcmToken,
          isAuthenticated,
          syncedAt: Date.now(),
        });
        safeLocalStorage.setItem("fcmSendLog", JSON.stringify(log));
        console.log("FCM 토큰 동기화 성공", log);
      } catch (error) {
        const log = {
          status: "fail",
          timestamp: new Date().toLocaleString(),
          token: fcmToken,
          deviceType,
          authState: isAuthenticated ? "authenticated" : "anonymous",
          error: error instanceof Error ? error.message : String(error),
        };

        safeLocalStorage.setItem("fcmSendLog", JSON.stringify(log));
        mixpanelTrack.nativeUtilFailed("FCM 토큰 동기화 실패", {
          bridgeAction: "postFcmToken",
          stage: "서버_동기화",
          errorMessage: error,
          extra: {
            기기_유형: deviceType,
            인증_상태: isAuthenticated ? "로그인" : "비로그인",
          },
        });
        console.error("FCM 토큰 동기화 실패", error);
      }
    })();
  }, [fcmToken, tokenInfo.accessToken]);

  useEffect(() => {
    const apiCount = async () => {
      const today = new Date().toISOString().split("T")[0];
      if (safeLocalStorage.getItem("user_count_date") !== today) {
        await postApiLogs("/api/members/no-dup");
        safeLocalStorage.setItem("user_count_date", today);
      }
    };

    void apiCount();
  }, []);

  // 온보딩 마지막 단계: 신규 가입 계정의 첫 홈 진입. 로그인 시 isNewMember로 남긴 표시가 있을 때만
  // 보낸다(기존 사용자에게 소급 발생하지 않도록). 약관·학과 설정을 마쳐야 홈에 머문다.
  useEffect(() => {
    if (location.pathname !== ROUTES.HOME || userInfo.id === 0) return;
    if (!userInfo.department) return;
    const key = `intipOnboardingPending:${userInfo.id}`;
    if (safeLocalStorage.getItem(key) !== "1") return;
    safeLocalStorage.removeItem(key);
    mixpanelTrack.onboardingFirstHomeViewed();
  }, [location.pathname, userInfo.id, userInfo.department]);

  const prevScreenRef = useRef<string | undefined>(undefined);

  // 전역 페이지 뷰 단일 추적 (관리자·제거 예정 경로는 제외)
  useEffect(() => {
    const meta = resolvePageMeta(location.pathname);
    if (meta.제외_여부) return;

    trackPageView(meta.화면_이름, {
      도메인: meta.도메인,
      경로_패턴: meta.경로_패턴,
      이전_화면: prevScreenRef.current,
    });
    prevScreenRef.current = meta.화면_이름;
  }, [location.pathname]);

  const appStatus = getAppEnvironmentStatus();
  const forceUpdateEnabled = import.meta.env.VITE_FORCE_UPDATE_ENABLED === "true";

  if (appStatus === "OLD_APP" && forceUpdateEnabled) {
    return <AppUpdateModal />;
  }

  const isHomeScreen =
    location.pathname === ROUTES.HOME ||
    location.pathname === ROUTES.MOBILE_HOME ||
    location.pathname === ROUTES.HOME_V2 ||
    location.pathname === ROUTES.ROOT;


  return (
    <HeaderProvider>
      <ScrollBarStyles />
      {/* 앱 미설치 iOS 사용자용 설치 유도 배너. 노출 조건은 컴포넌트 안에서
          판단하고, 해당 없으면 아무것도 렌더하지 않는다. */}
      <AppInstallBanner />
      <SafeAreaDebugOverlay />
      <ScreenContainer>
        <Suspense fallback={<RouteLoadingSpinner />}>
          {outlet}
        </Suspense>
        <AIChatFloatingButton isFloatingButtonVisible={isHomeScreen} />
        <BottomScrollEdgeFade />
      </ScreenContainer>
      {/* 딥링크로 특정 화면에 들어온 사람을 가로막지 않도록 홈에서만 띄운다. */}
      <FeatureTourSheet
        enabled={isHomeScreen && Boolean(tokenInfo.accessToken)}
      />
      {/* 앱 3.0.14+ 에서만, 최초 1회. 버전·확인 여부는 컴포넌트 안에서 판단하고
          여러 시트가 겹치지 않도록 프로모션 큐가 한 번에 하나만 띄운다. */}
      <LiveActivitySheet
        enabled={isHomeScreen && Boolean(tokenInfo.accessToken)}
      />
      <PortalAutoSyncSheet
        enabled={isHomeScreen && Boolean(tokenInfo.accessToken)}
      />
      {/* 포털 스크래핑 요청이 동의 없이 들어오면 어느 화면에서든 동의 시트를 띄운다. */}
      <PortalSyncConsentHost />
    </HeaderProvider>
  );
}

const ScreenContainer = styled.div`

  width: 100%;
  margin: 0 auto;
  min-height: 100vh;
  position: relative;
  background: var(--bg-subtle);

  box-shadow: 0 0 20px rgba(0, 0, 0, 0.05);

  @media ${DESKTOP_MEDIA} {
    max-width: none;
    box-shadow: none;
  }
`;


