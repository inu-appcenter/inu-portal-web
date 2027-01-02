import React from "react";
import { showConfirm } from "@/stores/useDialogStore";
import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import {
  ExternalLink,
  Phone,
  Mail,
  Calendar,
  Clock,
  LogIn,
  Bell,
  Sliders,
  Layers,
  GraduationCap,
  BookOpen,
  KeyRound,
  Users,
} from "lucide-react";
import {
  FALLBACK_SKY_CONDITION_SLUG,
  PM_GRADE_ILLUSTRATIONS,
  PM_GRADE_SLUGS,
  SKY_CONDITION_SLUGS,
  SKY_ILLUSTRATIONS,
  WEATHER_BACKGROUND,
  type PmGradeName,
  type SkyConditionName,
} from "@/resources/assets/illustrations/weather";
import { ROUTES } from "@/constants/routes";
import { UiComponent } from "@/apis/agent";
import { getLmsDeadlineMeta } from "@/utils/lmsFormat";
import { buildSmartWatchUrl } from "@/utils/watchJobs";
import { mixpanelTrack } from "@/utils/mixpanel";
import SwipeBusWidget from "@/containers/mobile/home/SwipeBusWidget";
import SwipeMenuWidget from "@/containers/mobile/home/SwipeMenuWidget";
import TodayTimetableWidget from "@/components/mobile/home/TodayTimetableWidget";
import SchoolNoticeItem from "@/components/mobile/notice/SchoolNoticeItem";
import EventItem from "@/components/mobile/calendar/EventItem";
import {
  getMyCurrentSeat,
  renewCurrentSeat,
  returnCurrentSeat,
  cancelStudyRoomReservation,
  checkinStudyRoom,
  getReadingRooms,
  getRoomSeats,
  reserveSeat,
  getStudyRooms,
  reserveStudyRoom,
  getStudyRoomDetail,
  LibrarySeat,
  StudyRoomDetail,
} from "@/apis/library";
import { registerLocalWatchJobInApp } from "@/apis/mobileAgentBridge";
import { secureStorage } from "@/utils/secureStorage";

interface Props {
  component?: UiComponent | null;
  components?: UiComponent[] | null;
  onNavigate?: () => void;
}

interface WeatherCardData {
  sky?: string;
  day?: string;
  pm10Grade?: string;
  temperature?: string;
}

interface NoticeItemData {
  id?: number | string;
  category?: string;
  subCategory?: string;
  title?: string;
  createDate?: string;
  date?: string;
  writer?: string;
  isDepartment?: boolean;
  department?: string;
  url?: string;
}

interface NoticeListCardData {
  contents?: NoticeItemData[];
}

interface ScheduleItemData {
  id?: number | string;
  title?: string;
  start?: string;
  startDate?: string;
  end?: string;
  endDate?: string;
  type?: string;
  department?: string | null;
  description?: string | null;
  aiGenerated?: boolean;
  sourceNoticeId?: number | string | null;
  sourceNoticeTitle?: string | null;
  url?: string | null;
}

interface BusHistoryRecord {
  routeNo?: string | number;
  busNumPlate?: string;
  time?: string;
}

interface BusHistoryCardData {
  historyRecords?: BusHistoryRecord[];
  averageIntervalMinutes?: number;
  targetDate?: string;
  tabName?: string;
  stopName?: string;
  category?: string;
}

interface DirectoryContactData {
  id?: number | string;
  phoneNumber?: string;
  officePhoneNumber?: string;
  name?: string;
  position?: string;
  departmentName?: string;
  affiliation?: string;
  detailAffiliation?: string;
  collegeName?: string;
  officeLocation?: string;
  email?: string;
}

interface DirectoryCardData {
  contacts?: DirectoryContactData[];
}

interface KeywordConfirmData {
  isExcluded?: boolean;
  statusText?: string;
  keyword?: string;
  targetName?: string;
}

interface SettingResultData {
  enabled?: boolean;
  title?: string;
  statusText?: string;
  message?: string;
}

interface ReminderSettingData {
  title?: string;
  statusText?: string;
  targetTime?: string;
  repeatTypeDesc?: string;
}

interface MySettingKeyword {
  keywordId?: number | string;
  keyword?: string;
  isExcluded?: boolean;
}

interface MySettingsData {
  chatPushEnabled?: boolean;
  dailyBrief?: {
    timetableDailyBriefEnabled?: boolean;
    timetableDailyBriefTime?: string;
  };
  keywords?: MySettingKeyword[];
}

interface DynamicDataItem {
  name?: string;
  title?: string;
  clubName?: string;
  category?: string;
  subCategory?: string;
  content?: string;
  description?: string;
  createDate?: string;
  date?: string;
}

interface DynamicDataPayload {
  items?: Array<DynamicDataItem | string>;
  title?: string;
  totalCount?: number;
  redirectUrl?: string;
}

interface TimeTableGapItem {
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  gapType?: string;
  durationText?: string;
  beforeLecture?: string;
  afterLecture?: string;
}

interface TimeTableGapData {
  hasTimetable?: boolean;
  dayName?: string;
  isToday?: boolean;
  isDayOff?: boolean;
  lectureCount?: number;
  totalClassText?: string;
  totalGapText?: string;
  statusText?: string;
  gaps?: TimeTableGapItem[];
  hasBigGap?: boolean;
  hasLunchGap?: boolean;
}

interface AcademicInfoData {
  koreanName?: string;
  name?: string;
  studentName?: string;
  korNm?: string;
  studentId?: string;
  id?: string;
  stdNo?: string;
  hakbeon?: string;
  entryYear?: string | number;
  departmentName?: string;
  department?: string;
  dept?: string;
  major?: string;
  deptName?: string;
  collegeName?: string;
  colgNm?: string;
  enrollmentStatus?: string;
  status?: string;
  academicStatus?: string;
  latestEnrollmentChange?: string;
  flSchregModGbn?: string;
  completedSemesterCount?: string | number;
  completedSemesterName?: string;
  grade?: string | number;
  acquiredCredits?: string | number;
  totalCredits?: string | number;
  credits?: string | number;
  gradeAverage?: string | number;
  gpa?: string | number;
  mrksAvg?: string | number;
  advisorProfessorName?: string;
  advisor?: string;
  profNm?: string;
  displayFields?: Record<string, unknown>;
}

interface AcademicFetchFailedData {
  message?: string;
}

interface LibraryRoomItem {
  id: number;
  name?: string;
  isChargeable?: boolean;
  seats?: {
    total?: number;
    occupied?: number;
    available?: number;
  };
  totalSeats?: number;
  occupiedSeats?: number;
  availableSeats?: number;
}

interface LibraryRoomsData {
  rooms?: LibraryRoomItem[];
}

interface LibraryStudyRoomItem {
  id: number;
  name?: string;
  location?: string;
  floor?: { label?: string };
  roomType?: { name?: string };
  quota?: string;
  minQuota?: number;
  maxQuota?: number;
  tags?: string[];
  availableSummary?: string;
  availableHoursSummary?: string;
}

interface LibraryStudyRoomsData {
  rooms?: LibraryStudyRoomItem[];
  notice?: string;
}

interface LibrarySeatConfirmData {
  roomId?: number | string;
  roomName?: string;
  seatNo?: string | number;
}

interface LibraryStudyRoomConfirmData {
  roomId?: number | string;
  roomName?: string;
  date?: string;
  beginTime?: string;
  endTime?: string;
  purpose?: string;
}

interface LibraryClientActionData {
  action?: string;
  chargeId?: number | string;
}

interface LocalWatchActionData {
  roomId?: number | string;
  watchType?: string;
  targetName?: string;
  seatNo?: string;
  targetHour?: number;
  hopeDate?: string;
  durationMinutes?: number | string;
}

interface LmsEventItem {
  id?: number | string;
  timesort?: number;
  name?: string;
  course?: { fullname?: string };
}

interface LmsCourseItem {
  id?: number | string;
  fullname?: string;
  shortname?: string;
}

interface LmsAssignmentsData {
  events?: LmsEventItem[];
  courses?: LmsCourseItem[];
}

interface CampusWatchResultData {
  targetName?: string;
  remainingMinutes?: number;
  job?: { remainingMinutes?: number };
}

interface CampusWatchJobItem {
  id?: number | string;
  status?: string;
  targetName?: string;
  domainDescription?: string;
  remainingMinutes?: number;
}

interface CampusWatchListData {
  jobs?: CampusWatchJobItem[];
}

export const AgentGenerativeCards: React.FC<Props> = ({
  component,
  components,
  onNavigate,
}) => {
  const list =
    components && components.length > 0
      ? components
      : component
        ? [component]
        : [];

  const [activeIndex, setActiveIndex] = React.useState(0);
  const carouselRef = React.useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (!carouselRef.current) return;
    const { scrollLeft, offsetWidth } = carouselRef.current;
    if (offsetWidth > 0) {
      const idx = Math.round(scrollLeft / (offsetWidth * 0.88));
      setActiveIndex(Math.min(idx, list.length - 1));
    }
  };

  if (list.length === 0) return null;

  if (list.length === 1) {
    return <SingleCardItem component={list[0]} onNavigate={onNavigate} />;
  }

  return (
    <CarouselWrapper>
      <CarouselContainer ref={carouselRef} onScroll={handleScroll}>
        {list.map((c, i) => (
          <CarouselSlide key={i}>
            <SingleCardItem component={c} onNavigate={onNavigate} />
          </CarouselSlide>
        ))}
      </CarouselContainer>
      <CarouselDots>
        {list.map((_, i) => (
          <CarouselDot key={i} $active={activeIndex === i} />
        ))}
      </CarouselDots>
    </CarouselWrapper>
  );
};

