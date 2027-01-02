import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { SAFE_AREA } from "@/styles/safeArea";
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
import { UserInfoInput } from "@/types/members";
import TermsAgreement, {
  hasAgreedToTerms,
  recordTermsAgreement,
} from "@/components/common/TermsAgreement";
import { ROUTES } from "@/constants/routes";
import { consumePendingReturnPath } from "@/utils/pendingReturnPath";

const PROFILE_IMAGE_IDS = Array.from({ length: 12 }, (_, index) => index + 1);
const MAX_NICKNAME_LENGTH = 10;
const MAX_REAL_NAME_LENGTH = 30;
/** 실명: 2~30자, 한글·영문·공백 (API v3.4 3-13) */
const REAL_NAME_PATTERN = /^[가-힣a-zA-Z ]{2,30}$/;

const FORBIDDEN_KEYWORDS = [
  "알림", "공지", "알람", "운영자", "운영진", "관리자", "시스템", "스태프", "어드민",
  "notice", "admin", "system", "staff", "intip", "인팁", "appcenter", "앱센터"
];

const checkForbiddenNickname = (nicknameText: string): boolean => {
  const normalized = nicknameText.replace(/\s+/g, "").toLowerCase();
  return FORBIDDEN_KEYWORDS.some((keyword) => normalized.includes(keyword.toLowerCase()));
};

const getProfileImageUrl = (fireId: number) =>
  `https://portal.inuappcenter.kr/images/profile/${fireId}`;

