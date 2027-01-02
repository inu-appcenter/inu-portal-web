import { useMemo, useState } from "react";
import styled from "styled-components";
import { Check, ChevronDown, ChevronUp, RefreshCw, X } from "lucide-react";
import type {
  CompanionPatron,
  LibraryStudyRoom,
  StudyRoomDetail,
} from "@/apis/library";
import BottomSheet from "@/components/common/BottomSheet";
import CapsuleButton from "@/components/common/CapsuleButton";
import Skeleton from "@/components/common/Skeleton";
import { typography } from "@/styles/typography";
import { trackEvent } from "@/utils/mixpanel";
import {
  formatMinutesToTime,
  getKstDateString,
  hasStudyTimeConflict,
  parseTimeToMinutes,
  timeOptions10Min,
} from "./libraryTime";
import {
  EmptyBox,
  SecondaryActionBtn,
  SheetContainer,
  SheetHeader,
  SheetTitle,
} from "./libraryStyles";

interface StudyBookingSheetProps {
  room: LibraryStudyRoom | null;
  detail: StudyRoomDetail | null;
  selectedDate: string;
  beginTime: string;
  endTime: string;
  purpose: string;
  notes: string;
  companionName: string;
  companionMemberNo: string;
  companions: CompanionPatron[];
  isPrivacyAgreed: boolean;
  isLoadingTimeline: boolean;
  isSearchingCompanion: boolean;
  isSubmitting: boolean;
  isSlotWatchActive: boolean;
  pendingAction: string | null;
  onClose: () => void;
  onDateChange: (date: string) => void;
  onBeginTimeChange: (time: string) => void;
  onEndTimeChange: (time: string) => void;
  onSelectDuration: (minutes: number) => void;
  onPurposeChange: (val: string) => void;
  onNotesChange: (val: string) => void;
  onCompanionNameChange: (val: string) => void;
  onCompanionMemberNoChange: (val: string) => void;
  onAddCompanion: () => void;
  onRemoveCompanion: (patronId: number) => void;
  onTogglePrivacy: () => void;
  onSubmitBooking: () => void;
  onToggleSlotSniper: () => void;
}

