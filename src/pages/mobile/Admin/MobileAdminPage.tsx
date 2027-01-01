import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Activity, BarChart3, Flag, ArrowRight, Bot, Bus, Search, MessageSquare, MapPin, ClipboardCheck, LayoutList } from "lucide-react";

import Icon from "@/components/common/Icon";
import { ROUTES } from "@/constants/routes";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import AdminLayout from "@/components/admin/AdminLayout";
import StatsDashboardCard from "@/components/admin/StatsDashboardCard";
import { getMemberLogs, getApiLogs } from "@/apis/admin";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { isAdminUser } from "@/types/admin";

const MobileAdminPage = () => {
  const navigate = useNavigate();
  const { tokenInfo, userInfo } = useUserStore();
  const { data: featureFlags } = useFeatureFlags();

  // 챗불이 관리자 URL
  const chatBotConsoleUrl = `${
    import.meta.env.VITE_INUCHAT_CONSOLE_URL
  }/&service=intip`;

  const adminPages = [
    {
      label: "통계 대시보드",
      path: ROUTES.ADMIN.STATS,
      description: "접속자·가입자 추이, 가입 코호트, 기능별 API 사용 추이",
      icon: (size: number) => <BarChart3 size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
    {
      label: "접속 유저 통계",
      path: ROUTES.ADMIN.USER_STAT,
      description: "전체 활성 유저 및 유형별 유입 통계",
      icon: (size: number) => <Icon name="users" size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
    {
      label: "API 사용 통계",
      path: ROUTES.ADMIN.API_STAT,
      description: "엔드포인트별 호출 빈도 및 트래픽 분석",
      icon: (size: number) => <Activity size={size} color="var(--text-inverse)" />,
      color: "var(--text-success)",
      isExternal: false,
    },
    {
      label: "푸시 알림 전송",
      path: ROUTES.ADMIN.USER_NOTIFICATIION,
      description: "전체 또는 타겟별 맞춤형 푸시 자동화",
      icon: (size: number) => <Icon name="bell" size={size} color="var(--text-inverse)" />,
      color: "var(--orange-500)",
      isExternal: false,
    },
    {
      label: "Feature Flag 관리",
      path: ROUTES.ADMIN.FEATURE_FLAGS,
      description: "배포 없이 즉각적인 신규 기능 제어",
      icon: (size: number) => <Flag size={size} color="var(--text-inverse)" />,
      color: "rgb(139, 92, 246)",
      isExternal: false,
    },
    {
      label: "채팅방 관리",
      path: ROUTES.ADMIN.CHAT,
      description: "축제 및 상시 채팅방 생성 및 제어",
      icon: (size: number) => <Icon name="chat" size={size} color="var(--text-inverse)" />,
      color: "rgb(88, 68, 228)",
      isExternal: false,
    },
    {
      label: "AI 챗불이 관리",
      path: chatBotConsoleUrl,
      description: "AI 챗불이 설정 및 모니터링",
      icon: (size: number) => <Bot size={size} color="var(--text-inverse)" />,
      color: "rgb(236, 72, 153)",
      isExternal: true,
    },
    {
      label: "버스 노선 및 수집 관리",
      path: ROUTES.ADMIN.BUS,
      description: "동적 노선 구간 슬라이싱 및 30초 수집 정류장 설정",
      icon: (size: number) => <Bus size={size} color="var(--text-inverse)" />,
      color: "rgb(37, 99, 235)",
      isExternal: false,
    },
    {
      label: "검색 엔진 색인 관리",
      path: ROUTES.ADMIN.SEARCH,
      description: "Elasticsearch 인덱스 재생성, 동의어 반영 및 백필",
      icon: (size: number) => <Search size={size} color="var(--text-inverse)" />,
      color: "rgb(2, 132, 199)",
      isExternal: false,
    },
    {
      label: "건의사항 관리",
      path: ROUTES.ADMIN.SUGGESTIONS,
      description: "사용자 의견 확인, 처리 상태 변경 및 삭제",
      icon: (size: number) => <MessageSquare size={size} color="var(--text-inverse)" />,
      color: "rgb(16, 185, 129)",
      isExternal: false,
    },
    {
      label: "캠퍼스맵 관리",
      path: ROUTES.ADMIN.CAMPUS_MAP,
      description: "신고 내역 처리, 위키 수정 이력 모니터링 및 숨김 장소 관리",
      icon: (size: number) => <MapPin size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
    {
      label: "데이터 검증 관리",
      path: ROUTES.ADMIN.DATA_VERIFY,
      description: "자동 검증 제안 Diff·원문 근거 검토, 승인 및 수동 점검 실행",
      icon: (size: number) => <ClipboardCheck size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
    {
      label: "커뮤니티 봇 관리",
      path: ROUTES.ADMIN.COMMUNITY_BOTS,
      description: "페르소나별 활성/비활성, 말투·일일 상한 설정 및 작성 글·댓글 관리",
      icon: (size: number) => <Bot size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
    {
      label: "커뮤니티 게시판 관리",
      path: ROUTES.ADMIN.BOARDS,
      description: "게시판 추가, 이름 변경, 삭제 및 기존 글 이관",
      icon: (size: number) => <LayoutList size={size} color="var(--text-inverse)" />,
      color: "var(--interactive-primary)",
      isExternal: false,
    },
  ];

  const [stats, setStats] = useState({
    todayUsers: 0,
    apiCalls: 0,
    activeFlags: 0,
  });

  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem("tokenInfo"));

    if (!tokenInfo.accessToken && !hasStoredToken) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }

    if (tokenInfo.accessToken && userInfo.role && !isAdminUser(userInfo.role)) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [navigate, tokenInfo.accessToken, userInfo.role]);

  useEffect(() => {
    const fetchQuickStats = async () => {
      try {
        const today = new Date().toISOString().split("T")[0];
        const [memberRes, apiRes] = await Promise.all([
          getMemberLogs(today),
          getApiLogs(today),
        ]);

        const totalApiCalls = apiRes.data.reduce(
          (acc, curr) => acc + curr.apiCount,
          0,
        );
        const activeFlagsCount = featureFlags
          ? Object.values(featureFlags).filter((v) => v).length
          : 0;

        setStats({
          todayUsers: memberRes.data.memberCount,
          apiCalls: totalApiCalls,
          activeFlags: activeFlagsCount,
        });
      } catch (err) {
        console.error("퀵 통계 로딩 실패", err);
      }
    };

    if (userInfo.role === "admin") {
      fetchQuickStats();
    }
  }, [userInfo.role, featureFlags]);

  useHeader({
    title: "관리자 페이지",
  });

  // 카드 클릭 핸들러 매개변수 타입 추가
  const handleCardClick = (page: { path: string; isExternal: boolean }) => {
    if (page.isExternal) {
      window.open(page.path, "_blank");
      return;
    }
    navigate(page.path);
  };

  return (
    <AdminLayout>
      <Wrapper>
        <StatsGrid>
          <StatsDashboardCard
            title="오늘의 방문자"
            value={stats.todayUsers}
            icon={(size) => <Icon name="users" size={size} />}
            color="var(--interactive-primary)"
            trend={{ value: 12, isUp: true }}
            description="어제보다 12% 증가"
            onClick={() => navigate(ROUTES.ADMIN.USER_STAT)}
          />
          <StatsDashboardCard
            title="오늘의 API 호출"
            value={stats.apiCalls.toLocaleString()}
            icon={(size) => <Activity size={size} />}
            color="var(--text-success)"
            trend={{ value: 5, isUp: true }}
            onClick={() => navigate(ROUTES.ADMIN.API_STAT)}
          />
          <StatsDashboardCard
            title="활성 기능 플래그"
            value={stats.activeFlags}
            icon={(size) => <Flag size={size} />}
            color="rgb(129, 140, 248)"
            description="현재 적용 중인 주요 기능"
            onClick={() => navigate(ROUTES.ADMIN.FEATURE_FLAGS)}
          />
        </StatsGrid>

        <SectionTitle>관리 도구</SectionTitle>
        <MenuGrid>
          {adminPages.map((page) => (
            <MenuCard key={page.path} onClick={() => handleCardClick(page)}>
              <CardIcon $bg={page.color}>
                {page.icon(28)}
              </CardIcon>
              <CardText>
                <CardTitle>{page.label}</CardTitle>
                <CardDescription>{page.description}</CardDescription>
              </CardText>
              <ArrowIcon>
                <ArrowRight size={20} />
              </ArrowIcon>
            </MenuCard>
          ))}
        </MenuGrid>
      </Wrapper>
    </AdminLayout>
  );
};

export default MobileAdminPage;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin: 0 ${MOBILE_PAGE_GUTTER};
  padding: 20px 0 24px;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    margin: 0;
    padding: 40px 48px;
    gap: 32px;
  }
`;

const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(90px, 100%), 1fr));
  gap: 8px;

  @media ${DESKTOP_MEDIA} {
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 20px;
  }
`;

const SectionTitle = styled.h3`
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text-primary);
`;

const MenuGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  gap: 16px;
`;

const MenuCard = styled.div`
  background: var(--bg-base);
  padding: 24px;
  border-radius: 20px;
  border: 1px solid var(--border-default);
  display: flex;
  align-items: center;
  gap: 20px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;

  &:hover {
    border-color: var(--border-strong);
    transform: translateY(-2px);
    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05);

    & > div:last-child {
      transform: translateX(4px);
      color: var(--text-primary);
    }
  }
`;

const CardIcon = styled.div<{ $bg: string }>`
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background-color: ${(props) => props.$bg};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 8px 16px -4px ${(props) => props.$bg}40;
`;

const CardText = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const CardTitle = styled.h4`
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--text-primary);
`;

const CardDescription = styled.p`
  margin: 0;
  font-size: 0.875rem;
  color: var(--gray-600);
  line-height: 1.4;
`;

const ArrowIcon = styled.div`
  color: var(--text-disabled);
  transition: all 0.2s;
  flex-shrink: 0;
`;
