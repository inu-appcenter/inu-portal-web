import { useCallback, useEffect, useRef, useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import { getApiErrorMessage, getApiErrorStatus } from "@/utils/apiError";
import styled, { keyframes } from "styled-components";
import { RefreshCw, Info } from "lucide-react";
import Icon from "@/components/common/Icon";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import BottomSheet from "@/components/common/BottomSheet";
import Modal from "@/components/common/Modal";
import SocialUserCard from "@/components/mobile/social/SocialUserCard";
import useUserStore from "@/stores/useUserStore";
import {
  requestFriend,
  updateMyLocation,
  updateNearbyVisibility,
  getNearbyFriends,
} from "@/apis/friends";
import type { NearbyMemberResponseDto } from "@/types/friends";
import { sanitizeErrorMessage, trackEvent } from "@/utils/mixpanel";

interface NearbyFriendInfoSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Coordinates {
  latitude: number;
  longitude: number;
}

const AUTO_REFRESH_INTERVAL_SECONDS = 5;
const PREFETCH_CACHE_TTL_MS = 15000;

type Phase = "consent" | "locating" | "results" | "denied" | "error";

export default function NearbyFriendInfoSheet({
  open,
  onOpenChange,
}: NearbyFriendInfoSheetProps) {
  const queryClient = useQueryClient();
  const { userInfo, setUserInfo } = useUserStore();
  const [phase, setPhase] = useState<Phase>("consent");
  const [nearbyMembers, setNearbyMembers] = useState<NearbyMemberResponseDto[]>(
    [],
  );
  const [requestedIds, setRequestedIds] = useState<number[]>([]);
  const [countdown, setCountdown] = useState<number>(
    AUTO_REFRESH_INTERVAL_SECONDS,
  );
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const isLocatingRef = useRef<boolean>(false);

  const prefetchedCoordsRef = useRef<{
    coords: Coordinates;
    timestamp: number;
  } | null>(null);
  const prefetchPromiseRef = useRef<Promise<Coordinates> | null>(null);

  // 백그라운드에서 미리 GPS 위치 수집 (동의 화면을 보고 있는 동안 워밍업)
  const prefetchLocation = useCallback((): Promise<Coordinates> => {
    if (!navigator.geolocation) {
      return Promise.reject(new Error("GEOLOCATION_UNSUPPORTED"));
    }

    if (
      prefetchedCoordsRef.current &&
      Date.now() - prefetchedCoordsRef.current.timestamp < PREFETCH_CACHE_TTL_MS
    ) {
      return Promise.resolve(prefetchedCoordsRef.current.coords);
    }

    if (prefetchPromiseRef.current) {
      return prefetchPromiseRef.current;
    }

    const promise = new Promise<Coordinates>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords: Coordinates = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };
          prefetchedCoordsRef.current = { coords, timestamp: Date.now() };
          prefetchPromiseRef.current = null;
          resolve(coords);
        },
        (err) => {
          prefetchPromiseRef.current = null;
          reject(err);
        },
        { enableHighAccuracy: true, timeout: 10000 },
      );
    });

    prefetchPromiseRef.current = promise;
    return promise;
  }, []);

  const locate = useCallback(
    async (showLocatingPhase: boolean = true) => {
      if (isLocatingRef.current) return;

      if (showLocatingPhase) {
        setPhase("locating");
      } else {
        setIsRefreshing(true);
      }

      isLocatingRef.current = true;
      try {
        const coords = await prefetchLocation();
        if (!showLocatingPhase) {
          // 자동/수동 갱신 시 다음 주기를 위해 캐시 만료
          prefetchedCoordsRef.current = null;
        }

        await updateMyLocation(coords.latitude, coords.longitude);
        const res = await getNearbyFriends(coords.latitude, coords.longitude);
        setNearbyMembers(res.data);
        setPhase("results");
        setCountdown(AUTO_REFRESH_INTERVAL_SECONDS);
        trackEvent("[친구] 내 주변 친구 탐색 완료", {
          발견_인원_수: res.data.length,
          수동_조회_여부: showLocatingPhase,
        });
      } catch (err: unknown) {
        const msg = getApiErrorMessage(err, "");
        const status = getApiErrorStatus(err);
        const geoErr = err as { code?: number; PERMISSION_DENIED?: number } | null;
        if (
          msg.includes("동의") ||
          (status === 400 && msg.includes("노출"))
        ) {
          setPhase("consent");
        } else if (geoErr?.code === 1 || geoErr?.PERMISSION_DENIED === 1) {
          trackEvent("[친구] 내 주변 친구 위치 권한 거부");
          if (showLocatingPhase) setPhase("denied");
        } else {
          trackEvent("[친구] 내 주변 친구 탐색 실패", {
            오류_메시지: sanitizeErrorMessage(err),
          });
          if (showLocatingPhase) setPhase("error");
        }
      } finally {
        isLocatingRef.current = false;
        setIsRefreshing(false);
      }
    },
    [prefetchLocation],
  );

  useEffect(() => {
    if (!open) {
      prefetchedCoordsRef.current = null;
      prefetchPromiseRef.current = null;
      return;
    }

    setRequestedIds([]);
    setCountdown(AUTO_REFRESH_INTERVAL_SECONDS);

    // 1. 바텀시트가 열리는 순간 즉시 백그라운드 GPS 위치 수집 시작 (Warm-up)
    prefetchLocation().catch(() => {});

    // 2. 이미 동의한 상태라면 바로 탐색 진행, 미동의면 동의 화면 표시
    if (userInfo.nearbyVisibility) {
      locate(true);
    } else {
      setPhase("consent");
    }
  }, [open, userInfo.nearbyVisibility, prefetchLocation, locate]);

  // 5초 주기 자동 업데이트 & 카운트다운 타이머
  useEffect(() => {
    if (!open || phase !== "results") return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          prefetchedCoordsRef.current = null;
          prefetchPromiseRef.current = null;
          locate(false);
          return AUTO_REFRESH_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [open, phase, locate]);

  const handleManualRefresh = () => {
    prefetchedCoordsRef.current = null;
    prefetchPromiseRef.current = null;
    setCountdown(AUTO_REFRESH_INTERVAL_SECONDS);
    locate(false);
  };

  const handleAgree = async () => {
    try {
      await updateNearbyVisibility(true);
      setUserInfo({ ...userInfo, nearbyVisibility: true });
      // 이미 백그라운드에서 prefetchLocation()으로 좌표를 수집해두었으므로 즉시 locate 완료됨
      locate(true);
    } catch (err: unknown) {
      void showAlert(getApiErrorMessage(err, "위치 노출 설정에 실패했어요."));
    }
  };

  const requestMutation = useMutation({
    mutationFn: (member: NearbyMemberResponseDto) =>
      requestFriend({
        targetMemberId: member.memberId,
        nickname: member.nickname,
      }),
    onSuccess: () => {
      trackEvent("[친구] 내 주변 친구 요청 전송 완료");
      queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "친구 요청에 실패했어요."));
    },
  });

  const [confirmTarget, setConfirmTarget] =
    useState<NearbyMemberResponseDto | null>(null);

  const handleRequest = (member: NearbyMemberResponseDto) => {
    setConfirmTarget(member);
  };

  const confirmRequest = () => {
    if (!confirmTarget) return;
    requestMutation.mutate(confirmTarget, {
      onSuccess: () => {
        setRequestedIds((prev) => [...prev, confirmTarget.memberId]);
        setConfirmTarget(null);
      },
    });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      height={phase === "results" ? 0.75 : "auto"}
      showCloseButton
    >
      {phase === "consent" && (
        <>
          <IconWrapper>
            <Icon name="location" size={24} />
          </IconWrapper>
          <Title>위치 정보 수집·이용 동의</Title>
          <ConsentList>
            <li>
              <strong>수집 항목</strong> · 위치 정보(위도/경도)
            </li>
            <li>
              <strong>수집 목적</strong> · 주변에 있는 친구 찾기
            </li>
            <li>
              <strong>보유 기간</strong> · 기능 사용 중 최신 위치만 보관하며,
              언제든 동의를 철회하면 즉시 삭제돼요
            </li>
          </ConsentList>
          <Description>
            동의하지 않아도 다른 기능은 그대로 이용할 수 있어요.
          </Description>
          <PrimaryButton onClick={handleAgree}>동의하고 계속하기</PrimaryButton>
        </>
      )}

      {phase === "locating" && (
        <StatusBlock>
          <IconWrapper>
            <Icon name="location" size={24} />
          </IconWrapper>
          <Title>주변을 찾는 중이에요</Title>
          <Description>위치 확인 중이에요. 잠시만 기다려주세요.</Description>
          <FriendGuideNotice />
        </StatusBlock>
      )}

      {(phase === "denied" || phase === "error") && (
        <StatusBlock>
          <IconWrapper>
            <Icon name="location" size={24} />
          </IconWrapper>
          <Title>
            {phase === "denied" ? "위치 권한이 꺼져 있어요" : "위치를 확인할 수 없어요"}
          </Title>
          <Description>
            {phase === "denied" ? (
              <>
                브라우저/앱 설정에서 위치 권한을 허용한 뒤
                <br />
                다시 시도해주세요.
              </>
            ) : (
              "잠시 후 다시 시도해주세요."
            )}
          </Description>
          <PrimaryButton onClick={() => locate(true)}>
            <RefreshCw size={16} /> 다시 시도
          </PrimaryButton>
        </StatusBlock>
      )}

      {phase === "results" && (
        <ResultsWrapper>
          <ResultsHeader>
            <ResultsHeaderLeft>
              <Title style={{ margin: 0 }}>내 주변 친구</Title>
              <CountdownBadge>
                {isRefreshing ? "업데이트 중..." : `${countdown}초 뒤 업데이트`}
              </CountdownBadge>
            </ResultsHeaderLeft>
            <RefreshButton
              onClick={handleManualRefresh}
              aria-label="새로고침"
              disabled={isRefreshing}
            >
              <RefreshCw
                size={16}
                className={isRefreshing ? "spin" : undefined}
              />
            </RefreshButton>
          </ResultsHeader>

          {nearbyMembers.length === 0 ? (
            <EmptyResultWrapper>
              <EmptyResult>주변에서 친구를 찾을 수 없어요.</EmptyResult>
              <FriendGuideNotice />
            </EmptyResultWrapper>
          ) : (
            <>
              <ResultList>
                {nearbyMembers.map((member) => {
                  const isRequested = requestedIds.includes(member.memberId);
                  return (
                    <SocialUserCard
                      key={member.memberId}
                      name={member.nickname}
                      subtitle={`${member.distanceMeters}m · ${member.studentId}`}
                      fireId={member.fireId}
                      actionLabel={isRequested ? "요청됨" : "친구 요청"}
                      onActionClick={
                        isRequested ? undefined : () => handleRequest(member)
                      }
                    />
                  );
                })}
              </ResultList>
              <ListFooterNotice>
                <FriendGuideNotice />
              </ListFooterNotice>
            </>
          )}
        </ResultsWrapper>
      )}

      <Modal
        isOpen={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        title="친구 요청"
        description={`${confirmTarget?.nickname}님에게 친구 요청을 보낼까요?`}
        primaryButton={{
          text: "요청 보내기",
          onClick: confirmRequest,
          loading: requestMutation.isPending,
        }}
        secondaryButton={{
          text: "취소",
          onClick: () => setConfirmTarget(null),
        }}
      />
    </BottomSheet>
  );
}