export default function StudyBookingSheet({
  room,
  detail,
  selectedDate,
  beginTime,
  endTime,
  purpose,
  notes,
  companionName,
  companionMemberNo,
  companions,
  isPrivacyAgreed,
  isLoadingTimeline,
  isSearchingCompanion,
  isSubmitting,
  isSlotWatchActive,
  pendingAction,
  onClose,
  onDateChange,
  onBeginTimeChange,
  onEndTimeChange,
  onSelectDuration,
  onPurposeChange,
  onNotesChange,
  onCompanionNameChange,
  onCompanionMemberNoChange,
  onAddCompanion,
  onRemoveCompanion,
  onTogglePrivacy,
  onSubmitBooking,
  onToggleSlotSniper,
}: StudyBookingSheetProps) {
  const [showAttention, setShowAttention] = useState(false);

  const dateOptions = useMemo(
    () =>
      [0, 1, 2].map((offset) => {
        const str = getKstDateString(offset);
        const label = offset === 0 ? "오늘" : offset === 1 ? "내일" : "모레";
        return { value: str, label: `${label} (${str.slice(5)})` };
      }),
    []
  );

  const minQuota = detail?.minQuota || room?.minQuota || 1;
  const maxQuota = detail?.maxQuota || room?.maxQuota || 10;
  const minCompanions = Math.max(0, minQuota - 1);
  const isCompanionSatisfied = companions.length >= minCompanions && companions.length + 1 <= maxQuota;

  const minTime = detail?.rule?.minTime || 30;
  const maxTime = detail?.rule?.maxTime || 240;
  const beginMin = parseTimeToMinutes(beginTime);
  const endMin = parseTimeToMinutes(endTime);
  const durationMin = endMin - beginMin;

  const hasConflict = useMemo(
    () => hasStudyTimeConflict(detail, beginTime, endTime),
    [detail, beginTime, endTime]
  );

  const timeRangeError = useMemo(() => {
    if (durationMin <= 0) return "종료 시간은 시작 시간보다 뒤여야 해요.";
    if (durationMin < minTime) return `최소 ${minTime}분 이상 예약해야 해요.`;
    if (durationMin > maxTime) return `최대 ${maxTime}분까지 예약할 수 있어요.`;
    if (hasConflict) return "선택한 시간에 이미 예약되었거나 지난 구간이 포함되어 있어요.";
    return null;
  }, [durationMin, minTime, maxTime, hasConflict]);

  const missingRequirements = useMemo(() => {
    const reasons: string[] = [];
    if (timeRangeError) reasons.push(timeRangeError);
    if (!purpose.trim()) reasons.push("사용 목적을 입력해 주세요.");
    if (companions.length < minCompanions) {
      reasons.push(`동반이용자를 최소 ${minCompanions}명 등록해 주세요.`);
    }
    if (companions.length + 1 > maxQuota) {
      reasons.push(`최대 수용 인원(${maxQuota}명)을 초과했어요.`);
    }
    if (!isPrivacyAgreed) reasons.push("개인정보 수집 및 이용에 동의해 주세요.");
    return reasons;
  }, [timeRangeError, purpose, companions.length, minCompanions, maxQuota, isPrivacyAgreed]);

  const canSubmit = missingRequirements.length === 0 && !isSubmitting;

  return (
    <BottomSheet
      open={Boolean(room)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      height="90%"
      maxHeight="95%"
      showCloseButton={true}
    >
      <SheetContainer>
        <SheetHeader>
          <SheetTitle>{room?.name} 예약</SheetTitle>
          <MetaSummaryLine>
            {detail?.building?.name || "중앙관"}{" "}
            {detail?.floor?.name || room?.location || ""} · 수용 {minQuota}~{maxQuota}명 ·{" "}
            {minTime}~{maxTime}분
          </MetaSummaryLine>
        </SheetHeader>

        {(detail?.description || detail?.attention) && (
          <NoticeSection>
            <NoticeHeader
              type="button"
              onClick={() => setShowAttention((prev) => !prev)}
              aria-expanded={showAttention}
            >
              <span>공간 설명 및 이용 안내</span>
              {showAttention ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </NoticeHeader>
            {showAttention && (
              <NoticeBody>
                {detail.description && (
                  <NoticeBlock>
                    <NoticeSubTitle>공간 설명</NoticeSubTitle>
                    <NoticeText>{detail.description}</NoticeText>
                  </NoticeBlock>
                )}
                {detail.attention && (
                  <NoticeBlock>
                    <NoticeSubTitle>이용 주의사항</NoticeSubTitle>
                    <NoticeText>{detail.attention}</NoticeText>
                  </NoticeBlock>
                )}
              </NoticeBody>
            )}
          </NoticeSection>
        )}

        <DateSelectorRow>
          {dateOptions.map((opt) => (
            <DateBtn
              key={opt.value}
              type="button"
              $active={selectedDate === opt.value}
              onClick={() => onDateChange(opt.value)}
            >
              {opt.label}
            </DateBtn>
          ))}
        </DateSelectorRow>

        <TimelineSection>
          <TimelineHeader>
            <span>시간대별 현황 (시간 블록을 눌러 시작 시간 선택)</span>
            <LegendRow>
              <LegendItem>
                <LegendDot $type="avail" /> 가능
              </LegendItem>
              <LegendItem>
                <LegendDot $type="occ" /> 이용 중
              </LegendItem>
              <LegendItem>
                <LegendDot $type="past" /> 마감
              </LegendItem>
            </LegendRow>
          </TimelineHeader>

          {isLoadingTimeline ? (
            <TimelineSkeleton>
              <Skeleton height="24px" width="100%" />
              <Skeleton height="24px" width="100%" />
            </TimelineSkeleton>
          ) : detail?.timeLine ? (
            <TimelineGrid>
              {detail.timeLine.map((slot) => {
                const slotStartMin = slot.hour * 60;
                const slotEndMin = slotStartMin + 60;
                const isSelectedRange = beginMin < slotEndMin && endMin > slotStartMin;
                const firstAvailableIndex = slot.minutes.findIndex(
                  (m) => m.class !== "disabled" && m.class !== "occupied"
                );
                const hasAvailable = firstAvailableIndex !== -1;

                return (
                  <HourSlotBtn
                    key={slot.hour}
                    type="button"
                    $selected={isSelectedRange}
                    $disabled={!hasAvailable}
                    disabled={!hasAvailable}
                    onClick={() => {
                      if (!hasAvailable) return;
                      trackEvent("[도서관] 스터디룸 시간 블록 선택", {
                        시작_시: slot.hour,
                      });
                      onBeginTimeChange(formatMinutesToTime(slot.hour * 60 + firstAvailableIndex * 10));
                    }}
                    aria-label={`${slot.hour}시 ${hasAvailable ? "선택 가능" : "예약 불가"}`}
                  >
                    <HourLabel>{slot.hour}시</HourLabel>
                    <MinuteBars>
                      {slot.minutes.map((m, mIdx) => {
                        const type =
                          m.class === "disabled"
                            ? "past"
                            : m.class === "occupied"
                            ? "occ"
                            : "avail";
                        return <MinuteBar key={mIdx} $type={type} />;
                      })}
                    </MinuteBars>
                  </HourSlotBtn>
                );
              })}
            </TimelineGrid>
          ) : (
            <EmptyBox>해당 날짜의 시간표를 불러올 수 없어요.</EmptyBox>
          )}
        </TimelineSection>

        <BookingForm>
          <TimeRangeRow>
            <TimeSelectBox>
              <FormLabel htmlFor="study-begin-time">시작 시간</FormLabel>
              <FormSelect
                id="study-begin-time"
                value={beginTime}
                onChange={(e) => onBeginTimeChange(e.target.value)}
              >
                {timeOptions10Min.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </FormSelect>
            </TimeSelectBox>

            <TimeSelectBox>
              <FormLabel htmlFor="study-end-time">
                <span>종료 시간</span>
                <DurationSummaryText>
                  {durationMin > 0 ? `${durationMin}분` : "-"}
                </DurationSummaryText>
              </FormLabel>
              <FormSelect
                id="study-end-time"
                value={endTime}
                onChange={(e) => onEndTimeChange(e.target.value)}
              >
                {timeOptions10Min
                  .filter((t) => parseTimeToMinutes(t) > beginMin)
                  .map((t) => {
                    const diffMin = parseTimeToMinutes(t) - beginMin;
                    return (
                      <option key={t} value={t}>
                        {t} ({diffMin}분)
                      </option>
                    );
                  })}
              </FormSelect>
            </TimeSelectBox>
          </TimeRangeRow>

          {timeRangeError && <InlineErrorText>{timeRangeError}</InlineErrorText>}

          <FormGroup>
            <FormLabel>이용 시간 빠른 선택</FormLabel>
            <DurationBtnGroup>
              {[30, 60, 120, 180, 240].map((mins) => {
                if (mins < minTime || mins > maxTime) return null;
                return (
                  <DurationBtn
                    key={mins}
                    type="button"
                    $active={durationMin === mins}
                    onClick={() => onSelectDuration(mins)}
                  >
                    {mins < 60 ? `${mins}분` : `${mins / 60}시간`}
                  </DurationBtn>
                );
              })}
            </DurationBtnGroup>
          </FormGroup>

          <FormGroup>
            <FormLabel htmlFor="study-purpose">
              <span>사용 목적</span>
              <RequiredTag>필수</RequiredTag>
            </FormLabel>
            <FormInput
              id="study-purpose"
              type="text"
              value={purpose}
              onChange={(e) => onPurposeChange(e.target.value)}
              placeholder="예: 팀 프로젝트 회의"
            />
          </FormGroup>

          <CompanionSection>
            <CompanionHeader>
              <div>
                <CompanionTitle>동반 이용자 등록</CompanionTitle>
                {minCompanions > 0 && (
                  <CompanionQuotaHint>
                    본인 포함 {minQuota}~{maxQuota}명
                  </CompanionQuotaHint>
                )}
              </div>
              <CompanionQuotaBadge $isSatisfied={isCompanionSatisfied}>
                {minCompanions > 0
                  ? `${companions.length}/${minCompanions}명 ${isCompanionSatisfied ? "충족" : "필요"}`
                  : `${companions.length}명`}
              </CompanionQuotaBadge>
            </CompanionHeader>

            {minCompanions > 0 && companions.length < minCompanions && (
              <InlineErrorText>
                동반 이용자를 최소 {minCompanions}명 등록해야 예약할 수 있어요.
              </InlineErrorText>
            )}

            <CompanionInputRow>
              <CompanionInput
                type="text"
                placeholder="이름"
                value={companionName}
                onChange={(e) => onCompanionNameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddCompanion();
                  }
                }}
              />
              <CompanionInput
                type="text"
                placeholder="학번"
                value={companionMemberNo}
                onChange={(e) => onCompanionMemberNoChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddCompanion();
                  }
                }}
              />
              <CompanionAddBtn
                type="button"
                disabled={isSearchingCompanion || !companionName.trim() || !companionMemberNo.trim()}
                onClick={onAddCompanion}
              >
                {isSearchingCompanion ? <RefreshCw size={14} /> : null}
                <span>{isSearchingCompanion ? "확인 중" : "추가"}</span>
              </CompanionAddBtn>
            </CompanionInputRow>

            {companions.length > 0 && (
              <CompanionChipList>
                {companions.map((c) => (
                  <CompanionChip key={c.id}>
                    <span>
                      {c.name} ({c.memberNo})
                    </span>
                    <CompanionChipDeleteBtn
                      type="button"
                      onClick={() => onRemoveCompanion(c.id)}
                      aria-label={`${c.name} 삭제`}
                    >
                      <X size={14} />
                    </CompanionChipDeleteBtn>
                  </CompanionChip>
                ))}
              </CompanionChipList>
            )}
          </CompanionSection>

          <PrivacyAgreeContainer
            role="checkbox"
            tabIndex={0}
            aria-checked={isPrivacyAgreed}
            onClick={onTogglePrivacy}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                onTogglePrivacy();
              }
            }}
          >
            <PrivacyAgreeLabel>
              <CustomCheckbox $checked={isPrivacyAgreed}>
                {isPrivacyAgreed && (
                  <Check size={12} color="var(--text-on-brand)" strokeWidth={3} />
                )}
              </CustomCheckbox>
              <span>
                동반이용자 개인정보 수집 및 이용 동의 <RequiredTag>필수</RequiredTag>
              </span>
            </PrivacyAgreeLabel>
            <PrivacyNoticeText>
              스터디룸 이용 및 입실 확인을 위해 동반이용자의 이름과 학번을 수집·이용해요.
            </PrivacyNoticeText>
          </PrivacyAgreeContainer>

          <FormGroup>
            <FormLabel htmlFor="study-notes">기타 요청사항 (선택)</FormLabel>
            <FormInput
              id="study-notes"
              type="text"
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="요청사항이 있으면 입력해 주세요"
            />
          </FormGroup>

          <ModalActionBtnGroup>
            {missingRequirements.length > 0 && (
              <SubmitHintText>{missingRequirements[0]}</SubmitHintText>
            )}
            <CapsuleButton
              variant="primary"
              fullWidth
              disabled={!canSubmit}
              loading={isSubmitting}
              onClick={() => {
                trackEvent("[도서관] 스터디룸 예약 신청 클릭", {
                  이용_시간_분: durationMin,
                  동반자_수: companions.length,
                });
                onSubmitBooking();
              }}
              style={{ fontSize: "15px", padding: "12px 20px" }}
            >
              예약 신청하기
            </CapsuleButton>
            <SecondaryActionBtn
              type="button"
              $active={isSlotWatchActive}
              disabled={pendingAction !== null}
              onClick={onToggleSlotSniper}
              style={{ width: "100%" }}
            >
              {pendingAction === "study-sniper"
                ? "알림 등록 중..."
                : isSlotWatchActive
                  ? "이 시간대 취소표 알림 켜짐"
                  : "이 시간대 취소표 알림 받기"}
            </SecondaryActionBtn>
          </ModalActionBtnGroup>
        </BookingForm>
      </SheetContainer>
    </BottomSheet>
  );
}

