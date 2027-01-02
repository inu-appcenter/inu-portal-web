import { useEffect, useState } from "react";
import { showAlert, showConfirm } from "@/stores/useDialogStore";
import styled, { css, keyframes } from "styled-components";
import { RefreshCcw, Clock, X as XIcon } from "lucide-react";
import Icon from "@/components/common/Icon";

import useUserStore from "@/stores/useUserStore.ts";
import useMobileNavigate from "@/hooks/useMobileNavigate.ts";
import {
  cancelScheduledNotification,
  getFcmAdminLogResult,
  getFcmAdminLogs,
  getScheduledNotifications,
  retryFcmAdminNotification,
  sendFcmAdminNotification,
} from "@/apis/admin.ts";
import {
  FcmAdminLogData,
  FcmSendRequest,
  FcmSendStatus,
  ScheduledNotificationData,
  ScheduledNotificationStatus,
  canRetryFcmMessage,
  getFcmClickRate,
  isAdminUser,
  isFcmClickStatUnavailable,
} from "@/types/admin.ts";
import { useHeader } from "@/context/HeaderContext.tsx";
import { SOFT_CARD_SHADOW } from "@/styles/shadows";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import AdminLayout from "@/components/admin/AdminLayout";
import NotificationFormModal from "@/containers/mobile/admin/NotificationFormModal";
import AdminModal from "@/components/admin/AdminModal";

const STATUS_CONFIG: Record<
  FcmSendStatus,
  { label: string; color: string; bg: string; renderIcon: (size: number) => JSX.Element }
> = {
  PENDING: {
    label: "대기 중",
    color: "var(--gray-600)",
    bg: "var(--bg-muted)",
    renderIcon: (size) => <Clock size={size} />,
  },
  PROCESSING: {
    label: "처리 중",
    color: "var(--interactive-primary)",
    bg: "var(--bg-brand)",
    renderIcon: (size) => <Clock size={size} />,
  },
  SUCCESS: {
    label: "성공",
    color: "var(--text-success)",
    bg: "var(--bg-success)",
    renderIcon: (size) => <Icon name="circle-check" size={size} />,
  },
  PARTIAL_FAILURE: {
    label: "부분 실패",
    color: "var(--orange-500)",
    bg: "var(--bg-warn)",
    renderIcon: (size) => <Icon name="circle-warning" size={size} />,
  },
  FAILED: {
    label: "실패",
    color: "var(--text-error)",
    bg: "var(--bg-error)",
    renderIcon: (size) => <Icon name="circle-warning" size={size} />,
  },
  NO_TARGET: {
    label: "대상 없음",
    color: "var(--gray-600)",
    bg: "var(--bg-subtle)",
    renderIcon: (size) => <Icon name="circle-warning" size={size} />,
  },
  ABANDONED: {
    label: "발송 포기",
    color: "rgb(168, 85, 247)",
    bg: "var(--bg-brand)",
    renderIcon: (size) => <Icon name="circle-warning" size={size} />,
  },
};

const formatDateTime = (value: string | null): string => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const SCHEDULE_STATUS_CONFIG: Record<
  ScheduledNotificationStatus,
  { label: string; color: string; bg: string }
