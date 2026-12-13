import { useRef } from "react";
import styled from "styled-components";

import type {
  ServerCampusPlaceCategory,
  ServerCampusType,
} from "@/apis/campusMap";
import type { PlaceFormValues } from "../utils/placeForm";
import {
  FieldGroup,
  FieldLabel,
  SelectInput,
  TextAreaInput,
  TextInput,
  TwoColumnRow,
} from "./wikiSheetStyles";

const CATEGORY_OPTIONS: readonly { value: ServerCampusPlaceCategory; label: string }[] = [
  { value: "BUILDING", label: "학교 건물" },
  { value: "RESTROOM", label: "휴게실" },
  { value: "CAFE", label: "카페" },
  { value: "RESTAURANT", label: "식당" },
  { value: "CONVENIENCE_STORE", label: "편의점" },
  { value: "TUMBLER", label: "텀블러 세척기" },
  { value: "ETC", label: "기타" },
];

const CAMPUS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "SONGDO", label: "송도캠퍼스" },
  { value: "MICHUHOL", label: "미추홀캠퍼스" },
  { value: "", label: "구분 없음" },
];

const BOOLEAN_SPEC_OPTIONS = [
  { value: "미확인", label: "미확인" },
  { value: "true", label: "있음" },
  { value: "false", label: "없음" },
];

interface PlaceFormFieldsProps {
  values: PlaceFormValues;
  onChange: (next: PlaceFormValues) => void;
  onUploadImage: (file: File) => Promise<void>;
  isUploadingImage: boolean;
  summaryPlaceholder: string;
}

const PlaceFormFields = ({
  values,
  onChange,
  onUploadImage,
  isUploadingImage,
  summaryPlaceholder,
}: PlaceFormFieldsProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateField = <K extends keyof PlaceFormValues>(
    key: K,
    val: PlaceFormValues[K],
  ) => {
    onChange({ ...values, [key]: val });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await onUploadImage(file);
  };

  return (
    <>
      <TwoColumnRow>
        <FieldGroup>
          <FieldLabel htmlFor="place-category">카테고리</FieldLabel>
          <SelectInput
            id="place-category"
            value={values.category}
            onChange={(e) =>
              updateField("category", e.target.value as ServerCampusPlaceCategory)
            }
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>
        </FieldGroup>

        <FieldGroup>
          <FieldLabel htmlFor="place-campus">캠퍼스</FieldLabel>
          <SelectInput
            id="place-campus"
            value={values.campus ?? ""}
            onChange={(e) =>
              updateField(
                "campus",
                (e.target.value || null) as ServerCampusType,
              )
            }
          >
            {CAMPUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>
        </FieldGroup>
      </TwoColumnRow>

      <FieldGroup>
        <FieldLabel htmlFor="place-name">장소 이름 *</FieldLabel>
        <TextInput
          id="place-name"
          value={values.name}
          onChange={(e) => updateField("name", e.target.value)}
          placeholder="예: 정보기술대학, 카페드림"
          maxLength={100}
        />
      </FieldGroup>

      <TwoColumnRow>
        <FieldGroup>
          <FieldLabel htmlFor="place-location">위치 / 호관 *</FieldLabel>
          <TextInput
            id="place-location"
            value={values.locationLabel}
            onChange={(e) => updateField("locationLabel", e.target.value)}
            placeholder="예: 7호관, 11호관 1층"
            maxLength={100}
          />
        </FieldGroup>

        <FieldGroup>
          <FieldLabel htmlFor="place-room">호실 (선택)</FieldLabel>
          <TextInput
            id="place-room"
            value={values.roomNumber}
            onChange={(e) => updateField("roomNumber", e.target.value)}
            placeholder="예: 7-201"
            maxLength={40}
          />
        </FieldGroup>
      </TwoColumnRow>

      {values.category === "BUILDING" && (
        <FieldGroup>
          <FieldLabel htmlFor="place-departments">입주 학과 (쉼표 구분)</FieldLabel>
          <TextInput
            id="place-departments"
            value={values.departmentsText}
            onChange={(e) => updateField("departmentsText", e.target.value)}
            placeholder="예: 컴퓨터공학부, 정보통신공학과"
          />
        </FieldGroup>
      )}

      {values.category === "RESTROOM" && (
        <TwoColumnRow>
          <FieldGroup>
            <FieldLabel htmlFor="place-female-products">여성용품 비치</FieldLabel>
            <SelectInput
              id="place-female-products"
              value={values.hasFemaleProducts}
              onChange={(e) => updateField("hasFemaleProducts", e.target.value)}
            >
              {BOOLEAN_SPEC_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="place-bed-count">침대·빈백 수</FieldLabel>
            <TextInput
              id="place-bed-count"
              value={values.bedCount}
              onChange={(e) => updateField("bedCount", e.target.value)}
              placeholder="예: 4 또는 미확인"
            />
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="place-changing-room">탈의실</FieldLabel>
            <SelectInput
              id="place-changing-room"
              value={values.hasChangingRoom}
              onChange={(e) => updateField("hasChangingRoom", e.target.value)}
            >
              {BOOLEAN_SPEC_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="place-shower-room">샤워실</FieldLabel>
            <SelectInput
              id="place-shower-room"
              value={values.hasShowerRoom}
              onChange={(e) => updateField("hasShowerRoom", e.target.value)}
            >
              {BOOLEAN_SPEC_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          </FieldGroup>
        </TwoColumnRow>
      )}

      <FieldGroup>
        <FieldLabel htmlFor="place-note">안내 메모</FieldLabel>
        <TextAreaInput
          id="place-note"
          value={values.note}
          onChange={(e) => updateField("note", e.target.value)}
          placeholder="운영 시간, 출입문 위치, 이용 팁 등을 적어주세요."
        />
      </FieldGroup>

      <FieldGroup>
        <FieldLabel>장소 사진 (선택)</FieldLabel>
        <ImageRow>
          {values.imageUrls.map((url, idx) => (
            <ImagePreviewBox key={`${url}-${idx}`}>
              <PreviewImg src={url} alt={`장소 사진 ${idx + 1}`} />
              <RemoveImageButton
                type="button"
                onClick={() =>
                  updateField(
                    "imageUrls",
                    values.imageUrls.filter((_, i) => i !== idx),
                  )
                }
                aria-label="사진 제거"
              >
                삭제
              </RemoveImageButton>
            </ImagePreviewBox>
          ))}
          <UploadButton
            type="button"
            disabled={isUploadingImage}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploadingImage ? "업로드 중..." : "+ 사진 추가"}
          </UploadButton>
          <HiddenFileInput
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
          />
        </ImageRow>
      </FieldGroup>

      <FieldGroup>
        <FieldLabel htmlFor="place-edit-summary">변경 사유 *</FieldLabel>
        <TextInput
          id="place-edit-summary"
          value={values.editSummary}
          onChange={(e) => updateField("editSummary", e.target.value)}
          placeholder={summaryPlaceholder}
          maxLength={200}
        />
      </FieldGroup>
    </>
  );
};

export default PlaceFormFields;

const ImageRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const ImagePreviewBox = styled.div`
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border-default);
`;

const PreviewImg = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const RemoveImageButton = styled.button`
  position: absolute;
  bottom: 4px;
  right: 4px;
  padding: 2px 6px;
  border: none;
  border-radius: 6px;
  background: rgba(25, 31, 40, 0.72);
  color: var(--text-inverse);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
`;

const UploadButton = styled.button`
  min-height: 40px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const HiddenFileInput = styled.input`
  display: none;
`;