const MetaSummaryLine = styled.div`
  ${typography.caption1}
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
`;

const NoticeSection = styled.div`
  border-top: 1px solid var(--border-default);
  border-bottom: 1px solid var(--border-default);
`;

const NoticeHeader = styled.button`
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 4px;
  background: none;
  border: none;
  ${typography.label3}
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const NoticeBody = styled.div`
  padding: 0 4px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const NoticeBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const NoticeSubTitle = styled.div`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-secondary);
`;

const NoticeText = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  line-height: 1.5;
  white-space: pre-wrap;
`;

const DateSelectorRow = styled.div`
  display: flex;
  gap: 8px;
`;

const DateBtn = styled.button<{ $active: boolean }>`
  flex: 1;
  min-height: 40px;
  padding: 8px;
  ${typography.label3}
  font-weight: ${({ $active }) => ($active ? "700" : "500")};
  border-radius: var(--radius-sm);
  border: 1px solid ${({ $active }) => ($active ? "var(--border-brand)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-base)")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
  cursor: pointer;
  font-variant-numeric: tabular-nums;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const TimelineSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
  padding: 12px;
`;

const TimelineHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-primary);
`;

const LegendRow = styled.div`
  display: flex;
  gap: 8px;
`;

const LegendItem = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  ${typography.caption1}
  font-weight: 500;
  color: var(--text-secondary);
`;

const LegendDot = styled.div<{ $type: "avail" | "occ" | "past" }>`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $type }) =>
    $type === "avail"
      ? "var(--border-success)"
      : $type === "occ"
      ? "var(--text-error)"
      : "var(--gray-300)"};
