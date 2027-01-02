import { UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import styled from "styled-components";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import BottomSheet from "@/components/common/BottomSheet";
import Icon from "@/components/common/Icon";
import Modal from "@/components/common/Modal";
import Skeleton from "@/components/common/Skeleton";
import { useHeader } from "@/context/HeaderContext";
import { ROUTES } from "@/constants/routes";
import {
  useBrowserBack,
  usePollTrailBack,
  useSystemBack,
} from "@/hooks/usePollBack";
import {
  POLL_INTERVAL,
  usePollDetail,
  usePollLatestResult,
  usePollParticipants,
  usePollRevision,
  useUpdatePoll,
} from "@/hooks/useSchedulePoll";
import { usePollNoticeToasts } from "@/hooks/usePollNoticeToasts";
import { buildLoginRedirect, usePollLoggedIn } from "@/hooks/usePollAuth";
import SendTargetSheet from "@/components/mobile/schedulePoll/SendTargetSheet";
import {
  PollBadge,
  PollBody,
  PollBottomBar,
  PollCard,
  PollNotice,
  PollPage,
  PollPrimaryButton,
  PollSecondaryButton,
  PollCandidateLabel,
} from "@/components/mobile/schedulePoll/PollUi";
import {
  formatDeadline,
  formatShareResultMessage,
  resolvePollLink,
  toDateKey,
  toOffsetIsoString,
} from "@/utils/schedulePoll";
import {
  getPollErrorCode,
  getPollErrorMessage,
} from "@/utils/schedulePollError";
import { showToast } from "@/utils/toast";
import { DEFAULT_PROFILE_IMAGE_ID } from "@/utils/userInfo";
import { typography } from "@/styles/typography";
import { mixpanelTrack } from "@/utils/mixpanel";

const DEFAULT_AVATAR = `https://portal.inuappcenter.kr/images/profile/${DEFAULT_PROFILE_IMAGE_ID}`;

const formatSubmittedAt = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} 등록`;
};

const toLocalInputValue = (iso: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${toDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
};

const isPast = (date: Date) => date.getTime() <= Date.now();

type HostDialog = "DEADLINE" | "CLOSE" | null;

/**
 * 참여 현황 (Figma D. 참여 현황).
 * 등록한 사람만 참여자다. 미입력·진행률 개념이 없어 시안의 진행률 바와 '미입력' 배지는 그리지 않는다(FR-040).
 */
export default function SchedulePollStatusPage() {
  const { pollId: pollIdParam = "" } = useParams<{ pollId: string }>();
  const pollId = Number(pollIdParam);
  const navigate = useNavigate();
  const location = useLocation();
  const isLoggedIn = usePollLoggedIn();

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [hostDialog, setHostDialog] = useState<HostDialog>(null);
  const [deadlineInput, setDeadlineInput] = useState("");

  const pollQuery = usePollDetail(isLoggedIn ? pollId : null);
  const { data: revision } = usePollRevision(isLoggedIn ? pollId : null, {
    intervalMs: POLL_INTERVAL.STATUS,
  });
  const participantsQuery = usePollParticipants(isLoggedIn ? pollId : null);
  const poll = pollQuery.data;

  const status = revision?.status ?? poll?.status;
  const myStatus = revision ? revision.myStatus : poll?.myStatus;
  const resultVersion = revision ? revision.resultVersion : poll?.resultVersion;
  const deadlineAt = revision ? revision.deadlineAt : (poll?.deadlineAt ?? null);
  const isClosed = status === "CLOSED";
  const isParticipant = myStatus === "SUBMITTED";
  const hasResult = resultVersion != null;

  // 히트맵·후보는 등록한 참여자에게만 보인다(PRD 4-1 공개 범위).
  const resultQuery = usePollLatestResult(pollId, {
    enabled: isLoggedIn && isParticipant && hasResult,
  });
  const updateMutation = useUpdatePoll(pollId);

  usePollNoticeToasts(pollId, revision);
  // 마감 변경·종료는 자주 쓰지 않고 종료는 되돌릴 수 없어서, 본문 대신 헤더 메뉴에 둔다.
  const isHost = poll?.isHost ?? false;
  const showHostMenu = isHost && !isClosed;
  const headerRight = useMemo(
    () =>
      showHostMenu ? (
        <MenuButton
          type="button"
          aria-label="메뉴 열기"
          onClick={() => setIsMenuOpen(true)}
        >
          <Icon name="dot-vertical" size={24} color="var(--text-primary)" />
        </MenuButton>
      ) : undefined,
    [showHostMenu],
  );
  const { onBack } = usePollTrailBack();
  useSystemBack(onBack);
  useBrowserBack(onBack);
  useHeader({
    title: poll?.title ?? "시간 맞추기",
    hasback: true,
    rightArea: headerRight,
    onBack,
  });

  const openDeadlineDialog = () => {
    setIsMenuOpen(false);
    setDeadlineInput(toLocalInputValue(deadlineAt));
    setHostDialog("DEADLINE");
  };
  const openCloseDialog = () => {
    setIsMenuOpen(false);
    setHostDialog("CLOSE");
  };

  if (!isLoggedIn) {
    return (
      <Navigate
        replace
        to={buildLoginRedirect(ROUTES.LOGIN, location.pathname)}
      />
    );
  }

  if (pollQuery.isLoading) {
    return (
      <PollPage>
        <PollBody>
          <Skeleton variant="card" height={46} />
          <Skeleton variant="card" height={216} />
        </PollBody>
      </PollPage>
    );
  }

  if (!poll) {
    return (
      <PollPage>
        <PollNotice
          title={getPollErrorMessage(
            pollQuery.error,
            "시간 맞추기를 불러오지 못했어요",
          )}
        >
          {getPollErrorCode(pollQuery.error) === null && (
            <PollPrimaryButton type="button" onClick={() => pollQuery.refetch()}>
              다시 시도
            </PollPrimaryButton>
          )}
        </PollNotice>
      </PollPage>
    );
  }

  const participants = participantsQuery.data?.participants ?? [];
  const participantCount =
    revision?.participantCount ??
    participantsQuery.data?.participantCount ??
    poll.participantCount;
  const result = resultQuery.data;
  const needsMorePeople = participantCount < 2;

  const handleHostError = (error: unknown, fallback: string) => {
    // NOT_HOST·POLL_CLOSED면 리비전을 다시 받아 권한 UI와 상태가 맞춰진다(FR-118).
    showToast(
      getPollErrorCode(error) === "POLL_CLOSED"
        ? "이미 마감되었어요"
        : getPollErrorMessage(error, fallback),
    );
    setHostDialog(null);
  };

  const handleSaveDeadline = (clear: boolean) => {
    if (updateMutation.isPending) return;
    if (!clear) {
      if (!deadlineInput) return;
      if (isPast(new Date(deadlineInput))) {
        showToast("응답 마감은 지금보다 뒤여야 해요");
        return;
      }
    }
    updateMutation.mutate(
      {
        deadlineAt: clear ? null : toOffsetIsoString(new Date(deadlineInput)),
      },
      {
        onSuccess: () => {
          showToast(clear ? "응답 마감을 해제했어요" : "응답 마감을 바꿨어요");
          setHostDialog(null);
        },
        onError: (error) => handleHostError(error, "마감을 바꾸지 못했어요"),
      },
    );
  };

  const handleClose = () => {
    if (updateMutation.isPending) return;
    updateMutation.mutate(
      { close: true },
      {
        onSuccess: () => {
          showToast("시간 맞추기를 종료했어요");
          setHostDialog(null);
        },
        onError: (error) => handleHostError(error, "종료하지 못했어요"),
      },
    );
  };

  const goToInput = () => navigate(ROUTES.SCHEDULE_POLL.INPUT(pollId));
  const goToResult = () => navigate(ROUTES.SCHEDULE_POLL.RESULT(pollId));

  return (
    <PollPage>
      <PollBody $gap={24}>
        <Summary>
          <SummaryRow>
            <Headline>
              <strong>{participantCount}</strong>명 참여
              <HeadlineSub> · 최대 {poll.maxParticipants}명</HeadlineSub>
            </Headline>
            {!isClosed && (
              <InviteButton
                type="button"
                onClick={() => {
                  mixpanelTrack.featureClicked("시간 맞추기 초대 시트 열기", "시간 맞추기 현황");
                  setIsInviteOpen(true);
                }}
              >
                <UserPlus size={18} aria-hidden />
                초대하기
              </InviteButton>
            )}
          </SummaryRow>
          <MetaRow>
            {isClosed ? (
              <PollBadge $tone="neutral">종료됨</PollBadge>
            ) : (
              <span>
                {deadlineAt
                  ? `응답 마감 ${formatDeadline(deadlineAt)}`
                  : "응답 마감 없음"}
              </span>
            )}
          </MetaRow>
        </Summary>

        {participantsQuery.isLoading ? (
          <Skeleton variant="card" height={144} />
        ) : participants.length > 0 ? (
          <ParticipantList>
            {participants.map((participant) => (
              <ParticipantRow key={participant.memberId}>
                <AvatarBox>
                  <Avatar src={DEFAULT_AVATAR} alt="" />
                </AvatarBox>
                <ParticipantBody>
                  <ParticipantText>
                    <NameLine>
                      <ParticipantName>{participant.displayName}</ParticipantName>
                      {participant.isHost && <PollBadge $tone="brand">개설자</PollBadge>}
                    </NameLine>
                    <CaptionLine>
                      {/* 이름을 정하지 않은 사람은 표시 이름이 곧 가려진 학번이라 두 번 보여 주지 않는다. */}
                      {participant.maskedStudentId !== participant.displayName && (
                        <span>{participant.maskedStudentId}</span>
                      )}
                      <SubmittedAt>{formatSubmittedAt(participant.submittedAt)}</SubmittedAt>
                    </CaptionLine>
                  </ParticipantText>
                </ParticipantBody>
              </ParticipantRow>
            ))}
            {needsMorePeople && !isClosed && (
              <EmptySlotRow>
                <EmptySlotAvatar aria-hidden />
                <span>초대한 사람이 들어오면 여기에 보여요</span>
              </EmptySlotRow>
            )}
          </ParticipantList>
        ) : null}

        {isParticipant && result && (
          <Section>
            <SectionHeader>
              <SectionTitle>
                {isClosed ? "최종 결과" : "지금까지 겹치는 시간"}
              </SectionTitle>
              <PollBadge>{result.participants.length}명 기준</PollBadge>
            </SectionHeader>
            {!isClosed && (
              <SectionHint>
                사람이 더 들어오면 결과가 바뀔 수 있어요
              </SectionHint>
            )}
            {result.candidates.length > 0 ? (
              result.candidates.map((candidate) => (
                <CandidateRow key={candidate.rank}>
                  <PollCandidateLabel candidate={candidate} columns={result.columns} />
                  <PollBadge $tone={candidate.allAvailable ? "brand" : "neutral"}>
                    {candidate.availableCount}/{result.participants.length}명
                  </PollBadge>
                </CandidateRow>
              ))
            ) : (
              <SectionHint>아직 겹치는 시간이 없어요</SectionHint>
            )}
          </Section>
        )}

        {needsMorePeople && !isClosed && (
          <Section>
            <SectionHeader>
              <SectionTitle>지금까지 겹치는 시간</SectionTitle>
              <PollBadge>{participantCount}명 기준</PollBadge>
            </SectionHeader>
            <SectionHint>2명부터 겹치는 시간을 계산해요</SectionHint>
            <EmptyResult>
              <strong>
                {participantCount === 0
                  ? "아직 등록한 사람이 없어요"
                  : "한 명만 더 모이면 결과가 나와요"}
              </strong>
              <span>위 [초대하기]로 링크나 채팅방에 보내 보세요</span>
            </EmptyResult>
          </Section>
        )}
      </PollBody>

      <PollBottomBar
        caption={
          isClosed || !isParticipant
            ? undefined
            : hasResult && result
              ? `지금까지 등록한 ${result.participants.length}명 기준으로 보여 줘요`
              : "2명부터 결과를 볼 수 있어요"
        }
      >
        {isClosed ? (
          <PollPrimaryButton
            type="button"
            disabled={!isParticipant || !hasResult}
            onClick={goToResult}
          >
            {isParticipant && hasResult ? "최종 결과 보기" : "종료된 시간 맞추기예요"}
          </PollPrimaryButton>
        ) : !isParticipant ? (
          <PollPrimaryButton type="button" onClick={goToInput}>
            내 일정 입력하기
          </PollPrimaryButton>
        ) : (
          <>
            <PollSecondaryButton type="button" onClick={goToInput}>
              내 일정 수정
            </PollSecondaryButton>
            <PollPrimaryButton
              type="button"
              disabled={!hasResult}
              onClick={goToResult}
            >
              결과 보기
            </PollPrimaryButton>
          </>
        )}
      </PollBottomBar>

      <SendTargetSheet
        open={isInviteOpen}
        onOpenChange={setIsInviteOpen}
        title="참여자 초대"
        pollId={pollId}
        linkUrl={resolvePollLink(poll.linkUrl)}
        shareText={`[INTIP] ${poll.title} — 가능한 시간을 알려 주세요`}
        kind="INVITE"
        onSent={(response) => {
          showToast(formatShareResultMessage(response.results, "참여 요청"));
          setIsInviteOpen(false);
        }}
      />

      <BottomSheet
        open={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        handle="compact"
      >
        <MenuRow type="button" onClick={openDeadlineDialog}>
          <MenuTitle>응답 마감 변경</MenuTitle>
          <MenuSub>
            {deadlineAt
              ? `지금은 ${formatDeadline(deadlineAt)} 마감`
              : "지금은 마감 없음"}
          </MenuSub>
        </MenuRow>
        <MenuDivider />
        <MenuRow type="button" onClick={openCloseDialog}>
          <MenuTitle $danger>시간 맞추기 종료</MenuTitle>
          <MenuSub>2명 미만이면 결과 없이 끝나요</MenuSub>
        </MenuRow>
      </BottomSheet>

      <Modal
        isOpen={hostDialog === "DEADLINE"}
        onClose={() => setHostDialog(null)}
        title="응답 마감 변경"
        description="마감 시각이 되면 그때까지 모인 사람 기준으로 결과가 확정돼요."
        secondaryButton={
          deadlineAt
            ? {
                text: "마감 해제",
                disabled: updateMutation.isPending,
                onClick: () => handleSaveDeadline(true),
              }
            : { text: "취소", onClick: () => setHostDialog(null) }
        }
        primaryButton={{
          text: "저장",
          disabled: !deadlineInput,
          loading: updateMutation.isPending,
          onClick: () => handleSaveDeadline(false),
        }}
      >
        <DeadlineInput
          type="datetime-local"
          aria-label="응답 마감 시각"
          value={deadlineInput}
          onChange={(event) => setDeadlineInput(event.target.value)}
        />
      </Modal>

      <Modal
        isOpen={hostDialog === "CLOSE"}
        onClose={() => setHostDialog(null)}
        title="시간 맞추기를 종료할까요?"
        description={
          hasResult
            ? "지금 결과가 최종 결과로 확정되고, 더 이상 등록하거나 수정할 수 없어요."
            : "참여자가 2명 미만이라 결과 없이 종료돼요. 종료하면 되돌릴 수 없어요."
        }
        secondaryButton={{ text: "취소", onClick: () => setHostDialog(null) }}
        primaryButton={{
          text: "종료하기",
          variant: "danger",
          loading: updateMutation.isPending,
          onClick: handleClose,
        }}
      />
    </PollPage>
  );
}

const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

const SummaryRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

const InviteButton = styled.button`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-brand-subtle);
  border-radius: var(--radius-full);
  background: var(--bg-brand);
  color: var(--text-brand);
  ${typography.label2}
  cursor: pointer;
