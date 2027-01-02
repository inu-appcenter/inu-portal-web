import * as Dialog from "@radix-ui/react-dialog";
import { useMemo, useState } from "react";
import styled, { keyframes } from "styled-components";
import { ChatIdentityMode } from "@/types/chat";
import {
  AdminChatPresetPreviewItem,
  AdminChatPresetResult,
  AdminChatPresetType,
  createAdminPresetChatRooms,
  previewAdminPresetChatRooms,
} from "@/apis/adminChat";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import { getApiErrorMessage } from "@/utils/apiError";

interface AdminChatRoomPresetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (message: string) => void;
}

type Step = "CONFIG" | "PREVIEW" | "DONE";

const IDENTITY_OPTIONS: { value: ChatIdentityMode; label: string }[] = [
  { value: "NICKNAME", label: "닉네임" },
  { value: "ANONYMOUS", label: "익명" },
  { value: "REAL_NAME", label: "실명" },
];

export default function AdminChatRoomPresetModal({
  open,
  onOpenChange,
  onCompleted,
}: AdminChatRoomPresetModalProps) {
  useSheetBackHandler(open, () => onOpenChange(false), true);

  const currentYear = String(new Date().getFullYear());
  const [step, setStep] = useState<Step>("CONFIG");
  const [presetType, setPresetType] =
    useState<AdminChatPresetType>("ALL_COLLEGES");
  const [useAdmissionYear, setUseAdmissionYear] = useState(true);
  const [admissionYear, setAdmissionYear] = useState(currentYear);
  const [identityMode, setIdentityMode] =
    useState<ChatIdentityMode>("NICKNAME");
  const [maxCapacity, setMaxCapacity] = useState(2000);
  const [titleTemplate, setTitleTemplate] = useState("{year} {name} 톡방");
  const [descriptionTemplate, setDescriptionTemplate] = useState(
    "{year}학번 {name} 톡방이에요.",
  );
  const [autoJoinEnabled, setAutoJoinEnabled] = useState(true);
  const [discoverable, setDiscoverable] = useState(false);

  const [previewItems, setPreviewItems] = useState<
    AdminChatPresetPreviewItem[]
  >([]);
  const [selectedValues, setSelectedValues] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<AdminChatPresetResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const resetAndClose = () => {
    setStep("CONFIG");
    setErrorMsg(null);
    setPreviewItems([]);
    setSelectedValues(new Set());
    setResult(null);
    onOpenChange(false);
  };

  const applyDefaultTemplates = (
    nextType: AdminChatPresetType,
    withYear: boolean,
  ) => {
    if (nextType === "FRESHMAN_YEAR") {
      setTitleTemplate("{year} 신입생 톡방");
      setDescriptionTemplate("{year}학번 신입생 톡방이에요.");
      setMaxCapacity(3000);
    } else if (nextType === "ALL_COLLEGES") {
      setTitleTemplate(withYear ? "{year} {name} 톡방" : "{name} 톡방");
      setDescriptionTemplate(
        withYear ? "{year}학번 {name} 톡방이에요." : "{name} 소속 톡방이에요.",
      );
      setMaxCapacity(2000);
    } else {
      setTitleTemplate(withYear ? "{year} {name} 톡방" : "{name} 톡방");
      setDescriptionTemplate(
        withYear ? "{year}학번 {name} 톡방이에요." : "{name} 소속 톡방이에요.",
      );
      setMaxCapacity(1000);
    }
  };

  const handleLoadPreview = async () => {
    setErrorMsg(null);
    const needYear = presetType === "FRESHMAN_YEAR" || useAdmissionYear;
    if (needYear && !/^\d{4}$/.test(admissionYear.trim())) {
      setErrorMsg("입학년도 4자리를 입력해주세요.");
      return;
    }

    setIsBusy(true);
    try {
      const res = await previewAdminPresetChatRooms({
        presetType,
        admissionYear: needYear ? Number(admissionYear.trim()) : undefined,
        identityMode,
        maxCapacity,
        titleTemplate: titleTemplate.trim() || undefined,
        descriptionTemplate: descriptionTemplate.trim() || undefined,
        autoJoinEnabled,
        discoverable,
      });
      const items = res.data ?? [];
      setPreviewItems(items);
      const creatable = items
        .filter((item) => !item.alreadyExists)
        .map((item) => item.targetValue);
      setSelectedValues(new Set(creatable));
      setStep("PREVIEW");
    } catch (error: unknown) {
      setErrorMsg(
        getApiErrorMessage(error, "미리보기를 불러오지 못했어요."),
      );
    } finally {
      setIsBusy(false);
    }
  };

  const creatableItems = useMemo(
    () => previewItems.filter((i) => !i.alreadyExists),
    [previewItems],
  );

  const selectedCount = selectedValues.size;
  const estimatedJoinSum = useMemo(
    () =>
      previewItems
        .filter((i) => selectedValues.has(i.targetValue))
        .reduce((sum, i) => sum + i.eligibleCount, 0),
    [previewItems, selectedValues],
  );

  const toggleItem = (value: string) => {
    setSelectedValues((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const toggleAllCreatable = () => {
    if (selectedValues.size === creatableItems.length) {
      setSelectedValues(new Set());
    } else {
      setSelectedValues(new Set(creatableItems.map((i) => i.targetValue)));
    }
  };

  const handleCreateSelected = async () => {
    setErrorMsg(null);
    if (selectedValues.size === 0) {
      setErrorMsg("생성할 방을 1개 이상 선택해주세요.");
      return;
    }
    const needYear = presetType === "FRESHMAN_YEAR" || useAdmissionYear;
    setIsBusy(true);
    try {
      const res = await createAdminPresetChatRooms({
        presetType,
        admissionYear: needYear ? Number(admissionYear.trim()) : undefined,
        identityMode,
        maxCapacity,
        titleTemplate: titleTemplate.trim() || undefined,
        descriptionTemplate: descriptionTemplate.trim() || undefined,
        selectedTargetValues: Array.from(selectedValues),
        autoJoinEnabled,
        discoverable,
      });
      const r = res.data ?? {
        createdCount: 0,
        skippedCount: 0,
        totalAutoJoinedCount: 0,
      };
      setResult(r);
      setStep("DONE");
      onCompleted(
        `일괄 생성 완료: 생성 ${r.createdCount}개 · 건너뜀 ${r.skippedCount}개 · 자동참여 ${r.totalAutoJoinedCount}명`,
      );
    } catch (error: unknown) {
      setErrorMsg(getApiErrorMessage(error, "일괄 생성에 실패했어요."));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) resetAndClose();
      }}
    >
      <Dialog.Portal>
        <Overlay />
        <Content>
          <Header>
            <Title>
              일괄 생성 (
              {step === "CONFIG"
                ? "1/3 조건 설정"
                : step === "PREVIEW"
                  ? "2/3 미리보기·선택"
                  : "3/3 완료"}
              )
            </Title>
            <CloseBtn type="button" aria-label="닫기" onClick={resetAndClose}>
              ✕
            </CloseBtn>
          </Header>

          <Body>
            {step === "CONFIG" && (
              <>
                <Field>
                  <FieldLabel>생성 단위</FieldLabel>
                  <SegmentedRow>
                    <SegmentBtn
                      type="button"
                      $active={presetType === "ALL_COLLEGES"}
                      onClick={() => {
                        setPresetType("ALL_COLLEGES");
                        applyDefaultTemplates("ALL_COLLEGES", useAdmissionYear);
                      }}
                    >
                      단과대별
                    </SegmentBtn>
                    <SegmentBtn
                      type="button"
                      $active={presetType === "ALL_DEPARTMENTS"}
                      onClick={() => {
                        setPresetType("ALL_DEPARTMENTS");
                        applyDefaultTemplates(
                          "ALL_DEPARTMENTS",
                          useAdmissionYear,
                        );
                      }}
                    >
                      학과별
                    </SegmentBtn>
                    <SegmentBtn
                      type="button"
                      $active={presetType === "FRESHMAN_YEAR"}
                      onClick={() => {
                        setPresetType("FRESHMAN_YEAR");
                        setUseAdmissionYear(true);
                        applyDefaultTemplates("FRESHMAN_YEAR", true);
                      }}
                    >
                      입학년도 전체
                    </SegmentBtn>
                  </SegmentedRow>
                </Field>

                {presetType !== "FRESHMAN_YEAR" && (
                  <Field>
                    <FieldLabel>학년 범위</FieldLabel>
                    <SegmentedRow>
                      <SegmentBtn
                        type="button"
                        $active={!useAdmissionYear}
                        onClick={() => {
                          setUseAdmissionYear(false);
                          applyDefaultTemplates(presetType, false);
                        }}
                      >
                        전 학년 통합
                      </SegmentBtn>
                      <SegmentBtn
                        type="button"
                        $active={useAdmissionYear}
                        onClick={() => {
                          setUseAdmissionYear(true);
                          applyDefaultTemplates(presetType, true);
                        }}
                      >
                        특정 입학년도 전용
                      </SegmentBtn>
                    </SegmentedRow>
                  </Field>
                )}

                {(presetType === "FRESHMAN_YEAR" || useAdmissionYear) && (
                  <Field>
                    <FieldLabel>입학년도 (4자리)</FieldLabel>
                    <InputBox
                      value={admissionYear}
                      onChange={(e) =>
                        setAdmissionYear(
                          e.target.value.replace(/\D/g, "").slice(0, 4),
                        )
                      }
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="예: 2026"
                    />
                  </Field>
                )}

                <Field>
                  <FieldLabel>방 제목 템플릿</FieldLabel>
                  <InputBox
                    value={titleTemplate}
                    onChange={(e) => setTitleTemplate(e.target.value)}
                  />
                  <HelperText>
                    치환 변수: {"{year}"} (입학년도), {"{name}"} (단과대·학과명)
                  </HelperText>
                </Field>

                <Field>
                  <FieldLabel>방 소개 템플릿</FieldLabel>
                  <InputBox
                    value={descriptionTemplate}
                    onChange={(e) => setDescriptionTemplate(e.target.value)}
                  />
                </Field>

                <TwoCol>
                  <Field>
                    <FieldLabel>대화 이름 방식</FieldLabel>
                    <SegmentedRow>
                      {IDENTITY_OPTIONS.map((opt) => (
                        <SegmentBtn
                          key={opt.value}
                          type="button"
                          $active={identityMode === opt.value}
                          onClick={() => setIdentityMode(opt.value)}
                        >
                          {opt.label}
                        </SegmentBtn>
                      ))}
                    </SegmentedRow>
                  </Field>
                  <Field>
                    <FieldLabel>방당 최대 인원</FieldLabel>
                    <InputBox
                      type="number"
                      min={2}
                      max={5000}
                      value={maxCapacity}
                      onChange={(e) => setMaxCapacity(Number(e.target.value))}
                    />
                  </Field>
                </TwoCol>

                <CheckList>
                  <CheckItem>
                    <input
                      type="checkbox"
                      checked={autoJoinEnabled}
                      onChange={(e) => setAutoJoinEnabled(e.target.checked)}
                    />
                    <span>생성 직후 자동참여 실행</span>
                  </CheckItem>
                  <CheckItem>
                    <input
                      type="checkbox"
                      checked={discoverable}
                      onChange={(e) => setDiscoverable(e.target.checked)}
                    />
                    <span>오픈채팅방 둘러보기에 공개</span>
                  </CheckItem>
                </CheckList>
              </>
            )}

            {step === "PREVIEW" && (
              <>
                <PreviewHeaderBar>
                  <span>
                    전체 {previewItems.length}개 중 생성 가능{" "}
                    {creatableItems.length}개
                  </span>
                  {creatableItems.length > 0 && (
                    <TextActionBtn type="button" onClick={toggleAllCreatable}>
                      {selectedValues.size === creatableItems.length
                        ? "전체 해제"
                        : "전체 선택"}
                    </TextActionBtn>
                  )}
                </PreviewHeaderBar>

                <PreviewList>
                  {previewItems.map((item) => {
                    const checked = selectedValues.has(item.targetValue);
                    return (
                      <PreviewRow
                        key={item.targetValue}
                        $disabled={item.alreadyExists}
                      >
                        <input
                          type="checkbox"
                          disabled={item.alreadyExists}
                          checked={!item.alreadyExists && checked}
                          onChange={() => toggleItem(item.targetValue)}
                        />
                        <PreviewInfo>
                          <PreviewTitle>{item.title}</PreviewTitle>
                          <PreviewMeta>
                            {item.targetLabel} · 예상 대상 {item.eligibleCount}명
                          </PreviewMeta>
                        </PreviewInfo>
                        {item.alreadyExists && <SkipBadge>이미 있음</SkipBadge>}
                      </PreviewRow>
                    );
                  })}
                </PreviewList>
              </>
            )}

            {step === "DONE" && result && (
              <DoneCard>
                <DoneRow>
                  <span>생성된 방</span>
                  <strong>{result.createdCount}개</strong>
                </DoneRow>
                <DoneRow>
                  <span>건너뛴 방</span>
                  <strong>{result.skippedCount}개</strong>
                </DoneRow>
                <DoneRow>
                  <span>자동참여 인원</span>
                  <strong>{result.totalAutoJoinedCount}명</strong>
                </DoneRow>
              </DoneCard>
            )}

            {errorMsg && <ErrorBox>{errorMsg}</ErrorBox>}
          </Body>

          <Footer>
            {step === "CONFIG" && (
              <>
                <SecondaryBtn type="button" onClick={resetAndClose}>
                  취소
                </SecondaryBtn>
                <PrimaryBtn
                  type="button"
                  disabled={isBusy}
                  onClick={handleLoadPreview}
                >
                  {isBusy ? "조회 중..." : "미리보기"}
                </PrimaryBtn>
              </>
            )}
            {step === "PREVIEW" && (
              <>
                <SecondaryBtn
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setErrorMsg(null);
                    setStep("CONFIG");
                  }}
                >
                  이전
                </SecondaryBtn>
                <PrimaryBtn
                  type="button"
                  disabled={isBusy || selectedCount === 0}
                  onClick={handleCreateSelected}
                >
                  {isBusy
                    ? "생성 중..."
                    : `${selectedCount}개 방 생성 (예상 ${estimatedJoinSum}명)`}
                </PrimaryBtn>
              </>
            )}
            {step === "DONE" && (
              <PrimaryBtn
                type="button"
                style={{ gridColumn: "1 / -1" }}
                onClick={resetAndClose}
              >
                확인
              </PrimaryBtn>
            )}
          </Footer>
        </Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Overlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  background: var(--bg-dim);
  z-index: 19990;
  animation: ${fadeIn} 0.18s ease forwards;
`;

const Content = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: calc(100% - 24px);
  max-width: 560px;
  max-height: 88dvh;
  background: var(--bg-base);
  border-radius: 20px;
  border: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 19991;
  outline: none;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-default);
  flex-shrink: 0;
`;

const Title = styled(Dialog.Title)`
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
`;

const CloseBtn = styled.button`
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 16px;
  cursor: pointer;

  &:active {
    background: var(--bg-subtle);
  }
`;

const Body = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;

const FieldLabel = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const TwoCol = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;

  @media (min-width: 480px) {
    grid-template-columns: 1.4fr 1fr;
  }
`;

const SegmentedRow = styled.div`
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
`;

const SegmentBtn = styled.button<{ $active: boolean }>`
  flex: 1;
  min-width: 78px;
  height: 38px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) => ($active ? "#ffffff" : "var(--text-primary)")};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