`;

const TimelineSkeleton = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0;
`;

const TimelineGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
`;

const HourSlotBtn = styled.button<{ $selected: boolean; $disabled: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  min-height: 48px;
  padding: 6px 4px;
  border-radius: var(--radius-sm);
  border: 1px solid
    ${({ $selected }) => ($selected ? "var(--border-brand)" : "transparent")};
  background: ${({ $selected }) => ($selected ? "var(--bg-brand)" : "var(--bg-base)")};
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  opacity: ${({ $disabled }) => ($disabled ? 0.6 : 1)};
  transition: border-color 0.12s ease, background-color 0.12s ease;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const HourLabel = styled.span`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-secondary);
  text-align: center;
  font-variant-numeric: tabular-nums;
`;

const MinuteBars = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const MinuteBar = styled.div<{ $type: "avail" | "occ" | "past" }>`
  height: 4px;
  border-radius: 2px;
  background: ${({ $type }) =>
    $type === "avail"
      ? "var(--border-success)"
      : $type === "occ"
      ? "var(--text-error)"
      : "var(--gray-200)"};
`;

const BookingForm = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const TimeRangeRow = styled.div`
  display: flex;
  gap: 10px;
`;

const TimeSelectBox = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FormLabel = styled.label`
  ${typography.label3}
  font-weight: 600;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const RequiredTag = styled.span`
  ${typography.caption1}
  font-weight: 600;
  color: var(--text-error);
`;

