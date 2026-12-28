import { useEffect, useState } from "react";
import styled from "styled-components";
import { X } from "lucide-react";

import { useReportCampusPlaceMutation } from "@/hooks/useCampusPlaces";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import type { CampusPlaceEntry } from "../utils/campusSearch";
import {
  FieldGroup,
  FieldLabel,
  IconCloseButton,
  InlineBanner,
  ModalBackdrop,
  PrimaryButton,
  SecondaryButton,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetSurface,
  SheetTitle,
  TextAreaInput,
} from "./wikiSheetStyles";

interface PlaceReportModalProps {
  entry: CampusPlaceEntry;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const PRESET_REASONS = [
  "위치나 호관 정보가 실제와 달라요",
  "운영 종료 또는 폐쇄된 장소예요",
  "부적절한 내용이나 허위 정보가 있어요",
] as const;

const PlaceReportModal = ({ entry, onClose, onSuccess }: PlaceReportModalProps) => {
  const placeId = entry.placeId!;
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const reportMutation = useReportCampusPlaceMutation(placeId);

  useSheetBackHandler(true, onClose);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const canSubmit = reason.trim().length > 0 && !reportMutation.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    try {
      await reportMutation.mutateAsync({
        revisionVersion: entry.currentVersion ?? null,
        reason: reason.trim(),
      });
      onSuccess("신고가 접수됐어요.");
      onClose();
    } catch {
      setErrorMessage("신고를 접수하지 못했어요. 잠시 후 다시 시도해주세요.");
    }
  };

  return (
    <ModalBackdrop onClick={onClose} role="dialog" aria-modal="true" aria-label="장소 신고">
      <SheetSurface onClick={(e) => e.stopPropagation()}>
        <SheetHeader>
          <SheetTitle>장소 정보 신고</SheetTitle>
          <IconCloseButton type="button" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </IconCloseButton>
        </SheetHeader>

        <SheetBody>
          {errorMessage && (
            <InlineBanner $tone="error">
              <span>{errorMessage}</span>
            </InlineBanner>
          )}

          <TargetSummary>{entry.title}</TargetSummary>

          <PresetList>
            {PRESET_REASONS.map((preset) => (
              <PresetChip
                key={preset}
                type="button"
                $selected={reason === preset}
                onClick={() => setReason(preset)}
              >
                {preset}
              </PresetChip>
            ))}
          </PresetList>

          <FieldGroup>
            <FieldLabel htmlFor="place-report-reason">상세 사유</FieldLabel>
            <TextAreaInput
              id="place-report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="수정이 필요하거나 문제가 있는 내용을 적어주세요."
              maxLength={300}
            />
          </FieldGroup>
        </SheetBody>

        <SheetFooter>
          <SecondaryButton type="button" onClick={onClose}>
            취소
          </SecondaryButton>
          <PrimaryButton
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleSubmit()}
          >
            {reportMutation.isPending ? "접수 중..." : "신고 접수하기"}
          </PrimaryButton>
        </SheetFooter>
      </SheetSurface>
    </ModalBackdrop>
  );
};

export default PlaceReportModal;

const TargetSummary = styled.p`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
`;

const PresetList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const PresetChip = styled.button<{ $selected: boolean }>`
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid
    ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "var(--border-default)")};
  background: ${({ $selected }) => ($selected ? "var(--blue-50)" : "var(--bg-subtle)")};
  color: ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
`;
