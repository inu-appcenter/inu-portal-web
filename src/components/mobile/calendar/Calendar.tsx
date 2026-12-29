import styled from "styled-components";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { Fragment, useEffect, useMemo, useState } from "react";
import { getMyDeptSchedules, getSchedules } from "@/apis/schedules";
import Box from "@/components/common/Box";
import TitleContentArea from "@/components/desktop/common/TitleContentArea";
import {
  ScheduleEvent,
  ScheduleType,
  toScheduleEvent,
} from "@/types/schedules";
import EventItem from "@/components/mobile/calendar/EventItem";
import ScheduleModal from "@/components/mobile/calendar/ScheduleModal";
import Divider from "@/components/common/Divider";

import { mixpanelTrack } from "@/utils/mixpanel";
import useUserStore from "@/stores/useUserStore";

// 아이콘 컴포넌트
const ChevronLeft = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
    <path
      d="M15 6L9 12L15 18"
      stroke="var(--text-primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronRight = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
    <path
      d="M9 18L15 12L9 6"
      stroke="var(--text-primary)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function findAvailableRow(
  occupiedRows: boolean[][],
  start: number,
  end: number,
): number {
  let row = 0;
  while (true) {
    if (!occupiedRows[row]) return row;
    let isAvailable = true;
    for (let c = start; c <= end; c++) {
      if (occupiedRows[row][c]) {
        isAvailable = false;
        break;
      }
    }
    if (isAvailable) return row;
    row++;
  }
}

interface CalendarbarProps {
  mode?: "monthly" | "weekly";
  baseDate?: Date;
}

