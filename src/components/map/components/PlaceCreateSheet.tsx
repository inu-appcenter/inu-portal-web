import { useEffect, useState } from "react";
import { X } from "lucide-react";

import {
  useCreateCampusPlaceMutation,
  useUploadCampusPlaceImageMutation,
} from "@/hooks/useCampusPlaces";
import PlaceFormFields from "./PlaceFormFields";
import {
  buildAttributesFromForm,
  createEmptyFormValues,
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
} from "./wikiSheetStyles";

interface PlaceCreateSheetProps {
  initialCoord: { latitude: number; longitude: number };
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const PlaceCreateSheet = ({
  initialCoord,
  onClose,
  onSuccess,
}: PlaceCreateSheetProps) => {
  const [values, setValues] = useState<PlaceFormValues>(() =>
    createEmptyFormValues(initialCoord.latitude, initialCoord.longitude),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useCreateCampusPlaceMutation();
  const uploadImageMutation = useUploadCampusPlaceImageMutation();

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

  const canSubmit =
    values.name.trim().length > 0 &&
    values.locationLabel.trim().length > 0 &&
    values.editSummary.trim().length > 0 &&
    !createMutation.isPending;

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
          <InlineBanner $tone="info">
            <span>
              선택한 위치: {values.latitude.toFixed(5)}, {values.longitude.toFixed(5)}
            </span>
          </InlineBanner>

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
