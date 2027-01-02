import { useMemo, useState } from "react";
import { getApiErrorMessage } from "@/utils/apiError";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useHeader } from "@/context/HeaderContext";
import AdminLayout from "@/components/admin/AdminLayout";
import Box from "@/components/common/Box";
import Modal from "@/components/common/Modal";
import AdminChatRoomCreateModal from "@/components/mobile/admin/AdminChatRoomCreateModal";
import AdminChatRoomMessageModal from "@/components/mobile/admin/AdminChatRoomMessageModal";
import AdminChatRoomPresetModal from "@/components/mobile/admin/AdminChatRoomPresetModal";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA } from "@/styles/responsive";
import { ChatIdentityMode } from "@/types/chat";
import {
  AdminOfficialChatRoomDto,
  AutoJoinTargetType,
  closeAdminOfficialChatRoom,
  getAdminOfficialChatRooms,
  syncAdminOfficialChatRoom,
  toggleAdminOfficialChatAutoJoin,
} from "@/apis/adminChat";
import { getSchoolDepartments } from "@/apis/departments";

const IDENTITY_LABELS: Record<ChatIdentityMode, string> = {
  ANONYMOUS: "익명",
  NICKNAME: "닉네임",
  REAL_NAME: "실명",
};

const TARGET_LABELS: Record<AutoJoinTargetType, string> = {
  ALL: "전체 회원",
  FRESHMAN: "예비 신입생",
  ADMISSION_YEAR: "입학년도",
  COLLEGE: "단과대학",
  SCHOOL_DEPARTMENT: "학과",
};

const COLLEGE_OPTIONS = [
  { value: "COLLEGE_OF_HUMANITIES", label: "인문대학" },
  { value: "COLLEGE_OF_NATURAL_SCIENCES", label: "자연과학대학" },
  { value: "COLLEGE_OF_SOCIAL_SCIENCES", label: "사회과학대학" },
  { value: "COLLEGE_OF_GLOBAL_ECONOMICS_AND_TRADE", label: "글로벌정경대학" },
  { value: "COLLEGE_OF_ENGINEERING", label: "공과대학" },
  { value: "COLLEGE_OF_INFORMATION_TECHNOLOGY", label: "정보기술대학" },
  { value: "COLLEGE_OF_BUSINESS_ADMINISTRATION", label: "경영대학" },
  { value: "COLLEGE_OF_ARTS_AND_PHYSICAL_EDUCATION", label: "예술체육대학" },
  { value: "COLLEGE_OF_EDUCATION", label: "사범대학" },
  { value: "COLLEGE_OF_URBAN_SCIENCE", label: "도시과학대학" },
  {
    value: "COLLEGE_OF_LIFE_SCIENCES_AND_BIOTECHNOLOGY",
    label: "생명과학기술대학",
  },
  {
    value: "COLLEGE_OF_INTERDISCIPLINARY_STUDIES",
    label: "융합자유전공대학",
  },
];

type StatusFilter = "ACTIVE" | "CLOSED" | "ALL";