const DurationSummaryText = styled.span`
  color: var(--text-brand);
  font-variant-numeric: tabular-nums;
`;

const FormSelect = styled.select`
  min-height: 44px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  ${typography.body2}
  color: var(--text-primary);
  outline: none;
  font-variant-numeric: tabular-nums;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const FormInput = styled.input`
  min-height: 44px;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  ${typography.body2}
  color: var(--text-primary);
  outline: none;
  box-sizing: border-box;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const DurationBtnGroup = styled.div`
  display: flex;
  gap: 6px;
`;

const DurationBtn = styled.button<{ $active: boolean }>`
  flex: 1;
  min-height: 36px;
  padding: 6px 0;
  ${typography.label3}
  font-weight: ${({ $active }) => ($active ? "700" : "500")};
  border-radius: var(--radius-sm);
  border: 1px solid ${({ $active }) => ($active ? "var(--border-brand)" : "var(--border-default)")};
  background: ${({ $active }) => ($active ? "var(--bg-brand)" : "var(--bg-muted)")};
  color: ${({ $active }) => ($active ? "var(--text-brand)" : "var(--text-secondary)")};
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const InlineErrorText = styled.div`
  ${typography.caption1}
  font-weight: 500;
  color: var(--text-error);
  line-height: 1.4;
