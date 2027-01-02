import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
import { effects } from "@/styles/effects";
import { typography } from "@/styles/typography";
import { useEffect, useState } from "react";
import {
  getMembers,
  putMemberRealName,
  patchSchoolDepartment,
  putMembers,
} from "@/apis/members";
import useUserStore from "@/stores/useUserStore";
import {
  getSchoolDepartments,
  SchoolDepartment,
} from "@/apis/departments";
import { DESKTOP_MEDIA } from "@/styles/responsive";
import { mixpanelTrack } from "@/utils/mixpanel";
import {
  DEFAULT_PROFILE_IMAGE_ID,
  normalizeOptionalText,
  normalizeProfileImageId,
} from "@/utils/userInfo";
import {
  NICKNAME_MAX_LENGTH,
  validateNickname,
} from "@/utils/onboardingValidation";
import { showToast } from "@/utils/toast";
import { UserInfoInput } from "@/types/members";
import Icon from "@/components/common/Icon";
import TermsAgreement, {
  hasAgreedToTerms,
  recordTermsAgreement,
} from "@/components/common/TermsAgreement";
import DepartmentSelectSheet from "@/components/mobile/onboarding/DepartmentSelectSheet";
import { ROUTES } from "@/constants/routes";
import { consumePendingReturnPath } from "@/utils/pendingReturnPath";

const PROFILE_IMAGE_IDS = Array.from({ length: 12 }, (_, index) => index + 1);
const MAX_REAL_NAME_LENGTH = 30;
/** 실명: 2~30자, 한글·영문·공백 (API v3.4 3-13) */
const REAL_NAME_PATTERN = /^[가-힣a-zA-Z ]{2,30}$/;

const getProfileImageUrl = (fireId: number) =>
  `https://portal.inuappcenter.kr/images/profile/${fireId}`;