export default function Calendar({
  mode = "monthly",
  baseDate,
}: CalendarbarProps) {
  const { tokenInfo, userInfo } = useUserStore();

  // 모달 관련 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const today = useMemo(() => new Date(), []);
  const [currentDate, setCurrentDate] = useState(() => (baseDate && !isNaN(baseDate.getTime()) ? baseDate : new Date()));

  const baseDateTime = baseDate && !isNaN(baseDate.getTime()) ? baseDate.getTime() : null;

  useEffect(() => {
    if (baseDateTime !== null) {
      setCurrentDate(new Date(baseDateTime));
    }
  }, [baseDateTime]);

  const [allLoadedEvents, setAllLoadedEvents] = useState<ScheduleEvent[]>([]);
  const [eventsByWeek, setEventsByWeek] = useState<
    {
      weekIndex: number;
      start: number;
      end: number;
      title: string;
      row: number;
      type: ScheduleType;
    }[]
  >([]);

  // 주차 및 날짜 동기 계산 (상태 비동기성 제거 및 정확한 7일 단위 보장)
  const weeks = useMemo(() => {
    const weeksArr: Date[][] = [];

    if (mode === "weekly") {
      const currentWeekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
      const prevWeekStart = subWeeks(currentWeekStart, 1);
      const nextWeekStart = addWeeks(currentWeekStart, 1);

      [prevWeekStart, currentWeekStart, nextWeekStart].forEach((start) => {
        const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
        weeksArr.push(week);
      });
    } else {
      const firstDay = startOfMonth(currentDate);
      const lastDay = endOfMonth(firstDay);
      const calendarStart = startOfWeek(firstDay, { weekStartsOn: 0 });
      const calendarEnd = endOfWeek(lastDay, { weekStartsOn: 0 });

      const dates = eachDayOfInterval({
        start: calendarStart,
        end: calendarEnd,
      });

      for (let i = 0; i < dates.length; i += 7) {
        weeksArr.push(dates.slice(i, i + 7));
      }
    }
    return weeksArr;
  }, [currentDate, mode]);

  // 이벤트 데이터 로드 및 배치 (멀티먼스 병렬 조회 + Race Condition 방지)
  useEffect(() => {
    if (weeks.length === 0) return;

    let isCancelled = false;

    const fetchEvents = async () => {
      // 표시되는 모든 주의 연/월 목록 추출 (이전달 말/다음달 초 누락 방지)
      const monthMap = new Map<string, { year: number; month: number }>();
      weeks.forEach((week) => {
        week.forEach((date) => {
          const year = date.getFullYear();
          const month = date.getMonth() + 1;
          const key = `${year}-${month}`;
          if (!monthMap.has(key)) {
            monthMap.set(key, { year, month });
          }
        });
      });

      const hasAuth = Boolean(tokenInfo?.accessToken);

      try {
        const fetchPromises = Array.from(monthMap.values()).map(
          async ({ year, month }) => {
            const [resSchool, resDept] = await Promise.all([
              getSchedules(year, month).catch((err) => {
                console.error(`학사일정 가져오기 실패 (${year}-${month})`, err);
                return { data: [] };
              }),
              hasAuth
                ? getMyDeptSchedules(year, month).catch((err) => {
                    console.error(
                      `학과 일정 가져오기 실패 (${year}-${month})`,
                      err,
                    );
                    return { data: [] };
                  })
                : Promise.resolve({ data: [] }),
            ]);

            const schoolEvents = (resSchool?.data ?? []).map((schedule) =>
              toScheduleEvent(schedule, "school"),
            );
            const deptEvents = (resDept?.data ?? []).map((schedule) =>
              toScheduleEvent(schedule, "dept"),
            );
            return [...schoolEvents, ...deptEvents];
          },
        );

        const allResults = await Promise.all(fetchPromises);
        if (isCancelled) return;

        // 학교/학과 일정 간 id 충돌 방지를 위해 복합 키로 중복 제거 및 주차 간 행 유지
        const getEventIdentityKey = (ev: {
          id: string | number;
          type?: ScheduleType;
        }) => `${ev.type ?? "school"}-${ev.id}`;
        const getEventKey = (ev: ScheduleEvent) =>
          `${getEventIdentityKey(ev)}-${ev.start}-${ev.end}`;
        const eventMap = new Map<string, ScheduleEvent>();
        allResults.flat().forEach((ev) => {
          const key = getEventKey(ev);
          if (!eventMap.has(key)) {
            eventMap.set(key, ev);
          }
        });

        const combinedEvents = Array.from(eventMap.values());

        // 일정 정렬: 시작일 오름차순 -> 기간 내림차순 -> ID 오름차순
        combinedEvents.sort((a, b) => {
          const startA = a.start;
          const startB = b.start;
          if (startA !== startB) return startA.localeCompare(startB);
          const durA = parseISO(a.end).getTime() - parseISO(a.start).getTime();
          const durB = parseISO(b.end).getTime() - parseISO(b.start).getTime();
          if (durA !== durB) return durB - durA;
          return a.id - b.id;
        });

        setAllLoadedEvents(combinedEvents);

        // 주차별 이벤트 바 배치 계산
        const parsedEvents: typeof eventsByWeek = [];
        const eventRowMap = new Map<string | number, number>();

        weeks.forEach((week, weekIndex) => {
          const weekStart = week[0];
          const weekEnd = week[6];

          const eventsInWeek: {
            id: string | number;
            start: number;
            end: number;
            title: string;
            type: ScheduleType;
          }[] = [];

          combinedEvents.forEach((event) => {
            const start = parseISO(String(event.start));
            const end = parseISO(String(event.end));

            if (isNaN(start.getTime()) || isNaN(end.getTime())) return;

            // 이벤트가 이번 주와 겹치는지 확인
            if (!isAfter(start, weekEnd) && !isBefore(end, weekStart)) {
              const effectiveStart = isBefore(start, weekStart)
                ? weekStart
                : start;
              const effectiveEnd = isAfter(end, weekEnd) ? weekEnd : end;

              const startIdx = Math.max(
                0,
                Math.min(6, differenceInCalendarDays(effectiveStart, weekStart)),
              );
              const endIdx = Math.max(
                startIdx,
                Math.min(6, differenceInCalendarDays(effectiveEnd, weekStart)),
              );

              eventsInWeek.push({
                id: event.id,
                start: startIdx,
                end: endIdx,
                title: String(event.title),
                type: event.type,
              });
            }
          });

          const occupiedRows: boolean[][] = [];

          eventsInWeek.forEach((ev) => {
            let row = 0;
            const evKey = getEventIdentityKey(ev);
            const prevAssignedRow = eventRowMap.get(evKey);

            if (prevAssignedRow !== undefined) {
              let canUsePrevRow = true;
              for (let c = ev.start; c <= ev.end; c++) {
                if (occupiedRows[prevAssignedRow]?.[c]) {
                  canUsePrevRow = false;
                  break;
                }
              }
              if (canUsePrevRow) {
                row = prevAssignedRow;
              } else {
                row = findAvailableRow(occupiedRows, ev.start, ev.end);
              }
            } else {
              row = findAvailableRow(occupiedRows, ev.start, ev.end);
            }

            while (occupiedRows.length <= row) {
              occupiedRows.push(new Array(7).fill(false));
            }
            for (let c = ev.start; c <= ev.end; c++) {
              occupiedRows[row][c] = true;
            }

            eventRowMap.set(evKey, row);
            parsedEvents.push({
              weekIndex,
              start: ev.start,
              end: ev.end,
              title: ev.title,
              row,
              type: ev.type,
            });
          });
        });

        setEventsByWeek(parsedEvents);
      } catch (error) {
        if (!isCancelled) {
          console.error("학사일정 데이터 로드 실패", error);
        }
      }
    };

    fetchEvents();

    return () => {
      isCancelled = true;
    };
  }, [weeks, tokenInfo?.accessToken, userInfo?.department]);

  // 주차별 최대 행 계산
  const maxRowsByWeek = weeks.map((_, weekIdx) => {
    const rows = eventsByWeek
      .filter((e) => e.weekIndex === weekIdx)
      .map((e) => e.row);
    return rows.length > 0 ? Math.max(...rows) + 1 : 1;
  });

  const handleDayClick = (date: Date) => {
    mixpanelTrack.calendarDateClicked(format(date, "yyyy-MM-dd"));
    setSelectedDate(date);
    setIsModalOpen(true);

    // 믹스패널 트래킹: 캘린더에서 일정 상세 모달 열림
    const eventsCount = allLoadedEvents.filter((event) => {
      const start = parseISO(String(event.start));
      const end = parseISO(String(event.end));
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
      return !isBefore(date, start) && !isAfter(date, end);
    }).length;

    mixpanelTrack.scheduleModalViewed("Calendar", eventsCount);
  };

  const selectedDateEvents = useMemo(() => {
    if (!selectedDate) return [];
    return allLoadedEvents.filter((event) => {
      const start = parseISO(String(event.start));
      const end = parseISO(String(event.end));
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
      return !isBefore(selectedDate, start) && !isAfter(selectedDate, end);
    });
  }, [allLoadedEvents, selectedDate]);

  // 현재 월에 해당하는 일정만 우측 목록에 표시
  const currentMonthEvents = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);

    return allLoadedEvents.filter((event) => {
      const start = parseISO(String(event.start));
      const end = parseISO(String(event.end));
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
      return !isAfter(start, monthEnd) && !isBefore(end, monthStart);
    });
  }, [allLoadedEvents, currentDate]);

  const goToNext = () => {
    setCurrentDate((prev) => {
      const nextDate = addMonths(prev, 1);
      mixpanelTrack.academicCalendarMonthChanged(
        nextDate.getFullYear(),
        nextDate.getMonth() + 1,
        "Next",
      );
      return nextDate;
    });
  };

  const goToPrev = () => {
    setCurrentDate((prev) => {
      const prevDate = subMonths(prev, 1);
      mixpanelTrack.academicCalendarMonthChanged(
        prevDate.getFullYear(),
        prevDate.getMonth() + 1,
        "Prev",
      );
      return prevDate;
    });
  };

  return (
    <CalendarContainer>
      <LayoutWrapper>
        <LeftSection>
          <ScheduleModal
            isOpen={isModalOpen}
            onOpenChange={setIsModalOpen}
            selectedDate={selectedDate}
            events={selectedDateEvents}
          />

          {mode === "monthly" && (
            <CalendarHeader>
              <ArrowButton onClick={goToPrev}>
                <ChevronLeft />
              </ArrowButton>
              <MonthDisplay>{format(currentDate, "yyyy년 MM월")}</MonthDisplay>
              <ArrowButton onClick={goToNext}>
                <ChevronRight />
              </ArrowButton>
            </CalendarHeader>
          )}
          <Box style={{ padding: "16px" }}>
            <Weekdays>
              {["일", "월", "화", "수", "목", "금", "토"].map((d, i) => (
                <WeekdayCell key={i} $index={i}>
                  {d}
                </WeekdayCell>
              ))}
            </Weekdays>

            <CalendarBody>
              {weeks.map((week, weekIdx) => {
                const maxRows = maxRowsByWeek[weekIdx];
                return (
                  <WeekRow key={weekIdx} $maxRows={maxRows}>
                    {week.map((date, idx) => {
                      const isToday = isSameDay(date, today);
                      const isActive =
                        mode === "weekly"
                          ? true
                          : date.getMonth() === currentDate.getMonth();
                      return (
                        <DayCell
                          key={idx}
                          $isCurrentMonth={isActive}
                          onClick={() => handleDayClick(date)}
                          style={{ cursor: "pointer" }}
                        >
                          {isToday && <TodayCircle />}
                          <DateNumber
                            $isToday={isToday}
                            $isCurrentMonth={isActive}
                          >
                            {format(date, "d")}
                          </DateNumber>
                        </DayCell>
                      );
                    })}
                    {eventsByWeek
                      .filter((e) => e.weekIndex === weekIdx)
                      .map((event, i) => (
                        <EventBar
                          key={`${event.weekIndex}-${event.start}-${event.end}-${event.row}-${i}`}
                          $start={event.start}
                          $end={event.end}
                          $row={event.row}
                          $type={event.type}
                        >
                          {event.title}
                        </EventBar>
                      ))}
                  </WeekRow>
                );
              })}
            </CalendarBody>
          </Box>
        </LeftSection>

        {mode === "monthly" && (
          <RightSection>
            <TitleContentArea
              title={`${format(currentDate, "yyyy년 MM월")} 일정`}
            >
              <Box>
                {currentMonthEvents.length > 0 ? (
                  currentMonthEvents.map((event, idx) => (
                    <Fragment key={event.id}>
                      <EventItem {...event} />
                      {idx < currentMonthEvents.length - 1 && (
                        <Divider margin="0" />
                      )}
                    </Fragment>
                  ))
                ) : (
                  <EmptyMessage>등록된 이벤트가 없습니다.</EmptyMessage>
                )}
              </Box>
            </TitleContentArea>
          </RightSection>
        )}
      </LayoutWrapper>
    </CalendarContainer>
  );
}