> = {
  SCHEDULED: { label: "발송 대기", color: "var(--interactive-primary)", bg: "var(--bg-brand)" },
  DISPATCHING: { label: "발송 중", color: "var(--interactive-primary)", bg: "var(--bg-brand)" },
  SENT: { label: "발송됨", color: "var(--text-success)", bg: "var(--bg-success)" },
  FAILED: { label: "발송 실패", color: "var(--text-error)", bg: "var(--bg-error)" },
  CANCELED: { label: "취소됨", color: "var(--gray-600)", bg: "var(--bg-muted)" },
  EXPIRED: { label: "만료됨", color: "var(--text-warn)", bg: "var(--bg-warn)" },
};

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export default function MobileAdminNotificationPage() {
  const mobilenavigate = useMobileNavigate();
  const { tokenInfo, userInfo } = useUserStore();

  const [activeTab, setActiveTab] = useState<"LOGS" | "SCHEDULED">("LOGS");

  const [logs, setLogs] = useState<FcmAdminLogData[]>([]);
  const [loading, setLoading] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendMessage, setSendMessage] = useState("");
  const [selectedLog, setSelectedLog] = useState<FcmAdminLogData | null>(null);
  const [retryingId, setRetryingId] = useState<number | null>(null);

  const [scheduledList, setScheduledList] = useState<ScheduledNotificationData[]>([]);
  const [scheduledLoading, setScheduledLoading] = useState(false);
  const [cancelingId, setCancelingId] = useState<number | null>(null);

  useHeader({
    title: "푸시 알림 전송",
  });

  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem("tokenInfo"));

    if (!tokenInfo.accessToken && !hasStoredToken) {
      mobilenavigate("/home");
      return;
    }

    if (userInfo.role && !isAdminUser(userInfo.role)) {
      mobilenavigate("/home");
    }
  }, [mobilenavigate, tokenInfo.accessToken, userInfo.role]);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const response = await getFcmAdminLogs(1);
      setLogs(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchScheduled = async () => {
    try {
      setScheduledLoading(true);
      const response = await getScheduledNotifications(1);
      setScheduledList(response.data?.contents ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setScheduledLoading(false);
    }
  };

  useEffect(() => {
    if (tokenInfo.accessToken && isAdminUser(userInfo.role)) {
      void fetchLogs();
      void fetchScheduled();
    }
  }, [tokenInfo.accessToken, userInfo.role]);

  const handleCancelScheduled = async (item: ScheduledNotificationData) => {
    const confirmed = await showConfirm(`"${item.title}" 예약을 취소할까요?`, {
      confirmText: "예약 취소",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      setCancelingId(item.id);
      await cancelScheduledNotification(item.id);
      await fetchScheduled();
    } catch (error) {
      const message =
        (error as { response?: { data?: { msg?: string } } })?.response?.data
          ?.msg ?? "이미 발송이 시작되었거나 종결된 예약이라 취소할 수 없어요.";
      void showAlert(message);
      await fetchScheduled();
    } finally {
      setCancelingId(null);
    }
  };

  const pollSendResult = async (fcmMessageId: number) => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await getFcmAdminLogResult(fcmMessageId);
      const result = response.data;
      if (result.status !== "PENDING" && result.status !== "PROCESSING") return result;
      await sleep(1200);
    }
    return null;
  };

  const handleRetry = async (log: FcmAdminLogData) => {
    // 재발송은 실패한 사람에게만 나가지만, 관리자가 무엇을 하는지는 분명히 알고 눌러야 한다.
    const confirmed = await showConfirm(
      `"${log.title}"을(를) 다시 보낼까요?\n\n` +
        `전달에 실패한 ${log.retryableCount}명에게만 재발송하며, ` +
        `이미 받은 ${log.sendCount}명에게는 다시 가지 않습니다.`,
    );
    if (!confirmed) return;

    try {
      setRetryingId(log.id);
      await retryFcmAdminNotification(log.id);

      // 발송은 비동기라 접수 직후엔 PROCESSING이다. 결과가 확정될 때까지 폴링한다.
      const result = await pollSendResult(log.id);
      if (result) {
        setSelectedLog(result);
      }
      await fetchLogs();
    } catch (error) {
      const message =
        (error as { response?: { data?: { msg?: string } } })?.response?.data
          ?.msg ?? "재발송에 실패했어요.";
      void showAlert(message);
      await fetchLogs();
    } finally {
      setRetryingId(null);
    }
  };

  const handleSendRequest = async (request: FcmSendRequest) => {
    try {
      setSending(true);

      if (request.scheduledAt) {
        setSendMessage("예약 등록 중...");
        await sendFcmAdminNotification(request);
        setIsFormOpen(false);
        setActiveTab("SCHEDULED");
        await fetchScheduled();
        return;
      }

      setSendMessage("발송 요청 중...");
      const response = await sendFcmAdminNotification(request);
      const fcmMessageId = response.data;

      setSendMessage("전송 결과를 확인하고 있습니다...");
      const result = await pollSendResult(fcmMessageId);

      if (result) {
        setSendMessage(`발송 완료: ${STATUS_CONFIG[result.status].label}`);
        setSelectedLog(result); // 결과를 바로 모달로 보여줌
      } else {
        setSendMessage("발송 요청이 접수되었습니다. 목록에서 상태를 확인하세요.");
      }

      setIsFormOpen(false);
      await fetchLogs();
    } catch (error) {
      console.error(error);
      void showAlert("전송에 실패했어요.");
    } finally {
      setSending(false);
      setSendMessage("");
    }
  };

  return (
    <AdminLayout>
      <PageWrapper>
      <PageHeader>
        <TabRow>
          <TabButton $active={activeTab === "LOGS"} onClick={() => setActiveTab("LOGS")}>
            발송 이력
          </TabButton>
          <TabButton
            $active={activeTab === "SCHEDULED"}
            onClick={() => setActiveTab("SCHEDULED")}
          >
            예약 대기열
            {scheduledList.filter((s) => s.status === "SCHEDULED").length > 0 && (
              <TabBadge>
                {scheduledList.filter((s) => s.status === "SCHEDULED").length}
              </TabBadge>
            )}
          </TabButton>
        </TabRow>
        <HeaderActions>
          <RefreshBtn
            onClick={activeTab === "LOGS" ? fetchLogs : fetchScheduled}
            disabled={activeTab === "LOGS" ? loading : scheduledLoading}
          >
            <LoadingIcon
              size={18}
              $loading={activeTab === "LOGS" ? loading : scheduledLoading}
            />
            <span>새로고침</span>
          </RefreshBtn>
          <CreateBtn onClick={() => setIsFormOpen(true)}>
            <Icon name="add-plus-sm" size={20} />
            <span>새 알림 발송</span>
          </CreateBtn>
        </HeaderActions>
      </PageHeader>

      {activeTab === "LOGS" ? (
        <LogsContainer>
          {logs.length > 0 ? (
            <LogList>
              {logs.map((log) => {
                const status = STATUS_CONFIG[log.status];
                return (
                  <LogCard key={log.id} onClick={() => setSelectedLog(log)}>
                    <LogIconBox $bg={status.bg} $color={status.color}>
                      {status.renderIcon(20)}
                    </LogIconBox>
                    <LogMainInfo>
                      <LogHeaderRow>
                        <LogTitle>{log.title}</LogTitle>
                        <StatusBadge $bg={status.bg} $color={status.color}>
                          {status.label}
                        </StatusBadge>
                      </LogHeaderRow>
                      <LogBody>{log.body}</LogBody>
                      <LogMeta>
                        <MetaItem>대상 {log.targetCount}명</MetaItem>
                        <MetaItem>성공 {log.sendCount}명</MetaItem>
                        <MetaItem>실패 {log.failureCount}명</MetaItem>
                        {log.retryCount > 0 && (
                          <RetryMetaItem>
                            재발송 {log.retryCount}회 · {formatDateTime(log.lastRetriedAt)}
                          </RetryMetaItem>
                        )}
                      </LogMeta>
                    </LogMainInfo>
                    {canRetryFcmMessage(log) && (
                      <RetryBtn
                        // 카드 클릭(상세 모달)과 겹치지 않도록 이벤트를 여기서 끊는다.
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleRetry(log);
                        }}
                        disabled={retryingId !== null}
                        title={`전달 실패한 ${log.retryableCount}명에게만 재발송`}
                      >
                        <LoadingIcon size={16} $loading={retryingId === log.id} />
                        <span>
                          {retryingId === log.id
                            ? "재발송 중"
                            : `재발송 ${log.retryableCount}`}
                        </span>
                      </RetryBtn>
                    )}
                  </LogCard>
                );
              })}
            </LogList>
          ) : (
            <EmptyState>
              <Icon name="bell" size={48} color="var(--border-default)" />
              <p>{loading ? "불러오는 중..." : "전송 이력이 없습니다."}</p>
            </EmptyState>
          )}
        </LogsContainer>
      ) : (
        <LogsContainer>
          {scheduledList.length > 0 ? (
            <LogList>
              {scheduledList.map((item) => {
                const status = SCHEDULE_STATUS_CONFIG[item.status];
                return (
                  <LogCard key={item.id} style={{ cursor: "default" }}>
                    <LogIconBox $bg={status.bg} $color={status.color}>
                      <Clock size={20} />
                    </LogIconBox>
                    <LogMainInfo>
                      <LogHeaderRow>
                        <LogTitle>{item.title}</LogTitle>
                        <StatusBadge $bg={status.bg} $color={status.color}>
                          {status.label}
                        </StatusBadge>
                      </LogHeaderRow>
                      <LogBody>{item.content}</LogBody>
                      <LogMeta>
                        <MetaItem>예약 시각 {item.scheduledAt.replace("T", " ")}</MetaItem>
                        <MetaItem>대상 {item.targetType}</MetaItem>
                        {item.failureReason && (
                          <MetaItem style={{ color: "var(--text-error)" }}>
                            {item.failureReason}
                          </MetaItem>
                        )}
                      </LogMeta>
                    </LogMainInfo>
                    {item.status === "SCHEDULED" && (
                      <CancelIconBtn
                        onClick={() => handleCancelScheduled(item)}
                        disabled={cancelingId === item.id}
                        title="예약 취소"
                      >
                        <XIcon size={18} />
                      </CancelIconBtn>
                    )}
                  </LogCard>
                );
              })}
            </LogList>
          ) : (
            <EmptyState>
              <Clock size={48} color="var(--border-default)" />
              <p>{scheduledLoading ? "불러오는 중..." : "예약된 알림이 없습니다."}</p>
            </EmptyState>
          )}
        </LogsContainer>
      )}

      <NotificationFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSend={handleSendRequest}
        sending={sending}
        sendMessage={sendMessage}
      />

      <AdminModal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="발송 결과 상세"
      >
        {selectedLog && (
          <DetailView>
            <DetailItem>
              <DetailLabel>알림 제목</DetailLabel>
              <DetailValue>{selectedLog.title}</DetailValue>
            </DetailItem>
            <DetailItem>
              <DetailLabel>알림 내용</DetailLabel>
              <DetailValue style={{ whiteSpace: "pre-wrap" }}>{selectedLog.body}</DetailValue>
            </DetailItem>
            <Divider />
            <StatsRow>
              <StatItem>
                <StatVal>{selectedLog.targetCount}</StatVal>
                <StatLab>총 대상</StatLab>
              </StatItem>
              <StatItem>
                <StatVal style={{ color: "var(--text-success)" }}>{selectedLog.sendCount}</StatVal>
                <StatLab>성공</StatLab>
              </StatItem>
              <StatItem>
                <StatVal style={{ color: "var(--text-error)" }}>{selectedLog.failureCount}</StatVal>
                <StatLab>실패</StatLab>
              </StatItem>
            </StatsRow>

            {selectedLog.recipientCount !== undefined && (
              <>
                <Divider />
                <DetailItem>
                  <DetailLabel>클릭율</DetailLabel>
                  <RetryStatusBox>
                    <ClickRateHeadline>
                      <ClickRateValue>
                        {(() => {
                          const rate = getFcmClickRate(selectedLog);
                          return rate === null ? "-" : `${rate.toFixed(1)}%`;
                        })()}
                      </ClickRateValue>
                      <ClickRateCaption>
                        {selectedLog.recipientCount > 0
                          ? `수신 ${selectedLog.recipientCount}명 중 ${selectedLog.clickCount ?? 0}명이 알림을 눌러서 열었어요.`
                          : "알림함에 쌓인 수신 인원이 없어 클릭율을 계산할 수 없어요."}
                      </ClickRateCaption>
                    </ClickRateHeadline>
                    <RetryStatusRow>
                      <span>수신 인원</span>
                      <strong>{selectedLog.recipientCount}명</strong>
                    </RetryStatusRow>
                    <RetryStatusRow>
                      {/* 전체 읽음·자동 읽음까지 포함하므로 클릭 수보다 크거나 같다. */}
                      <span>읽음</span>
                      <strong>{selectedLog.readCount ?? 0}명</strong>
                    </RetryStatusRow>
                    <RetryStatusRow>
                      <span>푸시 클릭</span>
                      <strong>{selectedLog.pushReadCount ?? 0}명</strong>
                    </RetryStatusRow>
                    <RetryStatusRow>
                      <span>알림함 클릭</span>
                      <strong>{selectedLog.inboxReadCount ?? 0}명</strong>
                    </RetryStatusRow>
                  </RetryStatusBox>
                  {isFcmClickStatUnavailable(selectedLog) && (
                    <StatHint>
                      집계 이전에 발송된 알림이라 어떤 경로로 열었는지 알 수 없어,
                      읽은 사람이 있어도 클릭 수는 0으로 나옵니다.
                    </StatHint>
                  )}
                </DetailItem>
              </>
            )}

            {(selectedLog.retryCount > 0 || selectedLog.retryableCount > 0) && (
              <>
                <Divider />
                <DetailItem>
                  <DetailLabel>재발송 현황</DetailLabel>
                  <RetryStatusBox>
                    <RetryStatusRow>
                      <span>재발송 횟수</span>
                      <strong>{selectedLog.retryCount}회</strong>
                    </RetryStatusRow>
                    <RetryStatusRow>
                      <span>마지막 재발송</span>
                      <strong>{formatDateTime(selectedLog.lastRetriedAt)}</strong>
                    </RetryStatusRow>
                    <RetryStatusRow>
                      <span>재발송 가능 대상</span>
                      <strong style={{ color: selectedLog.retryableCount > 0 ? "var(--text-error)" : "var(--text-success)" }}>
                        {selectedLog.retryableCount}명
                      </strong>
                    </RetryStatusRow>
                  </RetryStatusBox>
                </DetailItem>
              </>
            )}

            {canRetryFcmMessage(selectedLog) ? (
              <>
                <RetryNotice>
                  전달에 실패한 {selectedLog.retryableCount}명에게만 다시 보냅니다.
                  이미 받은 {selectedLog.sendCount}명에게는 중복으로 가지 않으며,
                  알림함에도 새 항목이 생기지 않습니다.
                </RetryNotice>
                <RetryPrimaryBtn
                  onClick={() => void handleRetry(selectedLog)}
                  disabled={retryingId !== null}
                >
                  <LoadingIcon size={18} $loading={retryingId === selectedLog.id} />
                  <span>
                    {retryingId === selectedLog.id
                      ? "재발송 중..."
                      : `실패한 ${selectedLog.retryableCount}명에게 재발송`}
                  </span>
                </RetryPrimaryBtn>
              </>
            ) : (
              selectedLog.failureCount > 0 && (
                <RetryNotice>
                  {selectedLog.status === "PENDING" || selectedLog.status === "PROCESSING"
                    ? "발송이 진행 중입니다. 완료된 뒤에 재발송할 수 있습니다."
                    : "재발송할 대상이 없습니다. 실패 기록이 남기 이전에 발송된 알림은 " +
                      "누가 못 받았는지 알 수 없어, 중복 발송을 피하기 위해 재발송하지 않습니다."}
                </RetryNotice>
              )
            )}
          </DetailView>
        )}
      </AdminModal>
      </PageWrapper>
    </AdminLayout>
  );
}

const RetryBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: center;
  flex-shrink: 0;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--text-error);
  background-color: var(--bg-error);
  border: 1px solid var(--border-error-subtle);
  transition: all 0.2s;

  &:hover:not(:disabled) {
    background-color: var(--bg-error);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const RetryMetaItem = styled.span`
  font-size: 0.75rem;
  color: rgb(168, 85, 247);
  font-weight: 600;
`;

const RetryStatusBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background-color: var(--bg-subtle);
`;

const RetryStatusRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.875rem;
  color: var(--gray-600);

  strong {
    color: var(--text-primary);
    font-weight: 700;
  }
`;

const ClickRateHeadline = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-default);
`;

const ClickRateValue = styled.div`
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--text-primary);
`;

const ClickRateCaption = styled.div`
  font-size: 0.8125rem;
  color: var(--gray-600);
  line-height: 1.5;
`;

const StatHint = styled.p`
  margin: 8px 0 0;
  font-size: 0.75rem;
  color: var(--text-tertiary);
  line-height: 1.6;
`;

const RetryNotice = styled.p`
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  background-color: var(--bg-warn);
  color: rgb(146, 64, 14);
  font-size: 0.8125rem;
  line-height: 1.6;
`;

const RetryPrimaryBtn = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 14px;
  border-radius: 12px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--text-inverse);
  background-color: var(--red-500);
  transition: all 0.2s;

  &:hover:not(:disabled) {
    background-color: rgb(220, 38, 38);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

const PageWrapper = styled.div`
  margin: 0 ${MOBILE_PAGE_GUTTER};
  padding: 20px 0 24px;
  box-sizing: border-box;

  @media ${DESKTOP_MEDIA} {
    margin: 0;
    padding: 40px 48px;
  }
