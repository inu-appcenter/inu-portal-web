import { useEffect, useState } from "react";
import { X } from "lucide-react";

import {
  useUpdateCampusPlaceMutation,
  useUploadCampusPlaceImageMutation,
} from "@/hooks/useCampusPlaces";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import type { CampusPlaceEntry } from "../utils/campusSearch";
import PlaceFormFields from "./PlaceFormFields";
import {
  buildAttributesFromForm,
  createFormValuesFromEntry,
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

interface PlaceEditSheetProps {
  entry: CampusPlaceEntry;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onReloadLatest: () => Promise<void>;
}

const PlaceEditSheet = ({
  entry,
  onClose,
  onSuccess,
  onReloadLatest,
}: PlaceEditSheetProps) => {
  const placeId = entry.placeId!;
  const [values, setValues] = useState<PlaceFormValues>(() =>
    createFormValuesFromEntry(entry),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  const updateMutation = useUpdateCampusPlaceMutation(placeId);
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
      const url = await uploadImageMutation.mutateAsync({ placeId, file });
      setValues((prev) => ({ ...prev, imageUrls: [...prev.imageUrls, url] }));
    } catch {
      setErrorMessage("사진을 올리지 못했어요. 파일 형식을 확인한 뒤 다시 시도해주세요.");
    }
  };

  const missingHint = getMissingRequiredFieldHint(values);
  const canSubmit = !missingHint && !updateMutation.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorMessage(null);
    setIsConflict(false);

    try {
      await updateMutation.mutateAsync({
        baseVersion: entry.currentVersion ?? 1,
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
      onSuccess("장소 정보를 수정했어요.");
      onClose();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        setIsConflict(true);
        setErrorMessage(
          "다른 사용자가 방금 이 장소를 수정했어요. 최신 내용을 불러온 뒤 다시 수정해주세요.",
        );
      } else {
        setErrorMessage("정보를 수정하지 못했어요. 잠시 후 다시 시도해주세요.");
      }
    }
  };

  const handleReload = async () => {
    await onReloadLatest();
    onClose();
  };

  return (
    <ModalBackdrop onClick={onClose} role="dialog" aria-modal="true" aria-label="장소 정보 수정">
      <SheetSurface onClick={(e) => e.stopPropagation()}>
        <SheetHeader>
          <SheetTitle>정보 수정</SheetTitle>
          <IconCloseButton type="button" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </IconCloseButton>
        </SheetHeader>

        <SheetBody>
          {errorMessage && (
            <InlineBanner $tone={isConflict ? "warn" : "error"}>
              <span>{errorMessage}</span>
              {isConflict && (
                <SecondaryButton type="button" onClick={() => void handleReload()}>
                  최신 정보 다시 불러오기
                </SecondaryButton>
              )}
            </InlineBanner>
          )}

          <PlaceFormFields
            values={values}
            onChange={setValues}
            onUploadImage={handleUploadImage}
            isUploadingImage={uploadImageMutation.isPending}
            summaryPlaceholder="예: 운영 시간 변경 반영, 휴게실 침대 수 수정"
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
            {updateMutation.isPending ? "저장 중..." : "수정 반영하기"}
          </PrimaryButton>
        </SheetFooter>
      </SheetSurface>
    </ModalBackdrop>
  );
};

export default PlaceEditSheet;