export const SingleCardItem: React.FC<{
  component: UiComponent;
  onNavigate?: () => void;
}> = ({ component, onNavigate }) => {
  const navigate = useNavigate();

  const handleLinkClick = (url: string) => {
    if (!url) return;
    mixpanelTrack.agentEvent("에이전트 카드 링크 클릭", {
      대상_유형: component.type,
    });

    // 0. 전화걸기(tel:) 및 메일(mailto:) 스키마 처리
    if (url.startsWith("tel:") || url.startsWith("mailto:")) {
      window.location.href = url;
      return;
    }

    // 1. 도서관 스마트 허브 바로가기 처리
    if (url === "/library" || url === ROUTES.SERVICES.LIBRARY) {
      if (onNavigate) onNavigate();
      navigate(ROUTES.SERVICES.LIBRARY);
      return;
    }

    // 2. LMS 스마트 허브 바로가기 처리
    if (url === "/lms" || url === ROUTES.SERVICES.LMS) {
      if (onNavigate) onNavigate();
      navigate(ROUTES.SERVICES.LMS);
      return;
    }

    // 3. 계정 연동 모달 바로가기 이벤트 처리
    if (url === "openLmsAccountModal" || url === "/lms-account") {
      if (onNavigate) onNavigate();
      window.dispatchEvent(new CustomEvent("openPortalAccountModal"));
      return;
    }
    if (url === "openLibraryAccountModal" || url === "/library-account") {
      if (onNavigate) onNavigate();
      window.dispatchEvent(new CustomEvent("openLibraryAccountModal"));
      return;
    }
    if (
      url === "openPortalAccountModal" ||
      url === "/portal-account" ||
      url === "/academic" ||
      url.startsWith("/academic")
    ) {
      if (onNavigate) onNavigate();
      window.dispatchEvent(new CustomEvent("openPortalAccountModal"));
      return;
    }

    let resolvedUrl = url;

    // 4. 경로 보정 및 정규화
    if (resolvedUrl === "/notice" || resolvedUrl.startsWith("/notice/")) {
      resolvedUrl = resolvedUrl.replace("/notice", "/home/notice");
    } else if (resolvedUrl === "/deptnotice" || resolvedUrl.startsWith("/deptnotice?")) {
      resolvedUrl = resolvedUrl.replace("/deptnotice", "/home/deptnotice");
    } else if (resolvedUrl === "/menu" || resolvedUrl.startsWith("/menu?")) {
      resolvedUrl = resolvedUrl.replace("/menu", "/home/menu");
    } else if (resolvedUrl === "/calendar" || resolvedUrl.startsWith("/calendar?")) {
      resolvedUrl = resolvedUrl.replace("/calendar", "/home/calendar");
    } else if (resolvedUrl === "/tips" || resolvedUrl.startsWith("/tips/")) {
      resolvedUrl = resolvedUrl.replace("/tips", "/home/tips");
    } else if (resolvedUrl === "/my-page" || resolvedUrl.startsWith("/my-page")) {
      resolvedUrl = resolvedUrl.replace("/my-page", "/mypage");
    } else if (resolvedUrl.startsWith("/mobile/daily-brief")) {
      resolvedUrl = resolvedUrl.replace("/mobile/daily-brief", "/mypage/notification/daily-brief");
    } else if (resolvedUrl === "/mypage/notification/reminder" || resolvedUrl.startsWith("/mypage/notification/reminder")) {
      resolvedUrl = "/mypage/notification/daily-brief?tab=agent";
    } else if (resolvedUrl === "/mypage/notification/keyword" || resolvedUrl.startsWith("/mypage/notification/keyword")) {
      resolvedUrl = "/mypage/notification";
    }

    if (onNavigate) onNavigate();
    if (resolvedUrl.startsWith("http://") || resolvedUrl.startsWith("https://")) {
      window.open(resolvedUrl, "_blank", "noopener,noreferrer");
    } else {
      navigate(resolvedUrl);
    }
  };

  const busData = component.data as {
    mode?: string;
    tabName?: string;
    stopName?: string;
    category?: "city" | "shuttle";
    cafeteria?: string;
    name?: string;
    targetMeal?: string;
    mealLabel?: string;
    todayDateText?: string;
    statusText?: string;
    todayClasses?: Array<{
      id?: string;
      name?: string;
      location?: string;
      startTime?: string;
      endTime?: string;
      color?: string;
      isOngoing?: boolean;
      isNext?: boolean;
      [key: string]: unknown;
    }>;
  } | undefined;

  // 1. 공식 INTIP 컴포넌트 직접 재사용 (버스, 학식, 시간표)
  if (component.type === "BUS") {
    if (busData?.mode === "HISTORY") {
      return <BusHistoryCard data={component.data} onNavigate={onNavigate} />;
    }
    return (
      <WidgetCardWrapper>
        <SwipeBusWidget
          initialStopName={busData?.tabName || busData?.stopName}
          initialType={busData?.category}
          onNavigate={onNavigate}
        />
      </WidgetCardWrapper>
    );
  }

  if (component.type === "CAFETERIA") {
    return (
      <WidgetCardWrapper>
        <SwipeMenuWidget
          initialCafeteria={busData?.cafeteria || busData?.name}
          initialMealType={busData?.targetMeal || busData?.mealLabel}
          onNavigate={onNavigate}
        />
      </WidgetCardWrapper>
    );
  }

  if (component.type === "TIMETABLE") {
    return (
      <WidgetCardWrapper>
        <TodayTimetableWidget
          customTitle={busData?.todayDateText}
          customStatusText={busData?.statusText}
          customClasses={busData?.todayClasses as React.ComponentProps<typeof TodayTimetableWidget>["customClasses"]}
          onClick={() => {
            if (onNavigate) onNavigate();
            navigate(ROUTES.TIMETABLE.ROOT);
          }}
        />
      </WidgetCardWrapper>
    );
  }

  const renderContent = () => {
    switch (component.type) {
      case "WEATHER":
        return <WeatherCard data={component.data} />;
      case "NOTICE_LIST":
        return (
          <NoticeListCard
            data={component.data}
            onItemClick={(item) => {
              if (onNavigate) onNavigate();
              if (item.isDepartment) {
                if (item.department) {
                  navigate(ROUTES.BOARD.DEPT_NOTICE_DETAIL(item.department));
                } else {
                  navigate(ROUTES.BOARD.DEPT_NOTICE);
                }
              } else if (item.id) {
                navigate(ROUTES.BOARD.NOTICE_DETAIL(item.id));
              } else if (item.url) {
                window.open(item.url, "_blank", "noopener,noreferrer");
              } else {
                navigate(ROUTES.BOARD.NOTICE);
              }
            }}
          />
        );
      case "TIMETABLE_GAP":
        return <TimeTableGapCard data={component.data} />;
      case "SCHEDULE":
        return (
          <ScheduleCard
            data={component.data}
            onClick={() => {
              if (onNavigate) onNavigate();
              navigate(ROUTES.BOARD.CALENDAR);
            }}
          />
        );
      case "DIRECTORY":
        return <DirectoryCard data={component.data} onNavigate={onNavigate} />;
      case "AUTH_REQUIRED":
        return (
          <AuthRequiredCard
            onLoginClick={() => {
              if (onNavigate) onNavigate();
              navigate(ROUTES.LOGIN);
            }}
          />
        );
      case "KEYWORD_CONFIRM":
        return <KeywordConfirmCard data={component.data} />;
      case "SETTING_RESULT":
        return <SettingResultCard data={component.data} />;
      case "REMINDER_SETTING_RESULT":
        return <ReminderSettingResultCard data={component.data} onNavigate={onNavigate} />;
      case "MY_SETTINGS":
        return <MySettingsCard data={component.data} />;
      case "DYNAMIC_DATA":
        return <DynamicDataCard data={component.data} onNavigate={onNavigate} />;
      case "ACADEMIC_INFO":
        return <AcademicInfoCard data={component.data} onNavigate={onNavigate} />;
      case "PORTAL_AUTH_REQUIRED":
        return <PortalAuthRequiredCard data={component.data} onNavigate={onNavigate} />;
      case "ACADEMIC_FETCH_FAILED":
        return <AcademicFetchFailedCard data={component.data} />;
      case "LIBRARY_ROOMS":
        return <LibraryRoomsCard data={component.data} onNavigate={onNavigate} />;
      case "LIBRARY_STUDY_ROOMS":
        return <LibraryStudyRoomsCard data={component.data} onNavigate={onNavigate} />;
      case "LIBRARY_SEAT_CONFIRM":
        return <LibrarySeatConfirmCard data={component.data} onNavigate={onNavigate} />;
      case "LIBRARY_STUDY_ROOM_CONFIRM":
        return <LibraryStudyRoomConfirmCard data={component.data} onNavigate={onNavigate} />;
      case "LIBRARY_AUTH_REQUIRED":
        return <LibraryAuthRequiredCard data={component.data} onNavigate={onNavigate} />;
      case "LIBRARY_CLIENT_ACTION":
        return <LibraryClientActionCard data={component.data} onNavigate={onNavigate} />;
      case "LOCAL_WATCH_ACTION":
        return <LocalWatchActionCard data={component.data} onNavigate={onNavigate} />;
      case "LMS_ASSIGNMENTS":
        return <LmsAssignmentsCard data={component.data} onNavigate={onNavigate} />;
      case "LMS_AUTH_REQUIRED":
      case "LMS_ACTION":
        return <LmsAuthRequiredCard data={component.data} onNavigate={onNavigate} />;
      case "CAMPUS_WATCH_RESULT":
        return <CampusWatchResultCard data={component.data} onNavigate={onNavigate} />;
      case "CAMPUS_WATCH_LIST":
        return <CampusWatchListCard data={component.data} onNavigate={onNavigate} />;
      default:
        return null;
    }
  };

  return (
    <CardContainer>
      {renderContent()}
      {component.link && (
        <CardFooterButton
          type="button"
          onClick={() => handleLinkClick(component.link!.route)}
        >
          <span>{component.link.label}</span>
          <ExternalLink size={14} />
        </CardFooterButton>
      )}
    </CardContainer>
  );
};

/* --- 1. Weather Card --- */
const WeatherCard: React.FC<{ data: unknown }> = ({ data: rawData }) => {
  const data = rawData as WeatherCardData | undefined;
  if (!data) return null;

  const skyKey = data.sky ?? "맑음";
  const skyName = (skyKey in SKY_CONDITION_SLUGS ? skyKey : "맑음") as SkyConditionName;
  const slug = SKY_CONDITION_SLUGS[skyName] ?? FALLBACK_SKY_CONDITION_SLUG;
  const illustration = SKY_ILLUSTRATIONS[slug];
  const isNight = data.day === "night" || data.day === "밤";
  const image = isNight ? illustration?.night : illustration?.day;

  const pmSlug = PM_GRADE_SLUGS[data.pm10Grade as PmGradeName];
  const pm10GradeImage = pmSlug ? PM_GRADE_ILLUSTRATIONS[pmSlug] : undefined;

  const temp = (data.temperature || "").replace(/[°℃]/g, "").trim();

  return (
    <WeatherBox>
      <WeatherBg src={WEATHER_BACKGROUND} alt="" />
      <WeatherInner>
        {image && <WeatherIconImg src={image} alt={data.sky || ""} />}
        <WeatherDetails>
          <WeatherDegreeRow>
            <WeatherDegree>{temp || "-"}</WeatherDegree>
            <WeatherDegreeUnit>°C</WeatherDegreeUnit>
          </WeatherDegreeRow>
          <WeatherStatusRow>
            {pm10GradeImage && <PmIcon src={pm10GradeImage} alt="" />}
            <span>미세먼지 {data.pm10Grade || "-"}</span>
          </WeatherStatusRow>
          <WeatherLocation>연수구 송도동</WeatherLocation>
        </WeatherDetails>
      </WeatherInner>
    </WeatherBox>
  );
};

/* --- 2. Notice List Card --- */
const NoticeListCard: React.FC<{
  data: unknown;
  onItemClick: (item: NoticeItemData) => void;
}> = ({ data, onItemClick }) => {
  const payload = data as NoticeListCardData | NoticeItemData[] | undefined;
  const notices: NoticeItemData[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.contents)
      ? payload.contents
      : [];

  if (notices.length === 0) {
    return <EmptyMessage>조회된 공지사항이 없습니다.</EmptyMessage>;
  }

  return (
    <NoticeListBox>
      {notices.slice(0, 3).map((item, idx) => (
        <SchoolNoticeItem
          key={item.id ?? idx}
          category={item.category || item.subCategory || "공지"}
          title={item.title || ""}
          date={item.createDate || item.date || ""}
          writer={item.writer || ""}
          onClick={() => onItemClick(item)}
        />
      ))}
    </NoticeListBox>
  );
};

/* --- 6. Schedule Card --- */
const ScheduleCard: React.FC<{
  data: unknown;
  onClick?: () => void;
}> = ({ data, onClick }) => {
  const schedules: ScheduleItemData[] = Array.isArray(data)
    ? (data as ScheduleItemData[])
    : [];

  return (
    <ScheduleBox onClick={onClick} style={{ cursor: "pointer" }}>
      <CardHeader>
        <Calendar size={16} color="var(--interactive-primary)" />
        <CardTitle>학사 및 학과 일정</CardTitle>
      </CardHeader>
      {schedules.length === 0 ? (
        <EmptyMessage>예정된 일정이 없습니다.</EmptyMessage>
      ) : (
        <ScheduleList>
          {schedules.slice(0, 4).map((s, idx) => {
            const isDept = s.type === "dept" || Boolean(s.aiGenerated) || Boolean(s.department);
            const eventItemProps = {
              id: s.id ?? idx,
              title: s.title || "",
              start: s.start || s.startDate || "",
              end: s.end || s.endDate || s.start || "",
              type: isDept ? "dept" : "school",
              department: s.department || null,
              description: s.description || null,
              aiGenerated: Boolean(s.aiGenerated),
              sourceNoticeId: s.sourceNoticeId || null,
              sourceNoticeTitle: s.sourceNoticeTitle || null,
              url: s.url || null,
            } as React.ComponentProps<typeof EventItem>;
            return <EventItem key={eventItemProps.id} {...eventItemProps} />;
          })}
        </ScheduleList>
      )}
    </ScheduleBox>
  );
};

/* --- 6-1. Bus History Card --- */
const BusHistoryCard: React.FC<{
  data: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as BusHistoryCardData | undefined;
  if (!data) return null;

  const records: BusHistoryRecord[] = Array.isArray(data.historyRecords) ? data.historyRecords : [];
  const avgMin = data.averageIntervalMinutes || 0;
  const targetDate = data.targetDate || "";
  const tabName = data.tabName || data.stopName || "인천대 버스";

  const handleGoBus = () => {
    if (onNavigate) onNavigate();
    const cat = data.category ? encodeURIComponent(data.category) : "go-school";
    const tab = data.tabName ? encodeURIComponent(data.tabName) : "";
    navigate(`/bus/info?type=${cat}&category=${tab}`);
  };

  return (
    <BusHistoryBox onClick={handleGoBus} style={{ cursor: "pointer" }}>
      <CardHeader>
        <Clock size={16} color="var(--interactive-primary)" />
        <CardTitle>[{tabName}] 과거 버스 시간표 / 배차</CardTitle>
      </CardHeader>

      {avgMin > 0 && (
        <BusAvgBadge>
          <span>동일 요일 최근 4주 평균 배차:</span>
          <strong>약 {avgMin}분</strong>
        </BusAvgBadge>
      )}

      {targetDate && <BusHistoryDateText>기준 일자: {targetDate}</BusHistoryDateText>}

      {records.length === 0 ? (
        <EmptyMessage>해당 일자 버스 정차 이력이 없습니다.</EmptyMessage>
      ) : (
        <BusRecordList>
          {records.slice(0, 4).map((r, idx) => (
            <BusRecordItem key={idx}>
              <BusRouteBadge>{r.routeNo}번</BusRouteBadge>
              <BusPlateText>{r.busNumPlate || ""}</BusPlateText>
              <BusTimeText>{r.time} 정차</BusTimeText>
            </BusRecordItem>
          ))}
        </BusRecordList>
      )}

      <CardFooterLink>
        <span>인입런 버스 정보 바로가기</span>
        <ExternalLink size={13} />
      </CardFooterLink>
    </BusHistoryBox>
  );
};

/* --- 7. Directory Card --- */
const DirectoryCard: React.FC<{
  data: unknown;
  onNavigate?: () => void;
}> = ({ data, onNavigate }) => {
  const payload = data as DirectoryCardData | DirectoryContactData[] | undefined;
  const contacts: DirectoryContactData[] = Array.isArray(payload) ? payload : (payload?.contacts || []);
  const navigate = useNavigate();

  return (
    <DirectoryBox>
      <CardHeader>
        <Phone size={16} color="var(--interactive-primary)" />
        <CardTitle>교내 전화번호부</CardTitle>
      </CardHeader>
      {contacts.length === 0 ? (
        <EmptyMessage>연락처 검색 결과가 없습니다.</EmptyMessage>
      ) : (
        <DirectoryList>
          {contacts.slice(0, 3).map((c, idx) => {
            const phone = c.phoneNumber || c.officePhoneNumber;
            const title = c.name
              ? `${c.name}${c.position ? ` (${c.position})` : ""}`
              : c.departmentName;
            const subtitleParts = [
              c.affiliation,
              c.detailAffiliation,
              c.collegeName,
              c.officeLocation,
            ].filter(Boolean);
            const uniqueSubtitle = Array.from(new Set(subtitleParts)).join(" · ");

            return (
              <DirectoryItem
                key={c.id ?? idx}
                onClick={() => {
                  if (onNavigate) onNavigate();
                  navigate(ROUTES.PHONEBOOK.ROOT);
                }}
                style={{ cursor: "pointer" }}
              >
                <DirectoryMeta>
                  <DeptName>{title}</DeptName>
                  {uniqueSubtitle && <CollegeName>{uniqueSubtitle}</CollegeName>}
                </DirectoryMeta>
                <DirectoryActions onClick={(e) => e.stopPropagation()}>
                  {phone && (
                    <CallButton href={`tel:${phone}`}>
                      <Phone size={12} />
                      <span>{phone}</span>
                    </CallButton>
                  )}
                  {c.email && (
                    <EmailButton href={`mailto:${c.email}`} title={c.email}>
                      <Mail size={12} />
                      <span>이메일</span>
                    </EmailButton>
                  )}
                </DirectoryActions>
              </DirectoryItem>
            );
          })}
        </DirectoryList>
      )}
    </DirectoryBox>
  );
};

/* --- 8. Auth Required Card --- */
const AuthRequiredCard: React.FC<{ onLoginClick: () => void }> = ({ onLoginClick }) => (
  <AuthBox>
    <AuthMessage>시간표 및 학과 맞춤 정보를 확인하려면 로그인이 필요합니다.</AuthMessage>
    <LoginActionBtn type="button" onClick={onLoginClick}>
      <LogIn size={15} />
      <span>로그인하러 가기</span>
    </LoginActionBtn>
  </AuthBox>
);