`;

const NameLine = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const Headline = styled.h2`
  margin: 0;
  color: var(--text-primary);
  ${typography.title2}

  strong {
    margin-right: 2px;
    color: var(--text-brand);
    font-weight: inherit;
  }
`;

const HeadlineSub = styled.span`
  color: var(--text-tertiary);
  ${typography.label2}
`;

const MetaRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--text-tertiary);
  ${typography.caption1}
`;

const ParticipantList = styled(PollCard)`
  border-radius: 20px;
  overflow: hidden;
`;

const ParticipantRow = styled.div`
  height: 72px;
  display: flex;
  align-items: center;
`;

const AvatarBox = styled.div`
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const Avatar = styled.img`
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--border-brand-subtle);
`;

/* 구분선은 아바타 오른쪽부터 시작하고, 마지막 행은 선을 긋지 않는다. */
const ParticipantBody = styled.div`
  flex: 1 0 0;
  min-width: 0;
  height: 100%;
  padding-right: var(--space-4);
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--border-default);

  ${ParticipantRow}:last-child & {
    border-bottom: none;
  }
`;

const ParticipantText = styled.div`
  flex: 1 0 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
`;

const ParticipantName = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-secondary);
  ${typography.heading2}
`;

const SubmittedAt = styled.span`
  color: var(--text-disabled);
`;

