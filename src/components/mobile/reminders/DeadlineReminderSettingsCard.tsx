import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  adaptDeadlineReminderStatus,
  getDeadlineReminderSettingsFromApp,
  isMobileAppEnvironment,
  openExactAlarmSettingsInApp,
  refreshDeadlineRemindersInApp,
  saveDeadlineReminderSettingsInApp,
  type DeadlineReminderSettings,
  type DeadlineReminderStatus,
  type LmsReminderKind,
} from "@/apis/mobileAgentBridge";
import Box from "@/components/common/Box";
import CapsuleButton from "@/components/common/CapsuleButton";
import Divider from "@/components/common/Divider";
import Modal from "@/components/common/Modal";
import Skeleton from "@/components/common/Skeleton";
import Switch from "@/components/common/Switch";
import { showToast } from "@/utils/toast";
import { classifyBridgeFailureStage, mixpanelTrack } from "@/utils/mixpanel";

const LMS_KIND_OPTIONS: ReadonlyArray<{ kind: LmsReminderKind; label: string }> = [
  { kind: "ASSIGNMENT", label: "과제" },
  { kind: "QUIZ", label: "퀴즈" },
  { kind: "VOD", label: "동영상 학습" },
];

const LMS_OFFSET_PRESETS: ReadonlyArray<{ minutes: number; label: string }> = [
  { minutes: 24 * 60, label: "1일 전" },
  { minutes: 6 * 60, label: "6시간 전" },
  { minutes: 3 * 60, label: "3시간 전" },
  { minutes: 60, label: "1시간 전" },
];
const LMS_PRESET_SET = new Set(LMS_OFFSET_PRESETS.map((o) => o.minutes));
const MAX_LMS_OFFSETS = 4;
const MIN_LMS_OFFSET_MIN = 5;
const MAX_LMS_OFFSET_MIN = 7 * 24 * 60;

const ROOM_LEAD_PRESETS: ReadonlyArray<{ minutes: number; label: string }> = [
  { minutes: 5, label: "5분 전" },
  { minutes: 10, label: "10분 전" },
  { minutes: 30, label: "30분 전" },
];
const ROOM_PRESET_SET = new Set(ROOM_LEAD_PRESETS.map((o) => o.minutes));
const MIN_ROOM_LEAD_MIN = 1;
const MAX_ROOM_LEAD_MIN = 180;

type OffsetUnit = "minute" | "hour" | "day";