/* --- 9. Keyword Confirm Card --- */
const KeywordConfirmCard: React.FC<{ data: unknown }> = ({ data: rawData }) => {
  const data = rawData as KeywordConfirmData | undefined;
  if (!data) return null;
  const isExcluded = Boolean(data.isExcluded);

  return (
    <ActionCardBox>
      <CardHeader>
        <Bell size={16} color={isExcluded ? "var(--text-error)" : "var(--interactive-primary)"} />
        <CardTitle>{data.statusText || "키워드 알림 설정"}</CardTitle>
      </CardHeader>
      <KeywordContent>
        <KeywordBadgeRow>
          <KeywordChip $excluded={isExcluded}>
            #{data.keyword}
          </KeywordChip>
          <TargetTag>{data.targetName || "공지사항"}</TargetTag>
        </KeywordBadgeRow>
        <ActionDescription>
          {isExcluded
            ? "이 키워드가 포함된 공지는 알림에서 제외됩니다."
            : "새로운 공지사항이 등록되면 즉시 푸시 알림을 보내드립니다."}
        </ActionDescription>
      </KeywordContent>
    </ActionCardBox>
  );
};

/* --- 10. Setting Result Card --- */
const SettingResultCard: React.FC<{ data: unknown }> = ({ data: rawData }) => {
  const data = rawData as SettingResultData | undefined;
  if (!data) return null;
  const enabled = Boolean(data.enabled);

  return (
    <ActionCardBox>
      <CardHeader>
        <Sliders size={16} color="var(--interactive-primary)" />
        <CardTitle>{data.title || "알림 설정"}</CardTitle>
        <SettingBadge $enabled={enabled}>
          {data.statusText || (enabled ? "켜짐" : "꺼짐")}
        </SettingBadge>
      </CardHeader>
      <ActionDescription>
        {data.message || (enabled ? "설정이 활성화되었습니다." : "설정이 비활성화되었습니다.")}
      </ActionDescription>
    </ActionCardBox>
  );
};

/* --- 10-1. Reminder Setting Result Card --- */
const ReminderSettingResultCard: React.FC<{
  data: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as ReminderSettingData | undefined;
  if (!data) return null;

  return (
    <ActionCardBox>
      <CardHeader>
        <Bell size={16} color="var(--interactive-primary)" />
        <CardTitle>{data.title || "AI 맞춤 알림"}</CardTitle>
        <SettingBadge $enabled={true}>
          {data.statusText || `${data.targetTime || "08:30"} 예약`}
        </SettingBadge>
      </CardHeader>
      <ActionDescription>
        {data.repeatTypeDesc || "평일"} {data.targetTime || "08:30"}에 맞춤 알림이 예약되었어요.
      </ActionDescription>
      <ReminderManageButton
        type="button"
        onClick={() => {
          if (onNavigate) onNavigate();
          navigate(`${ROUTES.MYPAGE.DAILY_BRIEF}?tab=agent`);
        }}
      >
        <span>내 맞춤 알림 관리</span>
        <ExternalLink size={13} />
      </ReminderManageButton>
    </ActionCardBox>
  );
};

const ReminderManageButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 8px;
  padding: 6px 12px;
  background-color: var(--bg-muted);
  color: var(--text-brand);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  width: fit-content;

  &:hover {
    background-color: var(--gray-200);
  }
`;

/* --- 11. My Settings Card --- */
const MySettingsCard: React.FC<{ data: unknown }> = ({ data: rawData }) => {
  const data = rawData as MySettingsData | undefined;
  if (!data) return null;
  const chatPush = Boolean(data.chatPushEnabled);
  const brief = data.dailyBrief;
  const keywords: MySettingKeyword[] = Array.isArray(data.keywords) ? data.keywords : [];

  return (
    <ActionCardBox>
      <CardHeader>
        <Bell size={16} color="var(--interactive-primary)" />
        <CardTitle>내 알림 설정 현황</CardTitle>
      </CardHeader>
      <SettingsList>
        <SettingItemRow>
          <SettingLabel>채팅 푸시 알림</SettingLabel>
          <SettingBadge $enabled={chatPush}>{chatPush ? "켜짐" : "꺼짐"}</SettingBadge>
        </SettingItemRow>
        {brief && (
          <SettingItemRow>
            <SettingLabel>데일리 브리프</SettingLabel>
            <SettingSubText>
              {brief.timetableDailyBriefEnabled ? `매일 ${brief.timetableDailyBriefTime || "08:00"}` : "꺼짐"}
            </SettingSubText>
          </SettingItemRow>
        )}
        <SettingItemRow>
          <SettingLabel>공지 키워드 알림</SettingLabel>
          <SettingSubText>{keywords.length}개 등록됨</SettingSubText>
        </SettingItemRow>
        {keywords.length > 0 && (
          <KeywordsChipsContainer>
            {keywords.slice(0, 6).map((k: MySettingKeyword, idx: number) => (
              <MiniKeywordChip key={k.keywordId ?? idx} $excluded={k.isExcluded}>
                #{k.keyword}
              </MiniKeywordChip>
            ))}
          </KeywordsChipsContainer>
        )}
      </SettingsList>
    </ActionCardBox>
  );
};

/* --- 12. Dynamic Data Card (OpenAPI Discovery) --- */
const DynamicDataCard: React.FC<{
  data: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as DynamicDataPayload | undefined;
  if (!data) return null;

  const items: Array<DynamicDataItem | string> = Array.isArray(data.items) ? data.items : [];
  const title = data.title || "조회 결과";
  const totalCount = data.totalCount ?? items.length;
  const redirectUrl = data.redirectUrl;

  const handleClick = () => {
    if (redirectUrl) {
      if (onNavigate) onNavigate();
      if (redirectUrl.startsWith("http")) {
        window.open(redirectUrl, "_blank", "noopener,noreferrer");
      } else {
        navigate(redirectUrl);
      }
    }
  };

  return (
    <DynamicBox onClick={handleClick} $clickable={Boolean(redirectUrl)}>
      <CardHeader>
        <Layers size={16} color="var(--interactive-primary)" />
        <CardTitle>{title}</CardTitle>
        {totalCount > 0 && <DynamicCountBadge>총 {totalCount}건</DynamicCountBadge>}
      </CardHeader>

      {items.length === 0 ? (
        <EmptyMessage>조회된 내역이 없습니다.</EmptyMessage>
      ) : (
        <DynamicItemList>
          {items.slice(0, 4).map((item, idx) => {
            const obj = typeof item === "string" ? null : item;
            const itemTitle =
              obj?.name || obj?.title || obj?.clubName || (typeof item === "string" ? item : "항목");
            const itemCategory = obj?.category || obj?.subCategory || "";
            const itemContent = obj?.content || obj?.description || "";
            const itemDate = obj?.createDate || obj?.date || "";

            return (
              <DynamicItemRow key={idx}>
                <DynamicItemMain>
                  <DynamicItemTitleRow>
                    {itemCategory && <DynamicCatTag>{itemCategory}</DynamicCatTag>}
                    <DynamicItemTitle>{itemTitle}</DynamicItemTitle>
                  </DynamicItemTitleRow>
                  {itemContent && <DynamicItemSub>{itemContent}</DynamicItemSub>}
                </DynamicItemMain>
                {itemDate && <DynamicItemDate>{itemDate}</DynamicItemDate>}
              </DynamicItemRow>
            );
          })}
        </DynamicItemList>
      )}

      {redirectUrl && (
        <CardFooterLink>
          <span>자세히 보기</span>
          <ExternalLink size={13} />
        </CardFooterLink>
      )}
    </DynamicBox>
  );
};

/* --- Styled Components --- */
const WidgetCardWrapper = styled.div`
  width: 100%;
  max-width: 340px;
  margin-top: 10px;
`;

const CardContainer = styled.div`
  margin-top: 10px;
  background-color: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
  width: 100%;
  max-width: 330px;
`;

const CardFooterButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 14px;
  background-color: var(--bg-subtle);
  border: none;
  border-top: 1px solid var(--border-default);
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-brand);
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--bg-muted);
  }
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
`;

const CardTitle = styled.span`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
`;

const EmptyMessage = styled.p`
  font-size: 13px;
  color: var(--text-tertiary);
  padding: 10px 0;
  margin: 0;
  text-align: center;
`;

/* Weather */
const WeatherBox = styled.div`
  position: relative;
  height: 120px;
  border-radius: 15px 15px 0 0;
  overflow: hidden;
  background: linear-gradient(90deg, rgb(181, 241, 251) 0%, rgb(140, 227, 214) 100%);
`;

const WeatherBg = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

const WeatherInner = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-around;
  height: 100%;
  padding: 0 16px;
`;

const WeatherIconImg = styled.img`
  width: 80px;
  height: 80px;
  object-fit: contain;
`;

const WeatherDetails = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  color: var(--text-inverse);
`;

const WeatherDegreeRow = styled.div`
  display: flex;
  align-items: flex-start;
  border-bottom: 1.5px solid rgba(255, 255, 255, 0.8);
  padding-bottom: 2px;
`;

const WeatherDegree = styled.span`
  font-size: 32px;
  font-weight: 600;
  line-height: 1;
`;

const WeatherDegreeUnit = styled.span`
  font-size: 16px;
  margin-top: 2px;
`;

const WeatherStatusRow = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  margin-top: 4px;
`;

const PmIcon = styled.img`
  width: 14px;
  height: 14px;
`;

const WeatherLocation = styled.span`
  font-size: 13px;
  font-weight: 500;
  margin-top: 2px;
`;

/* Notice */
const NoticeListBox = styled.div`
  display: flex;
  flex-direction: column;
`;

/* Schedule */
const ScheduleBox = styled.div`
  padding: 14px;
`;

const ScheduleList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
`;

/* Directory */
const DirectoryBox = styled.div`
  padding: 14px;
`;

const DirectoryList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
`;

const DirectoryItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background-color: var(--bg-subtle);
  border-radius: 10px;
`;

const DirectoryMeta = styled.div`
  display: flex;
  flex-direction: column;
`;

const DeptName = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const CollegeName = styled.span`
  font-size: 11px;
  color: var(--text-tertiary);
`;

const CallButton = styled.a`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background-color: var(--bg-brand);
  color: var(--text-brand);
  border-radius: 8px;
  text-decoration: none;
  font-size: 12px;
  font-weight: 600;

  &:hover {
    background-color: var(--blue-100);
  }
`;

const DirectoryActions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`;

const EmailButton = styled.a`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background-color: var(--bg-muted);
  color: var(--gray-700);
  border-radius: 8px;
  text-decoration: none;
  font-size: 12px;
  font-weight: 600;

  &:hover {
    background-color: var(--gray-200);
  }
`;

/* Auth */
const AuthBox = styled.div`
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
`;

const AuthMessage = styled.p`
  font-size: 13px;
  color: var(--gray-700);
  margin: 0;
  line-height: 1.4;
`;

const LoginActionBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background-color: rgb(0, 82, 217);
  }
`;

/* Carousel */
const CarouselWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 330px;
`;

const CarouselContainer = styled.div`
  display: flex;
  gap: 12px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  padding: 4px 0 6px 0;
  &::-webkit-scrollbar {
    display: none;
  }
`;

const CarouselSlide = styled.div`
  flex: 0 0 92%;
  scroll-snap-align: start;
`;

const CarouselDots = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 5px;
  padding-bottom: 2px;
`;

const CarouselDot = styled.span<{ $active: boolean }>`
  width: ${({ $active }) => ($active ? "16px" : "6px")};
  height: 6px;
  border-radius: 3px;
  background-color: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--gray-300)")};
  transition: all 0.2s ease;
`;

/* Action & Settings Cards */
const ActionCardBox = styled.div`
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const KeywordContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const KeywordBadgeRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const KeywordChip = styled.span<{ $excluded?: boolean }>`
  font-size: 14px;
  font-weight: 700;
  color: ${({ $excluded }) => ($excluded ? "var(--text-error)" : "var(--text-brand)")};
  background-color: ${({ $excluded }) => ($excluded ? "var(--bg-error)" : "var(--bg-brand)")};
  padding: 4px 10px;
  border-radius: 12px;
`;

const TargetTag = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: var(--gray-700);
  background-color: var(--bg-muted);
  padding: 3px 8px;
  border-radius: 8px;
`;

const ActionDescription = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 18px;
  color: var(--gray-700);
  word-break: keep-all;
`;

const SettingBadge = styled.span<{ $enabled: boolean }>`
  margin-left: auto;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  color: ${({ $enabled }) => ($enabled ? "var(--text-brand)" : "var(--gray-600)")};
  background-color: ${({ $enabled }) => ($enabled ? "var(--bg-brand)" : "var(--bg-muted)")};
`;

const SettingsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SettingItemRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
`;

const SettingLabel = styled.span`
  color: var(--text-secondary);
  font-weight: 600;
`;

const SettingSubText = styled.span`
  color: var(--text-brand);
  font-weight: 600;
  font-size: 12px;
`;

const KeywordsChipsContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
`;

const MiniKeywordChip = styled.span<{ $excluded?: boolean }>`
  font-size: 11px;
  font-weight: 600;
  color: ${({ $excluded }) => ($excluded ? "var(--text-error)" : "var(--text-secondary)")};
  background-color: ${({ $excluded }) => ($excluded ? "var(--bg-error)" : "var(--bg-muted)")};
  padding: 2px 7px;
  border-radius: 8px;
`;

const TimeTableBox = styled.div`
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const TodayHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const TodayHeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const TodayTitle = styled.span`
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 700;
`;

const TimetableEmptyState = styled.div`
  padding: 12px 0;
  text-align: center;
`;

const TimetableEmptyText = styled.p`
  margin: 0;
  color: var(--text-disabled);
  font-size: 13.5px;
`;