function FriendGuideNotice({ className }: { className?: string }) {
  return (
    <NoticeBanner className={className}>
      <NoticeIconWrapper>
        <Info size={16} />
      </NoticeIconWrapper>
      <NoticeText>
        찾으려는 친구도 이 화면을 띄웠는지 확인해 주세요.
      </NoticeText>
    </NoticeBanner>
  );
}

const IconWrapper = styled.div`
  width: 52px;
  height: 52px;
  border-radius: 999px;
  background: var(--bg-brand);
  color: var(--text-brand);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 4px auto 12px;
`;

const StatusBlock = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 0 16px;
`;

const Title = styled.h2`
  margin: 0 0 8px;
  font-family: Pretendard;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  text-align: center;
`;

const Description = styled.p`
  margin: 0 0 24px;
  font-family: Pretendard;
  font-size: 14px;
  line-height: 20px;
  color: var(--text-tertiary);
  text-align: center;
`;

const ConsentList = styled.ul`
  margin: 0 0 16px;
  padding: 16px;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--bg-subtle);
  border-radius: 16px;

  li {
    font-family: Pretendard;
    font-size: 13px;
    line-height: 19px;
    color: var(--text-secondary);
  }

  strong {
    color: var(--text-primary);
    font-weight: 600;
  }
`;

const PrimaryButton = styled.button`
  width: 100%;
  height: 52px;
  border: none;
  border-radius: 999px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  font-family: Pretendard;
  font-weight: 600;
  font-size: 16px;
  cursor: pointer;
  outline: none;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  &:active {
    background-color: var(--interactive-primary-pressed);
    transform: scale(0.98);
  }