function formatOffsetLabel(minutes: number): string {
  if (minutes % (24 * 60) === 0) return `${minutes / (24 * 60)}일 전`;
  if (minutes % 60 === 0) return `${minutes / 60}시간 전`;
  if (minutes > 60) return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분 전`;
  return `${minutes}분 전`;
}

function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "방금 전";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  return `${Math.floor(diffHour / 24)}일 전`;
}

export default function DeadlineReminderSettingsCard() {
  const isAppEnv = isMobileAppEnvironment();
  const [status, setStatus] = useState<DeadlineReminderStatus | null>(null);
  const [isLoading, setIsLoading] = useState(isAppEnv);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const pendingEnableRef = useRef(false);

  // 이러닝 커스텀 시점 입력
  const [showLmsCustom, setShowLmsCustom] = useState(false);
  const [lmsCustomValue, setLmsCustomValue] = useState("");
  const [lmsCustomUnit, setLmsCustomUnit] = useState<OffsetUnit>("hour");
  const [lmsCustomError, setLmsCustomError] = useState<string | null>(null);

  // 스터디룸 커스텀 시점 입력
  const [showRoomCustom, setShowRoomCustom] = useState(false);
  const [roomCustomValue, setRoomCustomValue] = useState("");
  const [roomCustomError, setRoomCustomError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    if (!isMobileAppEnvironment()) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await getDeadlineReminderSettingsFromApp();
      if (res.success && res.data) {
        const adapted = adaptDeadlineReminderStatus(res.data);
        if (pendingEnableRef.current && adapted.exactAlarmAllowed === true) {
          pendingEnableRef.current = false;
          const saved = await saveDeadlineReminderSettingsInApp({
            enabled: true,
            optInStatus: "accepted",
            ...(adapted.lmsEnabled || adapted.libraryRoomEnabled
              ? {}
              : { lmsEnabled: true, libraryRoomEnabled: true }),
          });
          if (saved.success && saved.data) {
            setStatus(
              adaptDeadlineReminderStatus({
                ...saved.data,
                exactAlarmAllowed: true,
                scheduledCount: adapted.scheduledCount,
                lastRefreshedAt: adapted.lastRefreshedAt,
              }),
            );
            showToast("마감 알림을 켰어요.");
            return;
          }
        }
        setStatus(adapted);
      } else {
        setStatus(null);
      }
    } catch {
      setStatus(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  // OS 알람 권한 설정 화면에서 돌아왔을 때 권한 상태를 즉시 다시 반영하고 대기 중인 활성화를 마저 수행한다.
  useEffect(() => {
    if (!isAppEnv) return;
    const refreshOnReturn = () => {
      if (document.visibilityState === "visible") {
        void loadSettings();
      }
    };
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("focus", refreshOnReturn);
    return () => {
      document.removeEventListener("visibilitychange", refreshOnReturn);
      window.removeEventListener("focus", refreshOnReturn);
    };
  }, [isAppEnv, loadSettings]);

  if (!isAppEnv) return null;

  if (isLoading) {
    return (
      <CardSection aria-label="자동 마감 알림 설정">
        <Skeleton variant="card" width="100%" height={76} />
      </CardSection>
    );
  }

  // 구버전 앱 등 브릿지 응답이 없는 경우 조용히 숨긴다.
  if (!status) return null;

  const updateSettings = async (
    patch: Partial<DeadlineReminderSettings>,
    opts?: { toastOnSuccess?: string; exactAlarmAllowed?: boolean },
  ) => {
    if (isSaving) return;
    const prev = status;
    setStatus({
      ...prev,
      ...patch,
      ...(opts?.exactAlarmAllowed !== undefined
        ? { exactAlarmAllowed: opts.exactAlarmAllowed }
        : {}),
    });
    setIsSaving(true);
    try {
      const res = await saveDeadlineReminderSettingsInApp(patch);
      if (res.success && res.data) {
        setStatus(
          adaptDeadlineReminderStatus({
            ...res.data,
            exactAlarmAllowed: opts?.exactAlarmAllowed ?? prev.exactAlarmAllowed,
            scheduledCount: prev.scheduledCount,
            lastRefreshedAt: prev.lastRefreshedAt,
          }),
        );
        mixpanelTrack.smartWatchEvent("마감 리마인더 설정 저장 성공", {
          변경_항목: Object.keys(patch).join(","),
        });
        if (opts?.toastOnSuccess) showToast(opts.toastOnSuccess);
      } else {
        setStatus(prev);
        mixpanelTrack.smartWatchBridgeFailed("마감 리마인더 설정 저장 실패", {
          bridgeAction: "saveDeadlineReminderSettings",
          stage: classifyBridgeFailureStage(res.errorCode, res.errorMessage),
          errorCode: res.errorCode,
          errorMessage: res.errorMessage,
          isBridgeAvailable: true,
        });
        if (res.errorMessage?.includes("EXACT_ALARM_PERMISSION_REQUIRED")) {
          setIsPermissionModalOpen(true);
          return;
        }
        showToast("설정을 저장하지 못했어요. 다시 시도해 주세요.");
      }
    } catch (err) {
      setStatus(prev);
      mixpanelTrack.smartWatchBridgeFailed("마감 리마인더 설정 저장 예외", {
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

  const handleToggleMaster = async () => {
    const nextEnabled = !status.enabled;
    const patch: Partial<DeadlineReminderSettings> = {
      enabled: nextEnabled,
      optInStatus: nextEnabled ? "accepted" : "dismissed",
    };
    if (nextEnabled && !status.lmsEnabled && !status.libraryRoomEnabled) {
      patch.lmsEnabled = true;
      patch.libraryRoomEnabled = true;
    }
    if (nextEnabled && status.exactAlarmAllowed === false) {
      // Android WebView에서 OS 설정 복귀 시 visibilitychange/focus가 누락될 수 있으므로 모달 전에 최신 권한을 다시 확인한다.
      try {
        const latest = await getDeadlineReminderSettingsFromApp();
        if (latest.success && latest.data?.exactAlarmAllowed === true) {
          void updateSettings(patch, {
            exactAlarmAllowed: true,
            toastOnSuccess: "마감 알림을 켰어요.",
          });
          return;
        }
      } catch {
        // 재조회 실패 시 기존 흐름대로 권한 안내 모달 표시
      }
      setIsPermissionModalOpen(true);
      return;
    }
    void updateSettings(patch);
  };

  const handleToggleLmsEnabled = () => {
    const nextLms = !status.lmsEnabled;
    if (!nextLms && !status.libraryRoomEnabled) {
      void updateSettings(
        { enabled: false, lmsEnabled: false },
        { toastOnSuccess: "모든 마감 알림을 껐어요." },
      );
      return;
    }
    void updateSettings({ lmsEnabled: nextLms });
  };

  const handleToggleRoomEnabled = () => {
    const nextRoom = !status.libraryRoomEnabled;
    if (!nextRoom && !status.lmsEnabled) {
      void updateSettings(
        { enabled: false, libraryRoomEnabled: false },
        { toastOnSuccess: "모든 마감 알림을 껐어요." },
      );
      return;
    }
    void updateSettings({ libraryRoomEnabled: nextRoom });
  };

  const handleToggleKind = (kind: LmsReminderKind) => {
    const current = status.lmsEnabledKinds;
    const exists = current.includes(kind);
    if (exists) {
      if (current.length <= 1) {
        showToast("알림 대상은 최소 1개 이상 선택해 주세요.");
        return;
      }
      void updateSettings({
        lmsEnabledKinds: current.filter((k) => k !== kind),
      });
    } else {
      void updateSettings({ lmsEnabledKinds: [...current, kind] });
    }
  };

  const handleToggleLmsOffset = (minutes: number) => {
    const current = status.lmsOffsetsMinutes;
    const exists = current.includes(minutes);
    if (exists) {
      if (current.length <= 1) {
        showToast("알림 시점은 최소 1개 이상 선택해 주세요.");
        return;
      }
      void updateSettings({
        lmsOffsetsMinutes: current.filter((n) => n !== minutes),
      });
    } else {
      if (current.length >= MAX_LMS_OFFSETS) {
        showToast(`최대 ${MAX_LMS_OFFSETS}개까지 설정할 수 있어요.`);
        return;
      }
      const next = [...current, minutes].sort((a, b) => b - a);
      void updateSettings({ lmsOffsetsMinutes: next });
    }
  };

  const handleAddLmsCustom = () => {
    const rawNum = Number(lmsCustomValue.trim());
    if (!Number.isInteger(rawNum) || rawNum <= 0) {
      setLmsCustomError("1 이상의 정수를 입력해 주세요.");
      return;
    }
    const multiplier =
      lmsCustomUnit === "day" ? 24 * 60 : lmsCustomUnit === "hour" ? 60 : 1;
    const totalMinutes = rawNum * multiplier;
    if (totalMinutes < MIN_LMS_OFFSET_MIN || totalMinutes > MAX_LMS_OFFSET_MIN) {
      setLmsCustomError("5분부터 7일 사이로 입력해 주세요.");
      return;
    }
    if (status.lmsOffsetsMinutes.includes(totalMinutes)) {
      setLmsCustomError("이미 추가된 알림 시점이에요.");
      return;
    }
    if (status.lmsOffsetsMinutes.length >= MAX_LMS_OFFSETS) {
      setLmsCustomError(`최대 ${MAX_LMS_OFFSETS}개까지 설정할 수 있어요.`);
      return;
    }
    const next = [...status.lmsOffsetsMinutes, totalMinutes].sort((a, b) => b - a);
    setLmsCustomError(null);
    setLmsCustomValue("");
    setShowLmsCustom(false);
    void updateSettings({ lmsOffsetsMinutes: next });
  };

  const handleSelectRoomLead = (minutes: number) => {
    setShowRoomCustom(false);
    setRoomCustomError(null);
    void updateSettings({ libraryRoomLeadMinutes: minutes });
  };

  const handleApplyRoomCustom = () => {
    const rawNum = Number(roomCustomValue.trim());
    if (!Number.isInteger(rawNum) || rawNum < MIN_ROOM_LEAD_MIN || rawNum > MAX_ROOM_LEAD_MIN) {
      setRoomCustomError("1분부터 180분 사이로 입력해 주세요.");
      return;
    }
    setRoomCustomError(null);
    setRoomCustomValue("");
    setShowRoomCustom(false);
    void updateSettings({ libraryRoomLeadMinutes: rawNum });
  };

  const handleOpenExactAlarm = async (enableOnReturn: boolean) => {
    try {
      const latest = await getDeadlineReminderSettingsFromApp();
      if (latest.success && latest.data?.exactAlarmAllowed === true) {
        setIsPermissionModalOpen(false);
        const adapted = adaptDeadlineReminderStatus(latest.data);
        if (enableOnReturn) {
          void updateSettings(
            {
              enabled: true,
              optInStatus: "accepted",
              ...(adapted.lmsEnabled || adapted.libraryRoomEnabled
                ? {}
                : { lmsEnabled: true, libraryRoomEnabled: true }),
            },
            { exactAlarmAllowed: true, toastOnSuccess: "마감 알림을 켰어요." },
          );
        } else {
          setStatus(adapted);
          showToast("정확한 알람 권한이 이미 허용돼 있어요.");
        }
        return;
      }
    } catch {
      // 재조회 실패 시 기존처럼 설정 화면 열기 진행
    }
    if (enableOnReturn) {
      pendingEnableRef.current = true;
    }
    setIsPermissionModalOpen(false);
    try {
      await openExactAlarmSettingsInApp();
    } catch {
      pendingEnableRef.current = false;
      showToast("알람 권한 설정을 열지 못했어요.");
    }
  };

  const handleSyncNow = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await refreshDeadlineRemindersInApp(true);
      if (res.success) {
        await loadSettings();
        showToast("마감 일정을 다시 불러왔어요.");
      } else {
        showToast("일정을 불러오지 못했어요. 다시 시도해 주세요.");
      }
    } catch {
      showToast("일정을 불러오지 못했어요. 다시 시도해 주세요.");
    } finally {
      setIsSyncing(false);
    }
  };

  const customLmsOffsets = status.lmsOffsetsMinutes.filter((m) => !LMS_PRESET_SET.has(m));
  const isRoomCustomActive = !ROOM_PRESET_SET.has(status.libraryRoomLeadMinutes);

  return (
    <CardSection aria-label="자동 마감 알림 설정">
      <Box style={{ padding: 0, overflow: "hidden" }}>
        <MainRow
          onClick={handleToggleMaster}
          style={{
            opacity: isSaving ? 0.65 : 1,
            pointerEvents: isSaving ? "none" : "auto",
          }}
        >
          <RowText>
            <RowTitle>이러닝·스터디룸 자동 마감 알림</RowTitle>
            <RowDescription>
              마감 전과 스터디룸 예약 시작 전에 미리 알려드려요.
            </RowDescription>
          </RowText>
          <SwitchWrap onClick={(e) => e.stopPropagation()}>
            <Switch
              checked={status.enabled}
              onCheckedChange={handleToggleMaster}
            />
          </SwitchWrap>
        </MainRow>

        {status.enabled && (
          <>
            {/* 이러닝 섹션 */}
            <Divider margin="0" />
            <SubToggleRow
              onClick={handleToggleLmsEnabled}
              style={{
                opacity: isSaving ? 0.65 : 1,
                pointerEvents: isSaving ? "none" : "auto",
              }}
            >
              <RowText>
                <SubRowTitle>이러닝 마감 알림</SubRowTitle>
                <RowDescription>
                  과제·퀴즈·동영상 학습 마감 전에 알려드려요.
                </RowDescription>
              </RowText>
              <SwitchWrap onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={status.lmsEnabled}
                  onCheckedChange={handleToggleLmsEnabled}
                />
              </SwitchWrap>
            </SubToggleRow>

            {status.lmsEnabled && (
              <SubDetailBlock>
                <FieldGroup>
                  <SubLabel>알림 대상</SubLabel>
                  <ChipRow role="group" aria-label="이러닝 알림 대상 선택">
                    {LMS_KIND_OPTIONS.map((opt) => {
                      const active = status.lmsEnabledKinds.includes(opt.kind);
                      return (
                        <OptionChip
                          key={opt.kind}
                          type="button"
                          $active={active}
                          disabled={isSaving}
                          onClick={() => handleToggleKind(opt.kind)}
                        >
                          {opt.label}
                        </OptionChip>
                      );
                    })}
                  </ChipRow>
                </FieldGroup>

                <FieldGroup>
                  <LabelRow>
                    <SubLabel>알림 시점</SubLabel>
                    <CountCaption>
                      {status.lmsOffsetsMinutes.length}/{MAX_LMS_OFFSETS}개 선택
                    </CountCaption>
                  </LabelRow>
                  <ChipRow role="group" aria-label="이러닝 알림 시점 선택">
                    {LMS_OFFSET_PRESETS.map((opt) => {
                      const active = status.lmsOffsetsMinutes.includes(opt.minutes);
                      return (
                        <OptionChip
                          key={opt.minutes}
                          type="button"
                          $active={active}
                          disabled={isSaving}
                          onClick={() => handleToggleLmsOffset(opt.minutes)}
                        >
                          {opt.label}
                        </OptionChip>
                      );
                    })}
                    {customLmsOffsets.map((minutes) => (
                      <OptionChip
                        key={minutes}
                        type="button"
                        $active={true}
                        disabled={isSaving}
                        onClick={() => handleToggleLmsOffset(minutes)}
                        aria-label={`${formatOffsetLabel(minutes)} 제거`}
                      >
                        {formatOffsetLabel(minutes)} ×
                      </OptionChip>
                    ))}
                    {status.lmsOffsetsMinutes.length < MAX_LMS_OFFSETS && (
                      <AddChip
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          setShowLmsCustom((prev) => !prev);
                          setLmsCustomError(null);
                        }}
                      >
                        + 직접 추가
                      </AddChip>
                    )}
                  </ChipRow>

                  {showLmsCustom && (
                    <InlineForm>
                      <InlineRow>
                        <NumberInput
                          type="number"
                          inputMode="numeric"
                          min={1}
                          placeholder="예: 2"
                          value={lmsCustomValue}
                          onChange={(e) => {
                            setLmsCustomValue(e.target.value);
                            setLmsCustomError(null);
                          }}
                          aria-label="이러닝 커스텀 알림 숫자"
                        />
                        <UnitSelect
                          value={lmsCustomUnit}
                          onChange={(e) => {
                            setLmsCustomUnit(e.target.value as OffsetUnit);
                            setLmsCustomError(null);
                          }}
                          aria-label="이러닝 커스텀 알림 단위"
                        >
                          <option value="minute">분 전</option>
                          <option value="hour">시간 전</option>
                          <option value="day">일 전</option>
                        </UnitSelect>
                        <InlineActionBtn
                          type="button"
                          $primary
                          onClick={handleAddLmsCustom}
                        >
                          추가
                        </InlineActionBtn>
                        <InlineActionBtn
                          type="button"
                          onClick={() => {
                            setShowLmsCustom(false);
                            setLmsCustomError(null);
                          }}
                        >
                          취소
                        </InlineActionBtn>
                      </InlineRow>
                      {lmsCustomError && <ErrorText>{lmsCustomError}</ErrorText>}
                    </InlineForm>
                  )}
                </FieldGroup>
              </SubDetailBlock>
            )}

            {/* 스터디룸 섹션 */}
            <Divider margin="0" />
            <SubToggleRow
              onClick={handleToggleRoomEnabled}
              style={{
                opacity: isSaving ? 0.65 : 1,
                pointerEvents: isSaving ? "none" : "auto",
              }}
            >
              <RowText>
                <SubRowTitle>스터디룸 예약 알림</SubRowTitle>
                <RowDescription>
                  예약한 스터디룸 입실 시간 전에 알려드려요.
                </RowDescription>
              </RowText>
              <SwitchWrap onClick={(e) => e.stopPropagation()}>
                <Switch
                  checked={status.libraryRoomEnabled}
                  onCheckedChange={handleToggleRoomEnabled}
                />
              </SwitchWrap>
            </SubToggleRow>

            {status.libraryRoomEnabled && (
              <SubDetailBlock>
                <FieldGroup>
                  <SubLabel>알림 시점</SubLabel>
                  <ChipRow role="group" aria-label="스터디룸 알림 시점 선택">
                    {ROOM_LEAD_PRESETS.map((opt) => {
                      const active = status.libraryRoomLeadMinutes === opt.minutes;
                      return (
                        <OptionChip
                          key={opt.minutes}
                          type="button"
                          $active={active}
                          disabled={isSaving}
                          onClick={() => handleSelectRoomLead(opt.minutes)}
                        >
                          {opt.label}
                        </OptionChip>
                      );
                    })}
                    {isRoomCustomActive && (
                      <OptionChip
                        type="button"
                        $active={true}
                        disabled={isSaving}
                        onClick={() => {
                          setRoomCustomValue(String(status.libraryRoomLeadMinutes));
                          setShowRoomCustom(true);
                          setRoomCustomError(null);
                        }}
                      >
                        {formatOffsetLabel(status.libraryRoomLeadMinutes)}
                      </OptionChip>
                    )}
                    <AddChip
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        setShowRoomCustom((prev) => !prev);
                        setRoomCustomError(null);
                      }}
                    >
                      직접 입력
                    </AddChip>
                  </ChipRow>

                  {showRoomCustom && (
                    <InlineForm>
                      <InlineRow>
                        <NumberInput
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={180}
                          placeholder="1~180"
                          value={roomCustomValue}
                          onChange={(e) => {
                            setRoomCustomValue(e.target.value);
                            setRoomCustomError(null);
                          }}
                          aria-label="스터디룸 커스텀 알림 분"
                        />
                        <UnitLabel>분 전</UnitLabel>
                        <InlineActionBtn
                          type="button"
                          $primary
                          onClick={handleApplyRoomCustom}
                        >
                          적용
                        </InlineActionBtn>
                        <InlineActionBtn
                          type="button"
                          onClick={() => {
                            setShowRoomCustom(false);
                            setRoomCustomError(null);
                          }}
                        >
                          취소
                        </InlineActionBtn>
                      </InlineRow>
                      {roomCustomError && <ErrorText>{roomCustomError}</ErrorText>}
                    </InlineForm>
                  )}
                </FieldGroup>
              </SubDetailBlock>
            )}

            {/* 예약 현황 & 수동 동기화 */}
            {status.scheduledCount !== undefined && (
              <>
                <Divider margin="0" />
                <StatusBar>
                  <StatusText>
                    예약된 알림 <strong>{status.scheduledCount}건</strong>
                    {status.lastRefreshedAt
                      ? ` · 마지막 확인 ${formatRelativeTime(status.lastRefreshedAt)}`
                      : ""}
                  </StatusText>
                  <SyncButton
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleSyncNow()}
                  >
                    {isSyncing ? "동기화 중..." : "지금 동기화"}
                  </SyncButton>
                </StatusBar>
              </>
            )}

            {status.exactAlarmAllowed === false && (
              <>
                <Divider margin="0" />
                <PermissionBanner>
                  <PermissionText>
                    <PermissionTitle>
                      정확한 알람 권한이 꺼져 있어 알림이 일시 중단됐어요
                    </PermissionTitle>
                    <RowDescription>
                      권한을 다시 허용하면 마감 알림을 받을 수 있어요.
                    </RowDescription>
                  </PermissionText>
                  <PermissionButtonWrap>
                    <CapsuleButton
                      type="button"
                      variant="brand"
                      fullWidth
                      onClick={() => void handleOpenExactAlarm(false)}
                    >
                      권한 허용하기
                    </CapsuleButton>
                  </PermissionButtonWrap>
                </PermissionBanner>
              </>
            )}
          </>
        )}
      </Box>

      <Modal
        isOpen={isPermissionModalOpen}
        onClose={() => setIsPermissionModalOpen(false)}
        title="정확한 알람 권한이 필요해요"
        description="마감 시간에 맞춰 알림을 보내려면 기기 설정에서 '알람 및 리마인더' 권한을 허용해야 해요. 허용하고 돌아오면 자동으로 켜드릴게요."
        primaryButton={{
          text: "알람 권한 설정하기",
          variant: "primary",
          onClick: () => void handleOpenExactAlarm(true),
        }}
        secondaryButton={{
          text: "취소",
          variant: "secondary",
          onClick: () => setIsPermissionModalOpen(false),
        }}
      />
    </CardSection>
  );
}

const CardSection = styled.section`
  width: 100%;
`;

const MainRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 18px 20px;
  gap: 16px;
  cursor: pointer;
  background-color: var(--bg-base);
  box-sizing: border-box;
`;

const SubToggleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 16px 20px;
  gap: 16px;
  cursor: pointer;
  background-color: var(--bg-base);
  box-sizing: border-box;
`;

const SubDetailBlock = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 16px;
  padding: 0 20px 18px;
  background-color: var(--bg-base);
  box-sizing: border-box;
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const LabelRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const SubLabel = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
`;

const CountCaption = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const OptionChip = styled.button<{ $active: boolean }>`
  padding: 8px 13px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--border-brand)" : "var(--border-default)"};
  background-color: ${({ $active }) =>
    $active ? "var(--bg-brand)" : "var(--bg-subtle)"};
  color: ${({ $active }) =>
    $active ? "var(--text-brand)" : "var(--text-secondary)"};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;

  &:active:not(:disabled) {
    transform: scale(0.97);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const AddChip = styled.button`
  padding: 8px 13px;
  border-radius: 999px;
  border: 1px dashed var(--border-strong);
  background-color: var(--bg-base);
  color: var(--text-tertiary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:active:not(:disabled) {
    transform: scale(0.97);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const InlineForm = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background-color: var(--bg-subtle);
  box-sizing: border-box;
`;

const InlineRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
`;

const NumberInput = styled.input`
  flex: 1;
  min-width: 64px;
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  box-sizing: border-box;

  &:focus {
    outline: none;
    border-color: var(--border-brand);
  }
`;

const UnitSelect = styled.select`
  height: 36px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  box-sizing: border-box;
  flex-shrink: 0;
`;

const UnitLabel = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  flex-shrink: 0;
  padding: 0 4px;
`;

const InlineActionBtn = styled.button<{ $primary?: boolean }>`
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid
    ${({ $primary }) => ($primary ? "var(--border-brand)" : "var(--border-default)")};
  background-color: ${({ $primary }) =>
    $primary ? "var(--bg-brand)" : "var(--bg-base)"};
  color: ${({ $primary }) =>
    $primary ? "var(--text-brand)" : "var(--text-secondary)"};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
`;

const ErrorText = styled.span`
  font-size: 12px;
  color: var(--text-error);
`;

const StatusBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 12px;
  padding: 14px 20px;
  background-color: var(--bg-subtle);
  box-sizing: border-box;
`;

const StatusText = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.4;
  min-width: 0;

  strong {
    color: var(--text-secondary);
    font-weight: 600;
  }
`;

const SyncButton = styled.button`
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const RowText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
`;

const RowTitle = styled.div`
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: keep-all;
`;

const SubRowTitle = styled.div`
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  word-break: keep-all;
`;

const RowDescription = styled.div`
  font-size: 13px;
  color: var(--text-tertiary);
  line-height: 1.45;
  word-break: keep-all;
`;

const SwitchWrap = styled.div`
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

const PermissionBanner = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
  gap: 12px;
  padding: 18px 20px;
  background-color: var(--bg-subtle);
  box-sizing: border-box;
`;

const PermissionText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
`;

const PermissionTitle = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const PermissionButtonWrap = styled.div`
  width: 100%;
`;