const TimeTableGapCard: React.FC<{ data: unknown }> = ({ data: rawData }) => {
  const data = rawData as TimeTableGapData | undefined;
  if (!data || data.hasTimetable === false) {
    return (
      <TimeTableBox>
        <TodayHeader>
          <TodayHeaderLeft>
            <Clock size={16} color="var(--interactive-primary)" />
            <TodayTitle>시간표 공강 분석</TodayTitle>
          </TodayHeaderLeft>
        </TodayHeader>
        <TimetableEmptyState>
          <TimetableEmptyText>
            등록된 시간표가 없어요. 시간표를 먼저 등록해주세요.
          </TimetableEmptyText>
        </TimetableEmptyState>
      </TimeTableBox>
    );
  }

  const {
    dayName,
    isToday,
    isDayOff,
    lectureCount,
    totalClassText,
    totalGapText,
    statusText,
    gaps,
    hasBigGap,
    hasLunchGap,
  } = data;

  return (
    <TimeTableBox>
      <TodayHeader>
        <TodayHeaderLeft>
          <Clock size={16} color="var(--interactive-primary)" />
          <TodayTitle>
            {isToday ? `오늘(${dayName})` : `${dayName}요일`} 공강 분석
          </TodayTitle>
        </TodayHeaderLeft>
        <GapStatusBadge $isDayOff={isDayOff} $hasBigGap={hasBigGap}>
          {statusText || (isDayOff ? "전일 공강 🎉" : "공강 분석")}
        </GapStatusBadge>
      </TodayHeader>

      {isDayOff ? (
        <DayOffBanner>
          <DayOffEmoji>🎉</DayOffEmoji>
          <DayOffTitle>등록된 강의가 없는 전일 공강(Day Off)입니다!</DayOffTitle>
          <DayOffSub>여유롭게 휴식을 취하거나 자유로운 하루를 보내세요.</DayOffSub>
        </DayOffBanner>
      ) : (
        <>
          <GapSummaryStats>
            <StatBox>
              <StatLabel>총 수업</StatLabel>
              <StatValue>{lectureCount}개 ({totalClassText})</StatValue>
            </StatBox>
            <StatBox>
              <StatLabel>총 공강</StatLabel>
              <StatValue $highlight={hasBigGap}>{totalGapText || "0분"}</StatValue>
            </StatBox>
            <StatBox>
              <StatLabel>점심 시간</StatLabel>
              <StatValue>{hasLunchGap ? "식사 가능 🍱" : "연강 주의 ☕"}</StatValue>
            </StatBox>
          </GapSummaryStats>

          {gaps && gaps.length > 0 ? (
            <GapListSection>
              <GapSectionTitle>수업 사이 공강 구간 ({gaps.length}개)</GapSectionTitle>
              {gaps.map((gap: TimeTableGapItem, idx: number) => (
                <GapItemCard key={idx}>
                  <GapTimeRow>
                    <GapTimeSlot>
                      <Clock size={12} />
                      {gap.startTime} ~ {gap.endTime}
                    </GapTimeSlot>
                    <GapTypeTag $isBig={(gap.durationMinutes ?? 0) >= 120}>
                      {gap.gapType || gap.durationText}
                    </GapTypeTag>
                  </GapTimeRow>
                  <GapBetweenText>
                    <span>{gap.beforeLecture}</span>
                    <span style={{ color: "var(--text-tertiary)" }}> ➔ </span>
                    <span>{gap.afterLecture}</span>
                  </GapBetweenText>
                </GapItemCard>
              ))}
            </GapListSection>
          ) : (
            <NoGapNotice>
              수업 사이에 15분 이상의 공강이 없습니다. (연강 일정)
            </NoGapNotice>
          )}
        </>
      )}
    </TimeTableBox>
  );
};

const GapStatusBadge = styled.span<{ $isDayOff?: boolean; $hasBigGap?: boolean }>`
  font-size: 12px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 12px;
  color: ${({ $isDayOff, $hasBigGap }) =>
    $isDayOff ? "var(--text-warn)" : $hasBigGap ? "rgb(124, 58, 237)" : "var(--text-brand)"};
  background-color: ${({ $isDayOff, $hasBigGap }) =>
    $isDayOff ? "var(--yellow-100)" : $hasBigGap ? "rgb(243, 232, 255)" : "var(--bg-brand)"};
`;

const DayOffBanner = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 24px 16px;
  background-color: var(--bg-warn);
  border-radius: 12px;
  border: 1px solid var(--border-warn);
  gap: 6px;
`;

const DayOffEmoji = styled.div`
  font-size: 32px;
`;

const DayOffTitle = styled.div`
  font-size: 14.5px;
  font-weight: 700;
  color: var(--text-warn);
`;

const DayOffSub = styled.div`
  font-size: 12.5px;
  color: var(--text-warn);
`;

const GapSummaryStats = styled.div`
  display: flex;
  gap: 8px;
  background-color: var(--bg-subtle);
  padding: 10px 12px;
  border-radius: 12px;
  margin-bottom: 12px;
`;

const StatBox = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
`;

const StatLabel = styled.span`
  font-size: 11px;
  font-weight: 500;
  color: var(--text-tertiary);
`;

const StatValue = styled.span<{ $highlight?: boolean }>`
  font-size: 12.5px;
  font-weight: 700;
  color: ${({ $highlight }) => ($highlight ? "rgb(124, 58, 237)" : "var(--text-primary)")};
`;

const GapListSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const GapSectionTitle = styled.div`
  font-size: 12px;
  font-weight: 600;
  color: var(--gray-700);
  margin-bottom: 2px;
`;

const GapItemCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background-color: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 10px;
`;

const GapTimeRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const GapTimeSlot = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
`;

const GapTypeTag = styled.span<{ $isBig?: boolean }>`
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  color: ${({ $isBig }) => ($isBig ? "rgb(124, 58, 237)" : "var(--text-brand)")};
  background-color: ${({ $isBig }) => ($isBig ? "rgb(243, 232, 255)" : "var(--bg-brand)")};
`;

const GapBetweenText = styled.div`
  font-size: 11.5px;
  color: var(--gray-700);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const NoGapNotice = styled.div`
  text-align: center;
  padding: 16px;
  font-size: 13px;
  color: var(--gray-600);
  background-color: var(--bg-subtle);
  border-radius: 10px;
`;

const BusHistoryBox = styled.div`
  background-color: var(--bg-base);
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const BusAvgBadge = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--bg-brand);
  color: var(--text-brand);
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 12.5px;
  strong {
    font-weight: 700;
  }
`;

const BusHistoryDateText = styled.div`
  font-size: 11.5px;
  color: var(--text-tertiary);
  font-weight: 500;
`;

const BusRecordList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const BusRecordItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background-color: var(--bg-subtle);
  border-radius: 8px;
  font-size: 12.5px;
`;

const BusRouteBadge = styled.span`
  font-weight: 700;
  color: var(--text-primary);
  background-color: var(--gray-200);
  padding: 2px 6px;
  border-radius: 4px;
`;

const BusPlateText = styled.span`
  color: var(--text-tertiary);
  font-size: 11.5px;
`;

const BusTimeText = styled.span`
  font-weight: 600;
  color: var(--text-brand);
`;

const CardFooterLink = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
`;

const DynamicBox = styled.div<{ $clickable?: boolean }>`
  background-color: var(--bg-base);
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};
`;

const DynamicCountBadge = styled.span`
  font-size: 11px;
  font-weight: 600;
  color: var(--text-brand);
  background-color: var(--bg-brand);
  padding: 2px 8px;
  border-radius: 10px;
  margin-left: auto;
`;

const DynamicItemList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const DynamicItemRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  background-color: var(--bg-subtle);
  border-radius: 10px;
  gap: 8px;
`;

const DynamicItemMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
`;

const DynamicItemTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const DynamicCatTag = styled.span`
  font-size: 10.5px;
  font-weight: 600;
  color: var(--gray-700);
  background-color: var(--gray-200);
  padding: 1px 6px;
  border-radius: 4px;
  flex-shrink: 0;
`;

const DynamicItemTitle = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const DynamicItemSub = styled.span`
  font-size: 11.5px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const DynamicItemDate = styled.span`
  font-size: 11px;
  color: var(--text-disabled);
  flex-shrink: 0;
`;

/**
 * 학적 정보 카드 (Client-side SSO 결과)
 */
const AcademicInfoCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData }) => {
  const data = rawData as AcademicInfoData | undefined;
  if (!data) return null;

  // AI 서버에는 이름·학번을 보내지 않으므로, 이 휴대폰에 불러와 둔 학적에서 채운다.
  const localStudent = secureStorage.getItemSync<{
    koreanName?: string;
    studentId?: string;
  }>("portal_student_info");

  const koreanName =
    data.koreanName ||
    data.name ||
    data.studentName ||
    data.korNm ||
    localStudent?.koreanName ||
    "학우님";
  const studentId =
    data.studentId ||
    localStudent?.studentId ||
    data.id ||
    data.stdNo ||
    data.hakbeon ||
    (data.entryYear ? `${data.entryYear}학번` : "");
  const departmentName =
    data.departmentName ||
    data.department ||
    data.dept ||
    data.major ||
    data.deptName ||
    "";
  const collegeName = data.collegeName || data.colgNm || "";
  const enrollmentStatus =
    data.enrollmentStatus || data.status || data.academicStatus || "재학";
  const latestEnrollmentChange =
    data.latestEnrollmentChange || data.flSchregModGbn || "";
  const completedSemesterCount =
    data.completedSemesterCount ||
    data.completedSemesterName ||
    (data.grade ? `${data.grade}학년` : "");
  const acquiredCredits =
    data.acquiredCredits || data.totalCredits || data.credits || "";
  const gradeAverage =
    data.gradeAverage || data.gpa || data.mrksAvg || "";
  const advisorProfessorName =
    data.advisorProfessorName || data.advisor || data.profNm || "";

  const badgeText =
    latestEnrollmentChange && latestEnrollmentChange !== enrollmentStatus
      ? `${enrollmentStatus} · ${latestEnrollmentChange}`
      : enrollmentStatus || "재학";

  return (
    <AcademicCardContainer>
      <AcademicHeader>
        <AcademicIconWrap>
          <GraduationCap size={20} color="var(--interactive-primary)" />
        </AcademicIconWrap>
        <AcademicTitleWrap>
          <AcademicTitle>{koreanName}의 학적 정보</AcademicTitle>
          <AcademicSubtitle>
            {[studentId, [collegeName, departmentName].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}
          </AcademicSubtitle>
        </AcademicTitleWrap>
        <StatusBadge $status={enrollmentStatus}>
          {badgeText}
        </StatusBadge>
      </AcademicHeader>

      <AcademicStatGrid>
        <AcademicStatItem>
          <AcademicStatLabel>취득 학점</AcademicStatLabel>
          <AcademicStatValue>{acquiredCredits ? `${acquiredCredits}학점` : "-"}</AcademicStatValue>
        </AcademicStatItem>
        <StatDivider />
        <AcademicStatItem>
          <AcademicStatLabel>평점 평균</AcademicStatLabel>
          <AcademicStatValue>{gradeAverage ? `${gradeAverage}` : "-"}</AcademicStatValue>
        </AcademicStatItem>
        <StatDivider />
        <AcademicStatItem>
          <AcademicStatLabel>이수 학기</AcademicStatLabel>
          <AcademicStatValue>{completedSemesterCount || "-"}</AcademicStatValue>
        </AcademicStatItem>
      </AcademicStatGrid>

      {advisorProfessorName && (
        <AdvisorInfoRow>
          <BookOpen size={13} color="var(--gray-500)" />
          <span>지도교수: {advisorProfessorName} 교수님</span>
        </AdvisorInfoRow>
      )}
      {data.displayFields && (
        <details>
          <summary>학적 상세 정보</summary>
          <dl>
            {Object.entries(data.displayFields).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{String(value || '확인 불가')}</dd></div>
            ))}
          </dl>
        </details>
      )}

    </AcademicCardContainer>
  );
};

/**
 * 포털 계정 1회 연동 안내 카드 (학적 조회를 위해 연동이 필요한 경우)
 */
const PortalAuthRequiredCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = () => {
  return (
    <PortalAuthContainer>
      <PortalAuthIconWrap>
        <KeyRound size={22} color="var(--text-error)" />
      </PortalAuthIconWrap>
      <PortalAuthTextWrap>
        <PortalAuthTitle>포털 계정 연동이 필요해요</PortalAuthTitle>
        <PortalAuthDesc>
          학적 정보 조회를 위해 최초 1회 포털 로그인이 필요합니다. 입력하신 정보는 기기 보안 영역(KeyStore)에만 안전하게 보관됩니다.
        </PortalAuthDesc>
      </PortalAuthTextWrap>
      <PortalAuthActionBtn
        type="button"
        onClick={() => {
          window.dispatchEvent(new CustomEvent("openPortalAccountModal"));
        }}
      >
        포털 계정 연동하기
      </PortalAuthActionBtn>
    </PortalAuthContainer>
  );
};

/**
 * An already linked portal account could not complete its live SSO/ERP query.
 * This must remain distinct from the first-time account-linking card.
 */
const AcademicFetchFailedCard: React.FC<{ data?: unknown }> = ({ data: rawData }) => {
  const data = rawData as AcademicFetchFailedData | undefined;
  const detail = data?.message || "포털 또는 ERP 응답을 확인하지 못했습니다.";

  return (
    <PortalAuthContainer>
      <PortalAuthIconWrap style={{ background: "var(--bg-warn)" }}>
        <KeyRound size={22} color="var(--text-warn)" />
      </PortalAuthIconWrap>
      <PortalAuthTextWrap>
        <PortalAuthTitle>연동된 포털에서 학적 정보를 가져오지 못했어요</PortalAuthTitle>
        <PortalAuthDesc>
          계정 연동은 유지되어 있습니다. 잠시 후 같은 질문을 다시 보내주세요. 계속되면 포털 로그인 상태 또는 학교 ERP 시스템을 확인해 주세요.
        </PortalAuthDesc>
        <PortalAuthDesc style={{ color: "var(--text-tertiary)" }}>{detail}</PortalAuthDesc>
      </PortalAuthTextWrap>
    </PortalAuthContainer>
  );
};

const AcademicCardContainer = styled.div`
  background: var(--bg-base);
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
  border: 1px solid var(--bg-base);
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const AcademicHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const AcademicIconWrap = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--bg-brand);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const AcademicTitleWrap = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
`;

const AcademicTitle = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const AcademicSubtitle = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const StatusBadge = styled.span<{ $status?: string }>`
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  background: ${({ $status }) =>
    $status === "휴학" ? "var(--bg-error)" : "rgb(232, 248, 240)"};
  color: ${({ $status }) =>
    $status === "휴학" ? "var(--text-error)" : "rgb(0, 166, 81)"};
  flex-shrink: 0;
`;

const AcademicStatGrid = styled.div`
  display: flex;
  align-items: center;
  background: var(--bg-subtle);
  border-radius: 12px;
  padding: 12px 14px;
  justify-content: space-around;
`;

const AcademicStatItem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
`;

const AcademicStatLabel = styled.span`
  font-size: 11.5px;
  color: var(--text-tertiary);
`;

const AcademicStatValue = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-secondary);
`;

