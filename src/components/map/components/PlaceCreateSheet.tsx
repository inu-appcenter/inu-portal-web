import { useEffect, useState } from "react";
import styled from "styled-components";
import { X } from "lucide-react";

import type { ServerCampusPlaceCategory } from "@/apis/campusMap";
import {
  useCreateCampusPlaceMutation,
  useUploadCampusPlaceImageMutation,
} from "@/hooks/useCampusPlaces";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import PlaceFormFields from "./PlaceFormFields";
import {
  buildAttributesFromForm,
  createEmptyFormValues,
  getMissingRequiredFieldHint,
  PlaceFormValues,
} from "../utils/placeForm";
import {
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
  ValidationHint,
} from "./wikiSheetStyles";

interface PlaceCreateSheetProps {
  initialCoord: { latitude: number; longitude: number };
  initialCategory?: ServerCampusPlaceCategory;
  onRepickLocation: () => void;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const PlaceCreateSheet = ({
  initialCoord,
  initialCategory = "BUILDING",
  onRepickLocation,
  onClose,
  onSuccess,
}: PlaceCreateSheetProps) => {
  const [values, setValues] = useState<PlaceFormValues>(() =>
    createEmptyFormValues(
      initialCoord.latitude,
      initialCoord.longitude,
      initialCategory,
    ),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useCreateCampusPlaceMutation();
  const uploadImageMutation = useUploadCampusPlaceImageMutation();

  useSheetBackHandler(true, onClose);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleUploadImage = async (file: File) => {
    setErrorMessage(null);
    try {
      const url = await uploadImageMutation.mutateAsync({ placeId: 0, file });
      setValues((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, url] }));
    } catch {
      setErrorMessage("사진을 올리지 못했어요. 파일 형식을 확인한 뒤 다시 시도해주세요.");
    }
  };

  const missingHint = getMissingRequiredFieldHint(values);
  const canSubmit = !missingHint && !createMutation.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMessage(null);

    try {
      await createMutation.mutateAsync({
        category: values.category,
        campus: values.campus,
        subCategory: values.subCategory.trim() || null,
        name: values.name.trim(),
        locationLabel: values.locationLabel.trim(),
        roomNumber: values.roomNumber.trim() || null,
        latitude: values.latitude,
        longitude: values.longitude,
        attributes: buildAttributesFromForm(values),
        note: values.note,
        imageUrls: values.imageUrls,
        editSummary: values.editSummary.trim(),
      });
      onSuccess("새 장소를 등록했어요.");
      onClose();
    } catch {
      setErrorMessage("장소를 등록하지 못했어요. 입력 내용을 확인한 뒤 다시 시도해주세요.");
    }
  };

  return (
    <ModalBackdrop onClick={onClose} role="dialog" aria-modal="true" aria-label="새 장소 등록">
      <SheetSurface onClick={(e) => e.stopPropagation()}>
        <SheetHeader>
          <SheetTitle>새 장소 등록</SheetTitle>
          <IconCloseButton type="button" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </IconCloseButton>
        </SheetHeader>

        <SheetBody>
          <LocationStatusBar>
            <LocationStatusText>지도에서 선택한 위치에 등록돼요</LocationStatusText>
            <RepickButton type="button" onClick={onRepickLocation}>
              위치 다시 선택
            </RepickButton>
          </LocationStatusBar>

          {errorMessage && (
            <InlineBanner $tone="error">
              <span>{errorMessage}</span>
            </InlineBanner>
          )}

          <PlaceFormFields
            values={values}
            onChange={setValues}
            onUploadImage={handleUploadImage}
            isUploadingImage={uploadImageMutation.isPending}
            summaryPlaceholder="예: 7호관 2층 신규 휴게공간 등록"
          />
        </SheetBody>

        {missingHint && <ValidationHint>{missingHint}</ValidationHint>}

        <SheetFooter>
          <SecondaryButton type="button" onClick={onClose}>
            취소
          </SecondaryButton>
          <PrimaryButton
            type="button"
            disabled={!canSubmit}
            onClick={() => void handleSubmit()}
          >
            {createMutation.isPending ? "등록 중..." : "장소 등록하기"}
          </PrimaryButton>
        </SheetFooter>
      </SheetSurface>
    </ModalBackdrop>
  );
};

export default PlaceCreateSheet;

const LocationStatusBar = styled.div`
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const LocationStatusText = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
`;

const RepickButton = styled.button`
  padding: 6px 10px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
  cursor: pointer;

  &:active {
    background: var(--bg-muted);
  }
`;
