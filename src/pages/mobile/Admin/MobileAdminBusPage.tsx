import { useEffect, useState } from "react";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  Bus,
  RefreshCw,
  List,
  Edit2,
  Tag,
  ArrowRight,
  Power,
} from "lucide-react";
import Icon from "@/components/common/Icon";
import AdminLayout from "@/components/admin/AdminLayout";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { ROUTES } from "@/constants/routes";
import {
  getAdminRouteSections,
  autoSyncAdminRouteSections,
  deleteAdminRouteSection,
  updateAdminRouteSection,
  getAdminTargetRules,
  addAdminTargetRule,
  updateAdminTargetRule,
  deleteAdminTargetRule,
  searchAdminBusStops,
  getAdminStopAliases,
  saveAdminStopAlias,
  deleteAdminStopAlias,
  getAdminBusServiceStatus,
  updateAdminBusServiceStatus,
} from "@/apis/admin";

export interface TargetEndStopItem {
  bstopId: string;
  bstopName: string;
  stopAlias: string;
}

export default function MobileAdminBusPage() {
  const navigate = useNavigate();
  const { tokenInfo, userInfo } = useUserStore();

  useHeader({
    title: "버스 관리자 페이지",
    hasback: true,
  });

  // 활성 탭 (rules | routes | aliases)
  const [activeTab, setActiveTab] = useState<"rules" | "routes" | "aliases">(
    "rules",
  );

  // 서비스 동작 상태 (ON/OFF)
  const [serviceStatus, setServiceStatus] = useState<boolean>(true);
  const [togglingStatus, setTogglingStatus] = useState<boolean>(false);

  // 로딩 및 알림 상태
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // 데이터 목록
  const [routeSections, setRouteSections] = useState<Array<Record<string, unknown> & { id: number; routeNo?: string | number; sectionName?: string; category?: string; tabName?: string; startBstopName?: string; endBstopName?: string; stops?: unknown[]; busNotice?: string; routeNotice?: string }>>([]);
  const [targetRules, setTargetRules] = useState<Array<Record<string, unknown> & { id: number; category?: string; tabName?: string; startBstopId?: string; startStopName?: string; startStopAlias?: string; endBstopId?: string; endBstopName?: string; endStopName?: string; endStopAlias?: string }>>([]);
  const [stopAliases, setStopAliases] = useState<Array<Record<string, unknown> & { id: number; bstopId: string; bstopName: string; stopAlias: string; stopNotice?: string; memo?: string }>>([]);

  // 1. 규칙 등록/수정 폼 상태
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState({
    category: "go-school",
    tabName: "인입런",
    startBstopId: "",
    startStopName: "",
    startStopAlias: "",
    endStops: [] as TargetEndStopItem[],
  });

  // 2. 정류장 검색 모달 상태
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchTargetType, setSearchTargetType] = useState<
    "start" | "end" | "alias"
  >("start");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ bstopId?: string; bstopName?: string; bstopNo?: string; adminNm?: string; stopAlias?: string; [key: string]: unknown }>>([]);
  const [searching, setSearching] = useState(false);

  // 3. 노선 수정 모달 상태
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<(Record<string, unknown> & { id: number; sectionName?: string; category?: string; tabName?: string; busNotice?: string; routeNotice?: string }) | null>(null);
  const [editForm, setEditForm] = useState({
    sectionName: "",
    category: "go-school",
    tabName: "",
    busNotice: "",
    routeNotice: "",
  });

  // 4. 별칭 사전 등록 폼 상태
  const [aliasForm, setAliasForm] = useState({
    bstopId: "",
    bstopName: "",
    stopAlias: "",
    stopNotice: "",
    memo: "",
  });

  // 기존 등록된 고유 탭명 및 별칭 목록 (오타 방지용 제안 칩)
  const existingTabNames = Array.from(
    new Set([
      ...targetRules.map((r) => r.tabName).filter((v): v is string => Boolean(v)),
      ...routeSections.map((s) => s.tabName).filter((v): v is string => Boolean(v)),
      "인입런",
      "지정단런",
      "인천대 정문",
      "공대/자연대",
      "기숙사 앞",
      "1301번",
    ]),
  );

  const existingAliases = Array.from(
    new Set([
      ...stopAliases.map((a) => a.stopAlias).filter((v): v is string => Boolean(v)),
      ...targetRules.map((r) => r.startStopAlias).filter((v): v is string => Boolean(v)),
      ...targetRules.flatMap((r) => (r.endStopAlias || "").split(",")).map((s: string) => s.trim()).filter(Boolean),
      "인입",
      "지정단",
      "정문",
      "공대",
      "자연대",
      "기숙사",
    ]),
  );

  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem("tokenInfo"));
    if (!tokenInfo.accessToken && !hasStoredToken) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    if (tokenInfo.accessToken && userInfo.role && userInfo.role !== "admin") {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }

    loadData();
  }, [tokenInfo, userInfo, navigate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [routesRes, rulesRes, aliasesRes, statusRes] = await Promise.all([
        getAdminRouteSections(),
        getAdminTargetRules(),
        getAdminStopAliases(),
        getAdminBusServiceStatus(),
      ]);
      setRouteSections((routesRes.data ?? []) as typeof routeSections);
      setTargetRules((rulesRes.data ?? []) as typeof targetRules);
      setStopAliases((aliasesRes.data ?? []) as typeof stopAliases);
      if (typeof statusRes.data === "boolean") {
        setServiceStatus(statusRes.data);
      }
    } catch (e) {
      console.error("버스 어드민 데이터 불러오기 실패", e);
    } finally {
      setLoading(false);
    }
  };

  // 서비스 동작 ON/OFF 상태 토글
  const handleToggleServiceStatus = async () => {
    const nextStatus = !serviceStatus;
    const confirmMsg = nextStatus
      ? "버스 실시간 도착 정보 수집 및 서비스를 활성화(ON)하시겠습니까?"
      : "버스 실시간 수집 및 API 조회를 일시 중단(OFF)하시겠습니까?\n(중단 시 30초 주기 폴링이 정지되며 DB에 상태가 영구 저장됩니다.)";

    const confirmed = await showConfirm(confirmMsg);
    if (!confirmed) return;

    setTogglingStatus(true);
    try {
      const res = await updateAdminBusServiceStatus(nextStatus);
      if (typeof res.data === "boolean") {
        setServiceStatus(res.data);
        setMessage(res.msg || (res.data ? "서비스가 활성화되었습니다." : "서비스가 일시 중단되었습니다."));
      }
    } catch (e) {
      console.error(e);
      void showAlert("서비스 상태 변경에 실패했어요.");
    } finally {
      setTogglingStatus(false);
    }
  };

  // 정류장 검색 실행
  const handleSearchStops = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchKeyword.trim()) {
      void showAlert("검색어를 입력해 주세요.");
      return;
    }

    setSearching(true);
    try {
      const res = await searchAdminBusStops(searchKeyword.trim());
      setSearchResults((res.data ?? []) as typeof searchResults);
    } catch (err) {
      console.error(err);
      void showAlert("정류소 검색에 실패했어요.");
    } finally {
      setSearching(false);
    }
  };

  // 검색 모달 열기
  const openSearchModal = (target: "start" | "end" | "alias") => {
    setSearchTargetType(target);
    setSearchKeyword("");
    setSearchResults([]);
    setSearchModalOpen(true);
  };

  // 검색된 정류장 선택 시 적용
  const handleSelectStop = (stop: { bstopId?: string; bstopName?: string; stopAlias?: string }) => {
    if (searchTargetType === "start") {
      setRuleForm((prev) => ({
        ...prev,
        startBstopId: stop.bstopId || "",
        startStopName: stop.bstopName || "",
        startStopAlias: stop.stopAlias || prev.startStopAlias || "",
      }));
    } else if (searchTargetType === "end") {
      setRuleForm((prev) => {
        const existing = prev.endStops.find((s) => s.bstopId === stop.bstopId);
        if (existing) {
          return prev;
        }
        return {
          ...prev,
          endStops: [
            ...prev.endStops,
            {
              bstopId: stop.bstopId || "",
              bstopName: stop.bstopName || "",
              stopAlias: stop.stopAlias || "",
            },
          ],
        };
      });
    } else if (searchTargetType === "alias") {
      setAliasForm((prev) => ({
        ...prev,
        bstopId: stop.bstopId || "",
        bstopName: stop.bstopName || "",
        stopAlias: stop.stopAlias || prev.stopAlias || "",
      }));
    }
    setSearchModalOpen(false);
  };

  // 도착 정류장 별칭 수정 핸들러
  const handleEndStopAliasChange = (index: number, newAlias: string) => {
    setRuleForm((prev) => {
      const updated = [...prev.endStops];
      if (updated[index]) {
        updated[index] = { ...updated[index], stopAlias: newAlias };
      }
      return { ...prev, endStops: updated };
    });
  };

  // 도착 정류장 삭제 핸들러
  const handleRemoveEndStop = (index: number) => {
    setRuleForm((prev) => ({
      ...prev,
      endStops: prev.endStops.filter((_, i) => i !== index),
    }));
  };

  // 탐색 룰 등록 및 수정
  const handleRuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleForm.startBstopId.trim() || !ruleForm.startStopName.trim()) {
      void showAlert("출발 정류장 ID와 정류장명을 지정해 주세요.");
      return;
    }

    const payload = {
      category: ruleForm.category,
      tabName: ruleForm.tabName,
      startBstopId: ruleForm.startBstopId.trim(),
      startStopName: ruleForm.startStopName.trim(),
      startStopAlias: ruleForm.startStopAlias.trim() || undefined,
      endBstopId: ruleForm.endStops.map((s) => s.bstopId.trim()).filter(Boolean).join(", ") || undefined,
      endBstopName: ruleForm.endStops.map((s) => s.bstopName.trim()).filter(Boolean).join(", ") || undefined,
      endStopAlias: ruleForm.endStops.map((s) => s.stopAlias.trim()).filter(Boolean).join(", ") || undefined,
    };

    setLoading(true);
    setMessage(null);
    try {
      if (editingRuleId !== null) {
        await updateAdminTargetRule(editingRuleId, payload);
        setMessage(`탐색 규칙 (#${editingRuleId})이 성공적으로 수정되었습니다!`);
        setEditingRuleId(null);
      } else {
        await addAdminTargetRule(payload as Parameters<typeof addAdminTargetRule>[0]);
        setMessage("자동 탐색 타겟 규칙이 성공적으로 추가되었습니다!");
      }
      setRuleForm({
        category: "go-school",
        tabName: "인입런",
        startBstopId: "",
        startStopName: "",
        startStopAlias: "",
        endStops: [],
      });
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("자동 탐색 타깃 규칙 저장에 실패했어요.");
    } finally {
      setLoading(false);
    }
  };

  // 룰 수정 모드 진입
  const handleEditRule = (rule: Record<string, unknown> & { id: number; endBstopId?: string; endBstopName?: string; endStopName?: string; endStopAlias?: string; category?: string; tabName?: string; startBstopId?: string; startStopName?: string; startStopAlias?: string }) => {
    setEditingRuleId(rule.id);

    const ids = (rule.endBstopId || "").split(",").map((s: string) => s.trim()).filter(Boolean);
    const names = (rule.endBstopName || rule.endStopName || "").split(",").map((s: string) => s.trim()).filter(Boolean);
    const aliases = (rule.endStopAlias || "").split(",").map((s: string) => s.trim()).filter(Boolean);

    const maxLen = Math.max(ids.length, names.length, aliases.length);
    const parsedEndStops: TargetEndStopItem[] = [];
    for (let i = 0; i < maxLen; i++) {
      parsedEndStops.push({
        bstopId: ids[i] || "",
        bstopName: names[i] || "",
        stopAlias: aliases[i] || "",
      });
    }

    setRuleForm({
      category: rule.category || "go-school",
      tabName: rule.tabName || "인입런",
      startBstopId: rule.startBstopId || "",
      startStopName: rule.startStopName || "",
      startStopAlias: rule.startStopAlias || "",
      endStops: parsedEndStops,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 룰 수정 취소
  const handleCancelEditRule = () => {
    setEditingRuleId(null);
    setRuleForm({
      category: "go-school",
      tabName: "인입런",
      startBstopId: "",
      startStopName: "",
      startStopAlias: "",
      endStops: [],
    });
  };


  // 룰 삭제
  const handleDeleteRule = async (id: number) => {
    const confirmed = await showConfirm("이 탐색 규칙을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteAdminTargetRule(id);
      setMessage("탐색 규칙이 삭제되었습니다.");
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("탐색 규칙 삭제에 실패했어요.");
    }
  };

  // 전체 노선 자동 탐색 & 슬라이싱 동기화
  const handleAutoSync = async () => {
    const confirmed = await showConfirm(
      "등록된 규칙에 따라 공공데이터포털에서 전체 노선을 탐색하고 정밀 슬라이싱하여 동기화할까요?",
      { confirmText: "동기화" },
    );
    if (!confirmed) {
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const res = await autoSyncAdminRouteSections();
      setMessage(res.msg || "노선 구간 전체 자동 탐색 및 동기화 완료!");
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("자동 노선 동기화에 실패했어요.");
    } finally {
      setLoading(false);
    }
  };

  // 노선 수정 모달 열기
  const openEditModal = (sec: Record<string, unknown> & { id: number; sectionName?: string; category?: string; tabName?: string; busNotice?: string; routeNotice?: string }) => {
    setEditingSection(sec);
    setEditForm({
      sectionName: sec.sectionName || "",
      category: sec.category || "go-school",
      tabName: sec.tabName || "",
      busNotice: sec.busNotice || "",
      routeNotice: sec.routeNotice || "",
    });
    setEditModalOpen(true);
  };

  // 노선 수정 저장
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection) return;

    setLoading(true);
    try {
      await updateAdminRouteSection(editingSection.id, editForm);
      setMessage(`'${editForm.sectionName}' 노선 정보가 수정되었습니다.`);
      setEditModalOpen(false);
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("노선 수정에 실패했어요.");
    } finally {
      setLoading(false);
    }
  };

  // 노선 삭제
  const handleDeleteRouteSection = async (id: number) => {
    const confirmed = await showConfirm("이 노선 구간을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteAdminRouteSection(id);
      setMessage("노선 구간이 삭제되었습니다.");
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("노선 구간 삭제에 실패했어요.");
    }
  };

  // 별칭 저장
  const handleAliasSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !aliasForm.bstopId.trim() ||
      !aliasForm.bstopName.trim() ||
      !aliasForm.stopAlias.trim()
    ) {
      void showAlert("정류소 ID, 정류장명, 별칭을 모두 입력해 주세요.");
      return;
    }

    setLoading(true);
    try {
      await saveAdminStopAlias(aliasForm);
      setMessage(
        `'${aliasForm.bstopName}' 정류장의 별칭('${aliasForm.stopAlias}') 및 안내 문구가 저장되었습니다.`,
      );
      setAliasForm({ bstopId: "", bstopName: "", stopAlias: "", stopNotice: "", memo: "" });
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("정류장 별칭 저장에 실패했어요.");
    } finally {
      setLoading(false);
    }
  };

  const handleEditAlias = (a: { bstopId: string; bstopName: string; stopAlias: string; stopNotice?: string; memo?: string }) => {
    setAliasForm({
      bstopId: a.bstopId,
      bstopName: a.bstopName,
      stopAlias: a.stopAlias,
      stopNotice: a.stopNotice || "",
      memo: a.memo || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 별칭 삭제
  const handleDeleteAlias = async (id: number) => {

    const confirmed = await showConfirm("이 정류장 별칭을 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteAdminStopAlias(id);
      setMessage("별칭이 삭제되었습니다.");
      loadData();
    } catch (err) {
      console.error(err);
      void showAlert("별칭 삭제에 실패했어요.");
    }
  };

  return (
    <AdminLayout>
      <Container>
        {message && <SuccessBanner>{message}</SuccessBanner>}

        {/* ⚡ 버스 실시간 서비스 및 수집 상태 제어 배너 */}
        <StatusControlCard isOnline={serviceStatus}>
          <StatusCardLeft>
            <StatusIconBox isOnline={serviceStatus}>
              <Power size={18} />
            </StatusIconBox>
            <StatusTextGroup>
              <StatusTitleRow>
                <StatusTitle>버스 실시간 도착 정보 수집 서비스</StatusTitle>
                <StatusBadge isOnline={serviceStatus}>
                  <span className="dot"></span>
                  {serviceStatus ? "정상 동작 중 (ON)" : "일시 중단됨 (OFF)"}
                </StatusBadge>
              </StatusTitleRow>
              <StatusDesc>
                {serviceStatus
                  ? "30초 주기로 주요 정류장의 실시간 버스 도착 정보를 수집하고 있습니다. (DB 영구 보존)"
                  : "실시간 도착 정보 수집 및 공공데이터포털 API 호출이 중단된 상태입니다. (DB 영구 보존)"}
              </StatusDesc>
            </StatusTextGroup>
          </StatusCardLeft>
          <StatusToggleBtn
            type="button"
            isOnline={serviceStatus}
            onClick={handleToggleServiceStatus}
            disabled={togglingStatus}
          >
            <Power size={15} />
            {togglingStatus ? "상태 변경 중..." : serviceStatus ? "서비스 끄기 (OFF)" : "서비스 켜기 (ON)"}
          </StatusToggleBtn>
        </StatusControlCard>

        {/* 상단 탭 네비게이션 */}
        <TabHeader>
          <TabButton
            active={activeTab === "rules"}
            onClick={() => setActiveTab("rules")}
          >
            <RefreshCw size={16} /> 1. 자동 탐색 룰 & 동기화 ({targetRules.length})
          </TabButton>
          <TabButton
            active={activeTab === "routes"}
            onClick={() => setActiveTab("routes")}
          >
            <Bus size={16} /> 2. 노선 목록 & 직접 수정 ({routeSections.length})
          </TabButton>
          <TabButton
            active={activeTab === "aliases"}
            onClick={() => setActiveTab("aliases")}
          >
            <Tag size={16} /> 3. 정류장 별칭 사전 ({stopAliases.length})
          </TabButton>
        </TabHeader>

        {/* ======================================================== */}
        {/* 탭 1: 자동 탐색 규칙 및 동기화 */}
        {/* ======================================================== */}
        {activeTab === "rules" && (
          <>
            {/* 원클릭 동기화 배너 */}
            <Card>
              <CardHeader>
                <HeaderTitle>
                  <RefreshCw size={20} color="var(--interactive-primary)" /> 원클릭 노선 전체 자동
                  동기화
                </HeaderTitle>
              </CardHeader>
              <CardBody>
                <CardDesc>
                  아래 등록된 시종점 규칙들을 기반으로 인천 버스 공공데이터에서
                  경유 노선을 자동 탐색하고 정밀 슬라이싱하여 실시간 노선 DB를
                  최신화합니다.
                </CardDesc>
                <SyncButton onClick={handleAutoSync} disabled={loading}>
                  <RefreshCw
                    size={16}
                    className={loading ? "spin" : undefined}
                  />
                  {loading ? "노선 탐색 & 동기화 중..." : "전체 노선 자동 탐색 및 동기화 실행"}
                </SyncButton>
              </CardBody>
            </Card>

            {/* 시종점 기반 탐색 규칙 추가/수정 폼 */}
            <Card>
              <CardHeader>
                <HeaderTitle>
                  {editingRuleId !== null ? (
                    <>
                      <Edit2 size={20} color="var(--interactive-primary)" /> 탐색 규칙 수정 (ID: #{editingRuleId})
                    </>
                  ) : (
                    <>
                      <Icon name="add-plus-sm" size={20} color="var(--text-success)" /> 시종점 기반 자동 탐색 규칙 추가
                    </>
                  )}
                </HeaderTitle>
                {editingRuleId !== null && (
                  <CancelMiniButton type="button" onClick={handleCancelEditRule}>
                    <Icon name="close-md" size={14} /> 수정 취소
                  </CancelMiniButton>
                )}
              </CardHeader>
              <CardBody>
                <form onSubmit={handleRuleSubmit}>
                  <FormGrid>
                    <FormGroup>
                      <Label>카테고리</Label>
                      <Select
                        value={ruleForm.category}
                        onChange={(e) =>
                          setRuleForm((prev) => ({
                            ...prev,
                            category: e.target.value,
                          }))
                        }
                      >
                        <option value="go-school">학교 갈래요 (등교)</option>
                        <option value="go-home">집 갈래요 (하교)</option>
                      </Select>
                    </FormGroup>

                    <FormGroup>
                      <Label>탭 명 (직접 입력 또는 아래 칩 선택)</Label>
                      <Input
                        type="text"
                        list="tab-suggestions"
                        value={ruleForm.tabName}
                        onChange={(e) =>
                          setRuleForm((prev) => ({
                            ...prev,
                            tabName: e.target.value,
                          }))
                        }
                        placeholder="예: 인입런, 지정단런, 인천대 정문"
                        required
                      />
                      <datalist id="tab-suggestions">
                        {existingTabNames.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                      {existingTabNames.length > 0 && (
                        <ChipContainer>
                          <ChipLabel>추천 탭:</ChipLabel>
                          {existingTabNames.map((t) => (
                            <ChipButton
                              key={t}
                              type="button"
                              isSelected={ruleForm.tabName === t}
                              onClick={() =>
                                setRuleForm((prev) => ({ ...prev, tabName: t ?? "" }))
                              }
                            >
                              {t}
                            </ChipButton>
                          ))}
                        </ChipContainer>
                      )}
                    </FormGroup>
                  </FormGrid>

                  {/* 출발 정류장 & 도착 정류장 선택 / 수기 입력 영역 */}
                  <StopSelectionGrid>
                    {/* 출발 정류소 */}
                    <StopSelectBox>
                      <BoxHeaderRow>
                        <BoxLabel>🚩 출발 정류장 (기점)</BoxLabel>
                        <SearchTriggerButton
                          type="button"
                          onClick={() => openSearchModal("start")}
                        >
                          <Icon name="search" size={13} /> 공공데이터 검색
                        </SearchTriggerButton>
                      </BoxHeaderRow>

                      <ManualInputGrid>
                        <FormGroup>
                          <SubLabel>정류소 ID (9자리/번호)</SubLabel>
                          <Input
                            type="text"
                            value={ruleForm.startBstopId}
                            onChange={(e) =>
                              setRuleForm((prev) => ({
                                ...prev,
                                startBstopId: e.target.value,
                              }))
                            }
                            placeholder="예: 164000395"
                            required
                          />
                        </FormGroup>
                        <FormGroup>
                          <SubLabel>정류소 명칭</SubLabel>
                          <Input
                            type="text"
                            value={ruleForm.startStopName}
                            onChange={(e) =>
                              setRuleForm((prev) => ({
                                ...prev,
                                startStopName: e.target.value,
                              }))
                            }
                            placeholder="예: 인천대입구역 2번출구"
                            required
                          />
                        </FormGroup>
                      </ManualInputGrid>

                      <FormGroup>
                        <SubLabel>출발지 별칭 (화면 표시용):</SubLabel>
                        <Input
                          type="text"
                          value={ruleForm.startStopAlias}
                          onChange={(e) =>
                            setRuleForm((prev) => ({
                              ...prev,
                              startStopAlias: e.target.value,
                            }))
                          }
                          placeholder="예: 인입, 지정단"
                        />
                        {existingAliases.length > 0 && (
                          <ChipContainer>
                            <ChipLabel>추천 별칭:</ChipLabel>
                            {existingAliases.map((a) => (
                              <ChipButton
                                key={a}
                                type="button"
                                isSelected={ruleForm.startStopAlias === a}
                                onClick={() => {
                                  // 해당 별칭에 매칭되는 정류장 사전 정보가 있으면 ID/명칭도 자동 보조 채움
                                  const matched = stopAliases.find(
                                    (sa) => sa.stopAlias === a,
                                  );
                                  setRuleForm((prev) => ({
                                    ...prev,
                                    startStopAlias: a,
                                    startBstopId:
                                      prev.startBstopId || matched?.bstopId || "",
                                    startStopName:
                                      prev.startStopName || matched?.bstopName || "",
                                  }));
                                }}
                              >
                                {a}
                              </ChipButton>
                            ))}
                          </ChipContainer>
                        )}
                      </FormGroup>
                    </StopSelectBox>

                    {/* 도착 정류소 (다중 목표 정류소 1:1 개별 별칭 지원) */}
                    <StopSelectBox>
                      <BoxHeaderRow>
                        <BoxLabel>
                          🏁 목표 도착 정류장 (
                          {ruleForm.endStops.length > 0
                            ? `${ruleForm.endStops.length}개 선택됨`
                            : "선택 안됨"}
                          )
                        </BoxLabel>
                        <SearchTriggerButton
                          type="button"
                          onClick={() => openSearchModal("end")}
                        >
                          <Icon name="add-plus-sm" size={13} /> 목표 정류장 추가 검색
                        </SearchTriggerButton>
                      </BoxHeaderRow>

                      {ruleForm.endStops.length === 0 ? (
                        <div
                          style={{
                            border: "1.5px dashed var(--border-strong)",
                            borderRadius: "8px",
                            padding: "24px 16px",
                            textAlign: "center",
                            backgroundColor: "var(--bg-subtle)",
                            cursor: "pointer",
                          }}
                          onClick={() => openSearchModal("end")}
                        >
                          <div style={{ marginBottom: "6px" }}>
                            <Icon name="search" size={22} color="var(--gray-400)" />
                          </div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--gray-700)" }}>
                            목표 도착 정류장을 검색하여 추가해주세요
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "2px" }}>
                            1개 또는 여러 개(자연대, 공대, 정문, 기숙사 등)를 원하는 만큼 등록할 수 있습니다.
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                          {ruleForm.endStops.map((stopItem, index) => (
                            <div
                              key={stopItem.bstopId || index}
                              style={{
                                border: "1px solid var(--border-default)",
                                borderRadius: "8px",
                                padding: "12px",
                                backgroundColor: "var(--bg-base)",
                                boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  marginBottom: "8px",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <span
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 700,
                                      color: "var(--text-primary)",
                                    }}
                                  >
                                    {stopItem.bstopName || "이름 없는 정류장"}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "11px",
                                      backgroundColor: "var(--bg-muted)",
                                      color: "var(--gray-600)",
                                      padding: "2px 6px",
                                      borderRadius: "4px",
                                      fontFamily: "monospace",
                                    }}
                                  >
                                    ID: {stopItem.bstopId}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  style={{
                                    border: "none",
                                    background: "var(--bg-error)",
                                    color: "var(--text-error)",
                                    borderRadius: "4px",
                                    padding: "3px 7px",
                                    fontSize: "11px",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "3px",
                                  }}
                                  onClick={() => handleRemoveEndStop(index)}
                                >
                                  <Icon name="trash-full" size={12} /> 삭제
                                </button>
                              </div>

                              <FormGroup style={{ marginBottom: 0 }}>
                                <SubLabel style={{ fontSize: "11px", color: "var(--gray-600)" }}>
                                  도착지 별칭 (화면 노출용):
                                </SubLabel>
                                <Input
                                  type="text"
                                  value={stopItem.stopAlias}
                                  onChange={(e) =>
                                    handleEndStopAliasChange(index, e.target.value)
                                  }
                                  placeholder="예: 자연대, 공대, 정문, 기숙사"
                                  style={{ fontSize: "12px", padding: "6px 10px" }}
                                />
                                {existingAliases.length > 0 && (
                                  <ChipContainer style={{ marginTop: "4px" }}>
                                    <ChipLabel style={{ fontSize: "10px" }}>추천:</ChipLabel>
                                    {existingAliases.map((a) => (
                                      <ChipButton
                                        key={a}
                                        type="button"
                                        style={{ fontSize: "10px", padding: "2px 6px" }}
                                        isSelected={stopItem.stopAlias === a}
                                        onClick={() => handleEndStopAliasChange(index, a)}
                                      >
                                        {a}
                                      </ChipButton>
                                    ))}
                                  </ChipContainer>
                                )}
                              </FormGroup>
                            </div>
                          ))}
                        </div>
                      )}
                    </StopSelectBox>
                  </StopSelectionGrid>

                  <ButtonGroup>
                    <SubmitButton type="submit" disabled={loading}>
                      {editingRuleId !== null ? (
                        <>
                          <Icon name="check" size={16} /> 탐색 규칙 수정 완료 (#ID: {editingRuleId})
                        </>
                      ) : (
                        <>
                          <Icon name="add-plus-sm" size={16} /> 새 규칙 등록하기
                        </>
                      )}
                    </SubmitButton>
                    {editingRuleId !== null && (
                      <CancelButton type="button" onClick={handleCancelEditRule}>
                        수정 취소
                      </CancelButton>
                    )}
                  </ButtonGroup>
                </form>
              </CardBody>
            </Card>

            {/* 등록된 탐색 룰 목록 */}
            <Card>
              <CardHeader>
                <HeaderTitle>
                  <List size={20} color="var(--gray-500)" /> 등록된 탐색 규칙 목록 (
                  {targetRules.length}개)
                </HeaderTitle>
              </CardHeader>
              <CardBody>
                {targetRules.length === 0 ? (
                  <EmptyText>등록된 탐색 규칙이 없습니다.</EmptyText>
                ) : (
                  <RuleCardGrid>
                    {targetRules.map((rule) => {
                      // 도착 정류소들 파싱
                      const endIds = (rule.endBstopId || "")
                        .split(",")
                        .map((s: string) => s.trim())
                        .filter(Boolean);
                      const endNames = (rule.endBstopName || "")
                        .split(",")
                        .map((s: string) => s.trim())
                        .filter(Boolean);
                      const endAliases = (rule.endStopAlias || "")
                        .split(",")
                        .map((s: string) => s.trim())
                        .filter(Boolean);

                      const endCount = Math.max(endIds.length, endNames.length, 1);
                      const endList = Array.from({ length: endCount }).map((_, idx) => ({
                        id: endIds[idx] || "",
                        name: endNames[idx] || (rule.endBstopName ? "" : "목표 키워드 매칭"),
                        alias: endAliases[idx] || "",
                      }));

                      return (
                        <RuleCard key={rule.id}>
                          {/* 1. 카드 헤더: 카테고리 + 탭명 + 수정/삭제 버튼 */}
                          <RuleCardHeader>
                            <RuleHeaderLeft>
                              <Badge isSchool={rule.category === "go-school"}>
                                {rule.category === "go-school" ? "학교 갈래요" : "집 갈래요"}
                              </Badge>
                              <TabBadge>{rule.tabName}</TabBadge>
                            </RuleHeaderLeft>
                            <RuleActionGroup>
                              <EditRuleButton
                                type="button"
                                onClick={() => handleEditRule(rule)}
                                title="규칙 수정"
                              >
                                <Edit2 size={13} /> 수정
                              </EditRuleButton>
                              <DeleteButton
                                onClick={() => handleDeleteRule(rule.id)}
                                title="규칙 삭제"
                              >
                                <Icon name="trash-full" size={14} />
                              </DeleteButton>
                            </RuleActionGroup>
                          </RuleCardHeader>

                          {/* 2. 카드 본문: 출발지 ➡️ 도착 목표들 */}
                          <RuleCardBody>
                            {/* 출발지 섹션 */}
                            <StopSectionBox isStart={true}>
                              <SectionHeaderLabel>
                                <span className="dot start-dot"></span> 출발 정류소
                              </SectionHeaderLabel>
                              <StopNameRow>
                                <MainStopName>{rule.startStopName}</MainStopName>
                                {rule.startStopAlias && (
                                  <AliasTag>[{rule.startStopAlias}]</AliasTag>
                                )}
                              </StopNameRow>
                              <StopIdBadge>ID: {rule.startBstopId}</StopIdBadge>
                            </StopSectionBox>

                            {/* 연결 구분선/화살표 */}
                            <FlowDivider>
                              <ArrowRight size={16} className="flow-arrow" />
                              <FlowText>노선 자동 탐색</FlowText>
                            </FlowDivider>

                            {/* 도착지 목표 목록 섹션 */}
                            <StopSectionBox isStart={false}>
                              <SectionHeaderLabel>
                                <span className="dot end-dot"></span> 도착 목표 정류소 ({endList.length}개)
                              </SectionHeaderLabel>
                              <EndStopsList>
                                {endList.map((endItem, eIdx) => (
                                  <EndStopCard key={eIdx}>
                                    <EndStopCardLeft>
                                      <EndStopName>{endItem.name || "목표 정류소"}</EndStopName>
                                      {endItem.id && (
                                        <EndStopIdText>ID: {endItem.id}</EndStopIdText>
                                      )}
                                    </EndStopCardLeft>
                                    {endItem.alias && (
                                      <AliasTag>[{endItem.alias}]</AliasTag>
                                    )}
                                  </EndStopCard>
                                ))}
                              </EndStopsList>
                            </StopSectionBox>
                          </RuleCardBody>
                        </RuleCard>
                      );
                    })}
                  </RuleCardGrid>
                )}
              </CardBody>
            </Card>

          </>
        )}

        {/* ======================================================== */}
        {/* 탭 2: 등록된 노선 목록 및 직접 수정 (Edit) */}
        {/* ======================================================== */}
        {activeTab === "routes" && (
          <Card>
            <CardHeader>
              <HeaderTitle>
                <Bus size={20} color="var(--interactive-primary)" /> 등록된 노선 구간 목록 및 직접
                수정 ({routeSections.length}개)
              </HeaderTitle>
            </CardHeader>
            <CardBody>
              {routeSections.length === 0 ? (
                <EmptyText>
                  등록된 노선 구간이 없습니다. 1번 탭에서 [자동 동기화]를
                  실행해주세요.
                </EmptyText>
              ) : (
                <RouteGrid>
                  {routeSections.map((sec) => (
                    <RouteCard key={sec.id}>
                      <RouteHeader>
                        <RouteNoBadge>{sec.routeNo}번</RouteNoBadge>
                        <TabBadge>{sec.tabName}</TabBadge>
                        <Badge isSchool={sec.category === "go-school"}>
                          {sec.category === "go-school" ? "학교" : "집"}
                        </Badge>
                      </RouteHeader>

                      <SectionTitleText>{sec.sectionName}</SectionTitleText>

                      <RoutePathText>
                        <span>{sec.startBstopName}</span>
                        <ArrowRight size={12} />
                        <span>{sec.endBstopName}</span>
                      </RoutePathText>

                      <StopCountBadge>
                        경유 정류소: {sec.stops?.length ?? 0}개
                      </StopCountBadge>

                      {sec.busNotice && (
                        <NoticeBox>
                          <Icon name="info" size={12} />
                          <span>{sec.busNotice}</span>
                        </NoticeBox>
                      )}

                      {sec.routeNotice ? (
                        <TipBox>
                          <b>💡 운행 팁:</b> {sec.routeNotice}
                        </TipBox>
                      ) : (
                        <NoTipText>💡 등록된 팁 코멘트 없음</NoTipText>
                      )}

                      <ActionRow>
                        <EditButton onClick={() => openEditModal(sec)}>
                          <Edit2 size={14} /> 팁/정보 수정
                        </EditButton>
                        <DeleteButton
                          onClick={() => handleDeleteRouteSection(sec.id)}
                        >
                          <Icon name="trash-full" size={14} />
                        </DeleteButton>
                      </ActionRow>
                    </RouteCard>
                  ))}
                </RouteGrid>
              )}
            </CardBody>
          </Card>
        )}

        {/* ======================================================== */}
        {/* 탭 3: 주요 정류장 별칭(Alias) 사전 관리 */}
        {/* ======================================================== */}
        {activeTab === "aliases" && (
          <>
            <Card>
              <CardHeader>
                <HeaderTitle>
                  <Tag size={20} color="rgb(139, 92, 246)" /> 정류장 별칭(Alias) 등록
                </HeaderTitle>
              </CardHeader>
              <CardBody>
                <CardDesc>
                  주요 정류소에 대해 모바일 화면에 표시될 짧은 축약명(예:
                  '인입', '정문', '공대', '자연대')을 등록해두면, 노선
                  fetching 및 맵 화면에 자동 매핑됩니다.
                </CardDesc>

                <form onSubmit={handleAliasSubmit}>
                  <FormGrid>
                    <FormGroup>
                      <Label>정류장 검색 / 선택</Label>
                      <SearchTriggerButton
                        type="button"
                        onClick={() => openSearchModal("alias")}
                      >
                        <Icon name="search" size={14} />{" "}
                        {aliasForm.bstopName
                          ? `${aliasForm.bstopName} (${aliasForm.bstopId})`
                          : "공공데이터 정류소 검색하기"}
                      </SearchTriggerButton>
                    </FormGroup>

                    <FormGroup>
                      <Label>정류소 ID (공공데이터)</Label>
                      <Input
                        type="text"
                        value={aliasForm.bstopId}
                        onChange={(e) =>
                          setAliasForm((prev) => ({
                            ...prev,
                            bstopId: e.target.value,
                          }))
                        }
                        placeholder="예: 164000395"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <Label>공식 정류소 명칭</Label>
                      <Input
                        type="text"
                        value={aliasForm.bstopName}
                        onChange={(e) =>
                          setAliasForm((prev) => ({
                            ...prev,
                            bstopName: e.target.value,
                          }))
                        }
                        placeholder="예: 인천대입구역 2번출구"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <Label>별칭 / 축약명 (화면 노출용)</Label>
                      <Input
                        type="text"
                        list="alias-suggestions"
                        value={aliasForm.stopAlias}
                        onChange={(e) =>
                          setAliasForm((prev) => ({
                            ...prev,
                            stopAlias: e.target.value,
                          }))
                        }
                        placeholder="예: 인입, 지정단, 정문, 공대, 자연대"
                        required
                      />
                      <datalist id="alias-suggestions">
                        {existingAliases.map((a) => (
                          <option key={a} value={a} />
                        ))}
                      </datalist>
                      {existingAliases.length > 0 && (
                        <ChipContainer>
                          <ChipLabel>추천 별칭:</ChipLabel>
                          {existingAliases.map((a) => (
                            <ChipButton
                              key={a}
                              type="button"
                              isSelected={aliasForm.stopAlias === a}
                              onClick={() =>
                                setAliasForm((prev) => ({
                                  ...prev,
                                  stopAlias: a,
                                }))
                              }
                            >
                              {a}
                            </ChipButton>
                          ))}
                        </ChipContainer>
                      )}
                    </FormGroup>


                    <FormGroup style={{ gridColumn: "1 / -1" }}>
                      <Label>💡 정류장 상단 실시간 안내 문구 (stopNotice)</Label>
                      <TextArea
                        rows={2}
                        value={aliasForm.stopNotice}
                        onChange={(e) =>
                          setAliasForm((prev) => ({
                            ...prev,
                            stopNotice: e.target.value,
                          }))
                        }
                        placeholder="예: ※ 8시 ~ 10시에는 매우 혼잡해요. 계단에서 줄서기를 꼭 지켜주세요."
                      />
                    </FormGroup>

                    <FormGroup style={{ gridColumn: "1 / -1" }}>
                      <Label>메모 / 설명 (어드민 내부용)</Label>
                      <Input
                        type="text"
                        value={aliasForm.memo}
                        onChange={(e) =>
                          setAliasForm((prev) => ({
                            ...prev,
                            memo: e.target.value,
                          }))
                        }
                        placeholder="예: 인입런 출발 정류소"
                      />
                    </FormGroup>
                  </FormGrid>

                  <SubmitButton type="submit" disabled={loading}>
                    <Icon name="add-plus-sm" size={16} /> 별칭 및 안내 문구 저장하기
                  </SubmitButton>
                </form>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <HeaderTitle>
                  <List size={20} color="var(--gray-500)" /> 등록된 정류장 별칭 및 안내 문구 목록 (
                  {stopAliases.length}개)
                </HeaderTitle>
              </CardHeader>
              <CardBody>
                {stopAliases.length === 0 ? (
                  <EmptyText>등록된 별칭이 없습니다.</EmptyText>
                ) : (
                  <AliasTable>
                    <thead>
                      <tr>
                        <th>정류소 ID</th>
                        <th>공식 정류소명</th>
                        <th>별칭 (Alias)</th>
                        <th>정류장 안내 문구 (stopNotice)</th>
                        <th>관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stopAliases.map((a) => (
                        <tr key={a.id}>
                          <td>{a.bstopId}</td>
                          <td>{a.bstopName}</td>
                          <td>
                            <AliasTag>{a.stopAlias}</AliasTag>
                          </td>
                          <td style={{ fontSize: "12px", color: "rgb(180, 83, 9)" }}>
                            {a.stopNotice || <span style={{ color: "var(--text-tertiary)" }}>-</span>}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "6px" }}>
                              <EditButton
                                type="button"
                                style={{ padding: "4px 8px", fontSize: "11px" }}
                                onClick={() => handleEditAlias(a)}
                              >
                                <Edit2 size={12} /> 수정
                              </EditButton>
                              <DeleteButton
                                onClick={() => handleDeleteAlias(a.id)}
                              >
                                <Icon name="trash-full" size={14} />
                              </DeleteButton>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </AliasTable>
                )}
              </CardBody>
            </Card>

          </>
        )}

        {/* ======================================================== */}
        {/* 정류소 실시간 검색 모달 */}
        {/* ======================================================== */}
        {searchModalOpen && (
          <ModalOverlay onClick={() => setSearchModalOpen(false)}>
            <ModalContent onClick={(e) => e.stopPropagation()}>
              <ModalHeader>
                <ModalTitle>
                  <Icon name="search" size={18} /> 정류장 실시간 검색
                </ModalTitle>
                <CloseButton onClick={() => setSearchModalOpen(false)}>
                  <Icon name="close-md" size={18} />
                </CloseButton>
              </ModalHeader>

              <SearchForm onSubmit={handleSearchStops}>
                <SearchInput
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="정류장명, 단축번호(5자리), 별칭 입력 (예: 인천대입구, 38395, 인입)"
                  autoFocus
                />
                <SearchSubmitBtn type="submit" disabled={searching}>
                  {searching ? "검색 중..." : "검색"}
                </SearchSubmitBtn>
              </SearchForm>

              <SearchResultsList>
                {searchResults.length === 0 && !searching && (
                  <SearchGuideText>
                    정류장 이름, 5자리 단축번호 또는 별칭을 검색해주세요. (공공데이터포털 실시간 조회)
                  </SearchGuideText>
                )}
                {searchResults.map((stop) => (
                  <SearchResultItem
                    key={stop.bstopId}
                    onClick={() => handleSelectStop(stop)}
                  >
                    <ResultItemLeft>
                      <ResultStopName>{stop.bstopName}</ResultStopName>
                      <ResultStopMeta>
                        ID: {stop.bstopId} | 단축번호: {stop.bstopNo || "-"} |{" "}
                        {stop.adminNm || "인천"}
                      </ResultStopMeta>
                    </ResultItemLeft>
                    <ResultItemRight>
                      {stop.stopAlias && (
                        <AliasTag>[{stop.stopAlias}]</AliasTag>
                      )}
                      <SelectStopBtn type="button">
                        <Icon name="check" size={14} /> 선택
                      </SelectStopBtn>
                    </ResultItemRight>
                  </SearchResultItem>
                ))}
              </SearchResultsList>
            </ModalContent>
          </ModalOverlay>
        )}

        {/* ======================================================== */}
        {/* 노선 구간 직접 수정 모달 */}
        {/* ======================================================== */}
        {editModalOpen && (
          <ModalOverlay onClick={() => setEditModalOpen(false)}>
            <ModalContent onClick={(e) => e.stopPropagation()}>
              <ModalHeader>
                <ModalTitle>
                  <Edit2 size={18} /> 노선 팁 및 구간 정보 수정
                </ModalTitle>
                <CloseButton onClick={() => setEditModalOpen(false)}>
                  <Icon name="close-md" size={18} />
                </CloseButton>
              </ModalHeader>

              <form onSubmit={handleEditSubmit}>
                <FormGroup>
                  <Label>구간명 (별칭)</Label>
                  <Input
                    type="text"
                    value={editForm.sectionName}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        sectionName: e.target.value,
                      }))
                    }
                    placeholder="예: 인입런 - 8번"
                    required
                  />
                </FormGroup>

                <FormGrid style={{ marginTop: "12px" }}>
                  <FormGroup>
                    <Label>카테고리</Label>
                    <Select
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          category: e.target.value,
                        }))
                      }
                    >
                      <option value="go-school">학교 갈래요</option>
                      <option value="go-home">집 갈래요</option>
                    </Select>
                  </FormGroup>

                  <FormGroup>
                    <Label>탭명</Label>
                    <Input
                      type="text"
                      value={editForm.tabName}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          tabName: e.target.value,
                        }))
                      }
                      placeholder="예: 인입런"
                    />
                  </FormGroup>
                </FormGrid>

                <FormGroup style={{ marginTop: "12px" }}>
                  <Label>운행시간 및 배차간격 안내 (busNotice)</Label>
                  <TextArea
                    rows={2}
                    value={editForm.busNotice}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        busNotice: e.target.value,
                      }))
                    }
                    placeholder="예: 운행시간 | 05:54 ~ 00:31&#10;배차간격 | 5 ~ 13분"
                  />
                </FormGroup>

                <FormGroup style={{ marginTop: "12px" }}>
                  <Label>💡 한 줄 팁 또는 주의 코멘트 (routeNotice)</Label>
                  <TextArea
                    rows={3}
                    value={editForm.routeNotice}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        routeNotice: e.target.value,
                      }))
                    }
                    placeholder="예: 많이 돌아가는 노선이니 주의하세요! 또는 공대생은 자연대에서 하차하는 것이 빠릅니다."
                  />
                </FormGroup>

                <ModalFooter>
                  <CancelButton
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                  >
                    취소
                  </CancelButton>
                  <SubmitButton type="submit" disabled={loading}>
                    <Icon name="check" size={16} /> 수정 완료
                  </SubmitButton>
                </ModalFooter>
              </form>
            </ModalContent>
          </ModalOverlay>
        )}
      </Container>
    </AdminLayout>
  );
}

