import { useEffect, useState } from "react";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { useHeader } from "@/context/HeaderContext";
import {
  getUpcomingLmsAssignments,
  getMyLmsCourses,
  getCourseContents,
  getCourseCompletionMap,
  getCourseGradesOverview,
  LmsAssignmentEvent,
  LmsCourse,
  LmsSection,
  LmsCourseGrade,
  LmsRequestError,
} from "@/apis/lms";
import {
  checkLmsAccountLinked,
  registerLocalWatchJobInApp,
  startLmsDeadlineOngoingBridge,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import { ROUTES } from "@/constants/routes";
import Skeleton from "@/components/common/Skeleton";
import BottomSheet from "@/components/common/BottomSheet";
import Modal from "@/components/common/Modal";
import Icon from "@/components/common/Icon";
import type { FontelloIconName } from "@/components/common/fontelloIcons";
import { typography } from "@/styles/typography";
import {
  Page,
  Section,
  SectionHead,
  Card,
  CardList,
  SegmentedTabs,
  SearchBar,
  FilterChips,
  Tag,
  PillRow,
  PillButton,
  EmptyView,
  EmptyLine,
} from "@/components/mobile/campus/CampusUI";
import { MenuGroup, MenuItem } from "@/components/mobile/mypage/MenuGroup";
import PortalLookupIllustration from "@/components/mobile/onboarding/PortalLookupIllustration";
import { openIntipAppOrStore } from "@/utils/appLauncher";
import { requestPortalSyncConsent } from "@/utils/portalSyncConsent";
import { openPortalAccountSheet } from "@/utils/portalAccountSheet";
import { showToast } from "@/stores/useToastStore";

type LmsTab = "assignments" | "courses" | "grades";
type AssignFilter = "all" | "urgent" | "assign" | "vod" | "quiz";

const LMS_TABS: { value: LmsTab; label: string }[] = [
  { value: "assignments", label: "마감 일정" },
  { value: "courses", label: "수강 강좌" },
  { value: "grades", label: "성적 요약" },
];

const ASSIGN_FILTER_OPTIONS: { value: AssignFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "urgent", label: "3일 이내" },
  { value: "assign", label: "과제" },
  { value: "vod", label: "온라인 강의" },
  { value: "quiz", label: "퀴즈" },
];

const SECTION_COPY: Record<
  LmsTab,
  { ariaLabel: string; title: string; objectParticle: string; emptyIcon: FontelloIconName; emptyTitle: string }
> = {
  assignments: {
    ariaLabel: "다가오는 마감",
    title: "다가오는 마감",
    objectParticle: "을",
    emptyIcon: "calendar-add",
    emptyTitle: "다가오는 마감이 없어요",
  },
  courses: {
    ariaLabel: "수강 중인 강좌",
    title: "수강 중인 강좌",
    objectParticle: "를",
    emptyIcon: "book",
    emptyTitle: "수강 중인 강좌가 없어요",
  },
  grades: {
    ariaLabel: "과목별 성적",
    title: "과목별 성적",
    objectParticle: "을",
    emptyIcon: "file-document",
    emptyTitle: "아직 올라온 성적이 없어요",
  },
};

/** 탭마다 조회가 따로라 오류도 따로 둔다. null이면 정상, 문자열이면 오류 코드 */
type TabErrors = Record<LmsTab, string | null>;
const NO_ERRORS: TabErrors = { assignments: null, courses: null, grades: null };

const errorCodeOf = (e: unknown): string =>
  (e instanceof LmsRequestError && e.code) || "UNKNOWN";

/** "12월 3일 (목) 23:59 마감" 형식 */
function formatDueLine(timesort: number): string {
  const due = new Date(timesort * 1000);
  const date = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(due);
  const time = new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(due);
  return `${date} ${time} 마감`;
}

function getModuleIconName(modname: string): FontelloIconName {
  switch (modname) {
    case "vod":
      return "desktop";
    case "assign":
    case "resource":
    case "folder":
      return "file-document";
    case "quiz":
      return "question-mark-circle";
    default:
      return "book";
  }
}

