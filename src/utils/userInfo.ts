import { resolveGlobalChatMode } from "@/utils/chatNotificationMode";
import { UserInfo, UserInfoInput } from "@/types/members";
import anonymousProfileImg from "@/resources/assets/illustrations/common/anonymous-profile.svg";
import { torchAiLogo } from "@/resources/assets/illustrations/ai";

export const DEFAULT_PROFILE_IMAGE_ID = 1;
export const ANONYMOUS_PROFILE_IMAGE_ID = -1;
export const OFFICIAL_AI_PROFILE_IMAGE_ID = -2;

export const resolveProfileImageUrl = (
  fireId?: number | null,
  isAnonymous?: boolean,
): string => {
  if (fireId === OFFICIAL_AI_PROFILE_IMAGE_ID) {
    return torchAiLogo;
  }
  if (isAnonymous === true || fireId === ANONYMOUS_PROFILE_IMAGE_ID) {
    return anonymousProfileImg;
  }
  const safeId = normalizeProfileImageId(fireId, DEFAULT_PROFILE_IMAGE_ID);
  return `https://portal.inuappcenter.kr/images/profile/${safeId}`;
};

export const normalizeOptionalText = (
  value: string | null | undefined,
): string => (typeof value === "string" ? value : "");

export const normalizeProfileImageId = (
  fireId: number | null | undefined,
  fallback: number = 0,
): number =>
  typeof fireId === "number" && Number.isInteger(fireId) && fireId > 0
    ? fireId
    : fallback;

export const normalizeUserInfo = (userInfo?: UserInfoInput | null): UserInfo => {
  const id =
    typeof userInfo?.id === "number" && Number.isFinite(userInfo.id)
      ? userInfo.id
      : 0;

  return {
    id,
    nickname: normalizeOptionalText(userInfo?.nickname),
    department: normalizeOptionalText(userInfo?.department),
    departmentCode: normalizeOptionalText(userInfo?.departmentCode),
    studentId: normalizeOptionalText(userInfo?.studentId),
    fireId: normalizeProfileImageId(
      userInfo?.fireId,
      id > 0 ? DEFAULT_PROFILE_IMAGE_ID : 0,
    ),
    role: normalizeOptionalText(userInfo?.role),
    chatPushEnabled: !!userInfo?.chatPushEnabled,
    chatNotificationMode: resolveGlobalChatMode(userInfo ?? undefined),
    nearbyVisibility: !!userInfo?.nearbyVisibility,
    realName: normalizeOptionalText(userInfo?.realName).trim(),
    needsRealName: !!userInfo?.needsRealName,
    joinedAt: userInfo?.joinedAt ?? undefined,
    termsAgreed: userInfo?.termsAgreed ?? undefined,
    memberType: userInfo?.memberType ?? 'STUDENT',
    onboardingCompleted: userInfo?.onboardingCompleted ?? true,
    needsOnboarding: userInfo?.needsOnboarding ?? false,
    isAcademicVerified: !!userInfo?.isAcademicVerified,
    realNameEditCount:
      typeof userInfo?.realNameEditCount === "number" &&
      Number.isFinite(userInfo.realNameEditCount)
        ? userInfo.realNameEditCount
        : 0,
    canEditRealName:
      typeof userInfo?.canEditRealName === "boolean"
        ? userInfo.canEditRealName
        : true,
    examNo: normalizeOptionalText(userInfo?.examNo),
    signupSource: userInfo?.signupSource === "SUGANG" ? "SUGANG" : "INTIP",
    intipJoinedAt: userInfo?.intipJoinedAt ?? undefined,
    isIntipMember:
      typeof userInfo?.isIntipMember === "boolean"
        ? userInfo.isIntipMember
        : true,
  };
};