// 스타일 컴포넌트
const CalendarContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;

  @media (min-width: 1024px) {
    max-width: 1280px;
  }
`;

const LayoutWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;

  @media (min-width: 1024px) {
    flex-direction: row;
    align-items: flex-start;
    gap: 32px;
  }
`;

const LeftSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1.5;
  width: 100%;
`;

const RightSection = styled.div`
  flex: 1;
  width: 100%;

  @media (min-width: 1024px) {
    > div {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: flex-start;
      gap: 16px;
    }

    > div > :first-child {
      min-height: 32px;
      display: flex;
      align-items: center;
    }
  }
`;

const CalendarHeader = styled.div`
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 0 32px;
  min-height: 32px;
`;

const MonthDisplay = styled.h2`
  font-size: 18px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary);
`;

const ArrowButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  &:hover {
    background-color: var(--bg-muted);
  }
`;

const Weekdays = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 8px;
  gap: 6px;
  width: 100%;
`;

const WeekdayCell = styled.div<{ $index: number }>`
  text-align: center;
  font-size: 13px;
  font-weight: 500;
  color: ${({ $index }) =>
    $index === 0 ? "var(--text-error)" : $index === 6 ? "var(--interactive-primary)" : "var(--gray-700)"};
`;

const CalendarBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
`;