const CaptionLine = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--text-tertiary);
  ${typography.label3}
  white-space: nowrap;
`;

const MenuButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-1);
  border: none;
  background: none;
  cursor: pointer;
`;

const MenuRow = styled.button`
  width: 100%;
  padding: var(--space-4) 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  border: none;
  background: none;
  text-align: left;
  cursor: pointer;
`;

const MenuTitle = styled.span<{ $danger?: boolean }>`
  color: ${({ $danger }) =>
    $danger ? "var(--text-error)" : "var(--text-primary)"};
  ${typography.heading2}
`;

const MenuSub = styled.span`
  color: var(--text-tertiary);
  ${typography.caption1}
`;

const MenuDivider = styled.div`
  height: 1px;
  background: var(--border-default);
`;

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

const SectionHeader = styled.div`
  padding: 0 var(--space-2);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

const SectionTitle = styled.h3`
  margin: 0;
  color: var(--text-primary);
  ${typography.heading3}
`;

const SectionHint = styled.p`
  margin: 0;
  padding: 0 var(--space-2);
  color: var(--text-tertiary);
  ${typography.caption1}
`;

const CandidateRow = styled(PollCard)`
  height: 52px;
  padding: 0 var(--space-3) 0 14px;
  display: flex;
  align-items: center;
  gap: 10px;
`;


const DeadlineInput = styled.input`
  width: 100%;
  height: 50px;
  box-sizing: border-box;
  padding: 0 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-primary);
  /* iOS는 16px 미만 입력에 포커스하면 화면을 확대한다 */
  font-size: 16px;
`;

const EmptySlotRow = styled.div`
  min-height: 72px;
  padding: 0 var(--space-4);
  display: flex;
  align-items: center;
  gap: var(--space-4);
  color: var(--text-tertiary);
  ${typography.label2}

  border-top: 1px solid var(--border-default);
`;

const EmptySlotAvatar = styled.span`
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1.5px dashed var(--border-default);
  background: var(--bg-muted);
`;

const EmptyResult = styled(PollCard)`
  padding: var(--space-6) var(--space-4);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;

  strong {
    color: var(--text-primary);
    ${typography.title3}
  }

  span {
    color: var(--text-tertiary);
    ${typography.caption1}
  }
`;