`;

const CompanionSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
  padding: 12px;
`;

const CompanionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const CompanionTitle = styled.span`
  ${typography.label3}
  font-weight: 600;
  color: var(--text-primary);
`;

const CompanionQuotaHint = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  margin-left: 6px;
  font-variant-numeric: tabular-nums;
`;

const CompanionQuotaBadge = styled.span<{ $isSatisfied: boolean }>`
  ${typography.caption1}
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 4px;
  font-variant-numeric: tabular-nums;
  background: ${({ $isSatisfied }) => ($isSatisfied ? "var(--bg-success)" : "var(--bg-error)")};
  color: ${({ $isSatisfied }) => ($isSatisfied ? "var(--text-success)" : "var(--text-error)")};
`;

const CompanionInputRow = styled.div`
  display: flex;
  gap: 6px;
`;

const CompanionInput = styled.input`
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  ${typography.body2}
  color: var(--text-primary);
  outline: none;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const CompanionAddBtn = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: var(--radius-sm);
  border: none;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  ${typography.label3}
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;

  &:disabled {
    background: var(--interactive-primary-disabled);
    color: var(--text-disabled);
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const CompanionChipList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const CompanionChip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  background: var(--bg-brand);
  color: var(--text-brand);
  ${typography.caption1}
  font-weight: 600;
`;

const CompanionChipDeleteBtn = styled.button`
  background: none;
  border: none;
  color: var(--text-brand);
  cursor: pointer;
  display: flex;
  align-items: center;
  padding: 2px;
`;

const PrivacyAgreeContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }
`;

const PrivacyAgreeLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  ${typography.label3}
  font-weight: 600;
  color: var(--text-primary);
`;

const CustomCheckbox = styled.div<{ $checked: boolean }>`
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border-radius: 4px;
  border: 1.5px solid
    ${({ $checked }) => ($checked ? "var(--interactive-primary)" : "var(--border-strong)")};
  background: ${({ $checked }) => ($checked ? "var(--interactive-primary)" : "var(--bg-base)")};
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, border-color 0.15s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const PrivacyNoticeText = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  line-height: 1.45;
  padding-left: 26px;
`;

const ModalActionBtnGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
`;

const SubmitHintText = styled.div`
  ${typography.caption1}
  color: var(--text-tertiary);
  text-align: center;
`;
