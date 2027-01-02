import { useQuery } from "@tanstack/react-query";
import {
  getMySpaceReservations,
  getSpaceAvailability,
  getSpaceConsent,
  getSpaceReservationDetail,
  getSpaceRooms,
  getSpaceRoomSchedule,
} from "@/apis/space";
import useUserStore from "@/stores/useUserStore";
import type { SpaceCampus, SpaceRoomRef } from "@/types/space";
import { getKstToday, getWeekStart } from "@/utils/spaceReservation";

const MINUTE = 60_000;

/** 계정이 바뀌면 앞사람의 예약이 보이지 않도록 학번을 키에 넣는다. */
export const spaceKeys = {
  rooms: (campus: SpaceCampus, building: string) =>
    ["space", "rooms", campus, building] as const,
  schedule: (room: SpaceRoomRef, month: string) =>
    ["space", "schedule", room.buildingId, room.roomId, month] as const,
  availabilityAll: (student: string) =>
    ["space", student, "availability"] as const,
  availability: (student: string, room: SpaceRoomRef, weekStart: string) =>
    [
      ...spaceKeys.availabilityAll(student),
      room.buildingId,
      room.roomId,
      weekStart,
    ] as const,
  consent: (student: string) => ["space", student, "consent"] as const,
  my: (student: string) => ["space", student, "my"] as const,
  detail: (student: string, id: string) =>
    ["space", student, "detail", id] as const,
};

/** 한 번 실패에 최대 35초가 걸려 자동으로 재시도하지 않는다. */
const COMMON = { retry: false } as const;

export const useSpaceStudentKey = () =>
  useUserStore((state) => String(state.userInfo?.studentId ?? ""));

export const useSpaceRoomsQuery = (campus: SpaceCampus, building: string) =>
  useQuery({
    ...COMMON,
    queryKey: spaceKeys.rooms(campus, campus === "songdo" ? building : ""),
    queryFn: ({ signal }) => getSpaceRooms(campus, building, signal),
    enabled: campus !== "songdo" || building !== "",
    staleTime: 60 * MINUTE,
  });

/** 방 하나의 월간 예약·수업 현황. 동의 전에도 볼 수 있다. */
export const useSpaceScheduleQuery = (
  room: SpaceRoomRef | null,
  month: string,
) =>
  useQuery({
    ...COMMON,
    queryKey: room
      ? spaceKeys.schedule(room, month)
      : ["space", "schedule", "none"],
    queryFn: ({ signal }) => getSpaceRoomSchedule(room!, month, signal),
    enabled: room !== null,
    staleTime: MINUTE,
  });

export const useSpaceConsentQuery = () => {
  const student = useSpaceStudentKey();
  return useQuery({
    ...COMMON,
    queryKey: spaceKeys.consent(student),
    queryFn: ({ signal }) => getSpaceConsent(signal),
    staleTime: 10 * MINUTE,
  });
};

/** @param consentGiven 동의 전에 조회하면 앱이 동의를 제출해 버리므로, 확인된 뒤에만 true */
export const useSpaceAvailabilityQuery = (
  room: SpaceRoomRef | null,
  date: string,
  consentGiven: boolean,
) => {
  const student = useSpaceStudentKey();
  const weekStart = getWeekStart(date);
  return useQuery({
    ...COMMON,
    queryKey: room
      ? spaceKeys.availability(student, room, weekStart)
      : [...spaceKeys.availabilityAll(student), "none"],
    queryFn: ({ signal }) => {
      const today = getKstToday();
      return getSpaceAvailability(
        room!,
        weekStart < today && getWeekStart(today) === weekStart
          ? today
          : weekStart,
        signal,
      );
    },
    enabled: room !== null && consentGiven,
    staleTime: 30_000,
  });
};

export const useMySpaceReservationsQuery = () => {
  const student = useSpaceStudentKey();
  return useQuery({
    ...COMMON,
    queryKey: spaceKeys.my(student),
    queryFn: ({ signal }) => getMySpaceReservations(signal),
    staleTime: 30_000,
  });
};

export const useSpaceReservationDetailQuery = (id: string | null) => {
  const student = useSpaceStudentKey();
  return useQuery({
    ...COMMON,
    queryKey: spaceKeys.detail(student, id ?? ""),
    queryFn: ({ signal }) => getSpaceReservationDetail(id!, signal),
    enabled: id !== null,
    staleTime: MINUTE,
  });
};