export default function UserModify() {
  const { setUserInfo, userInfo } = useUserStore();
  const [nickname, setNickname] = useState(() =>
    normalizeOptionalText(userInfo.nickname),
  );
  const [nicknameTouched, setNicknameTouched] = useState(false);
  const [realName, setRealName] = useState(() => userInfo.realName);
  const [fireId, setFireId] = useState(() =>
    normalizeProfileImageId(userInfo.fireId, DEFAULT_PROFILE_IMAGE_ID),
  );
  const [departmentCode, setDepartmentCode] = useState(() =>
    normalizeOptionalText(userInfo.departmentCode),
  );
  const [departments, setDepartments] = useState<SchoolDepartment[]>([]);
  const [isDepartmentLoading, setIsDepartmentLoading] = useState(true);
  const [isDepartmentSheetOpen, setIsDepartmentSheetOpen] = useState(false);
  const [departmentError, setDepartmentError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const navigate = useNavigate();

  // 최초 로그인 사용자(학과 미등록)에게만 이 화면에서 EULA 동의를 받는다.
  // 이미 학과가 등록된 기존 사용자는 평소처럼 프로필만 수정한다.
  const needsTermsAgreement =
    userInfo.id !== 0 &&
    !normalizeOptionalText(userInfo.department) &&
    !hasAgreedToTerms();

  useEffect(() => {
    setNickname(normalizeOptionalText(userInfo.nickname));
    setFireId(
      normalizeProfileImageId(userInfo.fireId, DEFAULT_PROFILE_IMAGE_ID),
    );
    setDepartmentCode(normalizeOptionalText(userInfo.departmentCode));
    setRealName(userInfo.realName);
  }, [
    userInfo.departmentCode,
    userInfo.fireId,
    userInfo.nickname,
    userInfo.realName,
  ]);

  useEffect(() => {
    let isMounted = true;

    const loadDepartments = async () => {
      try {
        const response = await getSchoolDepartments();
        if (isMounted) {
          setDepartments(response.data);
        }
      } catch (error) {
        console.error("학과 목록 조회 실패", error);
        if (isMounted) {
          showToast("학과 목록을 불러오지 못했어요. 잠시 후 다시 시도해주세요.");
        }
      } finally {
        if (isMounted) {
          setIsDepartmentLoading(false);
        }
      }
    };

    void loadDepartments();
    return () => {
      isMounted = false;
    };
  }, []);

  const originalNickname = normalizeOptionalText(userInfo.nickname).trim();
  const originalDepartmentCode = normalizeOptionalText(userInfo.departmentCode);
  const trimmedNickname = normalizeOptionalText(nickname).trim();
  const selectedDepartment = departments.find(
    (item) => item.code === departmentCode,
  );
  const departmentName = selectedDepartment?.name ?? userInfo.department;
  const selectedFireId = normalizeProfileImageId(
    fireId,
    DEFAULT_PROFILE_IMAGE_ID,
  );
  const nicknameLength = nickname.length;
  const hasNicknameChanged = trimmedNickname !== originalNickname;
  const hasDepartmentChanged = departmentCode !== originalDepartmentCode;
  const hasValidDepartmentChange =
    hasDepartmentChanged && Boolean(departmentCode);
  const hasImageChanged =
    selectedFireId !==
    normalizeProfileImageId(userInfo.fireId, DEFAULT_PROFILE_IMAGE_ID);
  const isRealNameLocked =
    Boolean(userInfo.realName) && userInfo.canEditRealName === false;
  const trimmedRealName = realName.trim();
  const hasRealNameChanged =
    !isRealNameLocked && trimmedRealName !== userInfo.realName;

  // 인라인 검증: 이름은 비워 두면 삭제(수집 동의 철회), 닉네임은 변경 시에만 공용 규칙 검사
  const realNameError =
    hasRealNameChanged &&
    trimmedRealName &&
    !REAL_NAME_PATTERN.test(trimmedRealName)
      ? "한글·영문 2~30자로 입력해주세요."
      : "";
  const nicknameError = !trimmedNickname
    ? nicknameTouched
      ? "닉네임을 입력해주세요."
      : ""
    : hasNicknameChanged
      ? validateNickname(trimmedNickname, userInfo.studentId)
      : "";

  const hasChanges =
    hasNicknameChanged ||
    hasValidDepartmentChange ||
    hasImageChanged ||
    hasRealNameChanged;

  // 약관 동의가 필요한 상태라면 변경사항이 없어도 저장(동의)할 수 있어야 한다.
  const canSubmit =
    (hasChanges || needsTermsAgreement) &&
    (!needsTermsAgreement || agreedToTerms) &&
    Boolean(trimmedNickname) &&
    !realNameError &&
    !nicknameError;

  const handleModifyClick = async () => {
    if (isSaving || !canSubmit) {
      return;
    }

    if (needsTermsAgreement && !agreedToTerms) {
      showToast("이용약관 및 개인정보 처리방침에 동의해주세요.");
      return;
    }

    if (needsTermsAgreement && !departmentCode) {
      setDepartmentError("학과를 선택해주세요.");
      return;
    }

    try {
      setIsSaving(true);

      const updatedNickname = hasNicknameChanged ? trimmedNickname : null;
      let updatedUserInfo: UserInfoInput = {
        ...userInfo,
        nickname: updatedNickname ?? originalNickname,
        department: departmentName,
        departmentCode,
        fireId: selectedFireId,
      };

      if (hasNicknameChanged || hasImageChanged) {
        const response = await putMembers(updatedNickname, selectedFireId);
        updatedUserInfo = {
          ...updatedUserInfo,
          id: response.data,
        };
      }

      if (hasValidDepartmentChange) {
        const response = await patchSchoolDepartment(departmentCode);
        updatedUserInfo = response.data;
      }

      if (hasRealNameChanged) {
        // 웹은 직접 입력만 지원한다(자동 입력은 앱 전용).
        // 지울 때(빈 문자열)는 출처 없이 보낸다.
        await putMemberRealName(
          trimmedRealName
            ? { realName: trimmedRealName, realNameSource: "MANUAL" }
            : { realName: "" },
        );
        updatedUserInfo = {
          ...updatedUserInfo,
          realName: trimmedRealName,
          needsRealName: false,
        };
        if (trimmedRealName) mixpanelTrack.realNameSaved("MANUAL");
        try {
          const memberRes = await getMembers();
          updatedUserInfo = memberRes.data;
        } catch (syncError) {
          console.debug("[UserModify] post-realName member sync error:", syncError);
        }
      }

      // 믹스패널 트래킹: 어떤 필드가 수정되었는지 기록
      const updatedFields: string[] = [];
      if (hasNicknameChanged) updatedFields.push("nickname");
      if (hasValidDepartmentChange) updatedFields.push("department");
      if (hasImageChanged) updatedFields.push("profile_image");
      if (hasRealNameChanged) updatedFields.push("real_name");

      if (updatedFields.length > 0) {
        mixpanelTrack.profileUpdated(updatedFields);
      }

      setUserInfo(updatedUserInfo);

      if (needsTermsAgreement) {
        recordTermsAgreement();
        mixpanelTrack.onboardingProfileCompleted({
          hasDepartment: !!updatedUserInfo.department,
          hasRealName: !!trimmedRealName,
          nicknameChanged: hasNicknameChanged,
        });
        showToast("프로필 설정을 마쳤어요");
        // 시간 맞추기 참여 링크로 들어와 가입한 사람은 원래 조율로 돌려보낸다.
        navigate(consumePendingReturnPath() ?? ROUTES.HOME, { replace: true });
        return;
      }

      showToast("프로필을 저장했어요");

      // 이름 설정으로 강제 이동되어 온 경우에는 원래 보던 화면으로 돌려보낸다.
      const pendingReturnPath = consumePendingReturnPath();
      if (pendingReturnPath) {
        navigate(pendingReturnPath);
      } else if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate(ROUTES.MYPAGE.ROOT, { replace: true });
      }
    } catch (error: unknown) {
      console.error("회원정보 수정 실패", error);
      const errorResponse =
        typeof error === "object" && error !== null
          ? (
              error as {
                response?: {
                  data?: { code?: string; message?: string; msg?: string };
                };
              }
            ).response?.data
          : undefined;
      const isForbiddenCode = errorResponse?.code === "INVALID_NICKNAME_KEYWORD";

      if (isForbiddenCode) {
        showToast(
          "사칭 방지를 위해 '알림', '운영진', '시스템' 같은 단어는 닉네임으로 쓸 수 없어요.",
        );
      } else {
        // 회원 API는 사유를 msg로 내려 준다(예: 실명 형식 오류).
        showToast(
          errorResponse?.message ||
            errorResponse?.msg ||
            "프로필을 저장하지 못했어요. 잠시 후 다시 시도해주세요.",
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <UserModifyWrapper>
      <PreviewCard>
        <PreviewAvatar>
          <img
            src={getProfileImageUrl(selectedFireId)}
            alt="선택한 프로필 이미지"
          />
        </PreviewAvatar>
        <PreviewText>
          <PreviewName>
            {trimmedRealName || trimmedNickname || "이름 없음"}
          </PreviewName>
          <PreviewMeta>
            {trimmedRealName
              ? `${trimmedNickname || "닉네임 없음"} · ${departmentName || "학과 미선택"}`
              : departmentName || "학과를 아직 선택하지 않았어요"}
          </PreviewMeta>
        </PreviewText>
      </PreviewCard>

      <FormCard>
        <FieldBlock>
          <FieldHeader>
            <FieldLabel htmlFor="profile-real-name">이름</FieldLabel>
            <FieldCounter>
              {realName.length}/{MAX_REAL_NAME_LENGTH}
            </FieldCounter>
          </FieldHeader>
          <StyledInput
            id="profile-real-name"
            value={realName}
            onChange={(event) => setRealName(event.target.value)}
            placeholder="실명을 입력해주세요"
            maxLength={MAX_REAL_NAME_LENGTH}
            autoComplete="name"
            disabled={isRealNameLocked}
            $hasError={Boolean(realNameError)}
          />
          {realNameError ? (
            <ErrorText role="alert">{realNameError}</ErrorText>
          ) : (
            <FieldHelp>
              {isRealNameLocked && userInfo.isAcademicVerified
                ? "포털 학적 정보로 인증된 이름은 변경할 수 없어요."
                : isRealNameLocked
                  ? "이름 수정 횟수(1회)를 모두 사용했어요. 변경이 필요하면 포털 연동을 이용해주세요."
                  : userInfo.realName
                    ? "친구·채팅·시간 맞추기에서 닉네임 대신 보여요. 직접 입력한 이름은 1회만 수정할 수 있어요."
                    : "친구·채팅·시간 맞추기에서 닉네임 대신 보여요. 게시판에는 쓰이지 않아요."}
            </FieldHelp>
          )}
        </FieldBlock>

        <FieldDivider />

        <FieldBlock>
          <FieldHeader>
            <FieldLabel htmlFor="profile-nickname">닉네임</FieldLabel>
            <FieldCounter>
              {nicknameLength}/{NICKNAME_MAX_LENGTH}
            </FieldCounter>
          </FieldHeader>
          <StyledInput
            id="profile-nickname"
            value={nickname}
            onChange={(event) => {
              setNicknameTouched(true);
              setNickname(event.target.value);
            }}
            onBlur={() => setNicknameTouched(true)}
            placeholder="닉네임을 입력해주세요"
            maxLength={NICKNAME_MAX_LENGTH}
            $hasError={Boolean(nicknameError)}
          />
          {nicknameError ? (
            <ErrorText role="alert">{nicknameError}</ErrorText>
          ) : (
            <FieldHelp>커뮤니티와 프로필에 표시되는 이름이에요.</FieldHelp>
          )}
        </FieldBlock>

        <FieldDivider />

        <FieldBlock>
          <FieldHeader>
            <FieldLabel htmlFor="profile-department">학과(주전공)</FieldLabel>
          </FieldHeader>
          <DepartmentTrigger
            id="profile-department"
            type="button"
            disabled={isDepartmentLoading}
            $hasValue={Boolean(departmentCode)}
            $hasError={Boolean(departmentError)}
            onClick={() => setIsDepartmentSheetOpen(true)}
          >
            <DepartmentTriggerText $placeholder={!departmentCode}>
              {isDepartmentLoading
                ? "학과 목록을 불러오는 중"
                : selectedDepartment?.name ||
                  userInfo.department ||
                  "학과를 선택해주세요"}
            </DepartmentTriggerText>
            <Icon name="chevron-right" size={18} color="var(--text-tertiary)" />
          </DepartmentTrigger>
          {departmentError ? (
            <ErrorText role="alert">{departmentError}</ErrorText>
          ) : (
            <FieldHelp>
              학과를 바꾸면 이전 학과·단과대 톡방에서 자동으로 나가고, 새 소속
              톡방에 참여돼요.
            </FieldHelp>
          )}
        </FieldBlock>
      </FormCard>

      <FormCard>
        <SectionTitle>프로필 이미지</SectionTitle>
        <ImageSelection>
          {PROFILE_IMAGE_IDS.map((id) => {
            const isSelected = id === selectedFireId;

            return (
              <ImageOption
                key={id}
                type="button"
                $selected={isSelected}
                aria-pressed={isSelected}
                onClick={() => setFireId(id)}
              >
                <div className="image-frame">
                  <img
                    src={getProfileImageUrl(id)}
                    alt={`프로필 이미지 ${id}`}
                  />
                </div>
              </ImageOption>
            );
          })}
        </ImageSelection>
      </FormCard>

      {needsTermsAgreement && (
        <FormCard>
          <FieldBlock>
            <SectionTitle>이용약관 동의</SectionTitle>
            <FieldHelp>INTIP을 이용하려면 약관에 동의해야 해요.</FieldHelp>
          </FieldBlock>
          <TermsAgreement
            checked={agreedToTerms}
            onChange={setAgreedToTerms}
          />
        </FormCard>
      )}

      <SubmitArea>
        <SubmitButton
          type="button"
          disabled={!canSubmit || isSaving}
          onClick={handleModifyClick}
        >
          {isSaving
            ? "저장하는 중"
            : needsTermsAgreement
              ? "동의하고 시작하기"
              : "저장하기"}
        </SubmitButton>
      </SubmitArea>

      <DepartmentSelectSheet
        open={isDepartmentSheetOpen}
        departments={departments}
        selectedCode={departmentCode}
        onSelect={(dept) => {
          setDepartmentCode(dept.code);
          setDepartmentError("");
          setIsDepartmentSheetOpen(false);
        }}
        onClose={() => setIsDepartmentSheetOpen(false)}
      />
    </UserModifyWrapper>
  );
}

const UserModifyWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
  /* 하단 고정 버튼 영역만큼 여백 확보 */
  padding-bottom: 104px;

  @media ${DESKTOP_MEDIA} {
    padding-bottom: 120px;
  }
`;

const PreviewCard = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  border-radius: 20px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
`;

const PreviewAvatar = styled.div`
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: var(--radius-full);
  overflow: hidden;
  border: 1px solid var(--border-default);
  background: var(--bg-subtle);

  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }
`;

const PreviewText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const PreviewName = styled.strong`
  color: var(--text-primary);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PreviewMeta = styled.span`
  color: var(--text-tertiary);
  font-size: 13px;
  line-height: 1.45;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const FormCard = styled.section`
  width: 100%;
  padding: 20px;
  box-sizing: border-box;
  border-radius: 20px;
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SectionTitle = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-primary);
`;

const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FieldDivider = styled.div`
  height: 1px;
  background: var(--bg-muted);
`;

const FieldHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const FieldLabel = styled.label`
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-primary);
`;

const FieldCounter = styled.span`
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const FieldHelp = styled.p`
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-tertiary);
  word-break: keep-all;
`;

const ErrorText = styled.p`
  margin: 0;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--text-error);
  word-break: keep-all;
`;

const StyledInput = styled.input<{ $hasError?: boolean }>`
  width: 100%;
  padding: 12px 14px;
  box-sizing: border-box;
  border-radius: 12px;
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 500;
  line-height: 1.4;
  background: var(--bg-subtle);
  border: 1px solid
    ${({ $hasError }) =>
      $hasError ? "var(--border-error)" : "var(--border-default)"};
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;

  &:focus {
    outline: none;
    border-color: ${({ $hasError }) =>
      $hasError ? "var(--border-error)" : "var(--border-brand)"};
    background: var(--bg-base);
  }

  &::placeholder {
    color: var(--text-disabled);
    font-weight: 400;
  }

  &:disabled {
    background: var(--bg-muted);
    color: var(--text-tertiary);
    border-color: var(--border-default);
    cursor: not-allowed;
  }
`;

const DepartmentTrigger = styled.button<{
  $hasValue: boolean;
  $hasError?: boolean;
}>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 12px 14px;
  box-sizing: border-box;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid
    ${({ $hasError }) =>
      $hasError ? "var(--border-error)" : "var(--border-default)"};
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;

  &:active:not(:disabled) {
    background: var(--bg-muted);
  }

  &:focus-visible {
    outline: none;
    border-color: var(--border-brand);
    background: var(--bg-base);
  }

  &:disabled {
    cursor: default;
    opacity: 0.7;
  }
`;

const DepartmentTriggerText = styled.span<{ $placeholder?: boolean }>`
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: ${({ $placeholder }) => ($placeholder ? 400 : 500)};
  line-height: 1.4;
  color: ${({ $placeholder }) =>
    $placeholder ? "var(--text-disabled)" : "var(--text-primary)"};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ImageSelection = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
`;

const ImageOption = styled.button<{ $selected: boolean }>`
  width: 100%;
  min-width: 0;
  cursor: pointer;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  border: none;
  background: transparent;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.96);
  }

  &:focus-visible .image-frame img {
    outline: 2px solid var(--border-brand);
    outline-offset: 2px;
  }

  .image-frame {
    width: 100%;
    max-width: 68px;
    aspect-ratio: 1 / 1;
  }

  .image-frame img {
    width: 100%;
    height: 100%;
    border: 2.5px solid
      ${({ $selected }) =>
        $selected ? "var(--border-brand)" : "var(--border-default)"};
    border-radius: var(--radius-full);
    display: block;
    object-fit: cover;
    box-sizing: border-box;
    transition: border-color 0.15s ease;
  }
`;

const SubmitArea = styled.div`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  width: 100%;
  box-sizing: border-box;
  padding: 12px 16px calc(16px + ${SAFE_AREA.BOTTOM});
  pointer-events: none;
  z-index: 100;

  & > * {
    pointer-events: auto;
  }
`;

const SubmitButton = styled.button`
  box-sizing: border-box;
  width: 100%;
  max-width: 480px;
  height: 48px;
  margin: 0 auto;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 999px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font: inherit;
  ${typography.title3}
  ${effects.elevation1}
  white-space: nowrap;
  text-align: center;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    transform 0.1s ease;

  &:active:not(:disabled) {
    background: var(--interactive-primary-pressed);
    transform: scale(0.98);
  }

  &:disabled {
    cursor: default;
    background: var(--interactive-primary-disabled);
    color: var(--text-disabled);
    box-shadow: none;
  }
`;