export default function UserModify() {
  const { setUserInfo, userInfo } = useUserStore();
  const [nickname, setNickname] = useState(() =>
    normalizeOptionalText(userInfo.nickname),
  );
  const [realName, setRealName] = useState(() => userInfo.realName);
  const [fireId, setFireId] = useState(() =>
    normalizeProfileImageId(userInfo.fireId, DEFAULT_PROFILE_IMAGE_ID),
  );
  const [departmentCode, setDepartmentCode] = useState(() =>
    normalizeOptionalText(userInfo.departmentCode),
  );
  const [departments, setDepartments] = useState<SchoolDepartment[]>([]);
  const [isDepartmentLoading, setIsDepartmentLoading] = useState(true);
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
          alert("학과 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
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
  const hasValidDepartmentChange = hasDepartmentChanged && Boolean(departmentCode);
  const hasImageChanged =
    selectedFireId !==
    normalizeProfileImageId(userInfo.fireId, DEFAULT_PROFILE_IMAGE_ID);
  const isRealNameLocked =
    Boolean(userInfo.realName) && userInfo.canEditRealName === false;
  const trimmedRealName = realName.trim();
  const hasRealNameChanged =
    !isRealNameLocked && trimmedRealName !== userInfo.realName;
  const hasChanges =
    hasNicknameChanged ||
    hasValidDepartmentChange ||
    hasImageChanged ||
    hasRealNameChanged;
  // 약관 동의가 필요한 상태라면 변경사항이 없어도 저장(동의)할 수 있어야 한다.
  const canSubmit =
    (hasChanges || needsTermsAgreement) &&
    (!needsTermsAgreement || agreedToTerms);

  const handleModifyClick = async () => {
    if (isSaving || !canSubmit) {
      return;
    }

    if (needsTermsAgreement && !agreedToTerms) {
      alert("이용약관 및 개인정보 처리방침에 동의해주세요.");
      return;
    }

    if (needsTermsAgreement && !departmentCode) {
      alert("학과를 선택해주세요.");
      return;
    }

    if (!trimmedNickname) {
      alert("닉네임을 입력해주세요.");
      return;
    }

    // 닉네임 규칙은 닉네임을 바꿀 때만 본다. 예전 규칙으로 만든 닉네임을 그대로 둔 채
    // 이름·학과만 저장하려는 사람까지 막지 않기 위해서다.
    if (hasNicknameChanged && checkForbiddenNickname(trimmedNickname)) {
      alert("사칭 방지를 위해 '알림', '운영진', '시스템' 등의 단어는 닉네임으로 설정할 수 없습니다.");
      return;
    }

    if (hasNicknameChanged && nicknameLength > MAX_NICKNAME_LENGTH) {
      alert("닉네임은 10자를 초과할 수 없습니다.");
      return;
    }

    // 이름은 비워 두면 삭제(수집 동의 철회)이고, 적었다면 형식을 지켜야 한다.
    if (
      hasRealNameChanged &&
      trimmedRealName &&
      !REAL_NAME_PATTERN.test(trimmedRealName)
    ) {
      alert("이름은 한글·영문 2~30자로 입력해주세요.");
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
        alert("설정이 완료되었습니다. INTIP을 시작해보세요!");
        // 시간 맞추기 참여 링크로 들어와 가입한 사람은 원래 조율로 돌려보낸다.
        navigate(consumePendingReturnPath() ?? ROUTES.HOME, { replace: true });
        return;
      }

      alert("성공적으로 수정되었습니다.");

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
          ? (error as { response?: { data?: { code?: string; message?: string; msg?: string } } }).response?.data
          : undefined;
      const isForbiddenCode = errorResponse?.code === "INVALID_NICKNAME_KEYWORD";

      if (isForbiddenCode) {
        alert("사칭 방지를 위해 '알림', '운영진', '시스템' 등의 단어는 닉네임으로 설정할 수 없습니다.");
      } else {
        // 회원 API는 사유를 msg로 내려 준다(예: 실명 형식 오류).
        alert(
          errorResponse?.message ||
            errorResponse?.msg ||
            "회원정보 수정에 실패했습니다.",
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
          <strong>{trimmedRealName || trimmedNickname || "이름 없음"}</strong>
          <span>
            {trimmedRealName
              ? `${trimmedNickname || "닉네임 없음"} · ${departmentName || "학과 미선택"}`
              : departmentName || "학과를 아직 선택하지 않았어요."}
          </span>
        </PreviewText>
      </PreviewCard>

      <SectionCard>
        <SectionTop>
          <div>
            <h3>이름</h3>
            <p>
              {isRealNameLocked && userInfo.isAcademicVerified
                ? "포털 학적 정보로 인증된 이름은 변경할 수 없어요."
                : isRealNameLocked
                  ? "이름 수정 횟수(1회)를 모두 사용했어요. 변경이 필요하면 포털 연동을 이용해주세요."
                  : userInfo.realName
                    ? "친구·채팅·시간 맞추기에서 닉네임 대신 보여요. 직접 입력한 이름은 1회만 수정할 수 있어요."
                    : "친구·채팅·시간 맞추기에서 닉네임 대신 보여요. 게시판에는 쓰이지 않아요."}
            </p>
          </div>
          <Counter>
            {realName.length}/{MAX_REAL_NAME_LENGTH}
          </Counter>
        </SectionTop>

        <StyledInput
          value={realName}
          onChange={(event) => setRealName(event.target.value)}
          placeholder="실명을 입력해주세요 (비워 두면 닉네임으로 표시)"
          maxLength={MAX_REAL_NAME_LENGTH}
          autoComplete="name"
          disabled={isRealNameLocked}
        />
      </SectionCard>

      <SectionCard>
        <SectionTop>
          <div>
            <h3>닉네임</h3>
            <p>커뮤니티와 프로필에 표시되는 이름이에요.</p>
          </div>
          <Counter>
            {nicknameLength}/{MAX_NICKNAME_LENGTH}
          </Counter>
        </SectionTop>

        <StyledInput
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          placeholder="닉네임을 입력해주세요"
          maxLength={MAX_NICKNAME_LENGTH}
        />
      </SectionCard>

      <SectionCard>
        <SectionTop>
          <div>
            <h3>학과(주전공)</h3>
            <p>
              학과를 바꾸면 이전 학과·단과대 톡방에서 자동으로 나가고, 새 소속
              톡방에 참여돼요.
            </p>
          </div>
        </SectionTop>

        <DepartmentSelect
          value={departmentCode}
          onChange={(event) => setDepartmentCode(event.target.value)}
          disabled={isDepartmentLoading}
        >
          <option value="">
            {isDepartmentLoading ? "학과 목록을 불러오는 중..." : "학과를 선택해주세요"}
          </option>
          {departments.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </DepartmentSelect>
      </SectionCard>

      <SectionCard>
        <SectionTop>
          <div>
            <h3>프로필 이미지</h3>
          </div>
        </SectionTop>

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
      </SectionCard>

      {needsTermsAgreement && (
        <SectionCard>
          <SectionTop>
            <div>
              <h3>이용약관 동의</h3>
              <p>INTIP을 이용하려면 약관에 동의해야 해요.</p>
            </div>
          </SectionTop>

          <TermsAgreement
            checked={agreedToTerms}
            onChange={setAgreedToTerms}
          />
        </SectionCard>
      )}

      <SubmitArea>
        <SubmitButton
          type="button"
          $fullWidth
          disabled={!canSubmit || isSaving}
          onClick={handleModifyClick}
        >
          {isSaving
            ? "저장 중..."
            : needsTermsAgreement
              ? "동의하고 시작하기"
              : "저장하기"}
        </SubmitButton>
      </SubmitArea>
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
  padding-bottom: 120px;

  @media ${DESKTOP_MEDIA} {
    padding-bottom: 140px;
  }
`;

const SectionCard = styled.section`
  width: 100%;
  padding: 20px 18px;
  box-sizing: border-box;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow:
    0 10px 30px rgba(39, 94, 180, 0.08),
    0 2px 6px rgba(15, 23, 42, 0.04);
  border: 1px solid rgba(232, 239, 248, 0.95);
  display: flex;
  flex-direction: column;
  gap: 14px;

  @media ${DESKTOP_MEDIA} {
    padding: 24px 22px;
  }
`;

const SectionTop = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;

  h3 {
    margin: 0;
    font-size: 18px;
    font-weight: 800;
    color: var(--text-primary);
  }

  p {
    margin: 6px 0 0;
    color: var(--text-tertiary);
    font-size: 13px;
    line-height: 1.55;
  }
`;

const Counter = styled.span`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--bg-brand);
  color: var(--text-brand);
  font-size: 12px;
  font-weight: 800;
`;

const StyledInput = styled.input`
  width: 100%;
  padding: 15px 16px;
  box-sizing: border-box;
  border-radius: 16px;
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 700;
  background: var(--bg-subtle);
  border: 1px solid var(--border-brand-subtle);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
    background: var(--bg-base);
  }

  &::placeholder {
    color: var(--text-disabled);
  }

  &:disabled {
    background: var(--bg-muted);
    color: var(--text-tertiary);
    border-color: var(--border-default);
    cursor: not-allowed;
  }

  &[readonly] {
    color: var(--text-secondary);
    cursor: pointer;
  }
`;

const DepartmentSelect = styled.select`
  display: inline-flex;
  align-items: center;
  width: 100%;
  padding: 15px 44px 15px 16px;
  box-sizing: border-box;
  border-radius: 16px;
  color: var(--text-primary);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  background-color: var(--bg-subtle);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 14px center;
  background-size: 16px 16px;
  appearance: none;
  -webkit-appearance: none;
  border: 1px solid var(--border-brand-subtle);
  cursor: pointer;

  &::picker-icon {
    display: none;
  }

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.12);
    background-color: var(--bg-base);
  }

  &:disabled {
    cursor: default;
    color: var(--text-disabled);
  }
`;

const PreviewCard = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border-radius: 20px;
  background: linear-gradient(135deg, var(--bg-brand) 0%, var(--bg-subtle) 100%);
  border: 1px solid rgba(211, 225, 243, 0.95);
`;

const PreviewAvatar = styled.div`
  width: 72px;
  height: 72px;
  flex-shrink: 0;
  border-radius: 50%;

  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    border-radius: 50%;
    box-shadow: 0 8px 18px rgba(64, 113, 185, 0.12);
  }
`;

const PreviewText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;

  strong {
    color: var(--text-primary);
    font-size: 16px;
    font-weight: 800;
    word-break: break-all;
  }

  span {
    color: var(--text-tertiary);
    font-size: 13px;
    line-height: 1.45;
    word-break: break-word;
  }
`;

const ImageSelection = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;

  @media (min-width: 420px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`;

const ImageOption = styled.button<{ $selected: boolean }>`
  width: 100%;
  min-width: 0;
  cursor: pointer;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: none;
  background: transparent;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;

  &:active {
    transform: scale(0.97);
  }

  .image-frame {
    width: 100%;
    max-width: 72px;
    aspect-ratio: 1 / 1;
  }

  .image-frame img {
    width: 100%;
    height: 100%;
    border: 3px solid
      ${({ $selected }) => ($selected ? "var(--border-brand)" : "transparent")};
    border-radius: 50%;
    display: block;
    object-fit: cover;
    box-sizing: border-box;
    box-shadow: ${({ $selected }) =>
      $selected
        ? "0 12px 22px rgba(59, 130, 246, 0.18)"
        : "0 6px 14px rgba(15, 23, 42, 0.08)"};
    transition:
      border-color 0.18s ease,
      box-shadow 0.18s ease;
  }
`;

const SubmitArea = styled.div`
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  /* 내부 여백은 유지하여 버튼이 벽에 붙지 않게 함 */
  padding: 16px 20px calc(16px + ${SAFE_AREA.BOTTOM});
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
  border-top: 1px solid rgba(232, 239, 248, 0.9);
  z-index: 100;
`;

const ActionButton = styled.button<{ $fullWidth?: boolean }>`
  box-sizing: border-box;
  background: linear-gradient(135deg, var(--blue-400) 0%, var(--interactive-primary) 100%);
  color: var(--text-on-brand);
  padding: 14px 18px;
  border-radius: 16px;
  width: ${({ $fullWidth }) => ($fullWidth ? "100%" : "auto")};
  min-width: 104px;
  cursor: pointer;
  border: none;
  font-size: 14px;
  font-weight: 800;
  text-align: center;
  box-shadow: 0 8px 18px rgba(59, 130, 246, 0.24);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    opacity 0.18s ease;

  &:active:not(:disabled) {
    transform: scale(0.98);
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.24);
  }

  &:disabled {
    cursor: default;
    background: var(--blue-100);
    color: var(--text-disabled);
    box-shadow: none;
  }
`;

const SubmitButton = styled(ActionButton)`
  min-height: 54px;
  font-size: 16px;
  max-width: 600px;
  margin: 0 auto;
`;
