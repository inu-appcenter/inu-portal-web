import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import styled from "styled-components";
import useUserStore from "@/stores/useUserStore";
import {
  isMobileAppEnvironment,
  fetchAcademicInfoFromApp,
} from "@/apis/mobileAgentBridge";
import { syncOfficialAcademic, getMembers } from "@/apis/members";
import { findDepartmentCodeByName } from "@/utils/departmentOptions";
import { mixpanelTrack } from "@/utils/mixpanel";
import { showAlert } from "@/stores/useDialogStore";
import FreshmanConvertModal from "@/components/mobile/login/FreshmanConvertModal";

export default function AcademicSyncBanner() {
  const { userInfo, setUserInfo } = useUserStore();
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);

  const location = useLocation();

  const isFreshman = userInfo.memberType === "FRESHMAN";
  const isUnverifiedStudent =
    userInfo.memberType === "STUDENT" && !userInfo.isAcademicVerified;

  // 온보딩 중이거나 로그인 화면이거나 대상 회원이 아니거나 닫았으면 숨김
  if (
    dismissed ||
    userInfo.id === 0 ||
    userInfo.needsOnboarding ||
    location.pathname === ROUTES.ONBOARDING ||
    location.pathname === ROUTES.LOGIN ||
    (!isFreshman && !isUnverifiedStudent)
  ) {
    return null;
  }

  if (isFreshman) {
    return (
      <>
        <BannerContainer>
          <BannerContent>
            <BannerTitle>정식 학번이 발급됐나요?</BannerTitle>
            <BannerDesc>
              포털 계정으로 전환하면 지금 데이터 그대로 계속 이용할 수 있어요.
            </BannerDesc>
          </BannerContent>
          <ActionGroup>
            <SyncButton
              type="button"
              onClick={() => setConvertModalOpen(true)}
            >
              전환하기
            </SyncButton>
            <DismissButton
              type="button"
              onClick={() => {
                mixpanelTrack.academicSyncBannerDismissed({
                  memberType: userInfo.memberType || "FRESHMAN",
                });
                setDismissed(true);
              }}
              aria-label="닫기"
            >
              ✕
            </DismissButton>
          </ActionGroup>
        </BannerContainer>
        <FreshmanConvertModal
          isOpen={convertModalOpen}
          onClose={() => setConvertModalOpen(false)}
        />
      </>
    );
  }

  const handleSync = async () => {
    if (loading) return;

    const startedAt = Date.now();
    const isAppEnv = isMobileAppEnvironment();
    mixpanelTrack.academicSyncStarted({
      entryPoint: "home_banner",
      isAppEnv,
    });

    if (!isAppEnv) {
      mixpanelTrack.academicSyncFailed({
        entryPoint: "home_banner",
        stage: "env_check",
        errorCode: "WEB_NOT_SUPPORTED",
        durationMs: Date.now() - startedAt,
      });
      void showAlert(
        "공식 학적 인증은 인팁 모바일 앱 환경에서만 가능해요. 인팁 앱에서 접속해 주세요.",
      );
      return;
    }

    try {
      setLoading(true);
      const res = await fetchAcademicInfoFromApp();
      if (!res.success || !res.data) {
        mixpanelTrack.academicSyncFailed({
          entryPoint: "home_banner",
          stage: "app_bridge",
          errorCode: res.errorCode || "BRIDGE_FAILED",
          errorMessage: res.errorMessage,
          durationMs: Date.now() - startedAt,
        });
        void showAlert(
          res.errorMessage ||
            "학적 정보를 가져오지 못했어요. 포털 로그인 상태를 확인해 주세요.",
        );
        return;
      }

      const scrapedName = res.data.koreanName || "";
      const scrapedDept = res.data.departmentName || "";
      const deptCode = findDepartmentCodeByName(scrapedDept);

      if (!scrapedName) {
        mixpanelTrack.academicSyncFailed({
          entryPoint: "home_banner",
          stage: "parse",
          errorCode: "EMPTY_NAME",
          durationMs: Date.now() - startedAt,
        });
        void showAlert("학적 정보에서 성명을 찾을 수 없어요.");
        return;
      }

      await syncOfficialAcademic({
        realName: scrapedName,
        departmentCode: deptCode || undefined,
      });

      const memberRes = await getMembers();
      setUserInfo(memberRes.data);
      mixpanelTrack.academicSyncSucceeded({
        entryPoint: "home_banner",
        hasDepartmentCode: Boolean(deptCode),
        durationMs: Date.now() - startedAt,
      });
      void showAlert("공식 학적 인증이 완료되었어요!");
    } catch (e: unknown) {
      const errObj =
        typeof e === "object" && e !== null
          ? (e as {
              response?: { status?: number; data?: { code?: string; message?: string; msg?: string } };
              code?: string;
              message?: string;
            })
          : {};
      const httpStatus = errObj.response?.status;
      const msg =
        errObj.response?.data?.message ||
        errObj.response?.data?.msg ||
        errObj.message ||
        "학적 동기화 중 오류가 발생했어요. 잠시 후 다시 시도해주세요.";
      mixpanelTrack.academicSyncFailed({
        entryPoint: "home_banner",
        stage: "server_api",
        errorCode:
          errObj.response?.data?.code ||
          errObj.code ||
          (httpStatus ? `HTTP_${httpStatus}` : "SERVER_API_ERROR"),
        httpStatus,
        errorMessage: msg,
        durationMs: Date.now() - startedAt,
      });
      void showAlert(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <BannerContainer>
      <BannerContent>
        <BannerTitle>공식 학적 미인증 상태예요</BannerTitle>
        <BannerDesc>
          포털 시스템과 동기화하여 학과 커뮤니티와 시간표 기능을 온전히 이용해보세요.
        </BannerDesc>
      </BannerContent>
      <ActionGroup>
        <SyncButton type="button" onClick={handleSync} disabled={loading}>
          {loading ? "인증 중..." : "인증하기"}
        </SyncButton>
        <DismissButton
          type="button"
          onClick={() => {
            mixpanelTrack.academicSyncBannerDismissed({
              memberType: userInfo.memberType || "STUDENT",
            });
            setDismissed(true);
          }}
          aria-label="닫기"
        >
          ✕
        </DismissButton>
      </ActionGroup>
    </BannerContainer>
  );
}

const BannerContainer = styled.div`
  width: 100%;
  background-color: var(--brand-subtle, #e8f3ff);
  border: 1px solid rgba(49, 130, 246, 0.18);
  border-radius: 18px;
  padding: 14px 16px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  animation: fadeIn 0.2s ease-out;

  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const BannerContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const BannerTitle = styled.span`
  font-size: 13px;
  font-weight: 700;
  color: var(--brand-primary, #3182f6);
  letter-spacing: -0.2px;
`;

const BannerDesc = styled.span`
  font-size: 12px;
  line-height: 1.4;
  color: var(--text-secondary, #4e5968);
`;

const ActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

const SyncButton = styled.button`
  border: none;
  border-radius: 8px;
  background-color: var(--brand-primary, #3182f6);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  padding: 6px 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.1s ease;

  &:active {
    transform: scale(0.96);
  }

  &:disabled {
    background-color: var(--bg-disabled, #e5e8eb);
    color: var(--text-disabled, #8b95a1);
    cursor: not-allowed;
  }
`;

const DismissButton = styled.button`
  background: none;
  border: none;
  font-size: 14px;
  color: var(--text-caption, #8b95a1);
  cursor: pointer;
  padding: 4px;
`;