const MobileAdminChatPage = () => {
  useHeader({
    title: "채팅방 관리",
  });

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isPresetOpen, setIsPresetOpen] = useState(false);
  const [messageTarget, setMessageTarget] =
    useState<AdminOfficialChatRoomDto | null>(null);
  const [closeTarget, setCloseTarget] =
    useState<AdminOfficialChatRoomDto | null>(null);
  const [busyRoomId, setBusyRoomId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  const {
    data: roomsRes,
    isLoading: isRoomsLoading,
    isError: isRoomsError,
    refetch: refetchRooms,
  } = useQuery({
    queryKey: ["adminOfficialChatRooms"],
    queryFn: getAdminOfficialChatRooms,
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ["schoolDepartments"],
    queryFn: () => getSchoolDepartments(),
  });

  const rooms = roomsRes?.data ?? [];
  const departments = departmentsRes?.data ?? [];

  const collegeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    COLLEGE_OPTIONS.forEach((c) => map.set(c.value, c.label));
    return map;
  }, []);

  const deptLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    departments.forEach((d) => map.set(d.code, d.name));
    return map;
  }, [departments]);

  const formatTargetTag = (room: AdminOfficialChatRoomDto) => {
    let base = TARGET_LABELS[room.targetType];
    if (room.targetType === "COLLEGE" && room.targetValue) {
      base = collegeLabelMap.get(room.targetValue) ?? room.targetValue;
    } else if (room.targetType === "SCHOOL_DEPARTMENT" && room.targetValue) {
      base = deptLabelMap.get(room.targetValue) ?? room.targetValue;
    } else if (room.targetType === "ADMISSION_YEAR" && room.targetValue) {
      base = `${room.targetValue}학번`;
    }
    if (room.targetAdmissionYear) {
      return `${base} · ${room.targetAdmissionYear}학번`;
    }
    return base;
  };

  const summary = useMemo(() => {
    const activeRooms = rooms.filter((r) => r.status === "ACTIVE");
    const autoJoinOnCount = activeRooms.filter((r) => r.autoJoinEnabled).length;
    const totalParticipants = activeRooms.reduce(
      (sum, r) => sum + (r.currentParticipants || 0),
      0,
    );
    return {
      activeCount: activeRooms.length,
      closedCount: rooms.length - activeRooms.length,
      autoJoinOnCount,
      totalParticipants,
    };
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((room) => {
      if (statusFilter !== "ALL" && room.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const targetTag = formatTargetTag(room).toLowerCase();
      return (
        room.title.toLowerCase().includes(q) || targetTag.includes(q)
      );
    });
  }, [rooms, statusFilter, searchQuery, collegeLabelMap, deptLabelMap]);

  const refreshRooms = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["adminOfficialChatRooms"],
    });
  };

  const showNotice = (type: "info" | "error", text: string) => {
    setNotice({ type, text });
  };

  const handleSync = async (room: AdminOfficialChatRoomDto) => {
    setBusyRoomId(room.roomId);
    setNotice(null);
    try {
      const res = await syncAdminOfficialChatRoom(room.roomId);
      showNotice(
        "info",
        `"${room.title}" 동기화 완료: 신규 ${res.data?.addedCount ?? 0}명 추가, 기존/퇴장 ${res.data?.skippedCount ?? 0}명 건너뜀`,
      );
      await refreshRooms();
    } catch (error: unknown) {
      showNotice(
        "error",
        getApiErrorMessage(error, "대상자 동기화에 실패했어요."),
      );
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleToggleAutoJoin = async (room: AdminOfficialChatRoomDto) => {
    setBusyRoomId(room.roomId);
    setNotice(null);
    try {
      const res = await toggleAdminOfficialChatAutoJoin(room.roomId);
      showNotice(
        "info",
        `"${room.title}" 자동참여가 ${res.data ? "켜졌어요" : "꺼졌어요"}.`,
      );
      await refreshRooms();
    } catch (error: unknown) {
      showNotice(
        "error",
        getApiErrorMessage(error, "자동참여 설정을 바꾸지 못했어요."),
      );
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleConfirmClose = async () => {
    if (!closeTarget) return;
    setBusyRoomId(closeTarget.roomId);
    setNotice(null);
    try {
      await closeAdminOfficialChatRoom(closeTarget.roomId);
      showNotice("info", `"${closeTarget.title}" 방을 폐쇄했어요.`);
      setCloseTarget(null);
      await refreshRooms();
    } catch (error: unknown) {
      showNotice(
        "error",
        getApiErrorMessage(error, "채팅방을 폐쇄하지 못했어요."),
      );
    } finally {
      setBusyRoomId(null);
    }
  };

  return (
    <AdminLayout>
      <Wrapper>
        {/* 상단 헤더 + 액션 */}
        <TopBar>
          <TopTitle>채팅방 관리</TopTitle>
          <TopActions>
            <SecondaryBtn type="button" onClick={() => setIsPresetOpen(true)}>
              일괄 생성
            </SecondaryBtn>
            <PrimaryBtn type="button" onClick={() => setIsCreateOpen(true)}>
              새 방 만들기
            </PrimaryBtn>
          </TopActions>
        </TopBar>

        {/* 요약 바 */}
        <SummaryGrid>
          <SummaryItem>
            <SummaryLabel>운영 중</SummaryLabel>
            <SummaryValue>{summary.activeCount}개</SummaryValue>
          </SummaryItem>
          <SummaryItem>
            <SummaryLabel>자동참여 ON</SummaryLabel>
            <SummaryValue>{summary.autoJoinOnCount}개</SummaryValue>
          </SummaryItem>
          <SummaryItem>
            <SummaryLabel>총 참여자</SummaryLabel>
            <SummaryValue>{summary.totalParticipants}명</SummaryValue>
          </SummaryItem>
        </SummaryGrid>

        {/* 피드백 배너 */}
        {notice && (
          <NoticeBanner $error={notice.type === "error"}>
            <span>{notice.text}</span>
            <DismissBtn
              type="button"
              aria-label="알림 닫기"
              onClick={() => setNotice(null)}
            >
              ✕
            </DismissBtn>
          </NoticeBanner>
        )}

        {/* 필터 탭 + 검색 */}
        <FilterBar>
          <TabGroup role="tablist" aria-label="채팅방 상태 필터">
            <TabBtn
              type="button"
              role="tab"
              aria-selected={statusFilter === "ACTIVE"}
              $active={statusFilter === "ACTIVE"}
              onClick={() => setStatusFilter("ACTIVE")}
            >
              운영 중 {summary.activeCount}
            </TabBtn>
            <TabBtn
              type="button"
              role="tab"
              aria-selected={statusFilter === "CLOSED"}
              $active={statusFilter === "CLOSED"}
              onClick={() => setStatusFilter("CLOSED")}
            >
              폐쇄됨 {summary.closedCount}
            </TabBtn>
            <TabBtn
              type="button"
              role="tab"
              aria-selected={statusFilter === "ALL"}
              $active={statusFilter === "ALL"}
              onClick={() => setStatusFilter("ALL")}
            >
              전체 {rooms.length}
            </TabBtn>
          </TabGroup>

          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="방 제목 또는 대상 검색"
          />
        </FilterBar>

        {/* 목록 */}
        <Box style={{ overflow: "hidden" }}>
          {isRoomsLoading ? (
            <EmptyText>불러오는 중이에요...</EmptyText>
          ) : isRoomsError ? (
            <EmptyText>
              채팅방 목록을 불러오지 못했어요.{" "}
              <SmallBtn type="button" onClick={() => void refetchRooms()}>
                다시 시도
              </SmallBtn>
            </EmptyText>
          ) : filteredRooms.length === 0 ? (
            <EmptyText>
              {searchQuery.trim()
                ? "검색 조건에 맞는 채팅방이 없어요."
                : statusFilter === "ACTIVE"
                  ? "운영 중인 공식·이벤트 채팅방이 없어요."
                  : "해당하는 채팅방이 없어요."}
            </EmptyText>
          ) : (
            <RoomList>
              {filteredRooms.map((room) => {
                const isClosed = room.status === "CLOSED";
                const isBusy = busyRoomId === room.roomId;
                return (
                  <RoomRow key={room.roomId}>
                    <RoomInfo>
                      <RoomHeader>
                        <RoomName>{room.title}</RoomName>
                        <Tag>{formatTargetTag(room)}</Tag>
                        <Tag>{IDENTITY_LABELS[room.identityMode]}</Tag>
                        <Tag>{room.discoverable ? "공개" : "소속 전용"}</Tag>
                        {isClosed && <ClosedTag>폐쇄됨</ClosedTag>}
                      </RoomHeader>
                      <RoomMeta>
                        참여 {room.currentParticipants} / {room.maxCapacity}명 ·
                        자동참여 {room.autoJoinEnabled ? "ON" : "OFF"}
                      </RoomMeta>
                    </RoomInfo>
                    <RowActions>
                      {!isClosed && (
                        <>
                          <OpenBtn
                            type="button"
                            onClick={() => navigate(`/chat/${room.roomId}`)}
                          >
                            방 열기
                          </OpenBtn>
                          <SmallBtn
                            type="button"
                            disabled={isBusy}
                            onClick={() => setMessageTarget(room)}
                          >
                            운영자 메시지
                          </SmallBtn>
                        </>
                      )}
                      <SmallBtn
                        type="button"
                        disabled={isBusy || isClosed}
                        onClick={() => void handleToggleAutoJoin(room)}
                      >
                        {room.autoJoinEnabled ? "자동 끄기" : "자동 켜기"}
                      </SmallBtn>
                      <SmallBtn
                        type="button"
                        disabled={isBusy || isClosed}
                        onClick={() => void handleSync(room)}
                      >
                        동기화
                      </SmallBtn>
                      <DangerSmallBtn
                        type="button"
                        disabled={isBusy || isClosed}
                        onClick={() => setCloseTarget(room)}
                      >
                        폐쇄
                      </DangerSmallBtn>
                    </RowActions>
                  </RoomRow>
                );
              })}
            </RoomList>
          )}
        </Box>
      </Wrapper>

      <AdminChatRoomCreateModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        colleges={COLLEGE_OPTIONS}
        departments={departments}
        onCreated={async (msg) => {
          showNotice("info", msg);
          await refreshRooms();
        }}
      />

      <AdminChatRoomPresetModal
        open={isPresetOpen}
        onOpenChange={setIsPresetOpen}
        onCompleted={async (msg) => {
          showNotice("info", msg);
          await refreshRooms();
        }}
      />

      <AdminChatRoomMessageModal
        isOpen={Boolean(messageTarget)}
        roomId={messageTarget?.roomId ?? null}
        roomTitle={messageTarget?.title ?? ""}
        onClose={() => setMessageTarget(null)}
        onSent={(pinned) => {
          if (!messageTarget) return;
          showNotice(
            "info",
            pinned
              ? `"${messageTarget.title}" 방에 INTIP 운영자 메시지를 보내고 공지로 고정했어요.`
              : `"${messageTarget.title}" 방에 INTIP 운영자 메시지를 보냈어요.`,
          );
        }}
      />

      <Modal
        isOpen={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        title="채팅방 폐쇄"
        description={
          closeTarget
            ? `"${closeTarget.title}" 방을 폐쇄할까요? 폐쇄 후에는 대화와 자동참여가 중단돼요.`
            : ""
        }
        secondaryButton={{
          text: "취소",
          onClick: () => setCloseTarget(null),
        }}
        primaryButton={{
          text: "폐쇄하기",
          variant: "danger",
          loading: closeTarget ? busyRoomId === closeTarget.roomId : false,
          onClick: () => void handleConfirmClose(),
        }}
      />
    </AdminLayout>
  );
};

export default MobileAdminChatPage;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px ${MOBILE_PAGE_GUTTER} 96px;
  box-sizing: border-box;
  width: 100%;

  ${DESKTOP_MEDIA} {
    padding: 20px 24px 64px;
  }
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const TopTitle = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
`;

const TopActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const PrimaryBtn = styled.button`
  height: 38px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: var(--interactive-primary);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
`;

const SecondaryBtn = styled.button`
  height: 38px;
  padding: 0 14px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
`;

const SummaryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
`;

const SummaryItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-subtle);
`;

const SummaryLabel = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
`;

const SummaryValue = styled.span`
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
`;

const NoticeBanner = styled.div<{ $error: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.4;
  background: ${({ $error }) =>
    $error ? "rgba(240, 68, 82, 0.08)" : "var(--bg-subtle)"};
  color: ${({ $error }) => ($error ? "#c92a38" : "var(--text-primary)")};
`;

const DismissBtn = styled.button`
  border: none;
  background: transparent;
  color: inherit;
  font-size: 14px;
  cursor: pointer;
  padding: 2px 4px;
  flex-shrink: 0;
`;

const FilterBar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;

  ${DESKTOP_MEDIA} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`;

const TabGroup = styled.div`
  display: flex;
  gap: 6px;
  overflow-x: auto;
`;

const TabBtn = styled.button<{ $active: boolean }>`
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid
    ${({ $active }) =>
      $active ? "var(--interactive-primary)" : "var(--border-default)"};
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "var(--bg-base)"};
  color: ${({ $active }) => ($active ? "#ffffff" : "var(--text-secondary)")};
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
`;

const SearchInput = styled.input`
  width: 100%;
  height: 38px;
  padding: 0 12px;
  box-sizing: border-box;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;

  ${DESKTOP_MEDIA} {
    max-width: 260px;
  }

  &:focus {
    border-color: var(--interactive-primary);
  }
`;

const RoomList = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const RoomRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-default);
  width: 100%;
  box-sizing: border-box;

  &:last-child {
    border-bottom: none;
  }

  ${DESKTOP_MEDIA} {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
`;

const RoomInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const RoomHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const RoomName = styled.span`
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
`;

const Tag = styled.span`
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  background: var(--bg-subtle);
  border-radius: 6px;
  padding: 2px 7px;
`;

const ClosedTag = styled(Tag)`
  color: #c92a38;
  background: rgba(240, 68, 82, 0.08);
`;

const RoomMeta = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const RowActions = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  flex-shrink: 0;
`;

const OpenBtn = styled.button`
  height: 32px;
  padding: 0 11px;
  border: 1px solid var(--interactive-primary);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--interactive-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
`;

const SmallBtn = styled.button`
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
`;

const DangerSmallBtn = styled(SmallBtn)`
  color: #c92a38;
`;

const EmptyText = styled.p`
  margin: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--text-tertiary);
`;