// Styled Components
const Container = styled.div`
  padding: 16px;
  max-width: 1000px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const SuccessBanner = styled.div`
  background-color: var(--bg-success);
  color: rgb(6, 95, 70);
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  border: 1px solid rgb(167, 243, 208);
`;

const TabHeader = styled.div`
  display: flex;
  gap: 8px;
  border-bottom: 2px solid var(--border-default);
  padding-bottom: 8px;
  overflow-x: auto;
`;

const TabButton = styled.button<{ active: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border-radius: 8px;
  border: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background-color: ${({ active }) => (active ? "var(--interactive-primary)" : "var(--bg-muted)")};
  color: ${({ active }) => (active ? "var(--text-on-brand)" : "var(--gray-700)")};
  transition: all 0.2s;
  white-space: nowrap;

  &:hover {
    background-color: ${({ active }) => (active ? "var(--interactive-primary-hover)" : "var(--gray-200)")};
  }
`;

const Card = styled.div`
  background: var(--bg-base);
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid var(--border-default);
  overflow: hidden;
`;

const CardHeader = styled.div`
  padding: 16px 20px;
  border-bottom: 1px solid var(--bg-base);
  background-color: var(--bg-subtle);
`;

const HeaderTitle = styled.h2`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CardBody = styled.div`
  padding: 20px;