export default function MobileLmsHubPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<LmsTab>("assignments");
  const [assignments, setAssignments] = useState<LmsAssignmentEvent[]>([]);
  const [courses, setCourses] = useState<LmsCourse[]>([]);
  const [grades, setGrades] = useState<LmsCourseGrade[]>([]);
  // null: 아직 확인 전. 확인 전에는 탭·새로고침을 그리지 않는다.
  const [isLinked, setIsLinked] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<TabErrors>(NO_ERRORS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // 검색 및 필터 상태
  const [assignSearchQuery, setAssignSearchQuery] = useState<string>("");
  const [assignFilter, setAssignFilter] = useState<AssignFilter>("all");
  const [courseSearchQuery, setCourseSearchQuery] = useState<string>("");
  const [gradeSearchQuery, setGradeSearchQuery] = useState<string>("");

  // 안내/경고 공용 모달 상태
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
  }>({
    isOpen: false,
    title: "",
    description: "",
  });

  // 강좌 주차별 상세 바텀시트 상태
  const [selectedCourse, setSelectedCourse] = useState<LmsCourse | null>(null);
  const [courseSections, setCourseSections] = useState<LmsSection[]>([]);
  const [completionMap, setCompletionMap] = useState<Record<number, boolean>>({});
  const [isLoadingCourseDetail, setIsLoadingCourseDetail] = useState<boolean>(false);

  const [courseDetailFailed, setCourseDetailFailed] = useState<boolean>(false);

  const isAppEnv = isMobileAppEnvironment();

  const showAlert = (title: string, description: string) => {
    setAlertModal({ isOpen: true, title, description });
  };

  useHeader({
    title: "이러닝",
    subHeader: null,
    hasback: true,
  });

  const loadData = async () => {
    setIsLoading(true);
    try {
      if (isMobileAppEnvironment()) {
        const linkRes = await checkLmsAccountLinked().catch(() => ({ linked: false }));
        setIsLinked(linkRes.linked);

        if (linkRes.linked) {
          const strict = { throwOnError: true };
          const [assignRes, courseRes, gradeRes] = await Promise.allSettled([
            getUpcomingLmsAssignments(undefined, strict),
            getMyLmsCourses(strict),
            getCourseGradesOverview(strict),
          ]);
          if (assignRes.status === "fulfilled") setAssignments(assignRes.value);
          if (courseRes.status === "fulfilled") setCourses(courseRes.value);
          if (gradeRes.status === "fulfilled") setGrades(gradeRes.value);
          setErrors({
            assignments: assignRes.status === "rejected" ? errorCodeOf(assignRes.reason) : null,
            courses: courseRes.status === "rejected" ? errorCodeOf(courseRes.reason) : null,
            grades: gradeRes.status === "rejected" ? errorCodeOf(gradeRes.reason) : null,
          });
        }
      } else {
        setIsLinked(false);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 포털 계정 등록 시트를 열고, 등록이 끝나면(true) 데이터를 다시 불러온다
  const handleRegisterPortalAccount = async (relink = false) => {
    const linked = await openPortalAccountSheet(relink ? { relink: true } : {});
    // 다시 등록하다 실패하면 기존 계정이 지워져 있을 수 있어 상태를 다시 확인한다.
    if (linked || relink) await loadData();
  };

  const handleAgreeConsent = async () => {
    if (await requestPortalSyncConsent()) await loadData();
  };

  useEffect(() => {
    void loadData();

    const handleOpenModal = () => void handleRegisterPortalAccount();
    window.addEventListener("openLmsAccountModal", handleOpenModal);
    return () => {
      window.removeEventListener("openLmsAccountModal", handleOpenModal);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 강좌 클릭 시 주차별 상세 콘텐츠 로드
  const handleOpenCourseDetail = async (course: LmsCourse) => {
    setSelectedCourse(course);
    setCourseSections([]);
    setCompletionMap({});
    setCourseDetailFailed(false);
    setIsLoadingCourseDetail(true);
    try {
      const [sections, completions] = await Promise.all([
        getCourseContents(course.id, { throwOnError: true }),
        getCourseCompletionMap(course.id).catch(() => ({})),
      ]);
      setCourseSections(sections);
      setCompletionMap(completions);
    } catch (e: unknown) {
      console.error(e);
      setCourseDetailFailed(true);
    } finally {
      setIsLoadingCourseDetail(false);
    }
  };

  // 외부 링크 열기
  const handleOpenUrl = (url?: string) => {
    if (!url) return;
    window.open(url, "_blank");
  };

  // 과제 마감 알림 예약
  const handleRegisterAssignmentReminder = async (item: LmsAssignmentEvent) => {
    if (!isMobileAppEnvironment()) {
      showAlert(
        "모바일 앱 전용 기능",
        "과제 마감 알림 등록은 INTIP 앱에서만 이용할 수 있어요."
      );
      return;
    }

    try {
      const dueTimestamp = item.timesort * 1000;
      const dueIso = new Date(dueTimestamp).toISOString();
      await registerLocalWatchJobInApp({
        watchType: "ASSIGNMENT_REMINDER",
        seatName: `[과제/학습 마감] ${item.course?.fullname || "LMS"}: ${item.name}`,
        endTime: dueIso,
      });

      // 마감까지 3시간 이내로 남은 경우 잠금화면 Now Bar Ongoing 알림 동시 활성화
      const now = Date.now();
      if (dueTimestamp > now && dueTimestamp - now <= 3 * 60 * 60 * 1000) {
        startLmsDeadlineOngoingBridge({
          id: item.id,
          courseName: item.course?.fullname || "LMS",
          itemName: item.name,
          type: item.modulename === "quiz" ? "QUIZ" : item.modulename === "vod" ? "VOD" : "ASSIGNMENT",
          dueTime: dueIso,
          courseId: item.course?.id,
          cmid: item.id,
        }).catch(() => {});
      }

      showToast("마감 알림을 등록했어요.");
    } catch (e: unknown) {
      console.error(e);
      showAlert("알림 등록 실패", "알림 등록에 실패했어요. 잠시 후 다시 시도해주세요.");
    }
  };

  const filteredAssignments = assignments.filter((item) => {
    if (assignSearchQuery.trim()) {
      const q = assignSearchQuery.trim().toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchCourse = item.course?.fullname ? item.course.fullname.toLowerCase().includes(q) : false;
      if (!matchName && !matchCourse) return false;
    }
    if (assignFilter === "urgent") {
      const days = item.daysRemaining;
      if (days === undefined || days > 3) return false;
    } else if (assignFilter === "assign") {
      if (item.modulename !== "assign") return false;
    } else if (assignFilter === "vod") {
      if (item.modulename !== "vod") return false;
    } else if (assignFilter === "quiz") {
      if (item.modulename !== "quiz") return false;
    }
    return true;
  });

  const filteredCourses = courses.filter((c) => {
    if (!courseSearchQuery.trim()) return true;
    const q = courseSearchQuery.trim().toLowerCase();
    const matchName = c.fullname.toLowerCase().includes(q);
    const matchShort = c.shortname ? c.shortname.toLowerCase().includes(q) : false;
    return matchName || matchShort;
  });

  const filteredGrades = grades.filter((g) => {
    if (!gradeSearchQuery.trim()) return true;
    const q = gradeSearchQuery.trim().toLowerCase();
    const matchCourse = courses.find((c) => c.id === g.courseid);
    const name = matchCourse?.fullname || `과목 ID ${g.courseid}`;
    return name.toLowerCase().includes(q);
  });

  const sectionCopy = SECTION_COPY[activeTab];
  const tabError = errors[activeTab];

  const skeletonCards = (
    <CardList aria-busy aria-label="불러오는 중">
      {[1, 2, 3].map((i) => (
        <Card key={i}>
          <CardTopRow>
            <Skeleton width="90px" height="16px" />
            <Skeleton width="48px" height="24px" style={{ borderRadius: "var(--radius-full)" }} />
          </CardTopRow>
          <Skeleton width="70%" height="18px" style={{ marginTop: "8px" }} />
          <Skeleton width="55%" height="14px" style={{ marginTop: "8px" }} />
          <PillRow style={{ marginTop: "16px" }}>
            <Skeleton width="100%" height="44px" style={{ borderRadius: "var(--radius-full)" }} />
            <Skeleton width="100%" height="44px" style={{ borderRadius: "var(--radius-full)" }} />
          </PillRow>
        </Card>
      ))}
    </CardList>
  );

  const errorView = tabError && (
    <EmptyView
      icon="circle-warning"
      title={`${sectionCopy.title}${sectionCopy.objectParticle} 불러오지 못했어요`}
      description={
        tabError === "AUTH_REQUIRED"
          ? "포털 계정을 다시 등록하면\n이어서 볼 수 있어요."
          : "잠시 후 다시 시도해주세요."
      }
      action={
        tabError === "AUTH_REQUIRED"
          ? { label: "포털 계정 다시 등록하기", onClick: () => void handleRegisterPortalAccount(true) }
          : { label: "다시 시도", onClick: () => void loadData() }
      }
    />
  );

  // 연동 여부를 확인하기 전
  if (isLinked === null) return <Page>{skeletonCards}</Page>;

  // 연동 전에는 설명 하나와 버튼 하나만 둔다.
  if (!isLinked) {
    return (
      <Page>
        <EmptyView
          fill
          visual={<PortalLookupIllustration />}
          title="이러닝을 한곳에서 볼 수 있어요"
          description={
            isAppEnv
              ? "포털 계정을 등록하면\n과제 마감과 강좌, 성적을 불러와요."
              : "INTIP 앱에서 이용할 수 있어요."
          }
          action={
            isAppEnv
              ? { label: "포털 계정 등록하기", onClick: () => void handleRegisterPortalAccount() }
              : { label: "앱에서 열기", onClick: () => openIntipAppOrStore("lms") }
          }
        />
      </Page>
    );
  }

  if (!isLoading && Object.values(errors).includes("CONSENT_REQUIRED")) {
    return (
      <Page>
        <EmptyView
          fill
          visual={<PortalLookupIllustration />}
          title="이러닝을 불러오려면 동의가 필요해요"
          description={"포털 정보 불러오기에 동의하면\n과제 마감과 강좌, 성적을 볼 수 있어요."}
          action={{ label: "동의하고 불러오기", onClick: () => void handleAgreeConsent() }}
        />
      </Page>
    );
  }

  return (
    <Page>
      <SegmentedTabs
        options={LMS_TABS}
        value={activeTab}
        onChange={setActiveTab}
        ariaLabel="이러닝 메뉴"
      />

      {isLoading ? (
        <Section aria-label={sectionCopy.ariaLabel}>
          <SectionHead title={sectionCopy.title} />
          {skeletonCards}
        </Section>
      ) : errorView ? (
        <Section aria-label={sectionCopy.ariaLabel}>{errorView}</Section>
      ) : (
        <>
          {/* ================= 1. 마감 일정 탭 ================= */}
          {activeTab === "assignments" && (
            <Section aria-label={sectionCopy.ariaLabel}>
              <SectionHead
                title={sectionCopy.title}
                count={filteredAssignments.length}
                onRefresh={() => void loadData()}
                refreshing={isLoading}
              />

              {assignments.length > 0 && (
                <>
                  <SearchBar
                    value={assignSearchQuery}
                    onChange={setAssignSearchQuery}
                    placeholder="과제명 또는 강좌명 검색"
                    ariaLabel="과제 검색"
                  />
                  <FilterChips
                    options={ASSIGN_FILTER_OPTIONS}
                    value={assignFilter}
                    onChange={setAssignFilter}
                    ariaLabel="과제 필터"
                  />
                </>
              )}

              {assignments.length === 0 ? (
                <EmptyView icon={sectionCopy.emptyIcon} title={sectionCopy.emptyTitle} />
              ) : filteredAssignments.length === 0 ? (
                <EmptyLine>검색 결과가 없어요.</EmptyLine>
              ) : (
                <CardList>
                  {filteredAssignments.map((item) => (
                    <Card key={item.id}>
                      <CardTopRow>
                        <CourseName>{item.course?.fullname || "강좌"}</CourseName>
                        {item.daysRemaining !== undefined && (
                          <Tag $tone={item.isUrgent ? "danger" : "neutral"}>
                            {item.daysRemaining <= 0 ? "오늘 마감" : `D-${item.daysRemaining}`}
                          </Tag>
                        )}
                      </CardTopRow>

                      <AssignTitle>{item.name}</AssignTitle>

                      <DueLine>{formatDueLine(item.timesort)}</DueLine>

                      <PillRow style={{ marginTop: "16px" }}>
                        {item.url && (
                          <PillButton tone="secondary" full onClick={() => handleOpenUrl(item.url)}>
                            {item.actionName || "바로가기"}
                          </PillButton>
                        )}
                        <PillButton
                          tone="brand"
                          full
                          onClick={() => void handleRegisterAssignmentReminder(item)}
                        >
                          알림 받기
                        </PillButton>
                      </PillRow>
                    </Card>
                  ))}
                </CardList>
              )}
            </Section>
          )}

          {/* ================= 2. 수강 강좌 탭 ================= */}
          {activeTab === "courses" && (
            <Section aria-label={sectionCopy.ariaLabel}>
              <SectionHead
                title={sectionCopy.title}
                count={filteredCourses.length}
                onRefresh={() => void loadData()}
                refreshing={isLoading}
              />

              {courses.length > 0 && (
                <SearchBar
                  value={courseSearchQuery}
                  onChange={setCourseSearchQuery}
                  placeholder="강좌명 또는 학수번호 검색"
                  ariaLabel="강좌 검색"
                />
              )}

              {courses.length === 0 ? (
                <EmptyView icon={sectionCopy.emptyIcon} title={sectionCopy.emptyTitle} />
              ) : filteredCourses.length === 0 ? (
                <EmptyLine>검색 결과가 없어요.</EmptyLine>
              ) : (
                <MenuGroup>
                  {filteredCourses.map((c) => (
                    <MenuItem
                      key={c.id}
                      icon="book"
                      title={c.fullname}
                      description={c.shortname}
                      onClick={() => void handleOpenCourseDetail(c)}
                    />
                  ))}
                </MenuGroup>
              )}
            </Section>
          )}

          {/* ================= 3. 성적 요약 탭 ================= */}
          {activeTab === "grades" && (
            <Section aria-label={sectionCopy.ariaLabel}>
              <SectionHead
                title={sectionCopy.title}
                count={filteredGrades.length}
                onRefresh={() => void loadData()}
                refreshing={isLoading}
              />

              {grades.length > 0 && (
                <SearchBar
                  value={gradeSearchQuery}
                  onChange={setGradeSearchQuery}
                  placeholder="과목명 검색"
                  ariaLabel="과목 검색"
                />
              )}

              {grades.length === 0 ? (
                <EmptyView icon={sectionCopy.emptyIcon} title={sectionCopy.emptyTitle} />
              ) : filteredGrades.length === 0 ? (
                <EmptyLine>검색 결과가 없어요.</EmptyLine>
              ) : (
                <GradeCard>
                  {filteredGrades.map((g, idx) => {
                    const matchCourse = courses.find((c) => c.id === g.courseid);
                    return (
                      <GradeRow key={idx}>
                        <GradeLeft>
                          <GradeName>{matchCourse?.fullname || `과목 ID ${g.courseid}`}</GradeName>
                          {g.rawgrade && <GradeRaw>원점수 {g.rawgrade}</GradeRaw>}
                        </GradeLeft>
                        <GradeValue $missing={!g.grade}>{g.grade || "-"}</GradeValue>
                      </GradeRow>
                    );
                  })}
                </GradeCard>
              )}
            </Section>
          )}
        </>
      )}

      {/* 포털 계정이 연결된 뒤에만 맨 아래에 노출 */}
      {!isLoading && (
        <MenuGroup>
          <MenuItem
            icon="bell"
            title="내 알림"
            info="과제 · 빈자리"
            onClick={() => navigate(ROUTES.MYPAGE.SMART_WATCH)}
          />
        </MenuGroup>
      )}

      {/* ================= 강좌 상세 주차별 콘텐츠 바텀시트 ================= */}
      <BottomSheet
        open={Boolean(selectedCourse)}
        onOpenChange={(open) => {
          if (!open) setSelectedCourse(null);
        }}
        height="85%"
        maxHeight="92%"
        handle="compact"
        showCloseButton={false}
      >
        <SheetContainer>
          <SheetHeader>
            <SheetTitle>{selectedCourse?.fullname}</SheetTitle>
            <SheetSubtitle>주차별 학습 현황</SheetSubtitle>
          </SheetHeader>

          {isLoadingCourseDetail ? (
            <SheetList>
              {[1, 2, 3].map((s) => (
                <SectionGroup key={s}>
                  <Skeleton width="120px" height="16px" style={{ marginBottom: "8px" }} />
                  <ModuleGroup>
                    {[1, 2].map((m) => (
                      <ModuleRow key={m}>
                        <ModuleLeft>
                          <Skeleton width="20px" height="20px" />
                          <Skeleton width="160px" height="16px" />
                        </ModuleLeft>
                        <Skeleton width="56px" height="24px" style={{ borderRadius: "var(--radius-full)" }} />
                      </ModuleRow>
                    ))}
                  </ModuleGroup>
                </SectionGroup>
              ))}
            </SheetList>
          ) : courseDetailFailed ? (
            <EmptyView
              icon="circle-warning"
              title="강좌를 불러오지 못했어요"
              description="잠시 후 다시 시도해주세요."
              action={{
                label: "다시 시도",
                onClick: () => selectedCourse && void handleOpenCourseDetail(selectedCourse),
              }}
            />
          ) : courseSections.length === 0 ? (
            <EmptyLine>등록된 주차별 콘텐츠가 없어요.</EmptyLine>
          ) : (
            <SheetList>
              {courseSections.map((sec) => (
                <SectionGroup key={sec.id}>
                  <WeekName>{sec.name}</WeekName>
                  {sec.modules && sec.modules.length > 0 ? (
                    <ModuleGroup>
                      {sec.modules.map((mod) => {
                        const done = Boolean(completionMap[mod.id]);
                        const statusLabel =
                          mod.modname === "vod"
                            ? done
                              ? "출석 완료"
                              : "미시청"
                            : mod.modname === "assign"
                              ? done
                                ? "제출 완료"
                                : "미제출"
                              : mod.modname === "quiz"
                                ? done
                                  ? "응시 완료"
                                  : "미응시"
                                : null;
                        return (
                          <ModuleRow
                            key={mod.id}
                            role={mod.url ? "link" : undefined}
                            tabIndex={mod.url ? 0 : undefined}
                            onClick={() => handleOpenUrl(mod.url)}
                            onKeyDown={(e) => {
                              if (mod.url && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault();
                                handleOpenUrl(mod.url);
                              }
                            }}
                            $clickable={Boolean(mod.url)}
                          >
                            <ModuleLeft>
                              <Icon
                                name={getModuleIconName(mod.modname)}
                                size={20}
                                color="var(--text-tertiary)"
                              />
                              <ModuleName>{mod.name}</ModuleName>
                            </ModuleLeft>
                            {statusLabel && (
                              <Tag $tone={done ? "brand" : "neutral"}>{statusLabel}</Tag>
                            )}
                          </ModuleRow>
                        );
                      })}
                    </ModuleGroup>
                  ) : (
                    <EmptyLine>등록된 학습 요소가 없어요.</EmptyLine>
                  )}
                </SectionGroup>
              ))}
            </SheetList>
          )}
        </SheetContainer>
      </BottomSheet>

      {/* 안내/경고 공용 모달 */}
      <Modal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal((prev) => ({ ...prev, isOpen: false }))}
        title={alertModal.title}
        description={alertModal.description}
        primaryButton={{
          text: "확인",
          variant: "brand",
          onClick: () => setAlertModal((prev) => ({ ...prev, isOpen: false })),
        }}
      />
    </Page>
  );
}

// ================= STYLES =================

const CardTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
`;

const CourseName = styled.span`
  ${typography.label3}
  flex: 1 1 0;
  min-width: 0;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const AssignTitle = styled.h3`
  ${typography.heading2}
  margin: 4px 0 0;
  color: var(--text-primary);
  word-break: keep-all;
`;

const DueLine = styled.p`
  ${typography.body2}
  margin: 4px 0 0;
  color: var(--text-tertiary);
`;

// 성적 카드: 패딩 0인 카드 안에 행을 쌓는다
const GradeCard = styled(Card)`
  padding: 0;
  overflow: clip;
`;

const GradeRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  min-height: 56px;
  box-sizing: border-box;

  &:not(:last-child) {
    border-bottom: 1px solid var(--border-default);
  }
`;

const GradeLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const GradeName = styled.span`
  ${typography.label1}
  color: var(--text-secondary);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const GradeRaw = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
`;

const GradeValue = styled.span<{ $missing: boolean }>`
  ${typography.heading2}
  flex-shrink: 0;
  color: ${({ $missing }) => ($missing ? "var(--text-disabled)" : "var(--text-brand)")};
`;

// 바텀시트 내부 스타일
const SheetContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
`;

const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 16px;
`;

const SheetTitle = styled.h2`
  margin: 0;
  ${typography.title2}
  color: var(--text-primary);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const SheetSubtitle = styled.p`
  margin: 0;
  ${typography.body2}
  color: var(--text-tertiary);
`;

const SheetList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const SectionGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const WeekName = styled.h3`
  margin: 0;
  ${typography.heading3}
  color: var(--text-secondary);
`;

const ModuleGroup = styled.div`
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-default);
  border-radius: 20px;
  background: var(--bg-base);
  overflow: clip;
`;

const ModuleRow = styled.div<{ $clickable?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  min-height: 56px;
  box-sizing: border-box;
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};

  &:not(:last-child) {
    border-bottom: 1px solid var(--border-default);
  }
`;

const ModuleLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
`;

const ModuleName = styled.span`
  ${typography.body2}
  color: var(--text-primary);
  word-break: keep-all;
  overflow-wrap: anywhere;
`;