const WeekRow = styled.div<{ $maxRows: number }>`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  position: relative;
  min-height: ${({ $maxRows }) => 80 + ($maxRows - 1) * 24}px;
`;

const DayCell = styled.div<{ $isCurrentMonth: boolean }>`
  padding: 4px 0;
  background-color: var(--bg-subtle);
  border-radius: 4px;
  opacity: ${({ $isCurrentMonth }) => ($isCurrentMonth ? 1 : 0.4)};
  text-align: center;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const TodayCircle = styled.div`
  position: absolute;
  top: 5px;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background-color: var(--interactive-primary);
  z-index: 1;
`;

const DateNumber = styled.div<{
  $isToday: boolean;
  $isCurrentMonth: boolean;
}>`
  position: relative;
  z-index: 2;
  font-size: 14px;
  font-weight: ${({ $isToday }) => ($isToday ? "700" : "500")};
  line-height: 22px;
  color: ${({ $isToday }) => ($isToday ? "var(--text-on-brand)" : "var(--text-primary)")};
`;

const EventBar = styled.div<{
  $start: number;
  $end: number;
  $row: number;
  $type: ScheduleType;
}>`
  position: absolute;
  top: ${({ $row }) => 28 + $row * 24}px;
  left: ${({ $start }) =>
    `calc((100% - 24px) / 7 * ${$start} + ${$start * 4}px)`};
  width: ${({ $start, $end }) => {
    const count = $end - $start + 1;
    return `calc((100% - 24px) / 7 * ${count} + ${(count - 1) * 4}px)`;
  }};
  height: 20px;
  background-color: ${({ $type }) =>
    $type === "dept" ? "rgb(154, 225, 217)" : "rgb(164, 182, 230)"};
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 400;
  padding: 0 8px;
  box-sizing: border-box;
  border-radius: 6px;
  display: flex;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  z-index: 3;
  pointer-events: none;
  line-height: normal;
`;

const EmptyMessage = styled.p`
  text-align: center;
  color: var(--text-tertiary);
  font-size: 14px;
  margin: 20px 0;
  padding: 0 20px;
`;