`;

const CardDesc = styled.p`
  margin: 0 0 16px 0;
  font-size: 13px;
  color: var(--gray-600);
  line-height: 1.5;
`;

const SyncButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 14px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover:not(:disabled) {
    background-color: var(--interactive-primary-hover);
  }
  &:disabled {
    background-color: var(--interactive-primary-disabled);
    cursor: not-allowed;
  }

  .spin {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }
`;

const FormGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const Label = styled.label`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
`;

const Input = styled.input`
  padding: 10px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 14px;
  &:focus {
    outline: none;
    border-color: var(--border-brand);
  }
`;

const TextArea = styled.textarea`
  padding: 10px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 13px;
  resize: vertical;
  &:focus {
    outline: none;
    border-color: var(--border-brand);
  }
`;

const Select = styled.select`
  padding: 10px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 14px;
  background-color: var(--bg-base);
  &:focus {
    outline: none;
    border-color: var(--border-brand);
  }
`;

const StopSelectionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin: 16px 0;
`;

const StopSelectBox = styled.div`
  background-color: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const BoxHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const BoxLabel = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
`;

const SubLabel = styled.label`
  font-size: 11px;
  font-weight: 600;
  color: var(--gray-700);
`;

const ManualInputGrid = styled.div`
  display: grid;
  grid-template-columns: 130px 1fr;
  gap: 8px;
  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`;

const ChipContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 4px;
`;

