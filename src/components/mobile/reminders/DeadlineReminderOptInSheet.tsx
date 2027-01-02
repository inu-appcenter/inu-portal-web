import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  getDeadlineReminderSettingsFromApp,
  openExactAlarmSettingsInApp,
  saveDeadlineReminderSettingsInApp,
} from "@/apis/mobileAgentBridge";
import BottomSheet from "@/components/common/BottomSheet";
import CapsuleButton from "@/components/common/CapsuleButton";
import { showToast } from "@/utils/toast";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";

export interface DeadlineReminderOptInSheetProps {
  isOpen: boolean;
  exactAlarmAllowed?: boolean;
  onClose: () => void;
  onResolved?: (accepted: boolean) => void;
}

type SheetStep = "consent" | "exactAlarm";

export default function DeadlineReminderOptInSheet({
  isOpen,
  exactAlarmAllowed,
  onClose,
  onResolved,
}: DeadlineReminderOptInSheetProps) {
  const [step, setStep] = useState<SheetStep>("consent");
  const [isSaving, setIsSaving] = useState(false);
  const autoEnablingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setStep("consent");
      setIsSaving(false);
      autoEnablingRef.current = false;
    }
  }, [isOpen]);

  const tryEnableAfterPermission = useCallback(async () => {
    if (autoEnablingRef.current) return;
    autoEnablingRef.current = true;
    try {
      const check = await getDeadlineReminderSettingsFromApp();
      if (!check.success || check.data?.exactAlarmAllowed !== true) {
        return;
      }
      const saved = await saveDeadlineReminderSettingsInApp({
        enabled: true,
        optInStatus: "accepted",
      });
      if (saved.success) {
        showToast("마감 알림을 켰어요.");
        onResolved?.(true);
        onClose();
      }
    } finally {
      autoEnablingRef.current = false;
    }
  }, [onClose, onResolved]);

  // 2단계(권한 안내)에서 OS 설정 화면으로 이동했다가 돌아왔을 때 권한이 허용돼 있으면 자동 활성화한다.
  useEffect(() => {
    if (!isOpen || step !== "exactAlarm") return;
    const handleReturn = () => {
      if (document.visibilityState === "visible") {
        void tryEnableAfterPermission();
      }
    };
    document.addEventListener("visibilitychange", handleReturn);
    window.addEventListener("focus", handleReturn);
    return () => {
      document.removeEventListener("visibilitychange", handleReturn);
      window.removeEventListener("focus", handleReturn);
    };
  }, [isOpen, step, tryEnableAfterPermission]);

  const handleDismiss = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveDeadlineReminderSettingsInApp({
        enabled: false,
        optInStatus: "dismissed",
      });
      mixpanelTrack.smartWatchEvent("마감 리마인더 옵트인 거절", { 단계: step });
      showToast("언제든 알림 설정에서 켤 수 있어요.");
      onResolved?.(false);
      onClose();
    } catch (err) {
      mixpanelTrack.smartWatchBridgeFailed("마감 리마인더 거절 저장 실패", {
        bridgeAction: "saveDeadlineReminderSettings",
        stage: "브릿지_호출",
        errorMessage: err,
        isBridgeAvailable: true,
      });
      showToast("설정을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAccept = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (exactAlarmAllowed === false) {
        const latest = await getDeadlineReminderSettingsFromApp().catch(() => null);
        if (!latest?.success || latest.data?.exactAlarmAllowed !== true) {
          mixpanelTrack.smartWatchEvent("정확한 알람 권한 안내 진입", {});
          setStep("exactAlarm");
          return;
        }
      }
      const res = await saveDeadlineReminderSettingsInApp({
        enabled: true,
        optInStatus: "accepted",
      });
      if (!res.success) {
        if (res.errorMessage?.includes("EXACT_ALARM_PERMISSION_REQUIRED")) {
          mixpanelTrack.smartWatchEvent("정확한 알람 권한 안내 진입", {
            사유: "권한_필수_오류",
          });
          setStep("exactAlarm");
          return;
        }
        mixpanelTrack.smartWatchBridgeFailed("마감 리마인더 동의 저장 실패", {
          bridgeAction: "saveDeadlineReminderSettings",
          stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
          isBridgeAvailable: true,
        });
        showToast("설정을 저장하지 못했어요. 다시 시도해 주세요.");
        return;
      }
      mixpanelTrack.smartWatchEvent("마감 리마인더 옵트인 동의", {});
      showToast("마감 알림을 켰어요.");
      onResolved?.(true);
      onClose();
    } catch (err) {
      mixpanelTrack.smartWatchBridgeFailed("마감 리마인더 동의 저장 예외", {
        bridgeAction: "saveDeadlineReminderSettings",
        stage: "알_수_없음",
        errorMessage: err,
        isBridgeAvailable: true,
      });
      showToast("설정을 저장하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenExactAlarm = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const latest = await getDeadlineReminderSettingsFromApp().catch(() => null);
      if (latest?.success && latest.data?.exactAlarmAllowed === true) {
        const saved = await saveDeadlineReminderSettingsInApp({
          enabled: true,
          optInStatus: "accepted",
        });
        if (saved.success) {
          mixpanelTrack.smartWatchEvent("마감 리마인더 옵트인 동의", {
            출처: "권한_이미_허용",
          });
          showToast("마감 알림을 켰어요.");
          onResolved?.(true);
          onClose();
          return;
        }
      }
      mixpanelTrack.smartWatchEvent("정확한 알람 설정 화면 이동", {});
      await openExactAlarmSettingsInApp();
    } catch (err) {
      mixpanelTrack.smartWatchBridgeFailed("정확한 알람 설정 열기 실패", {
        bridgeAction: "openExactAlarmSettings",
        stage: "브릿지_호출",
        errorMessage: err,
        isBridgeAvailable: true,
      });
      showToast("알람 권한 설정을 열지 못했어요.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (open || isSaving) return;
    void handleDismiss();
  };

  return (
    <BottomSheet
      open={isOpen}
      onOpenChange={handleOpenChange}
      handle="compact"
      dismissible={!isSaving}
    >
      <SheetBody>
        {step === "consent" ? (
          <>
            <Title>과제·강의 마감 알림을 받아볼까요?</Title>
            <Description>
              이러닝 과제·퀴즈·동영상 학습과 도서관 스터디룸 예약 마감 전에 미리
              알려드려요. 같은 시간 마감은 하나로 묶어서 보내고, 알림 설정에서
              언제든 끌 수 있어요.
            </Description>
            <ButtonGroup>
              <CapsuleButton
                type="button"
                variant="primary"
                fullWidth
                loading={isSaving}
                disabled={isSaving}
                onClick={() => void handleAccept()}
              >
                마감 알림 받기
              </CapsuleButton>
              <CapsuleButton
                type="button"
                variant="secondary"
                fullWidth
                disabled={isSaving}
                onClick={() => void handleDismiss()}
              >
                나중에 할게요
              </CapsuleButton>
            </ButtonGroup>
          </>
        ) : (
          <>
            <Title>정확한 알람 권한이 필요해요</Title>
            <Description>
              마감 시간에 맞춰 알림을 보내려면 기기 설정에서 &apos;알람 및
              리마인더&apos; 권한을 허용해야 해요. 허용하고 돌아오면 자동으로
              켜드릴게요.
            </Description>
            <ButtonGroup>
              <CapsuleButton
                type="button"
                variant="primary"
                fullWidth
                loading={isSaving}
                disabled={isSaving}
                onClick={() => void handleOpenExactAlarm()}
              >
                알람 권한 설정하기
              </CapsuleButton>
              <CapsuleButton
                type="button"
                variant="secondary"
                fullWidth
                disabled={isSaving}
                onClick={() => void handleDismiss()}
              >
                나중에 할게요
              </CapsuleButton>
            </ButtonGroup>
          </>
        )}
      </SheetBody>
    </BottomSheet>
  );
}

const SheetBody = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 8px 0 4px;
  box-sizing: border-box;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--text-primary);
  letter-spacing: -0.01em;
  word-break: keep-all;
`;

const Description = styled.p`
  margin: 8px 0 24px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-tertiary);
  word-break: keep-all;
`;

const ButtonGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
`;