const StatDivider = styled.div`
  width: 1px;
  height: 24px;
  background: var(--gray-200);
`;

const AdvisorInfoRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-tertiary);
  padding-left: 2px;
`;

const PortalAuthContainer = styled.div`
  background: var(--bg-base);
  border-radius: 16px;
  padding: 16px;
  border: 1px solid rgb(254, 232, 232);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
`;

const PortalAuthIconWrap = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--bg-error);
  display: flex;
  align-items: center;
  justify-content: center;
`;

const PortalAuthTextWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const PortalAuthTitle = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const PortalAuthDesc = styled.span`
  font-size: 12px;
  color: var(--gray-600);
  line-height: 1.4;
`;

const PortalAuthActionBtn = styled.button`
  width: 100%;
  padding: 10px 0;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 10px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  margin-top: 4px;
`;

/**
 * 도서관 열람실 실시간 잔여석 인터랙티브 카드
 */
const LibraryRoomsCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as LibraryRoomsData | LibraryRoomItem[] | undefined;
  const [rooms, setRooms] = React.useState<LibraryRoomItem[]>(() =>
    Array.isArray(data) ? data : Array.isArray(data?.rooms) ? data.rooms : []
  );
  const [loading, setLoading] = React.useState<boolean>(rooms.length === 0);

  React.useEffect(() => {
    if (rooms.length === 0) {
      getReadingRooms()
        .then((list) => {
          if (list && list.length > 0) setRooms(list as LibraryRoomItem[]);
        })
        .finally(() => setLoading(false));
    }
  }, [rooms.length]);

  const handleSelectRoom = (room: LibraryRoomItem) => {
    if (onNavigate) onNavigate();
    navigate(`${ROUTES.SERVICES.LIBRARY}?tab=seats&roomId=${room.id}`);
  };

  return (
    <LibraryCardBox>
      <CardHeader>
        <BookOpen size={17} color="var(--interactive-primary)" />
        <CardTitle>학산도서관 실시간 열람실</CardTitle>
        <LibCountBadge>실시간 현황</LibCountBadge>
      </CardHeader>
      {loading ? (
        <StudyNoticeBox>
          <span>⏳ 실시간 열람실 좌석 현황을 불러오고 있습니다...</span>
        </StudyNoticeBox>
      ) : (
        <LibRoomList>
          {rooms.slice(0, 6).map((room: LibraryRoomItem, idx: number) => {
            const total = room.seats?.total ?? room.totalSeats ?? 0;
            const occupied = room.seats?.occupied ?? room.occupiedSeats ?? 0;
            const available = room.seats?.available ?? room.availableSeats ?? Math.max(0, total - occupied);
            const percent = total > 0 ? Math.round((occupied / total) * 100) : 0;

            return (
              <LibRoomItem
                key={room.id ?? idx}
                style={{ cursor: "pointer" }}
                onClick={() => handleSelectRoom(room)}
              >
                <LibRoomHeader>
                  <LibRoomName>
                    {room.name}
                    <span style={{ fontSize: "11px", fontWeight: 400, color: "var(--gray-600)", marginLeft: "6px" }}>
                      터치 시 좌석 선택
                    </span>
                  </LibRoomName>
                  <LibRoomSeats>
                    <LibAvailable>{available}석</LibAvailable> / {total}석
                  </LibRoomSeats>
                </LibRoomHeader>
                <LibProgressBarTrack>
                  <LibProgressBarFill $percent={percent} $warning={percent >= 85} />
                </LibProgressBarTrack>
              </LibRoomItem>
            );
          })}
        </LibRoomList>
      )}
    </LibraryCardBox>
  );
};

/**
 * 도서관 스터디룸 및 세미나실 목록/예약 인터랙티브 카드
 */
const LibraryStudyRoomsCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as LibraryStudyRoomsData | LibraryStudyRoomItem[] | undefined;
  const rooms: LibraryStudyRoomItem[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.rooms)
      ? data.rooms
      : [];
  const notice: string =
    (!Array.isArray(data) && data?.notice) ||
    "스터디룸 예약은 1회 최대 2시간, 당일 및 사전 예약 가능합니다.";

  const handleBookRoom = (roomId: number, roomName?: string) => {
    console.log(`[LibraryStudyRoomsCard] Booking room ${roomId}: ${roomName}`);
    if (onNavigate) onNavigate();
    navigate(`${ROUTES.SERVICES.LIBRARY}?tab=study&roomId=${roomId}`);
  };

  return (
    <LibraryCardBox>
      <CardHeader>
        <Users size={17} color="var(--interactive-primary)" />
        <CardTitle>학산도서관 스터디룸</CardTitle>
        <StudyRoomCountBadge>예약 가능</StudyRoomCountBadge>
      </CardHeader>
      <StudyNoticeBox>
        <span>💡 {notice}</span>
      </StudyNoticeBox>
      <StudyRoomList>
        {rooms.map((room: LibraryStudyRoomItem, idx: number) => {
          const location = room.location || (room.floor?.label ? `${room.roomType?.name || ""} ${room.floor.label}` : "도서관");
          const quota = room.quota || (room.minQuota && room.maxQuota ? `${room.minQuota}~${room.maxQuota}명` : "정원 문의");
          const tags: string[] = Array.isArray(room.tags) ? room.tags : [];
          const availSummary = room.availableSummary || room.availableHoursSummary;

          return (
            <StudyRoomItem key={room.id ?? idx}>
              <StudyRoomTop>
                <div>
                  <StudyRoomName>{room.name}</StudyRoomName>
                  <StudyRoomLocation>{location} · 정원 {quota}</StudyRoomLocation>
                </div>
                <StudyBookButton
                  type="button"
                  onClick={() => handleBookRoom(room.id, room.name)}
                >
                  예약하기
                </StudyBookButton>
              </StudyRoomTop>
              {availSummary && (
                <StudyAvailSlotBadge>
                  ⏰ 가능: {availSummary}
                </StudyAvailSlotBadge>
              )}
              {tags.length > 0 && (
                <StudyTagRow>
                  {tags.map((t: string, tIdx: number) => (
                    <StudyTag key={tIdx}>{t}</StudyTag>
                  ))}
                </StudyTagRow>
              )}
            </StudyRoomItem>
          );
        })}
      </StudyRoomList>
    </LibraryCardBox>
  );
};

/**
 * 1. 열람실 좌석 배정 대화형 단계별 최종 확인 카드 (정밀 검증 & 환각 방지)
 */
const LibrarySeatConfirmCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as LibrarySeatConfirmData | undefined;

  // 기본 사용 가능한 열람실 목록
  const DEFAULT_ROOMS: LibraryRoomItem[] = [
    { id: 1, name: "제1열람실" },
    { id: 2, name: "제2열람실" },
    { id: 3, name: "제3열람실" },
    { id: 4, name: "제1노트북실" },
    { id: 124, name: "제3노트북실" },
    { id: 107, name: "힐링존" },
  ];

  // 파라미터 초기화 및 정규화
  const initialRoomId = data?.roomId ? Number(data.roomId) : undefined;
  const initialRoomName = data?.roomName || "제1열람실";
  const initialSeatNo = data?.seatNo ? String(data.seatNo).replace(/[^a-zA-Z0-9]/g, "").trim() : "";

  const [readingRooms, setReadingRooms] = React.useState<LibraryRoomItem[]>(DEFAULT_ROOMS);
  const [selectedRoomId, setSelectedRoomId] = React.useState<number>(() => {
    if (initialRoomId) return initialRoomId;
    const clean = initialRoomName.replace(/ /g, "").toLowerCase();
    if (clean.includes("1노트북") || clean.includes("제1노트북")) return 4;
    if (clean.includes("3노트북") || clean.includes("제3노트북")) return 124;
    if (clean.includes("2열람") || clean.includes("제2열람")) return 2;
    if (clean.includes("3열람") || clean.includes("제3열람")) return 3;
    if (clean.includes("힐링")) return 107;
    return 1;
  });

  const [roomSeats, setRoomSeats] = React.useState<LibrarySeat[]>([]);
  const [loadingSeats, setLoadingSeats] = React.useState<boolean>(true);
  const [selectedSeat, setSelectedSeat] = React.useState<LibrarySeat | null>(null);
  const [targetSeatNo, setTargetSeatNo] = React.useState<string>(initialSeatNo);
  const [isSeatNotFound, setIsSeatNotFound] = React.useState<boolean>(false);
  const [showSeatGrid, setShowSeatGrid] = React.useState<boolean>(false);
  const [seatFilterOnlyAvailable, setSeatFilterOnlyAvailable] = React.useState<boolean>(true);

  const [busy, setBusy] = React.useState<boolean>(false);
  const [actionStatus, setActionStatus] = React.useState<"IDLE" | "SUCCESS" | "ERROR">("IDLE");
  const [statusMessage, setStatusMessage] = React.useState<string>("");

  // 열람실 전체 목록 조회
  React.useEffect(() => {
    getReadingRooms()
      .then((list) => {
        if (list && list.length > 0) {
          const chargeable = (list as LibraryRoomItem[]).filter((r) => r.isChargeable !== false);
          if (chargeable.length > 0) setReadingRooms(chargeable);
        }
      })
      .catch(() => {});
  }, []);

  const currentRoomObj = readingRooms.find((r) => r.id === selectedRoomId) || {
    id: selectedRoomId,
    name: initialRoomName,
  };

  // 선택된 열람실의 실제 좌석 목록 조회 및 좌석 매칭
  React.useEffect(() => {
    let isMounted = true;
    setLoadingSeats(true);
    setIsSeatNotFound(false);
    setSelectedSeat(null);

    const fetchSeats = async () => {
      try {
        const res = await getRoomSeats(selectedRoomId);
        if (!isMounted) return;
        if (res.success && res.seats && res.seats.length > 0) {
          setRoomSeats(res.seats);

          // 사용자가 입력한 좌석번호 매칭 시도
          if (targetSeatNo) {
            const cleanTarget = targetSeatNo.toUpperCase().trim();
            const found = res.seats.find((s) => {
              const codeClean = String(s.code).toUpperCase().trim();
              const nameClean = String(s.name || "").toUpperCase().trim();
              return codeClean === cleanTarget || nameClean === cleanTarget || codeClean.endsWith(cleanTarget);
            });

            if (found) {
              setSelectedSeat(found);
              setIsSeatNotFound(false);
            } else {
              setIsSeatNotFound(true);
              setShowSeatGrid(true);
            }
          } else {
            setShowSeatGrid(true);
          }
        } else {
          setRoomSeats([]);
          if (res.errorCode === "AUTH_REQUIRED") {
            setStatusMessage("도서관 좌석 조회를 위해 학산도서관 계정 연동이 필요합니다.");
          }
        }
      } catch (e) {
        console.error("좌석 목록 조회 실패:", e);
      } finally {
        if (isMounted) setLoadingSeats(false);
      }
    };

    fetchSeats();
    return () => {
      isMounted = false;
    };
  }, [selectedRoomId, targetSeatNo]);

  // 좌석 배정 신청 실행 (사용자 최종 확인 버튼 클릭 시)
  const handleAssign = async (seatToAssign?: LibrarySeat) => {
    const target = seatToAssign || selectedSeat;
    if (!target) {
      setShowSeatGrid(true);
      return;
    }

    if (target.isOccupied) {
      handleWatchRegister(target);
      return;
    }

    setBusy(true);
    setActionStatus("IDLE");
    try {
      const res = await reserveSeat(target.id);
      if (res.success) {
        setActionStatus("SUCCESS");
        setStatusMessage(
          `🎉 [${currentRoomObj.name}] ${target.code}번 좌석 배정이 성공적으로 완료되었습니다!\n20분 내로 도서관 1층 게이트를 통과하거나 키오스크에서 입실 확인을 완료해 주세요.`
        );
      } else {
        setActionStatus("ERROR");
        if (res.errorCode === "AUTH_REQUIRED" || res.message?.includes("로그인")) {
          setStatusMessage("좌석 배정을 위해 학산도서관 계정 연동이 필요합니다.");
        } else {
          setStatusMessage(res.message || "좌석 배정에 실패했습니다.");
        }
      }
    } catch {
      setActionStatus("ERROR");
      setStatusMessage("좌석 배정 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  };

  // 빈자리 알림(스나이퍼) 등록
  const handleWatchRegister = async (occupiedSeat: LibrarySeat) => {
    setBusy(true);
    try {
      const res = await registerLocalWatchJobInApp({
        watchType: "SPECIFIC_SEAT_SNIPER",
        roomId: selectedRoomId,
        roomName: currentRoomObj.name,
        seatNo: occupiedSeat.code,
        seatId: occupiedSeat.id,
        durationMinutes: 120,
      });
      if (res.success) {
        setActionStatus("SUCCESS");
        setStatusMessage(
          `🎯 [${currentRoomObj.name}] ${occupiedSeat.code}번 좌석 빈자리 알림을 켰어요! 자리가 나면 횃불이가 바로 알려드릴게요.`
        );
      } else {
        setActionStatus("ERROR");
        setStatusMessage(res.errorMessage || "빈자리 알림 등록에 실패했습니다.");
      }
    } catch {
      setActionStatus("ERROR");
      setStatusMessage("알림 등록 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const availableSeatsCount = roomSeats.filter((s) => !s.isOccupied && s.isActive !== false).length;
  const filteredSeats = seatFilterOnlyAvailable
    ? roomSeats.filter((s) => !s.isOccupied && s.isActive !== false)
    : roomSeats;

  return (
    <LibraryCardBox>
      <CardHeader>
        <BookOpen size={17} color="var(--interactive-primary)" />
        <CardTitle>학산도서관 좌석 배정 확인</CardTitle>
        <LibCountBadge>실시간 연동</LibCountBadge>
      </CardHeader>

      {/* 1. 열람실 선택 탭 */}
      <RoomSelectScroll>
        {readingRooms.map((r) => (
          <RoomTabPill
            key={r.id}
            type="button"
            $active={r.id === selectedRoomId}
            onClick={() => {
              if (selectedRoomId !== r.id) {
                setSelectedRoomId(r.id);
                setTargetSeatNo("");
                setSelectedSeat(null);
                setShowSeatGrid(true);
              }
            }}
          >
            {r.name}
          </RoomTabPill>
        ))}
      </RoomSelectScroll>

      {/* 상태 및 액션 피드백 메시지 */}
      {actionStatus !== "IDLE" ? (
        <div style={{ padding: "12px 0" }}>
          <div
            style={{
              padding: "12px",
              borderRadius: "8px",
              background: actionStatus === "SUCCESS" ? "rgb(240, 253, 244)" : "var(--bg-error)",
              border: `1px solid ${actionStatus === "SUCCESS" ? "rgb(187, 247, 208)" : "rgb(254, 202, 202)"}`,
              color: actionStatus === "SUCCESS" ? "rgb(22, 101, 52)" : "rgb(153, 27, 27)",
              fontSize: "13px",
              lineHeight: "1.5",
              fontWeight: 600,
              whiteSpace: "pre-line",
            }}
          >
            {statusMessage}
          </div>
          {actionStatus === "SUCCESS" ? (
            <StudyBookButton
              type="button"
              style={{ marginTop: "10px", width: "100%", padding: "10px 0" }}
              onClick={() => {
                if (onNavigate) onNavigate();
                navigate(`${ROUTES.SERVICES.LIBRARY}?tab=my`);
              }}
            >
              내 좌석 이용증 확인하기
            </StudyBookButton>
          ) : statusMessage.includes("계정 연동") ? (
            <PortalAuthActionBtn
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("openLibraryAccountModal"));
              }}
            >
              도서관 계정 연동하기
            </PortalAuthActionBtn>
          ) : (
            <StudyBookButton
              type="button"
              style={{ marginTop: "10px", width: "100%", background: "var(--gray-500)" }}
              onClick={() => setActionStatus("IDLE")}
            >
              다시 시도하기
            </StudyBookButton>
          )}
        </div>
      ) : loadingSeats ? (
        <StudyNoticeBox>
          <span>⏳ [{currentRoomObj.name}] 실시간 좌석 상태를 조회하고 있습니다...</span>
        </StudyNoticeBox>
      ) : (
        <div>
          {/* 존재하지 않는 좌석 번호 경고 배너 */}
          {isSeatNotFound && targetSeatNo && (
            <StudyNoticeBox style={{ background: "var(--bg-warn)", borderLeft: "3px solid var(--text-warn)", margin: "8px 0" }}>
              <span style={{ color: "var(--text-warn)", fontWeight: 600 }}>
                ⚠️ 입력하신 <strong>'{targetSeatNo}'번 좌석</strong>은 [{currentRoomObj.name}]에 존재하지 않는 번호입니다.
              </span>
              <div style={{ fontSize: "11px", color: "var(--text-warn)", marginTop: "2px" }}>
                아래 실시간 좌석 목록에서 원하시는 좌석을 직접 선택해 주세요.
              </div>
            </StudyNoticeBox>
          )}

          {/* 최종 선택된 좌석이 있고 배치도 닫힘 상태일 때: 최종 확인 카드 */}
          {selectedSeat && !showSeatGrid ? (
            <div>
              {selectedSeat.isOccupied ? (
                <div>
                  <StudyNoticeBox style={{ background: "var(--bg-error)", borderLeft: "3px solid var(--text-error)", margin: "8px 0" }}>
                    <span style={{ color: "var(--text-error)" }}>
                      🚨 <strong>[{currentRoomObj.name}] {selectedSeat.code}번 좌석</strong>은 현재 다른 학생이 이용 중입니다.
                    </span>
                  </StudyNoticeBox>
                  <p style={{ fontSize: "12px", color: "var(--gray-700)", margin: "8px 0 12px", lineHeight: "1.4" }}>
                    💡 이 좌석이 반납되거나 비는 순간 즉시 푸시 알림을 받으시겠습니까?
                  </p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <StudyBookButton
                      type="button"
                      disabled={busy}
                      style={{ flex: 1, background: "var(--interactive-primary)" }}
                      onClick={() => handleWatchRegister(selectedSeat)}
                    >
                      {busy ? "알림 등록 중..." : "🎯 빈자리 알림 받기"}
                    </StudyBookButton>
                    <StudyBookButton
                      type="button"
                      style={{ flex: 1, background: "var(--bg-muted)", color: "var(--text-secondary)" }}
                      onClick={() => setShowSeatGrid(true)}
                    >
                      다른 좌석 선택
                    </StudyBookButton>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ background: "var(--bg-subtle)", padding: "12px", borderRadius: "8px", margin: "8px 0 12px", border: "1px solid var(--border-default)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                      <div style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--text-primary)" }}>
                        📍 {currentRoomObj.name} {selectedSeat.code}번 좌석
                      </div>
                      <span style={{ fontSize: "11.5px", fontWeight: 600, color: "var(--text-success)", background: "var(--bg-success)", padding: "2px 6px", borderRadius: "4px" }}>
                        배정 가능
                      </span>
                    </div>
                    <div style={{ fontSize: "11.5px", color: "var(--gray-600)", lineHeight: "1.45" }}>
                      • 배정 즉시 20분간 <strong>임시 배정</strong> 상태가 됩니다.<br />
                      • 20분 내 도서관 1층 게이트를 통과하거나 키오스크에서 입실 확인을 완료해 주세요.<br />
                      • 미입실 시 예약이 자동 취소되며 패널티가 부과될 수 있습니다.
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <StudyBookButton
                      type="button"
                      disabled={busy}
                      style={{ flex: 1.4, background: "var(--interactive-primary)", padding: "10px 0", fontSize: "13px" }}
                      onClick={() => handleAssign(selectedSeat)}
                    >
                      {busy ? "배정 진행 중..." : "확인 및 배정 신청하기"}
                    </StudyBookButton>
                    <StudyBookButton
                      type="button"
                      style={{ flex: 1, background: "var(--bg-muted)", color: "var(--gray-700)", padding: "10px 0", fontSize: "12.5px" }}
                      onClick={() => setShowSeatGrid(true)}
                    >
                      다른 좌석 선택
                    </StudyBookButton>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* 좌석 선택 그리드 화면 */
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "8px 0 6px" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-secondary)" }}>
                  💡 좌석을 터치하여 배정 신청을 진행하세요 (잔여 {availableSeatsCount}석)
                </span>
                <button
                  type="button"
                  style={{
                    fontSize: "11px",
                    color: "var(--interactive-primary)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                  onClick={() => setSeatFilterOnlyAvailable((prev) => !prev)}
                >
                  {seatFilterOnlyAvailable ? "전체 보기" : "배정 가능만 보기"}
                </button>
              </div>

              {filteredSeats.length === 0 ? (
                <EmptyBox style={{ padding: "16px 0", fontSize: "12px" }}>
                  현재 이용 가능한 좌석이 없습니다.
                </EmptyBox>
              ) : (
                <SeatGridContainer>
                  {filteredSeats.map((seat) => {
                    const isSelected = selectedSeat?.id === seat.id;
                    return (
                      <SeatGridBtn
                        key={seat.id}
                        type="button"
                        $isOccupied={seat.isOccupied}
                        $isSelected={isSelected}
                        disabled={seat.isActive === false}
                        onClick={() => {
                          setSelectedSeat(seat);
                          setShowSeatGrid(false);
                        }}
                      >
                        {seat.code}
                      </SeatGridBtn>
                    );
                  })}
                </SeatGridContainer>
              )}
            </div>
          )}
        </div>
      )}
    </LibraryCardBox>
  );
};

/**
 * 2. 스터디룸 예약 대화형 최종 확인 카드 (정밀 검증 & 단계별 예약)
 */
/**
 * 2. 스터디룸 예약 대화형 최종 확인 카드 (정밀 검증 & 단계별 예약 & 실시간 시간대별 점유 타임라인 연동)
 */
const LibraryStudyRoomConfirmCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as LibraryStudyRoomConfirmData | undefined;

  const DEFAULT_STUDY_ROOMS: LibraryStudyRoomItem[] = [
    { id: 9, name: "205호", quota: "4~8명", minQuota: 4, maxQuota: 8 },
    { id: 10, name: "206호", quota: "4~8명", minQuota: 4, maxQuota: 8 },
    { id: 11, name: "207호", quota: "2~4명", minQuota: 2, maxQuota: 4 },
    { id: 12, name: "208호", quota: "2~4명", minQuota: 2, maxQuota: 4 },
    { id: 13, name: "209호", quota: "4~8명", minQuota: 4, maxQuota: 8 },
    { id: 14, name: "305호", quota: "7~14명", minQuota: 7, maxQuota: 14 },
    { id: 15, name: "306호", quota: "7~14명", minQuota: 7, maxQuota: 14 },
    { id: 41, name: "스터디룸-1", quota: "2~4명", minQuota: 2, maxQuota: 4 },
    { id: 42, name: "스터디룸-2", quota: "2~4명", minQuota: 2, maxQuota: 4 },
    { id: 45, name: "스터디룸-5", quota: "4~8명", minQuota: 4, maxQuota: 8 },
  ];

  const initialRoomId = data?.roomId ? Number(data.roomId) : undefined;
  const initialRoomName = data?.roomName || "205호";
  const date = data?.date || "당일 (오늘)";
  const initialBegin = data?.beginTime || "10:00";
  const initialEnd = data?.endTime || "12:00";
  const purpose = data?.purpose || "조별 과제 및 토의";

  const [studyRooms, setStudyRooms] = React.useState<LibraryStudyRoomItem[]>(DEFAULT_STUDY_ROOMS);
  const [selectedRoomId, setSelectedRoomId] = React.useState<number>(() => {
    if (initialRoomId) return initialRoomId;
    if (initialRoomName.includes("205")) return 9;
    if (initialRoomName.includes("206")) return 10;
    if (initialRoomName.includes("207")) return 11;
    if (initialRoomName.includes("208")) return 12;
    if (initialRoomName.includes("209")) return 13;
    if (initialRoomName.includes("305")) return 14;
    if (initialRoomName.includes("306")) return 15;
    if (initialRoomName.includes("1호") || initialRoomName.includes("스터디룸-1")) return 41;
    if (initialRoomName.includes("2호") || initialRoomName.includes("스터디룸-2")) return 42;
    if (initialRoomName.includes("5호") || initialRoomName.includes("스터디룸-5")) return 45;
    return 9;
  });

  const [beginTime, setBeginTime] = React.useState<string>(initialBegin);
  const [endTime, setEndTime] = React.useState<string>(initialEnd);
  const [studyRoomDetail, setStudyRoomDetail] = React.useState<StudyRoomDetail | null>(null);
  const [isLoadingTimeline, setIsLoadingTimeline] = React.useState<boolean>(false);
  const [showTimelineGrid, setShowTimelineGrid] = React.useState<boolean>(false);

  const [busy, setBusy] = React.useState<boolean>(false);
  const [actionStatus, setActionStatus] = React.useState<"IDLE" | "SUCCESS" | "ERROR">("IDLE");
  const [statusMessage, setStatusMessage] = React.useState<string>("");

  React.useEffect(() => {
    getStudyRooms()
      .then((list) => {
        if (list && list.length > 0) setStudyRooms(list);
      })
      .catch(() => {});
  }, []);

  // 선택된 스터디룸의 실시간 타임라인 조회
  React.useEffect(() => {
    let isMounted = true;
    setIsLoadingTimeline(true);

    let targetDateStr = "";
    try {
      if (date && date.match(/^\d{4}-\d{2}-\d{2}$/)) {
        targetDateStr = date;
      } else {
        const d = new Date();
        d.setHours(d.getHours() + 9);
        targetDateStr = d.toISOString().split("T")[0];
      }
    } catch {
      targetDateStr = new Date().toISOString().split("T")[0];
    }

    getStudyRoomDetail(selectedRoomId, targetDateStr)
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.detail) {
          setStudyRoomDetail(res.detail);
        } else {
          setStudyRoomDetail(null);
        }
      })
      .catch(() => {
        if (isMounted) setStudyRoomDetail(null);
      })
      .finally(() => {
        if (isMounted) setIsLoadingTimeline(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedRoomId, date]);

  const currentRoomObj = studyRooms.find((r) => r.id === selectedRoomId) || {
    id: selectedRoomId,
    name: initialRoomName,
    quota: "4~8명",
    minQuota: 4,
  };

  // 실시간 점유 시간대 분석
  const { occupiedRanges, isCurrentOccupied, hasTimeConflict } = React.useMemo(() => {
    if (!studyRoomDetail?.timeLine) {
      return { occupiedRanges: [], isCurrentOccupied: false, hasTimeConflict: false };
    }

    const ranges: string[] = [];
    let curRangeStart: string | null = null;
    let curRangeEnd: string | null = null;
    let currentOccupiedNow = false;

    const now = new Date();
    const currentHour = (now.getUTCHours() + 9) % 24;
    const currentMinute = now.getUTCMinutes();

    const parseMinutes = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      return (h || 0) * 60 + (m || 0);
    };

    const reqStartMin = parseMinutes(beginTime);
    const reqEndMin = parseMinutes(endTime);
    let conflict = false;

    studyRoomDetail.timeLine.forEach((slot) => {
      slot.minutes.forEach((m, mIdx) => {
        const timeSlotMin = slot.hour * 60 + mIdx * 10;
        const timeStr = `${slot.hour < 10 ? `0${slot.hour}` : slot.hour}:${mIdx === 0 ? "00" : mIdx * 10}`;

        if (slot.hour === currentHour && currentMinute >= mIdx * 10 && currentMinute < (mIdx + 1) * 10) {
          if (m.class === "occupied") currentOccupiedNow = true;
        }

        if (m.class === "occupied") {
          // 사용자 선택 시간과의 충돌 검사
          if (timeSlotMin >= reqStartMin && timeSlotMin < reqEndMin) {
            conflict = true;
          }

          if (!curRangeStart) {
            curRangeStart = timeStr;
          }
          const nextMin = timeSlotMin + 10;
          const nextHour = Math.floor(nextMin / 60);
          const nextRemMin = nextMin % 60;
          curRangeEnd = `${nextHour < 10 ? `0${nextHour}` : nextHour}:${nextRemMin === 0 ? "00" : nextRemMin}`;
        } else {
          if (curRangeStart && curRangeEnd) {
            ranges.push(`${curRangeStart} ~ ${curRangeEnd}`);
            curRangeStart = null;
            curRangeEnd = null;
          }
        }
      });
    });

    if (curRangeStart && curRangeEnd) {
      ranges.push(`${curRangeStart} ~ ${curRangeEnd}`);
    }

    return { occupiedRanges: ranges, isCurrentOccupied: currentOccupiedNow, hasTimeConflict: conflict };
  }, [studyRoomDetail, beginTime, endTime]);

  const handleSelectSlotTime = (timeStr: string) => {
    setBeginTime(timeStr);
    const [h, m] = timeStr.split(":").map(Number);
    const endH = Math.min(22, (h || 0) + 2);
    setEndTime(`${endH < 10 ? `0${endH}` : endH}:${m === 0 ? "00" : m}`);
  };

  const handleReserve = async () => {
    setBusy(true);
    setActionStatus("IDLE");
    try {
      const res = await reserveStudyRoom({
        roomId: selectedRoomId,
        beginTime: `${beginTime.length === 5 ? beginTime + ":00" : beginTime}`,
        endTime: `${endTime.length === 5 ? endTime + ":00" : endTime}`,
        purpose: purpose.trim() || "조별 과제 및 토의",
        companionCnt: Math.max(0, (currentRoomObj.minQuota || 2) - 1),
      });

      if (res.success) {
        setActionStatus("SUCCESS");
        setStatusMessage(
          `🎉 [${currentRoomObj.name}] 스터디룸 예약이 정상 완료되었습니다!\n이용 시작 시간 20분 내 동반 인원 포함 50% 이상 입실 확인(체크인)을 완료해 주세요.`
        );
      } else {
        setActionStatus("ERROR");
        setStatusMessage(res.message || "스터디룸 예약에 실패했습니다.");
      }
    } catch {
      setActionStatus("ERROR");
      setStatusMessage("스터디룸 예약 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <LibraryCardBox>
      <CardHeader>
        <Users size={17} color="var(--interactive-primary)" />
        <CardTitle>학산도서관 스터디룸 예약 확인</CardTitle>
        <StudyRoomCountBadge>
          {isCurrentOccupied ? "🔴 현재 이용중" : "🟢 현재 비어있음"}
        </StudyRoomCountBadge>
      </CardHeader>

      {/* 스터디룸 선택 탭 */}
      <RoomSelectScroll>
        {studyRooms.slice(0, 7).map((r) => (
          <RoomTabPill
            key={r.id}
            type="button"
            $active={r.id === selectedRoomId}
            onClick={() => setSelectedRoomId(r.id)}
          >
            {r.name}
          </RoomTabPill>
        ))}
      </RoomSelectScroll>

      {actionStatus !== "IDLE" ? (
        <div style={{ padding: "12px 0" }}>
          <div
            style={{
              padding: "12px",
              borderRadius: "8px",
              background: actionStatus === "SUCCESS" ? "rgb(240, 253, 244)" : "var(--bg-error)",
              border: `1px solid ${actionStatus === "SUCCESS" ? "rgb(187, 247, 208)" : "rgb(254, 202, 202)"}`,
              color: actionStatus === "SUCCESS" ? "rgb(22, 101, 52)" : "rgb(153, 27, 27)",
              fontSize: "13px",
              lineHeight: "1.5",
              fontWeight: 600,
              whiteSpace: "pre-line",
            }}
          >
            {statusMessage}
          </div>
          {actionStatus === "SUCCESS" ? (
            <StudyBookButton
              type="button"
              style={{ marginTop: "10px", width: "100%", padding: "10px 0" }}
              onClick={() => {
                if (onNavigate) onNavigate();
                navigate(`${ROUTES.SERVICES.LIBRARY}?tab=my`);
              }}
            >
              내 스터디룸 예약 내역 확인하기
            </StudyBookButton>
          ) : (
            <StudyBookButton
              type="button"
              style={{ marginTop: "10px", width: "100%", background: "var(--gray-500)" }}
              onClick={() => setActionStatus("IDLE")}
            >
              다시 시도하기
            </StudyBookButton>
          )}
        </div>
      ) : (
        <div>
          <div style={{ background: "var(--bg-subtle)", padding: "12px", borderRadius: "8px", margin: "8px 0 10px", border: "1px solid var(--border-default)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <div style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--text-primary)" }}>
                🏢 {currentRoomObj.name} ({currentRoomObj.quota || "2~4인실"})
              </div>
              <span style={{ fontSize: "11px", fontWeight: 600, color: isCurrentOccupied ? "var(--text-error)" : "var(--text-success)", background: isCurrentOccupied ? "var(--bg-error)" : "var(--bg-success)", padding: "2px 6px", borderRadius: "4px" }}>
                {isCurrentOccupied ? "이용 중" : "지금 이용 가능"}
              </span>
            </div>

            <div style={{ fontSize: "12.5px", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: "4px" }}>
              <div>📅 <strong>이용 일자:</strong> {date}</div>
              <div>⏰ <strong>이용 시간:</strong> {beginTime} ~ {endTime}</div>
              <div>🎯 <strong>이용 목적:</strong> {purpose}</div>
            </div>

            {/* 실시간 시간대별 점유 현황 요약 */}
            <div style={{ marginTop: "8px", paddingTop: "6px", borderTop: "1px dashed var(--border-strong)", fontSize: "11.5px" }}>
              {isLoadingTimeline ? (
                <span style={{ color: "var(--gray-600)" }}>⏳ 실시간 타임라인 점유 현황 확인 중...</span>
              ) : occupiedRanges.length > 0 ? (
                <div style={{ color: "var(--text-error)", fontWeight: 600 }}>
                  ⚠️ 예약된 시간대: {occupiedRanges.join(", ")}
                </div>
              ) : (
                <div style={{ color: "var(--text-success)", fontWeight: 600 }}>
                  ✨ 현재 전 시간대 예약 가능합니다.
                </div>
              )}
            </div>

            {hasTimeConflict && (
              <div style={{ marginTop: "6px", padding: "6px 8px", background: "var(--bg-error)", border: "1px solid var(--border-error-subtle)", borderRadius: "6px", color: "var(--text-error)", fontSize: "11.5px", fontWeight: 600 }}>
                🚨 선택하신 시간({beginTime} ~ {endTime})은 이미 점유되어 있습니다. 아래 타임라인에서 비어있는 시간을 선택해주세요.
              </div>
            )}
          </div>

          {/* 타임라인 미니 시각화 뷰 토글 */}
          {studyRoomDetail?.timeLine && (
            <div style={{ marginBottom: "10px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "11.5px",
                  fontWeight: 600,
                  color: "var(--text-brand)",
                  cursor: "pointer",
                  padding: "4px 0",
                }}
                onClick={() => setShowTimelineGrid((prev) => !prev)}
              >
                <span>📊 시간대별 10분 단위 점유 현황 {showTimelineGrid ? "접기 ▲" : "펼쳐보기 ▼"}</span>
                <span style={{ fontSize: "10px", color: "var(--gray-600)" }}>
                  {showTimelineGrid ? "클릭 시 시작시간 변경" : "타임라인 확인"}
                </span>
              </div>

              {showTimelineGrid && (
                <StudyTimelineBox>
                  <StudyTimelineHeader>
                    <span>09:00 ~ 22:00 시간표</span>
                    <div style={{ display: "flex", gap: "6px", fontSize: "10px", fontWeight: 500, color: "var(--gray-600)" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                        <span style={{ width: 8, height: 8, background: "rgb(147, 197, 253)", borderRadius: 2, display: "inline-block" }} /> 가능
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                        <span style={{ width: 8, height: 8, background: "rgb(71, 85, 105)", borderRadius: 2, display: "inline-block" }} /> 이용 중
                      </span>
                    </div>
                  </StudyTimelineHeader>
                  <StudyTimelineSlotsRow>
                    {studyRoomDetail.timeLine.map((slot) => (
                      <MiniHourRow key={slot.hour}>
                        <MiniHourLabel>{slot.hour}시</MiniHourLabel>
                        <MiniMinuteBars>
                          {slot.minutes.map((m, mIdx) => {
                            const isPast = m.class === "disabled";
                            const isOcc = m.class === "occupied";
                            const timeStr = `${slot.hour < 10 ? `0${slot.hour}` : slot.hour}:${mIdx === 0 ? "00" : mIdx * 10}`;
                            return (
                              <MiniMinuteBar
                                key={mIdx}
                                $type={isPast ? "past" : isOcc ? "occ" : "avail"}
                                title={`${timeStr} ${isPast ? "(만료)" : isOcc ? "(예약됨)" : "(선택 가능 - 클릭 시 시작시간 세팅)"}`}
                                style={{ cursor: !isPast && !isOcc ? "pointer" : "default" }}
                                onClick={() => {
                                  if (!isPast && !isOcc) {
                                    handleSelectSlotTime(timeStr);
                                  }
                                }}
                              />
                            );
                          })}
                        </MiniMinuteBars>
                      </MiniHourRow>
                    ))}
                  </StudyTimelineSlotsRow>
                </StudyTimelineBox>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: "8px" }}>
            <StudyBookButton
              type="button"
              disabled={busy || hasTimeConflict}
              style={{
                flex: 1.4,
                background: hasTimeConflict ? "var(--border-strong)" : "var(--interactive-primary)",
                padding: "10px 0",
                fontSize: "13px",
              }}
              onClick={handleReserve}
            >
              {busy ? "신청 중..." : hasTimeConflict ? "시간 중복 (예약 불가)" : "확인 및 예약 확정하기"}
            </StudyBookButton>
            <StudyBookButton
              type="button"
              style={{ flex: 1, background: "var(--bg-muted)", color: "var(--gray-700)", padding: "10px 0", fontSize: "12.5px" }}
              onClick={() => {
                if (onNavigate) onNavigate();
                navigate(`${ROUTES.SERVICES.LIBRARY}?tab=study&roomId=${selectedRoomId}`);
              }}
            >
              상세 시간 변경
            </StudyBookButton>
          </div>
        </div>
      )}
    </LibraryCardBox>
  );
};

/**
 * 도서관 계정 연동 안내 카드
 */
const LibraryAuthRequiredCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = () => {
  return (
    <PortalAuthContainer>
      <PortalAuthIconWrap style={{ background: 'var(--bg-brand)' }}>
        <BookOpen size={22} color="var(--interactive-primary)" />
      </PortalAuthIconWrap>
      <PortalAuthTextWrap>
        <PortalAuthTitle>포털 계정 연동이 필요해요</PortalAuthTitle>
        <PortalAuthDesc>
          도서관 좌석 및 시설 이용을 위해 포털 계정 연동이 필요합니다. 포털, 이러닝(LMS), 도서관은 동일한 계정을 사용하므로 1회 연동으로 자동 연동됩니다. (기기 보안 영역 보관)
        </PortalAuthDesc>
      </PortalAuthTextWrap>
      <PortalAuthActionBtn
        type="button"
        onClick={() => {
          window.dispatchEvent(new CustomEvent("openPortalAccountModal"));
        }}
      >
        포털 계정 연동하기
      </PortalAuthActionBtn>
    </PortalAuthContainer>
  );
};

/** 서버는 의도만 전달하고, 인증이 필요한 실제 요청은 앱에 등록된 동작만 실행한다. */
const LibraryClientActionCard: React.FC<{ data?: unknown; onNavigate?: () => void }> = ({ data: rawData, onNavigate }) => {
  const data = rawData as LibraryClientActionData | undefined;
  const [message, setMessage] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const action = String(data?.action || "");
  const run = async () => {
    setBusy(true);
    try {
      if (action === "MY_SEAT" || action === "RENEW_SEAT" || action === "RETURN_SEAT") {
        const seat = await getMyCurrentSeat();
        if (!seat?.chargeId) { setMessage("현재 이용 중인 좌석이 없습니다."); return; }
        if (action === "MY_SEAT") { setMessage(`${seat.roomName} ${seat.seatName} · ${seat.endTime || "이용 종료 시간 확인 필요"}`); return; }
        const confirmed = await showConfirm(
          action === "RENEW_SEAT"
            ? "현재 좌석을 연장할까요?"
            : "현재 좌석을 반납할까요?",
          {
            confirmText: action === "RENEW_SEAT" ? "연장" : "반납",
            confirmVariant: action === "RENEW_SEAT" ? "brand" : "danger",
          },
        );
        if (!confirmed) return;
        const result = action === "RENEW_SEAT" ? await renewCurrentSeat(seat.chargeId) : await returnCurrentSeat(seat.chargeId);
        setMessage(typeof result === "boolean" ? (result ? "좌석 연장이 완료되었습니다." : "좌석 연장에 실패했습니다.") : (result.success ? (result.message || "좌석 반납이 완료되었습니다.") : (result.message || "좌석 반납에 실패했습니다.")));
        return;
      }
      const chargeId = Number(data?.chargeId);
      if ((action === "CANCEL_STUDY_ROOM" || action === "CHECKIN_STUDY_ROOM") && chargeId) {
        const confirmed = await showConfirm(
          action === "CANCEL_STUDY_ROOM"
            ? "스터디룸 예약을 취소할까요?"
            : "스터디룸에 체크인할까요?",
          {
            confirmText: action === "CANCEL_STUDY_ROOM" ? "예약 취소" : "체크인",
            confirmVariant:
              action === "CANCEL_STUDY_ROOM" ? "danger" : "brand",
          },
        );
        if (!confirmed) return;
        const ok = action === "CANCEL_STUDY_ROOM" ? await cancelStudyRoomReservation(chargeId) : await checkinStudyRoom(chargeId);
        setMessage(ok ? (action === "CANCEL_STUDY_ROOM" ? "예약을 취소했습니다." : "체크인했습니다.") : "요청 처리에 실패했습니다.");
        return;
      }
      onNavigate?.();
      window.location.assign(ROUTES.SERVICES.LIBRARY);
    } finally { setBusy(false); }
  };
  const label: Record<string, string> = { MY_SEAT: "내 좌석 확인", RENEW_SEAT: "좌석 연장", RETURN_SEAT: "좌석 반납", RESERVE_STUDY_ROOM: "스터디룸 예약하기", CANCEL_STUDY_ROOM: "예약 취소", CHECKIN_STUDY_ROOM: "체크인" };
  return <LibraryCardBox><CardHeader><BookOpen size={17} color="var(--interactive-primary)" /><CardTitle>도서관 앱 연동</CardTitle></CardHeader><p>{message || "앱에 안전하게 연결된 도서관 기능입니다."}</p><StudyBookButton type="button" disabled={busy} onClick={run}>{busy ? "처리 중…" : (label[action] || "도서관 열기")}</StudyBookButton></LibraryCardBox>;
};

const LocalWatchActionCard: React.FC<{ data?: unknown; onNavigate?: () => void }> = ({ data: rawData, onNavigate }) => {
  const data = rawData as LocalWatchActionData | undefined;
  const [message, setMessage] = React.useState<string>();
  const register = async () => {
    // 방/좌석 ID는 공개 목록에서 확정해야 하므로 부족하면 기존 상세 화면으로 이동한다.
    if (!data?.roomId) { onNavigate?.(); window.location.assign(ROUTES.SERVICES.LIBRARY); return; }
    const res = await registerLocalWatchJobInApp({ watchType: (data.watchType || "SEAT_VACANCY") as Parameters<typeof registerLocalWatchJobInApp>[0]["watchType"], roomId: Number(data.roomId), roomName: data.targetName, seatNo: data.seatNo, targetHour: data.targetHour, hopeDate: data.hopeDate, durationMinutes: Number(data.durationMinutes || 90) });
    setMessage(res.success ? "자리가 나면 바로 알려드릴게요." : (res.errorMessage || "빈자리 알림을 켜지 못했어요."));
  };
  return <LibraryCardBox><CardHeader><Bell size={17} color="var(--interactive-primary)" /><CardTitle>빈자리 알림</CardTitle></CardHeader><p>{message || `${data?.targetName || "대상"} 빈자리를 횃불이가 찾아드려요.`}</p><StudyBookButton type="button" onClick={register}>{data?.roomId ? "자리 나면 알림 받기" : "대상 선택하기"}</StudyBookButton></LibraryCardBox>;
};

const LibraryCardBox = styled.div`
  padding: 16px;
  background: var(--bg-base);
`;

const LibCountBadge = styled.span`
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  color: var(--interactive-primary);
  background: var(--bg-brand);
  padding: 2px 8px;
  border-radius: 6px;
`;

const LibRoomList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 10px;
`;

const LibRoomItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const LibRoomHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const LibRoomName = styled.span`
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
`;

const LibRoomSeats = styled.span`
  font-size: 12.5px;
  color: var(--text-tertiary);
`;

const LibAvailable = styled.strong`
  color: var(--interactive-primary);
  font-weight: 700;
`;

const LibProgressBarTrack = styled.div`
  width: 100%;
  height: 6px;
  background: var(--bg-muted);
  border-radius: 3px;
  overflow: hidden;
`;

const LibProgressBarFill = styled.div<{ $percent: number; $warning: boolean }>`
  height: 100%;
  width: ${({ $percent }) => Math.min(100, Math.max(0, $percent))}%;
  background: ${({ $warning }) => ($warning ? "var(--text-error)" : "var(--interactive-primary)")};
  border-radius: 3px;
  transition: width 0.3s ease;
`;

const StudyRoomCountBadge = styled.span`
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 2px 8px;
  border-radius: 6px;
`;

const StudyNoticeBox = styled.div`
  margin-top: 8px;
  padding: 8px 12px;
  background: var(--bg-subtle);
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--gray-700);
  line-height: 1.4;
`;

const StudyRoomList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
`;

const StudyRoomItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  background: var(--bg-base);
  border: 1px solid var(--bg-base);
  border-radius: 10px;
`;

const StudyRoomTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const StudyRoomName = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
`;

const StudyRoomLocation = styled.div`
  font-size: 11.5px;
  color: var(--gray-600);
  margin-top: 2px;
`;

const StudyBookButton = styled.button`
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-on-brand);
  background: var(--interactive-primary);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    background: rgb(0, 80, 212);
  }
`;

const StudyAvailSlotBadge = styled.div`
  font-size: 11px;
  font-weight: 600;
  color: var(--interactive-primary);
  background: var(--bg-brand);
  padding: 3px 6px;
  border-radius: 4px;
  width: fit-content;
`;

const StudyTagRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
`;

const StudyTag = styled.span`
  font-size: 10.5px;
  color: var(--gray-600);
  background: var(--bg-muted);
  padding: 2px 6px;
  border-radius: 4px;
`;

const RoomSelectScroll = styled.div`
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 4px 0 8px;
  margin-bottom: 6px;
  -webkit-overflow-scrolling: touch;
  &::-webkit-scrollbar {
    display: none;
  }
`;

const RoomTabPill = styled.button<{ $active: boolean }>`
  padding: 5px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: ${({ $active }) => ($active ? 700 : 500)};
  color: ${({ $active }) => ($active ? "var(--text-on-brand)" : "var(--gray-700)")};
  background: ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--bg-muted)")};
  border: 1px solid ${({ $active }) => ($active ? "var(--interactive-primary)" : "var(--border-default)")};
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s ease;
`;

const SeatGridContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: 6px;
  max-height: 180px;
  overflow-y: auto;
  padding: 6px;
  background: var(--bg-subtle);
  border-radius: 8px;
  border: 1px solid var(--border-default);
`;

const SeatGridBtn = styled.button<{ $isOccupied?: boolean; $isSelected?: boolean }>`
  height: 38px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: ${({ disabled }) => (disabled ? "not-allowed" : "pointer")};
  opacity: ${({ disabled }) => (disabled ? 0.4 : 1)};
  transition: all 0.15s ease;

  ${({ $isOccupied, $isSelected }) => {
    if ($isSelected) {
      return `
        background: var(--interactive-primary);
        color: var(--text-on-brand);
        border: 2px solid var(--border-brand);
      `;
    }
    if ($isOccupied) {
      return `
        background: var(--bg-error);
        color: var(--text-error);
        border: 1px solid rgb(252, 165, 165);
      `;
    }
    return `
      background: var(--bg-brand);
      color: var(--text-brand);
      border: 1px solid rgb(147, 197, 253);
      &:hover {
        background: var(--blue-100);
      }
    `;
  }}
`;

const EmptyBox = styled.div`
  padding: 24px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-tertiary);
`;

const StudyTimelineBox = styled.div`
  background: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  padding: 10px;
  margin-top: 6px;
`;

const StudyTimelineHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-secondary);
  margin-bottom: 6px;
`;

const StudyTimelineSlotsRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 140px;
  overflow-y: auto;
  padding-right: 2px;
`;

const MiniHourRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const MiniHourLabel = styled.span`
  width: 28px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--gray-600);
`;

const MiniMinuteBars = styled.div`
  flex: 1;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 2px;
  height: 12px;
`;

const MiniMinuteBar = styled.div<{ $type: "avail" | "occ" | "past" }>`
  border-radius: 2px;
  background: ${({ $type }) =>
    $type === "avail" ? "rgb(147, 197, 253)" : $type === "occ" ? "rgb(71, 85, 105)" : "var(--gray-200)"};
  transition: all 0.15s ease;
`;

/**
 * LMS 과제 및 마감 일정 인터랙티브 카드
 */
const LmsAssignmentsCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData }) => {
  const data = rawData as LmsAssignmentsData | LmsEventItem[] | undefined;
  const events: LmsEventItem[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.events)
      ? data.events
      : [];
  const courses: LmsCourseItem[] = !Array.isArray(data) && Array.isArray(data?.courses) ? data.courses : [];

  return (
    <LibraryCardBox>
      <CardHeader>
        <GraduationCap size={18} color="var(--interactive-primary)" aria-hidden="true" />
        <CardTitle>이러닝 과제 및 강좌</CardTitle>
        <LmsCountBadge>
          {events.length > 0 ? `마감 예정 ${events.length}건` : `수강 중 ${courses.length}과목`}
        </LmsCountBadge>
      </CardHeader>

      {events.length === 0 && courses.length === 0 ? (
        <EmptyMessage>마감 예정인 과제나 일정이 없어요.</EmptyMessage>
      ) : events.length > 0 ? (
        <LmsItemList>
          {events.slice(0, 5).map((ev: LmsEventItem, idx: number) => {
            const meta = ev.timesort ? getLmsDeadlineMeta(ev.timesort) : null;

            return (
              <LmsItem key={ev.id ?? idx}>
                <LmsItemMain>
                  <LmsItemCourse>{ev.course?.fullname || "강좌"}</LmsItemCourse>
                  <LmsItemTitle>{ev.name}</LmsItemTitle>
                </LmsItemMain>
                <LmsItemDue $urgent={Boolean(meta?.isUrgent)}>
                  {meta ? meta.badgeText : "기한 있음"}
                </LmsItemDue>
              </LmsItem>
            );
          })}
        </LmsItemList>
      ) : (
        <LmsItemList>
          {courses.slice(0, 5).map((c: LmsCourseItem, idx: number) => (
            <LmsItem key={c.id ?? idx}>
              <LmsItemMain>
                <LmsItemTitle>{c.fullname}</LmsItemTitle>
                <LmsItemCourse>{c.shortname}</LmsItemCourse>
              </LmsItemMain>
            </LmsItem>
          ))}
        </LmsItemList>
      )}
    </LibraryCardBox>
  );
};

/**
 * LMS 계정 연동 안내 카드
 */
const LmsAuthRequiredCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = () => {
  return (
    <PortalAuthContainer>
      <PortalAuthTextWrap>
        <PortalAuthTitle>포털 계정을 연동해 주세요</PortalAuthTitle>
        <PortalAuthDesc>
          포털 계정을 한 번 연동하면 과제 마감 일정과 수강 강좌를 바로 확인할 수 있어요.
        </PortalAuthDesc>
      </PortalAuthTextWrap>
      <PortalAuthActionBtn
        type="button"
        onClick={() => {
          window.dispatchEvent(new CustomEvent("openPortalAccountModal"));
        }}
      >
        포털 계정 연동하기
      </PortalAuthActionBtn>
    </PortalAuthContainer>
  );
};

const LmsCountBadge = styled.span`
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 2px 8px;
  border-radius: 6px;
`;

const LmsItemList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
`;

const LmsItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--bg-subtle);
  border-radius: 10px;
  gap: 10px;
`;

const LmsItemMain = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
`;

const LmsItemCourse = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const LmsItemTitle = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const LmsItemDue = styled.span<{ $urgent?: boolean }>`
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 4px 8px;
  border-radius: 6px;
  background: ${({ $urgent }) => ($urgent ? "var(--bg-error)" : "var(--bg-brand)")};
  color: ${({ $urgent }) => ($urgent ? "var(--text-error)" : "var(--text-brand)")};
  flex-shrink: 0;
`;

/**
 * 스마트 감시 등록 결과 카드
 */
const CampusWatchResultCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as CampusWatchResultData | undefined;
  const targetName = data?.targetName || "힐링존";
  const remainingMinutes = data?.remainingMinutes || data?.job?.remainingMinutes || 90;

  return (
    <WatchCardBox>
      <CardHeader>
        <Bell size={17} color="var(--interactive-primary)" />
        <CardTitle>빈자리 알림 시작</CardTitle>
        <WatchLiveBadge>찾는 중</WatchLiveBadge>
      </CardHeader>
      <WatchBody>
        <WatchTargetTitle>{targetName} 빈자리 알림</WatchTargetTitle>
        <WatchDesc>
          횃불이가 45초마다 빈자리를 찾고 있어요. 자리가 나면 바로 푸시 알림을 보내드릴게요!
        </WatchDesc>
        <WatchTimeInfo>
          <Clock size={13} color="var(--text-warn)" />
          <span>최대 약 {remainingMinutes}분 동안 찾아볼게요 (시간이 지나면 자동 종료)</span>
        </WatchTimeInfo>
      </WatchBody>
      <WatchManageBtn
        type="button"
        onClick={() => {
          if (onNavigate) onNavigate();
          navigate(buildSmartWatchUrl());
        }}
      >
        빈자리·마감 알림 관리
      </WatchManageBtn>
    </WatchCardBox>
  );
};

/**
 * 스마트 감시 목록 카드
 */
const CampusWatchListCard: React.FC<{
  data?: unknown;
  onNavigate?: () => void;
}> = ({ data: rawData, onNavigate }) => {
  const navigate = useNavigate();
  const data = rawData as CampusWatchListData | undefined;
  const jobs: CampusWatchJobItem[] = Array.isArray(data?.jobs) ? data.jobs : [];
  const activeJobs = jobs.filter((j: CampusWatchJobItem) => j.status === "ACTIVE");

  return (
    <WatchCardBox>
      <CardHeader>
        <Bell size={17} color="var(--interactive-primary)" />
        <CardTitle>내 빈자리 알림</CardTitle>
        <WatchCountBadge>{activeJobs.length}건 진행 중</WatchCountBadge>
      </CardHeader>
      {activeJobs.length === 0 ? (
        <WatchEmptyText>지금 찾고 있는 빈자리가 없어요.</WatchEmptyText>
      ) : (
        <WatchMiniList>
          {activeJobs.slice(0, 4).map((job: CampusWatchJobItem) => (
            <WatchMiniItem key={job.id}>
              <div>
                <WatchMiniName>{job.targetName}</WatchMiniName>
                <WatchMiniSub>{job.domainDescription || "도서관"}</WatchMiniSub>
              </div>
              <WatchMiniTime>약 {job.remainingMinutes}분 남음</WatchMiniTime>
            </WatchMiniItem>
          ))}
        </WatchMiniList>
      )}
      <WatchManageBtn
        type="button"
        onClick={() => {
          if (onNavigate) onNavigate();
          navigate(buildSmartWatchUrl());
        }}
      >
        빈자리·마감 알림 관리
      </WatchManageBtn>
    </WatchCardBox>
  );
};

const WatchCardBox = styled.div`
  padding: 16px;
  background: var(--bg-base);
`;

const WatchLiveBadge = styled.span`
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-success);
  background: var(--bg-success);
  padding: 2px 8px;
  border-radius: 6px;
`;

const WatchCountBadge = styled.span`
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  padding: 2px 8px;
  border-radius: 6px;
`;

const WatchBody = styled.div`
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const WatchTargetTitle = styled.div`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const WatchDesc = styled.div`
  font-size: 12px;
  color: var(--gray-600);
  line-height: 1.4;
`;

const WatchTimeInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text-warn);
  font-weight: 600;
  margin-top: 4px;
`;

const WatchManageBtn = styled.button`
  margin-top: 14px;
  width: 100%;
  padding: 10px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-brand);
  background: var(--bg-brand);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-align: center;
  &:hover {
    background: var(--blue-100);
  }
`;

const WatchEmptyText = styled.div`
  padding: 16px 0;
  font-size: 12.5px;
  color: var(--text-tertiary);
  text-align: center;
`;

const WatchMiniList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
`;

const WatchMiniItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  background: var(--bg-subtle);
  border-radius: 8px;
`;

const WatchMiniName = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const WatchMiniSub = styled.div`
  font-size: 11px;
  color: var(--gray-600);
`;

const WatchMiniTime = styled.div`
  font-size: 11px;
  font-weight: 600;
  color: var(--text-warn);
`;

export default AgentGenerativeCards;