const ChipLabel = styled.span`
  font-size: 11px;
  font-weight: 600;
  color: var(--gray-600);
`;

const ChipButton = styled.button<{ isSelected?: boolean }>`
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 12px;
  border: 1px solid ${(props) => (props.isSelected ? "var(--border-brand)" : "var(--border-default)")};
  background-color: ${(props) => (props.isSelected ? "var(--bg-brand)" : "var(--bg-base)")};
  color: ${(props) => (props.isSelected ? "var(--text-brand)" : "var(--text-secondary)")};
  cursor: pointer;
  transition: all 0.15s;
  &:hover {
    border-color: var(--border-brand);
    background-color: var(--bg-brand);
    color: var(--text-brand);
  }
`;

const ButtonGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CancelMiniButton = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  background-color: var(--bg-error);
  border: 1px solid rgb(252, 165, 165);
  color: rgb(185, 28, 28);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background-color: rgb(254, 202, 202);
  }
`;

const CancelButton = styled.button`
  padding: 12px 18px;
  background-color: var(--bg-muted);
  border: 1px solid var(--border-strong);
  color: var(--gray-700);
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    background-color: var(--gray-200);
  }
`;

const RuleActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const EditRuleButton = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background-color: var(--bg-brand);
  border: 1px solid var(--border-brand-subtle);
  color: var(--text-brand);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background-color: var(--blue-100);
  }
`;


const SearchTriggerButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 12px;
  background-color: var(--bg-base);
  border: 1px solid var(--border-brand);
  color: var(--text-brand);
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background-color: var(--bg-brand);
  }
`;


const SubmitButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 20px;
  background-color: rgb(22, 163, 74);
  color: var(--text-inverse);
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  width: 100%;
  &:hover:not(:disabled) {
    background-color: rgb(21, 128, 61);
  }
  &:disabled {
    background-color: rgb(134, 239, 172);
  }
`;

const RuleCardGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const RuleCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  overflow: hidden;
  transition: all 0.2s ease;
  &:hover {
    border-color: var(--border-strong);
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.08);
  }
`;

const RuleCardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background-color: var(--bg-subtle);
  border-bottom: 1px solid var(--bg-base);
`;

const RuleHeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const RuleCardBody = styled.div`
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const StopSectionBox = styled.div<{ isStart?: boolean }>`
  background-color: ${({ isStart }) => (isStart ? "var(--bg-subtle)" : "var(--bg-base)")};
  border: 1px solid ${({ isStart }) => (isStart ? "var(--border-default)" : "var(--bg-base)")};
  border-radius: 8px;
  padding: 12px 14px;
`;

const SectionHeaderLabel = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--gray-600);
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.02em;

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  .start-dot {
    background-color: var(--interactive-primary);
  }
  .end-dot {
    background-color: var(--green-500);
  }
`;

const StopNameRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 4px;
`;

const MainStopName = styled.span`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
`;

const StopIdBadge = styled.span`
  display: inline-block;
  font-size: 11px;
  font-family: monospace;
  color: var(--gray-600);
  background: var(--bg-muted);
  padding: 2px 6px;
  border-radius: 4px;
`;

const FlowDivider = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 2px 0;
  color: var(--text-tertiary);

  .flow-arrow {
    color: var(--interactive-primary);
  }
`;

const FlowText = styled.span`
  font-size: 11px;
  font-weight: 600;
  color: var(--gray-600);
`;

const EndStopsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const EndStopCard = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  background-color: var(--bg-subtle);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 8px 12px;
  gap: 8px;
`;

const EndStopCardLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const EndStopName = styled.span`
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
`;

const EndStopIdText = styled.span`
  font-size: 11px;
  font-family: monospace;
  color: var(--gray-600);
  background: var(--gray-200);
  padding: 1px 5px;
  border-radius: 4px;
`;

const AliasTag = styled.span`
  background-color: rgb(237, 233, 254);
  color: rgb(109, 40, 217);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
`;

const Badge = styled.span<{ isSchool: boolean }>`
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 12px;
  background-color: ${({ isSchool }) => (isSchool ? "var(--blue-100)" : "var(--bg-error)")};
  color: ${({ isSchool }) => (isSchool ? "rgb(30, 64, 175)" : "rgb(153, 27, 27)")};