`;

const ResultsWrapper = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 100%;
`;

const ResultsHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
`;

const ResultsHeaderLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const CountdownBadge = styled.span`
  font-family: Pretendard;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
  background: var(--bg-subtle);
  padding: 3px 8px;
  border-radius: 999px;
`;

const spin = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

const RefreshButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-base);
  color: var(--text-secondary);
  cursor: pointer;
  outline: none;

  &:active {
    background-color: var(--bg-muted);
  }

  &:disabled {
    cursor: default;
    opacity: 0.7;
  }

  .spin {
    animation: ${spin} 1s linear infinite;
  }
`;

const ResultList = styled.div`
  display: flex;
  flex-direction: column;
  margin: 0 -20px;
`;

const EmptyResultWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  padding: 40px 0 24px;
  gap: 16px;
  width: 100%;
`;

const EmptyResult = styled.div`
  text-align: center;
  color: var(--text-tertiary);
  font-family: Pretendard;
  font-size: 14px;
`;

const ListFooterNotice = styled.div`
  margin-top: auto;
  padding: 24px 0 16px;
`;

const NoticeBanner = styled.div`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--bg-subtle);
  border-radius: 14px;
  color: var(--text-secondary);
  font-family: Pretendard;
  font-size: 13px;
  line-height: 18px;
  text-align: left;
`;

const NoticeIconWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--text-brand);
`;

const NoticeText = styled.span`
  flex: 1;
  word-break: keep-all;
`;
