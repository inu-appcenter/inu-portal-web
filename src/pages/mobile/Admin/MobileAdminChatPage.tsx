import { useState } from "react";
import styled from "styled-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useHeader } from "@/context/HeaderContext";
import AdminLayout from "@/components/admin/AdminLayout";
import Box from "@/components/common/Box";
import { MOBILE_PAGE_GUTTER, DESKTOP_MEDIA } from "@/styles/responsive";
import { ChatIdentityMode } from "@/types/chat";
import {
  AutoJoinTargetType,
  closeAdminOfficialChatRoom,
  createAdminOfficialChatRoom,
  createAdminPresetChatRooms,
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
  FRESHMAN: "신입생",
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

const MobileAdminChatPage = () => {
  useHeader({
    title: "채팅방 관리",
  });

  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [maxCapacity, setMaxCapacity] = useState(500);
  const [identityMode, setIdentityMode] =
    useState<ChatIdentityMode>("REAL_NAME");
  const [targetType, setTargetType] = useState<AutoJoinTargetType>("ALL");
  const [targetValue, setTargetValue] = useState("");
  const [autoJoinEnabled, setAutoJoinEnabled] = useState(true);
  const [discoverable, setDiscoverable] = useState(false);
  const [presetYear, setPresetYear] = useState(new Date().getFullYear());
  const [presetIdentityMode, setPresetIdentityMode] =
    useState<ChatIdentityMode>("REAL_NAME");
  const [isBusy, setIsBusy] = useState(false);

  const {
    data: roomsRes,
    isLoading: isRoomsLoading,
    isError: isRoomsError,
    refetch: refetchRooms,
  } = useQuery({
    queryKey: ["adminOfficialChatRooms"],
    queryFn: getAdminOfficialChatRooms,
  });

  const { data: deptRes } = useQuery({
    queryKey: ["schoolDepartments"],
    queryFn: getSchoolDepartments,
  });

  const rooms = roomsRes?.data ?? [];
  const departments = deptRes?.data ?? [];

  const refreshRooms = () =>
    queryClient.invalidateQueries({ queryKey: ["adminOfficialChatRooms"] });

  const handleCreateRoom = async () => {
    if (!title.trim()) {
      alert("채팅방 제목을 입력해주세요.");
      return;
    }
    if (
      targetType !== "ALL" &&
      targetType !== "FRESHMAN" &&
      !targetValue.trim()
    ) {
      alert("자동참여 대상 값을 선택하거나 입력해주세요.");
      return;
    }

    setIsBusy(true);
    try {
      const res = await createAdminOfficialChatRoom({
        title: title.trim(),
        description: description.trim() || undefined,
        maxCapacity,
        identityMode,
        targetType,
        targetValue:
          targetType === "ALL" || targetType === "FRESHMAN"
            ? undefined
            : targetValue.trim(),
        autoJoinEnabled,
        discoverable,
      });
      const added = res.data?.autoJoinedCount ?? 0;
      alert(`채팅방을 만들었어요. 신규 자동참여: ${added}명`);
      setTitle("");
      setDescription("");
      setTargetValue("");
      await refreshRooms();
    } catch (error: any) {
      alert(error?.response?.data?.msg || "채팅방 생성에 실패했어요.");
    } finally {
      setIsBusy(false);
    }
  };

  const handlePreset = async (
    presetType: "FRESHMAN_YEAR" | "ALL_COLLEGES" | "ALL_DEPARTMENTS",
  ) => {
    const labelMap = {
      FRESHMAN_YEAR: `${presetYear} 신입생 톡방`,
      ALL_COLLEGES: "단과대별 톡방 전체",
      ALL_DEPARTMENTS: "학과별 톡방 전체",
    };
    if (
      !window.confirm(
        `${labelMap[presetType]}을 생성할까요? 이미 활성 방이 있는 항목은 건너뛰어요.`,
      )
    ) {
      return;
    }
    setIsBusy(true);
    try {
      const res = await createAdminPresetChatRooms({
        presetType,
        admissionYear: presetType === "FRESHMAN_YEAR" ? presetYear : undefined,
        identityMode: presetIdentityMode,
      });
      const d = res.data;
      alert(
        `생성 ${d?.createdCount ?? 0}개 · 스킵 ${d?.skippedCount ?? 0}개 · 자동참여 ${d?.totalAutoJoinedCount ?? 0}명`,
      );
      await refreshRooms();
    } catch (error: any) {
      alert(error?.response?.data?.msg || "프리셋 생성에 실패했어요.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSync = async (roomId: number) => {
    setIsBusy(true);
    try {
      const res = await syncAdminOfficialChatRoom(roomId);
      alert(
        `동기화 완료: 신규 ${res.data?.addedCount ?? 0}명 추가, 기존/퇴장 ${res.data?.skippedCount ?? 0}명 건너뜀`,
      );
      await refreshRooms();
    } catch (error: any) {
      alert(error?.response?.data?.msg || "대상자 동기화에 실패했어요.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleAutoJoin = async (roomId: number) => {
    try {
      await toggleAdminOfficialChatAutoJoin(roomId);
      await refreshRooms();
    } catch (error: any) {
      alert(error?.response?.data?.msg || "설정 변경에 실패했어요.");
    }
  };

  const handleCloseRoom = async (roomId: number, roomTitle: string) => {
    if (!window.confirm(`"${roomTitle}" 방을 폐쇄할까요?`)) return;
    try {
      await closeAdminOfficialChatRoom(roomId);
      await refreshRooms();
    } catch (error: any) {
      alert(error?.response?.data?.msg || "방 폐쇄에 실패했어요.");
    }
  };

  return (
    <AdminLayout>
      <Wrapper>
        <SectionTitle>신학기 프리셋 일괄 생성</SectionTitle>
        <Box>
          <Form>
            <InlineRow>
              <FormGroup style={{ flex: 1 }}>
                <Label>입학년도</Label>
                <Input
                  type="number"
                  value={presetYear}
                  onChange={(e) => setPresetYear(Number(e.target.value))}
                />
              </FormGroup>
              <FormGroup style={{ flex: 1 }}>
                <Label>표시 방식</Label>
                <Select
                  value={presetIdentityMode}
                  onChange={(e) =>
                    setPresetIdentityMode(e.target.value as ChatIdentityMode)
                  }
                >
                  <option value="REAL_NAME">실명</option>
                  <option value="NICKNAME">닉네임</option>
                  <option value="ANONYMOUS">익명</option>
                </Select>
              </FormGroup>
            </InlineRow>
            <ButtonGrid>
              <SecondaryButton
                type="button"
                disabled={isBusy}
                onClick={() => handlePreset("FRESHMAN_YEAR")}
              >
                {presetYear} 신입생 톡방 생성
              </SecondaryButton>
              <SecondaryButton
                type="button"
                disabled={isBusy}
                onClick={() => handlePreset("ALL_COLLEGES")}
              >
                단과대별 일괄 생성
              </SecondaryButton>
              <SecondaryButton
                type="button"
                disabled={isBusy}
                onClick={() => handlePreset("ALL_DEPARTMENTS")}
              >
                학과별 일괄 생성
              </SecondaryButton>
            </ButtonGrid>
          </Form>
        </Box>

        <SectionTitle>공식·이벤트 채팅방 단건 생성</SectionTitle>
        <Box>
          <Form>
            <FormGroup>
              <Label>방 제목</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="예: 2027 대동제 오픈채팅방"
              />
            </FormGroup>

            <FormGroup>
              <Label>방 소개 (선택)</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="채팅방에 대해 짧게 적어주세요"
              />
            </FormGroup>

            <InlineRow>
              <FormGroup style={{ flex: 1 }}>
                <Label>대화 이름 방식</Label>
                <Select
                  value={identityMode}
                  onChange={(e) =>
                    setIdentityMode(e.target.value as ChatIdentityMode)
                  }
                >
                  <option value="REAL_NAME">실명</option>
                  <option value="NICKNAME">닉네임</option>
                  <option value="ANONYMOUS">익명</option>
                </Select>
              </FormGroup>
              <FormGroup style={{ flex: 1 }}>
                <Label>최대 인원 (2~5000)</Label>
                <Input
                  type="number"
                  min={2}
                  max={5000}
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(Number(e.target.value))}
                />
              </FormGroup>
            </InlineRow>

            <InlineRow>
              <FormGroup style={{ flex: 1 }}>
                <Label>자동참여 대상</Label>
                <Select
                  value={targetType}
                  onChange={(e) => {
                    setTargetType(e.target.value as AutoJoinTargetType);
                    setTargetValue("");
                  }}
                >
                  <option value="ALL">전체 회원</option>
                  <option value="FRESHMAN">신입생</option>
                  <option value="ADMISSION_YEAR">입학년도</option>
                  <option value="COLLEGE">단과대학</option>
                  <option value="SCHOOL_DEPARTMENT">학과</option>
                </Select>
              </FormGroup>

              {targetType === "ADMISSION_YEAR" && (
                <FormGroup style={{ flex: 1 }}>
                  <Label>입학년도 (4자리)</Label>
                  <Input
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="예: 2027"
                  />
                </FormGroup>
              )}

              {targetType === "COLLEGE" && (
                <FormGroup style={{ flex: 1 }}>
                  <Label>단과대학 선택</Label>
                  <Select
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                  >
                    <option value="">선택하세요</option>
                    {COLLEGE_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </FormGroup>
              )}

              {targetType === "SCHOOL_DEPARTMENT" && (
                <FormGroup style={{ flex: 1 }}>
                  <Label>학과 선택</Label>
                  <Select
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                  >
                    <option value="">선택하세요</option>
                    {departments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </FormGroup>
              )}
            </InlineRow>

            <ToggleRow>
              <ToggleLabel>
                <input
                  type="checkbox"
                  checked={autoJoinEnabled}
                  onChange={(e) => setAutoJoinEnabled(e.target.checked)}
                />
                자동참여 사용 (자발적 퇴장 시 재초대 안 함)
              </ToggleLabel>
              <ToggleLabel>
                <input
                  type="checkbox"
                  checked={discoverable}
                  onChange={(e) => setDiscoverable(e.target.checked)}
                />
                오픈채팅 둘러보기에 공개
              </ToggleLabel>
            </ToggleRow>

            <PrimaryButton
              type="button"
              onClick={handleCreateRoom}
              disabled={isBusy}
            >
              {isBusy ? "처리 중..." : "공식 채팅방 생성하기"}
            </PrimaryButton>
          </Form>
        </Box>

        <SectionTitle>운영 중인 공식·이벤트 채팅방 ({rooms.length})</SectionTitle>
        <Box>
          {isRoomsLoading ? (
            <EmptyText>불러오는 중이에요...</EmptyText>
          ) : isRoomsError ? (
            <EmptyText>
              채팅방 목록을 불러오지 못했어요.{" "}
              <SmallButton type="button" onClick={() => void refetchRooms()}>
                다시 시도
              </SmallButton>
            </EmptyText>
          ) : rooms.length === 0 ? (
            <EmptyText>등록된 공식·이벤트 채팅방이 없어요.</EmptyText>
          ) : (
            <RoomList>
              {rooms.map((room) => (
                <RoomRow key={room.roomId}>
                  <RoomInfo>
                    <RoomHeader>
                      <RoomName>{room.title}</RoomName>
                      <Tag>{IDENTITY_LABELS[room.identityMode]}</Tag>
                      <Tag>
                        {TARGET_LABELS[room.targetType]}
                        {room.targetValue ? ` · ${room.targetValue}` : ""}
                      </Tag>
                      <Tag>{room.discoverable ? "공개" : "소속 전용"}</Tag>
                      {room.status === "CLOSED" && <Tag>폐쇄됨</Tag>}
                    </RoomHeader>
                    <RoomMeta>
                      참여 {room.currentParticipants} / {room.maxCapacity}명 ·
                      자동참여 {room.autoJoinEnabled ? "ON" : "OFF"}
                    </RoomMeta>
                  </RoomInfo>
                  <RowActions>
                    <SmallButton
                      type="button"
                      disabled={isBusy || room.status === "CLOSED"}
                      onClick={() => handleToggleAutoJoin(room.roomId)}
                    >
                      {room.autoJoinEnabled ? "자동 끄기" : "자동 켜기"}
                    </SmallButton>
                    <SmallButton
                      type="button"
                      disabled={isBusy || room.status === "CLOSED"}
                      onClick={() => handleSync(room.roomId)}
                    >
                      동기화
                    </SmallButton>
                    <SmallButton
                      type="button"
                      disabled={isBusy || room.status === "CLOSED"}
                      onClick={() => handleCloseRoom(room.roomId, room.title)}
                    >
                      폐쇄
                    </SmallButton>
                  </RowActions>
                </RoomRow>
              ))}
            </RoomList>
          )}
        </Box>
      </Wrapper>
    </AdminLayout>
  );
};

export default MobileAdminChatPage;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0 ${MOBILE_PAGE_GUTTER};
  padding: 20px 0 32px;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    margin: 0;
    padding: 36px 48px;
    gap: 20px;
  }
`;

const SectionTitle = styled.h3`
  margin: 8px 0 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
`;

const Form = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 8px;
  width: 100%;
  box-sizing: border-box;
`;

const InlineRow = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 140px;
`;

const Label = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
`;

const Input = styled.input`
  box-sizing: border-box;
  width: 100%;
  height: 42px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.4;
  outline: none;
`;

const Select = styled.select`
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  width: 100%;
  height: 42px;
  padding: 0 32px 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-default);
  background-color: var(--bg-base);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 16px 16px;
  appearance: none;
  -webkit-appearance: none;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 1.4;
  white-space: nowrap;
  outline: none;
  cursor: pointer;

  &::picker-icon {
    display: none;
  }
`;

const ToggleRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const ToggleLabel = styled.label`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-primary);
  cursor: pointer;
`;

const ButtonGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 520px) {
    grid-template-columns: 1fr;
  }
`;

const PrimaryButton = styled.button`
  padding: 12px 16px;
  border: none;
  border-radius: 12px;
  background: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const SecondaryButton = styled.button`
  padding: 10px 12px;
  border: 1px solid var(--border-default);
  border-radius: 10px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const RoomList = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  box-sizing: border-box;
`;

const RoomRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-bottom: 1px solid var(--border-default);
  flex-wrap: wrap;

  &:last-child {
    border-bottom: none;
  }
`;

const RoomInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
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
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-muted);
  padding: 2px 6px;
  border-radius: 6px;
`;

const RoomMeta = styled.span`
  font-size: 12px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
`;

const RowActions = styled.div`
  display: flex;
  gap: 6px;
  flex-shrink: 0;
`;

const SmallButton = styled.button`
  padding: 6px 10px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  background: var(--bg-base);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const EmptyText = styled.p`
  margin: 0;
  padding: 20px 8px;
  font-size: 14px;
  color: var(--text-tertiary);
  text-align: center;
`;