`;

const TabBadge = styled.span`
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 12px;
  background-color: var(--bg-muted);
  color: var(--text-secondary);
`;

const RouteNoBadge = styled.span`
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
`;

const DeleteButton = styled.button`
  background: none;
  border: none;
  color: var(--text-error);
  cursor: pointer;
  padding: 6px;
  border-radius: 4px;
  &:hover {
    background-color: var(--bg-error);
  }
`;

const EmptyText = styled.p`
  text-align: center;
  color: var(--text-tertiary);
  font-size: 14px;
  margin: 20px 0;
`;

const RouteGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
`;

const RouteCard = styled.div`
  background: var(--bg-base);
  border: 1px solid var(--border-default);
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
`;

const RouteHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const SectionTitleText = styled.div`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const RoutePathText = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--gray-700);
`;

const StopCountBadge = styled.div`
  font-size: 11px;
  color: var(--gray-600);
`;

const NoticeBox = styled.div`
  background-color: var(--bg-muted);
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 11px;
  color: var(--gray-700);
  display: flex;
  align-items: flex-start;
  gap: 6px;
  white-space: pre-line;
`;

const TipBox = styled.div`
  background-color: var(--yellow-100);
  color: rgb(146, 64, 14);
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.4;
`;

const NoTipText = styled.div`
  font-size: 11px;
  color: var(--text-tertiary);
  font-style: italic;
`;

const ActionRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--bg-base);
`;

const EditButton = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background-color: var(--bg-brand);
  color: var(--text-brand);
  border: 1px solid var(--border-brand-subtle);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  &:hover {
    background-color: var(--blue-100);
  }
`;

const AliasTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 10px 12px;
    text-align: left;
    border-bottom: 1px solid var(--border-default);
  }

  th {
    background-color: var(--bg-subtle);
    font-weight: 600;
    color: var(--text-secondary);
  }
`;

// Modal Styles
const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 16px;
`;

const ModalContent = styled.div`
  background: var(--bg-base);
  border-radius: 12px;
  width: 100%;
  max-width: 500px;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  padding: 20px;
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
`;

const ModalTitle = styled.h3`
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  color: var(--gray-600);
  cursor: pointer;
  padding: 4px;
`;

const SearchForm = styled.form`
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
`;

const SearchInput = styled.input`
  flex: 1;
  padding: 10px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  font-size: 14px;
  &:focus {
    outline: none;
    border-color: var(--border-brand);
  }
`;

const SearchSubmitBtn = styled.button`
  padding: 10px 16px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
`;

const SearchResultsList = styled.div`
  overflow-y: auto;
  max-height: 350px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SearchGuideText = styled.div`
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
  padding: 30px 0;
`;

const SearchResultItem = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--border-default);
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover {
    background-color: var(--bg-brand);
    border-color: rgb(147, 197, 253);
  }
`;

const ResultItemLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const ResultStopName = styled.div`
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
`;

const ResultStopMeta = styled.div`
  font-size: 12px;
  color: var(--gray-600);
`;

const ResultItemRight = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const SelectStopBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
`;

const ModalFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
`;

const StatusControlCard = styled.div<{ isOnline: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  margin-bottom: 20px;
  background-color: ${({ isOnline }) => (isOnline ? "rgb(240, 253, 244)" : "var(--bg-error)")};
  border: 1.5px solid ${({ isOnline }) => (isOnline ? "rgb(134, 239, 172)" : "rgb(252, 165, 165)")};
  border-radius: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.03);

  @media (max-width: 640px) {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }
`;

const StatusCardLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
`;

const StatusIconBox = styled.div<{ isOnline: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background-color: ${({ isOnline }) => (isOnline ? "rgb(34, 197, 94)" : "var(--red-500)")};
  color: var(--text-inverse);
  flex-shrink: 0;
`;

const StatusTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const StatusTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const StatusTitle = styled.div`
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
`;

const StatusBadge = styled.span<{ isOnline: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 20px;
  background-color: ${({ isOnline }) => (isOnline ? "var(--bg-success)" : "var(--bg-error)")};
  color: ${({ isOnline }) => (isOnline ? "rgb(21, 128, 61)" : "rgb(185, 28, 28)")};

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: ${({ isOnline }) => (isOnline ? "rgb(34, 197, 94)" : "var(--red-500)")};
  }
`;

const StatusDesc = styled.div`
  font-size: 12px;
  color: var(--gray-600);
  line-height: 1.4;
`;

const StatusToggleBtn = styled.button<{ isOnline: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
  background-color: ${({ isOnline }) => (isOnline ? "var(--red-500)" : "rgb(22, 163, 74)")};
  color: var(--text-inverse);

  &:hover:not(:disabled) {
    opacity: 0.9;
    transform: translateY(-1px);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;


