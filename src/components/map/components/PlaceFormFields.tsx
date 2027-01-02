import { useMemo, useRef, useState } from "react";
import styled from "styled-components";

import type {
  ServerCampusPlaceCategory,
  ServerCampusType,
} from "@/apis/campusMap";
import { useSchoolDepartmentsQuery } from "@/hooks/useCampusPlaces";
import type { PlaceFormValues, SelectedDepartmentItem } from "../utils/placeForm";
import {
  FieldGroup,
  FieldLabel,
  SelectInput,
  TextAreaInput,
  TextInput,
  TwoColumnRow,
} from "./wikiSheetStyles";
import { mixpanelTrack } from "@/utils/mixpanel";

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
  { value: "JEMULPO", label: "제물포캠퍼스" },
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
  const [deptSearch, setDeptSearch] = useState("");
  const schoolDepartmentsQuery = useSchoolDepartmentsQuery();

  const filteredOfficialDepartments = useMemo(() => {
    const list = schoolDepartmentsQuery.data ?? [];
    const q = deptSearch.trim().toLowerCase();
    const selectedCodes = new Set(
      values.selectedDepartments.map((d) => d.code).filter(Boolean),
    );
    const selectedNames = new Set(values.selectedDepartments.map((d) => d.name));

    const available = list.filter(
      (item) => !selectedCodes.has(item.code) && !selectedNames.has(item.name),
    );
    if (!q) {
      return available.slice(0, 8);
    }
    return available
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [schoolDepartmentsQuery.data, deptSearch, values.selectedDepartments]);

  const updateField = <K extends keyof PlaceFormValues>(
    key: K,
    val: PlaceFormValues[K],
  ) => {
    if (key === "category") {
      mixpanelTrack.campusMapTabSwitched(`제안 카테고리: ${String(val)}`);
    }
    onChange({ ...values, [key]: val });
  };

  const handleAddDepartment = (dept: SelectedDepartmentItem) => {
    const exists = values.selectedDepartments.some(
      (item) =>
        (dept.code && item.code === dept.code) || item.name === dept.name,
    );
    if (exists) return;
    updateField("selectedDepartments", [...values.selectedDepartments, dept]);
    setDeptSearch("");
  };

  const handleRemoveDepartment = (index: number) => {
    updateField(
      "selectedDepartments",
      values.selectedDepartments.filter((_, i) => i !== index),
    );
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

      {values.category === "BUILDING" ? (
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
      ) : (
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
      )}

      {values.category === "BUILDING" && (
        <FieldGroup>
          <FieldLabel htmlFor="place-dept-search">입주 학과</FieldLabel>
          {values.selectedDepartments.length > 0 && (
            <SelectedDeptWrap>
              {values.selectedDepartments.map((dept, index) => (
                <SelectedDeptChip
                  key={`${dept.code ?? dept.name}-${index}`}
                  type="button"
                  onClick={() => handleRemoveDepartment(index)}
                  aria-label={`${dept.name} 제거`}
                >
                  <span>{dept.name}</span>
                  <RemoveMark aria-hidden="true">✕</RemoveMark>
                </SelectedDeptChip>
              ))}
            </SelectedDeptWrap>
          )}

          <TextInput
            id="place-dept-search"
            value={deptSearch}
            onChange={(e) => setDeptSearch(e.target.value)}
            placeholder="학과명 검색 후 선택 (예: 컴퓨터공학부)"
          />

          {deptSearch.trim().length > 0 && filteredOfficialDepartments.length > 0 && (
            <DeptSuggestList>
              {filteredOfficialDepartments.map((dept) => (
                <DeptSuggestButton
                  key={dept.code}
                  type="button"
                  onClick={() =>
                    handleAddDepartment({ code: dept.code, name: dept.name })
                  }
                >
                  <span>{dept.name}</span>
                </DeptSuggestButton>
              ))}
            </DeptSuggestList>
          )}

          {deptSearch.trim().length > 0 &&
            !filteredOfficialDepartments.some(
              (d) => d.name === deptSearch.trim(),
            ) && (
              <CustomDeptButton
                type="button"
                onClick={() => handleAddDepartment({ name: deptSearch.trim() })}
              >
                &ldquo;{deptSearch.trim()}&rdquo; 직접 추가
              </CustomDeptButton>
            )}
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

const SelectedDeptWrap = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const SelectedDeptChip = styled.button`
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: 8px;
  background: var(--blue-50);
  color: var(--interactive-primary);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }
`;

const RemoveMark = styled.span`
  font-size: 11px;
  opacity: 0.75;
`;

const DeptSuggestList = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 168px;
  overflow-y: auto;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--bg-base);
`;

const DeptSuggestButton = styled.button`
  padding: 10px 12px;
  border: none;
  border-bottom: 1px solid var(--border-default);
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  cursor: pointer;

  &:last-child {
    border-bottom: none;
  }

  &:active {
    background: var(--bg-subtle);
  }
`;

const CustomDeptButton = styled.button`
  align-self: flex-start;
  min-height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
`;
