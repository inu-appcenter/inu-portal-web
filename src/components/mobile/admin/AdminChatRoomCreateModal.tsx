import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useMemo, useState } from "react";
import styled, { keyframes } from "styled-components";
import { ChatIdentityMode } from "@/types/chat";
import {
  AutoJoinTargetType,
  createAdminOfficialChatRoom,
  previewAdminChatEligibleCount,
} from "@/apis/adminChat";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import { getApiErrorMessage } from "@/utils/apiError";

export interface DeptOption {
  code: string;
  name: string;
}

export interface CollegeOption {
  value: string;
  label: string;
}

type AffiliationAxis = "ALL" | "COLLEGE" | "SCHOOL_DEPARTMENT";
type YearAxis = "ALL_YEARS" | "SPECIFIC_YEAR" | "FRESHMAN_ONLY";

interface AdminChatRoomCreateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colleges: CollegeOption[];
  departments: DeptOption[];
  onCreated: (message: string) => void;
}

const IDENTITY_OPTIONS: { value: ChatIdentityMode; label: string }[] = [
  { value: "NICKNAME", label: "닉네임" },
  { value: "ANONYMOUS", label: "익명" },
  { value: "REAL_NAME", label: "실명" },
];

export default function AdminChatRoomCreateModal({
  open,
  onOpenChange,
  colleges,
  departments,
  onCreated,
}: AdminChatRoomCreateModalProps) {
  useSheetBackHandler(open, () => onOpenChange(false), true);

  const currentYear = String(new Date().getFullYear());
  const [affiliation, setAffiliation] = useState<AffiliationAxis>("ALL");
  const [targetValue, setTargetValue] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [yearAxis, setYearAxis] = useState<YearAxis>("ALL_YEARS");
  const [admissionYear, setAdmissionYear] = useState(currentYear);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [identityMode, setIdentityMode] =
    useState<ChatIdentityMode>("NICKNAME");
  const [maxCapacity, setMaxCapacity] = useState(5000);
  const [autoJoinEnabled, setAutoJoinEnabled] = useState(true);
  const [discoverable, setDiscoverable] = useState(false);

  const [eligibleCount, setEligibleCount] = useState<number | null>(null);
  const [isCounting, setIsCounting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredDepartments = useMemo(() => {
    const q = deptFilter.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q),
    );
  }, [departments, deptFilter]);

  const resolvedPayload = useMemo((): {
    targetType: AutoJoinTargetType;
    targetValue?: string;
    targetAdmissionYear?: string;
    ready: boolean;
  } => {
    const validYear = /^\d{4}$/.test(admissionYear.trim());
    if (affiliation === "ALL") {
      if (yearAxis === "FRESHMAN_ONLY") {
        return { targetType: "FRESHMAN", ready: true };
      }
      if (yearAxis === "SPECIFIC_YEAR") {
        return {
          targetType: "ADMISSION_YEAR",
          targetValue: admissionYear.trim(),
          ready: validYear,
        };
      }
      return { targetType: "ALL", ready: true };
    }

    const hasTarget = targetValue.trim().length > 0;
    if (yearAxis === "SPECIFIC_YEAR") {
      return {
        targetType: affiliation,
        targetValue: targetValue.trim(),
        targetAdmissionYear: admissionYear.trim(),
        ready: hasTarget && validYear,
      };
    }
    return {
      targetType: affiliation,
      targetValue: targetValue.trim(),
      ready: hasTarget,
    };
  }, [affiliation, targetValue, yearAxis, admissionYear]);

  useEffect(() => {
    if (!open || !resolvedPayload.ready) {
      setEligibleCount(null);
      return;
    }

    let cancelled = false;
    setIsCounting(true);
    const timer = setTimeout(() => {
      previewAdminChatEligibleCount({
        targetType: resolvedPayload.targetType,
        targetValue: resolvedPayload.targetValue,
        targetAdmissionYear: resolvedPayload.targetAdmissionYear,
      })
        .then((res) => {
          if (!cancelled) {
            setEligibleCount(res.data?.eligibleCount ?? 0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEligibleCount(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsCounting(false);
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, resolvedPayload]);

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!title.trim()) {
      setSubmitError("방 제목을 입력해주세요.");
      return;
    }
    if (!resolvedPayload.ready) {
      setSubmitError("자동참여 대상과 입학년도(4자리)를 확인해주세요.");
      return;
    }
    if (!Number.isFinite(maxCapacity) || maxCapacity < 2 || maxCapacity > 5000) {
      setSubmitError("최대 인원은 2~5000명 사이로 입력해주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAdminOfficialChatRoom({
        title: title.trim(),
        description: description.trim() || undefined,
        maxCapacity,
        identityMode,
        targetType: resolvedPayload.targetType,
        targetValue: resolvedPayload.targetValue,
        targetAdmissionYear: resolvedPayload.targetAdmissionYear,
        autoJoinEnabled,
        discoverable,
      });
      const added = res.data?.autoJoinedCount ?? 0;
      setTitle("");
      setDescription("");
      setTargetValue("");
      setDeptFilter("");
      setAffiliation("ALL");
      setYearAxis("ALL_YEARS");
      onOpenChange(false);
      onCreated(`"${res.data?.room.title ?? title.trim()}" 방을 만들었어요. (신규 자동참여 ${added}명)`);
    } catch (error: unknown) {
      setSubmitError(
        getApiErrorMessage(error, "채팅방을 만들지 못했어요. 다시 시도해주세요."),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Overlay />
        <Content>
          <Header>
            <Title>새 공식·이벤트 방 만들기</Title>
            <CloseBtn
              type="button"
              aria-label="닫기"
              onClick={() => onOpenChange(false)}
            >
              ✕
            </CloseBtn>
          </Header>

          <Body>
            {/* 1축: 소속 대상 */}
            <Field>
              <FieldLabel>소속 대상</FieldLabel>
              <SegmentedRow>
                {(
                  [
                    { value: "ALL", label: "전체 회원" },
                    { value: "COLLEGE", label: "단과대학" },
                    { value: "SCHOOL_DEPARTMENT", label: "학과" },
                  ] as const
                ).map((opt) => (
                  <SegmentBtn
                    key={opt.value}
                    type="button"
                    $active={affiliation === opt.value}
                    onClick={() => {
                      setAffiliation(opt.value);
                      setTargetValue("");
                      if (opt.value !== "ALL" && yearAxis === "FRESHMAN_ONLY") {
                        setYearAxis("ALL_YEARS");
                      }
                    }}
                  >
                    {opt.label}
                  </SegmentBtn>
                ))}
              </SegmentedRow>
            </Field>

            {affiliation === "COLLEGE" && (
              <Field>
                <FieldLabel>단과대학 선택</FieldLabel>
                <SelectBox
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                >
                  <option value="">선택하세요</option>
                  {colleges.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </SelectBox>
              </Field>
            )}

            {affiliation === "SCHOOL_DEPARTMENT" && (
              <Field>
                <FieldLabel>학과 선택</FieldLabel>
                <InputBox
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  placeholder="학과 이름으로 빠르게 찾기"
                />
                <SelectBox
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                >
                  <option value="">선택하세요</option>
                  {filteredDepartments.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </SelectBox>
              </Field>
            )}

            {/* 2축: 학년 / 입학년도 제한 */}
            <Field>
              <FieldLabel>학년·입학년도 조건</FieldLabel>
              <SegmentedRow>
                <SegmentBtn
                  type="button"
                  $active={yearAxis === "ALL_YEARS"}
                  onClick={() => setYearAxis("ALL_YEARS")}
                >
                  전체 학년
                </SegmentBtn>
                <SegmentBtn
                  type="button"
                  $active={yearAxis === "SPECIFIC_YEAR"}
                  onClick={() => setYearAxis("SPECIFIC_YEAR")}
                >
                  특정 입학년도
                </SegmentBtn>
                {affiliation === "ALL" && (
                  <SegmentBtn
                    type="button"
                    $active={yearAxis === "FRESHMAN_ONLY"}
                    onClick={() => setYearAxis("FRESHMAN_ONLY")}
                  >
                    예비 신입생만
                  </SegmentBtn>
                )}
              </SegmentedRow>
              {yearAxis === "SPECIFIC_YEAR" && (
                <>
                  <InputBox
                    value={admissionYear}
                    onChange={(e) => setAdmissionYear(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="예: 2026"
                    inputMode="numeric"
                    maxLength={4}
                  />
                  <HelperText>
                    수험번호 신입생과 해당 학번 재학생이 모두 포함돼요.
                  </HelperText>
                </>
              )}
              {yearAxis === "FRESHMAN_ONLY" && (
                <HelperText>
                  아직 정식 학번으로 승격되지 않은 예비 신입생 계정만 대상이에요.
                </HelperText>
              )}
            </Field>

            {/* 예상 대상자 수 */}
            <CountBanner>
              <span>현재 조건 대상자</span>
              <strong>
                {!resolvedPayload.ready
                  ? "대상을 선택해주세요"
                  : isCounting
                    ? "계산 중..."
                    : eligibleCount !== null
                      ? `${eligibleCount}명`
                      : "-"}
              </strong>
            </CountBanner>

            <Divider />

            <Field>
              <FieldLabel>방 제목</FieldLabel>
              <InputBox
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 2026 컴퓨터공학부 신입생 톡방"
                maxLength={50}
              />
            </Field>

            <Field>
              <FieldLabel>방 소개 (선택)</FieldLabel>
              <InputBox
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="채팅방 목적을 짧게 적어주세요"
                maxLength={200}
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
                <FieldLabel>최대 인원 (2~5000)</FieldLabel>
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
                <span>자동참여 사용 (자발적 퇴장 시 재초대 안 함)</span>
              </CheckItem>
              <CheckItem>
                <input
                  type="checkbox"
                  checked={discoverable}
                  onChange={(e) => setDiscoverable(e.target.checked)}
                />
                <span>오픈채팅방 둘러보기에 공개 (비대상자도 열람)</span>
              </CheckItem>
            </CheckList>

            {submitError && <ErrorBox>{submitError}</ErrorBox>}
          </Body>

          <Footer>
            <SecondaryBtn
              type="button"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              취소
            </SecondaryBtn>
            <PrimaryBtn
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? "생성 중..." : "방 만들기"}
            </PrimaryBtn>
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
  max-width: 520px;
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
  min-width: 72px;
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

const SelectBox = styled.select`
  display: inline-flex;
  align-items: center;
  width: 100%;
  height: 42px;
  padding: 0 36px 0 12px;
  box-sizing: border-box;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background-color: var(--bg-base);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 16px 16px;
  appearance: none;
  -webkit-appearance: none;
  color: var(--text-primary);
  font-size: 14px;
  white-space: nowrap;
  outline: none;
  cursor: pointer;

  &::picker-icon {
    display: none;
  }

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

const CountBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  font-size: 13px;
  color: var(--text-secondary);

  strong {
    color: var(--text-primary);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
`;

const Divider = styled.hr`
  width: 100%;
  border: none;
  border-top: 1px solid var(--border-default);
  margin: 2px 0;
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

const ErrorBox = styled.div`
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(240, 68, 82, 0.08);
  color: #c92a38;
  font-size: 13px;
`;

const Footer = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.6fr;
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