`;

const PageHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  gap: 16px;
  flex-wrap: wrap;
`;



const HeaderActions = styled.div`
  display: flex;
  gap: 8px;
`;

const TabRow = styled.div`
  display: flex;
  gap: 4px;
`;

const TabButton = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 700;
  transition: all 0.2s;
  background-color: ${(props) => (props.$active ? "var(--text-primary)" : "transparent")};
  color: ${(props) => (props.$active ? "var(--text-inverse)" : "var(--gray-600)")};

  &:hover { color: ${(props) => (props.$active ? "var(--text-inverse)" : "var(--text-primary)")}; }
`;

const TabBadge = styled.span`
  padding: 1px 7px;
  border-radius: 999px;
  background-color: var(--red-500);
  color: var(--text-inverse);
  font-size: 0.7rem;
  font-weight: 800;
`;

const CancelIconBtn = styled.button`
  align-self: flex-start;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: var(--text-tertiary);
  flex-shrink: 0;

  &:hover { background-color: var(--bg-error); color: var(--text-error); }
  &:disabled { opacity: 0.5; cursor: not-allowed; }
`;

const CreateBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background-color: rgb(15, 118, 110);
  color: var(--text-inverse);
  border-radius: 12px;
  font-weight: 700;
  transition: all 0.2s;

  &:hover { background-color: rgb(13, 148, 136); transform: translateY(-1px); }
`;