`;

const InputBox = styled.input`
  width: 100%;
  height: 42px;
  padding: 0 12px;
  box-sizing: border-box;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;

  &:focus {
    border-color: var(--interactive-primary);
  }
`;

const HelperText = styled.p`
  margin: 0;
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.4;
`;

const CheckList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const CheckItem = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;

  input {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
`;

const PreviewHeaderBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-secondary);
`;

const TextActionBtn = styled.button`
  border: none;
  background: transparent;
  color: var(--interactive-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px 6px;
`;

const PreviewList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const PreviewRow = styled.label<{ $disabled: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  background: ${({ $disabled }) =>
    $disabled ? "var(--bg-subtle)" : "var(--bg-base)"};
  opacity: ${({ $disabled }) => ($disabled ? 0.65 : 1)};
  cursor: ${({ $disabled }) => ($disabled ? "default" : "pointer")};

  input {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
`;

const PreviewInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PreviewTitle = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PreviewMeta = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const SkipBadge = styled.span`
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
`;

const DoneCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
`;

const DoneRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: var(--text-secondary);

  strong {
    color: var(--text-primary);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
`;

const ErrorBox = styled.div`
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(240, 68, 82, 0.08);
  color: #c92a38;
  font-size: 13px;
`;

const Footer = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.8fr;
  gap: 8px;
  padding: 12px 20px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border-default);
  flex-shrink: 0;
`;

const SecondaryBtn = styled.button`
  height: 44px;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

const PrimaryBtn = styled.button`
  height: 44px;
  border: none;
  border-radius: 12px;
  background: var(--interactive-primary);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;
