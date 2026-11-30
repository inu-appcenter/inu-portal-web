import { useRef, useState } from "react";
import styled from "styled-components";
import BottomSheet from "@/components/common/BottomSheet";
import { PortalSyncConsentSheet } from "@/components/common/PortalSyncConsentSheet";
import OnboardingBottomCTA from "@/components/mobile/onboarding/OnboardingBottomCTA";
import PortalLookupIllustration from "@/components/mobile/onboarding/PortalLookupIllustration";
import {
  Subtitle,
  Title,
  TitleBlock,
} from "@/components/mobile/onboarding/onboardingText";
import {
  checkPortalAccountLinked,
  fetchFullAcademicReportFromApp,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import {
  openPortalAccountSheet,
  usePortalAccountSheetStore,
} from "@/utils/portalAccountSheet";
import {
  hasPortalSyncConsent,
  recordPortalSyncConsent,
} from "@/utils/portalSyncConsent";

type CourseGrades = NonNullable<
  Awaited<ReturnType<typeof fetchFullAcademicReportFromApp>>["data"]
>["courseGrades"];

const ACCOUNT_SHEET_DESCRIPTION =
  "성적을 가져오려면 인천대학교 포털 계정이 필요해요.\n한 번 등록하면 학적·LMS·도서관 기능도 바로 쓸 수 있어요.";

/**
 * confirm: 덮어쓰기 안내 / loading: 성적 불러오는 중 / error: 실패
 * 포털 계정이 없거나 만료되면 전역 포털 계정 등록 시트(openPortalAccountSheet)를 연다.
 * 온보딩 퍼널의 포털 계정 등록(Figma 08 · lookingup 6304:22848)과 같은 시트·문구·버튼을 쓴다.
 */
type Phase = "confirm" | "loading" | "error";

interface PortalGradeImportSheetProps {
  open: boolean;
  onClose: () => void;
  /** 불러온 과목별 성적. 계산기에 넣는 건 페이지가 맡는다. */
  onImported: (courseGrades: CourseGrades) => void;
}

const LOAD_ERROR = "포털 성적을 불러오지 못했어요. 잠시 후 다시 시도해주세요.";

export default function PortalGradeImportSheet({
  open,
  onClose,
  onImported,
}: PortalGradeImportSheetProps) {
  const [phase, setPhase] = useState<Phase>("confirm");
  const [loadError, setLoadError] = useState("");
  const [consentOpen, setConsentOpen] = useState(false);
  /** 방금 포털 계정을 등록한 경우. 이때 AUTH_REQUIRED가 다시 나오면 루프 대신 error 페이즈로 보낸다. */
  const justRegisteredRef = useRef(false);

  // 계정 등록 시트가 열려 있는 동안에는 이 시트를 숨기만 하고 닫지 않는다.
  const accountSheetOpen = usePortalAccountSheetStore((s) => Boolean(s.request));

  const isAppEnv = isMobileAppEnvironment();
  const isLoading = phase === "loading";

  // 닫힐 때마다 처음 상태로 돌린다.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setPhase("confirm");
      setLoadError("");
      justRegisteredRef.current = false;
    }
  }

  function openAccountSheet() {
    openPortalAccountSheet({ description: ACCOUNT_SHEET_DESCRIPTION }).then(
      (linked) => {
        if (linked) {
          justRegisteredRef.current = true;
          void loadGrades();
        } else {
          setPhase("confirm");
        }
      },
    );
  }

  async function loadGrades() {
    setPhase("loading");
    setLoadError("");
    try {
      const res = await fetchFullAcademicReportFromApp();
      if (!res.success || !res.data) {
        if (res.errorCode === "AUTH_REQUIRED") {
          if (justRegisteredRef.current) {
            setLoadError(res.errorMessage || LOAD_ERROR);
            setPhase("error");
            return;
          }
          openAccountSheet();
          return;
        }
        throw new Error(res.errorMessage || LOAD_ERROR);
      }
      onImported(res.data.courseGrades);
    } catch (e) {
      setLoadError(e instanceof Error && e.message ? e.message : LOAD_ERROR);
      setPhase("error");
    }
  }

  async function start() {
    justRegisteredRef.current = false;
    if (!hasPortalSyncConsent()) {
      setConsentOpen(true);
      return;
    }
    const linked = await checkPortalAccountLinked().catch(() => false);
    if (!linked) {
      openAccountSheet();
      return;
    }
    await loadGrades();
  }

  return (
    <>
      <BottomSheet
        open={open && !consentOpen && !accountSheetOpen}
        onOpenChange={(next) => {
          if (!next && !isLoading && !usePortalAccountSheetStore.getState().request) {
            onClose();
          }
        }}
        // 불러오는 중에는 닫지 못하게 한다(응답이 와도 넣을 곳이 없어진다).
        dismissible={!isLoading}
        closeOnBack={!isLoading}
        handle="compact"
      >
        <SheetContent>
          {phase === "confirm" && (
            <>
              <TitleBlock>
                <Title>포털에서 성적을 가져올게요</Title>
                <Subtitle>
                  {
                    "전체 학기 성적표를 불러와 지금 입력된 과목을\n포털 성적으로 모두 바꿔요."
                  }
                </Subtitle>
              </TitleBlock>
              <PortalLookupIllustration />
              {isAppEnv ? (
                <OnboardingBottomCTA
                  placement="inline"
                  caption="계정 정보는 기기에만 저장되며, 포털에 직접 요청합니다."
                  secondary={{ label: "취소", onClick: onClose }}
                  primary={{ label: "가져오기", onClick: () => void start() }}
                />
              ) : (
                <OnboardingBottomCTA
                  placement="inline"
                  caption="포털 성적 가져오기는 INTIP 앱에서 할 수 있어요"
                  primary={{ label: "확인", onClick: onClose }}
                />
              )}
            </>
          )}

          {phase === "loading" && (
            <>
              <TitleBlock>
                <Title>포털에서 성적을 불러오고 있어요</Title>
                <Subtitle>
                  {"학기가 많으면 30초쯤 걸려요.\n이 화면을 닫지 말고 기다려주세요."}
                </Subtitle>
              </TitleBlock>
              <PortalLookupIllustration />
              <OnboardingBottomCTA
                placement="inline"
                primary={{ label: "불러오는 중…", onClick: () => {}, disabled: true }}
              />
            </>
          )}

          {phase === "error" && (
            <>
              <TitleBlock>
                <Title>성적을 불러오지 못했어요</Title>
                <Subtitle>{loadError}</Subtitle>
              </TitleBlock>
              <PortalLookupIllustration />
              <OnboardingBottomCTA
                placement="inline"
                secondary={{ label: "닫기", onClick: onClose }}
                primary={{ label: "다시 시도", onClick: () => void start() }}
              />
            </>
          )}
        </SheetContent>
      </BottomSheet>

      <PortalSyncConsentSheet
        open={consentOpen}
        ctaLabel="동의하고 가져오기"
        onAgree={(choice) => {
          recordPortalSyncConsent(choice);
          setConsentOpen(false);
          void start();
        }}
        onDismiss={() => setConsentOpen(false)}
      />
    </>
  );
}

const SheetContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0 10px;
`;