const RefreshBtn = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background-color: var(--bg-base);
  color: var(--gray-600);
  border: 1px solid var(--border-default);
  border-radius: 12px;
  font-weight: 600;
  transition: all 0.2s;

  &:hover { background-color: var(--bg-subtle); color: var(--text-primary); }
  &:disabled { opacity: 0.7; cursor: not-allowed; }
`;

const spin = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

const LoadingIcon = styled(RefreshCcw)<{ $loading: boolean }>`
  animation: ${props => props.$loading ? css`${spin} 1s linear infinite` : "none"};
`;

const LogsContainer = styled.div``;

const LogList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const LogCard = styled.div`
  display: flex;
  gap: 16px;
  background: var(--bg-base);
  padding: 16px;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: ${SOFT_CARD_SHADOW};

  &:hover {
    border-color: var(--border-strong);
    transform: translateY(-1px);
    box-shadow: 0 8px 16px -4px rgba(15, 23, 42, 0.08);
  }
`;

const LogIconBox = styled.div<{ $bg: string; $color: string }>`
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background-color: ${(props) => props.$bg};
  color: ${(props) => props.$color};
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const LogMainInfo = styled.div`
  flex: 1;
  min-width: 0;
`;

const LogHeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
`;

const LogTitle = styled.h4`
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StatusBadge = styled.span<{ $bg: string; $color: string }>`
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 800;
  background-color: ${(props) => props.$bg};
  color: ${(props) => props.$color};
  flex-shrink: 0;
`;

const LogBody = styled.p`
  margin: 4px 0 10px;
  font-size: 0.875rem;
  color: var(--gray-600);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.4;
`;

const LogMeta = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
`;

const MetaItem = styled.span`
  color: var(--text-tertiary);
  font-size: 0.75rem;
  font-weight: 600;
`;

const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80px 20px;
  color: var(--text-tertiary);
  gap: 16px;
  p { font-size: 0.95rem; font-weight: 500; }
`;

const DetailView = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const DetailItem = styled.div``;

const DetailLabel = styled.div`
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-tertiary);
  text-transform: uppercase;
  margin-bottom: 6px;
`;

const DetailValue = styled.div`
  font-size: 1rem;
  color: var(--text-primary);
  line-height: 1.5;
`;

const Divider = styled.div`
  height: 1px;
  background-color: var(--bg-muted);
`;

const StatsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
`;

const StatItem = styled.div`
  text-align: center;
  background-color: var(--bg-subtle);
  padding: 12px;
  border-radius: 12px;
`;

const StatVal = styled.div`
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-primary);
`;

const StatLab = styled.div`
  font-size: 0.75rem;
  color: var(--gray-600);
  margin-top: 2px;
`;


