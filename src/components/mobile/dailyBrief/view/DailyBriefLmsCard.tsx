import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { useDailyBriefAssignments } from "@/hooks/useDailyBriefSignals";
import { typography } from "@/styles/typography";
import { getLmsDeadlineMeta } from "@/utils/lmsFormat";
import Skeleton from "@/components/common/Skeleton";
import { trackEvent } from "@/utils/mixpanel";

export default function DailyBriefLmsCard() {
  const navigate = useNavigate();
  const { assignments, status, isLoading } = useDailyBriefAssignments();

  const urgentList = assignments.slice(0, 3);

  const handleOpenLmsHub = () => {
    trackEvent("[데일리브리핑] 이러닝 카드 클릭", {
      상태: status,
      마감_임박_수: urgentList.length,
    });
    navigate(ROUTES.SERVICES.LMS);
  };

  const getContextIntro = () => {
    if (status === "ready" && urgentList.length > 0) {
      return `마감 예정인 이러닝 일정이 ${urgentList.length}건 있어요.`;
    }
    if (status === "unlinked" || status === "consent_required") {
      return "포털 계정을 연결하면 이러닝 마감 일정을 바로 볼 수 있어요.";
    }
    return "이러닝 과제와 온라인 강의 일정을 확인해 보세요.";
  };

  const renderNonReadyState = () => {
    if (status === "not_in_app") {
      return (
        <StateBox>
          <StateTitle>INTIP 앱에서 확인할 수 있어요</StateTitle>
          <StateSubtitle>
            이러닝 마감 일정과 수강 강좌는 모바일 앱에서 제공돼요.
          </StateSubtitle>
        </StateBox>
      );
    }

    if (status === "unlinked" || status === "consent_required") {
      return (
        <StateBox>
          <StateTitle>포털 연동이 필요해요</StateTitle>
          <StateSubtitle>
            연동 후 마감 임박한 과제와 온라인 강의를 모아볼 수 있어요.
          </StateSubtitle>
        </StateBox>
      );
    }

    if (status === "error") {
      return (
        <StateBox>
          <StateTitle>일정을 불러오지 못했어요</StateTitle>
          <StateSubtitle>이러닝 화면에서 다시 확인해 주세요.</StateSubtitle>
        </StateBox>
      );
    }

    return (
      <StateBox>
        <StateTitle>마감 임박한 과제가 없어요</StateTitle>
        <StateSubtitle>
          7일 이내로 마감되는 과제나 퀴즈가 없어요.
        </StateSubtitle>
      </StateBox>
    );
  };

  return (
    <SectionWrapper>
      <ContextIntro>{getContextIntro()}</ContextIntro>
      <CardContainer
        role="button"
        tabIndex={0}
        onClick={handleOpenLmsHub}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpenLmsHub();
          }
        }}
      >
        <CardHeader>
          <CardTitle>이러닝 마감 일정</CardTitle>
          <HeaderRightLink>
            <span>전체 보기</span>
            <ChevronRight size={14} aria-hidden="true" />
          </HeaderRightLink>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <SkeletonList>
              {[1, 2].map((i) => (
                <SkeletonRow key={i}>
                  <Skeleton width="65%" height="16px" />
                  <Skeleton width="44px" height="22px" style={{ borderRadius: "6px" }} />
                </SkeletonRow>
              ))}
            </SkeletonList>
          ) : status !== "ready" || urgentList.length === 0 ? (
            renderNonReadyState()
          ) : (
            <AssignmentList>
              {urgentList.map((item) => {
                const meta = getLmsDeadlineMeta(item.timesort);
                return (
                  <AssignmentItem
                    key={item.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.url) {
                        window.open(item.url, "_blank", "noopener,noreferrer");
                      } else {
                        handleOpenLmsHub();
                      }
                    }}
                  >
                    <ItemLeft>
                      <CourseName>
                        {item.course?.fullname ||
                          item.course?.shortname ||
                          "강좌"}
                      </CourseName>
                      <AssignmentTitle>{item.name}</AssignmentTitle>
                    </ItemLeft>
                    <DDayBadge $urgent={meta.isUrgent}>
                      {meta.badgeText}
                    </DDayBadge>
                  </AssignmentItem>
                );
              })}
            </AssignmentList>
          )}
        </CardContent>
      </CardContainer>
    </SectionWrapper>
  );
}

const SectionWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 24px;
`;

const ContextIntro = styled.p`
  ${typography.heading2}
  color: var(--text-primary);
  margin: 0;
  padding: 0 4px;
`;

const CardContainer = styled.div`
  background: rgba(255, 255, 255, 0.72);
  border-radius: 24px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.85);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition: transform 0.12s cubic-bezier(0.16, 1, 0.3, 1);

  &:active {
    transform: scale(0.99);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const CardHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const CardTitle = styled.h2`
  ${typography.title3}
  color: var(--text-primary);
  margin: 0;
`;

const HeaderRightLink = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
  ${typography.label3}
  font-weight: 600;
  color: var(--text-brand);
`;

const CardContent = styled.div`
  display: flex;
  flex-direction: column;
`;

const SkeletonList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const SkeletonRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-radius: 14px;
  background-color: var(--bg-subtle);
`;

const AssignmentList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const AssignmentItem = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 14px;
  background-color: var(--bg-subtle);
  border-radius: 14px;
  border: 1px solid var(--border-default);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--bg-muted);
  }

  &:focus-visible {
    outline: 2px solid var(--interactive-primary);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const ItemLeft = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
  padding-right: 10px;
`;

const CourseName = styled.span`
  ${typography.caption1}
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const AssignmentTitle = styled.span`
  ${typography.label2}
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const DDayBadge = styled.span<{ $urgent?: boolean }>`
  ${typography.caption1}
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 4px 8px;
  border-radius: 8px;
  background-color: ${({ $urgent }) =>
    $urgent ? "var(--bg-error)" : "var(--bg-brand)"};
  color: ${({ $urgent }) =>
    $urgent ? "var(--text-error)" : "var(--text-brand)"};
  white-space: nowrap;
  flex-shrink: 0;
`;

const StateBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 14px;
  border-radius: 14px;
  background: var(--bg-subtle);
`;

const StateTitle = styled.h4`
  ${typography.label2}
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
`;

const StateSubtitle = styled.p`
  ${typography.caption1}
  color: var(--text-secondary);
  margin: 0;
`;
