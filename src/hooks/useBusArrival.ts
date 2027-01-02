import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { type BusArrivalItem, getBusArrival } from "@/apis/busArrival";
import { convertStatus, toTime } from "@/components/mobile/bus/busArrivalUtils";
import type { BusData } from "@/types/bus";

export interface ArrivalStop {
  bstopId: string;
  busList: BusData[];
}

const REFETCH_INTERVAL_MS = 30 * 1000;

/** 한 정류장의 도착 목록(API)을 그 정류장 노선들에 붙인다. 맞는 도착이 없으면 "도착정보 없음". */
function mapStopArrivals(
  stableBusList: BusData[],
  data: BusArrivalItem[],
  bstopId: string,
  dataUpdatedAt: number,
): BusData[] {
  const updated = stableBusList.map((bus) => {
    if (!bus.routeId) {
      return bus;
    }

    const candidates = data.filter((item) => {
      const seconds = Number(item.ARRIVALESTIMATETIME);
      return item.BSTOPID === bstopId.trim() &&
        item.ROUTEID === bus.routeId &&
        item.ARRIVALESTIMATETIME.trim() !== "" &&
        Number.isFinite(seconds) && seconds >= 0;
    });
    const remaining = (item: (typeof data)[number]) =>
      Number(item.ARRIVALESTIMATETIME) - Math.max(0,
        (Date.now() - (item.observedAt ?? dataUpdatedAt)) / 1000);
    const match = candidates
      .filter((item) => remaining(item) >= 0)
      .sort((a, b) => remaining(a) - remaining(b))[0];

    if (!match) {
      return {
        ...bus,
        arrivalInfo: {
          time: "도착정보 없음",
          seconds: 0,
          isLastBus: false,
        },
      };
    }

    const matchExt = match as BusArrivalItem & {
      latestStopName?: string;
      arrivalEstimateTime?: string | number;
    };
    const isEstimated =
      matchExt.latestStopName === "시간표 기반" ||
      match.LATEST_STOP_NAME === "시간표 기반" ||
      matchExt.estimationNotice === "시간표 기반" ||
      Boolean(matchExt.estimatedArrivalSeconds);

    const rawSeconds = Number(
      matchExt.arrivalEstimateTime ??
        match.ARRIVALESTIMATETIME ??
        matchExt.estimatedArrivalSeconds,
    );
    const observedAt = match.observedAt ?? dataUpdatedAt;
    const elapsedSeconds = observedAt
      ? Math.max(0, Math.floor((Date.now() - observedAt) / 1000))
      : 0;
    const seconds = Math.max(0, rawSeconds - elapsedSeconds);

    if (isEstimated) {
      const estMinutes = Math.max(1, Math.round(seconds / 60));
      return {
        ...bus,
        arrivalInfo: {
          time: `약 ${estMinutes}분`,
          seconds,
          station: "과거 기록 기반",
          status: "보통" as const,
          isLastBus: false,
        },
      };
    }

    return {
      ...bus,
      arrivalInfo: {
        time: toTime(seconds),
        seconds,
        station: match.REST_STOP_COUNT.trim() ? `${match.REST_STOP_COUNT} 전` : undefined,
        status: convertStatus(match.CONGESTION),
        isLastBus: match.LASTBUSYN === "1",
        restCount: match.REST_STOP_COUNT.trim() !== "" && Number.isFinite(Number(match.REST_STOP_COUNT))
          ? Number(match.REST_STOP_COUNT) : undefined,
      },
    };
  });

  return updated;
}

function getBusListIdentityKey(busList: BusData[]) {
  return busList
    .map((bus) =>
      [
        bus.routeId ?? "",
        bus.id,
        bus.stopId ?? "",
        bus.sectionLabel ?? "",
        bus.routeNotice ?? "",
        bus.route.join(">"),
      ].join("|"),
    )
    .join(",");
}

/**
 * 여러 정류장의 도착 정보를 정류장마다 따로 가져와 한 목록으로 합친다.
 * 한 탭에 정류장이 여럿인데(인천대입구역: 2번출구·롯데몰·1번출구) 요약 위젯이 한 목록을
 * 보일 때 쓴다. 각 정류장의 노선은 그 정류장 도착 정보로만 채워진다.
 * 캐시 키는 useBusArrival과 같아서 허브 카드와 조회를 나눠 쓴다.
 */
export function useStopsArrival(stops: ArrivalStop[], enabled: boolean = true) {
  const [busArrivalList, setBusArrivalList] = useState<BusData[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const identityKey = stops
    .map((stop) => `${stop.bstopId}#${getBusListIdentityKey(stop.busList)}`)
    .join(";");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableStops = useMemo(() => stops, [identityKey]);

  const results = useQueries({
    queries: stableStops.map((stop) => ({
      queryKey: [
        "busArrival",
        stop.bstopId,
        stop.busList.map((bus) => bus.routeId ?? bus.id).join(","),
      ],
      queryFn: () => getBusArrival(stop.bstopId),
      refetchInterval: REFETCH_INTERVAL_MS,
      staleTime: REFETCH_INTERVAL_MS,
      retry: 1,
      enabled: enabled && !!stop.bstopId && stop.busList.length > 0,
    })),
  });

  useEffect(() => {
    setBusArrivalList([]);
    setLastUpdated(new Date());
  }, [identityKey]);

  // 모든 정류장이 한 번씩 답(성공이든 실패든)을 받은 뒤에 목록을 채운다.
  const isSettled = results.every(
    (result, index) =>
      result.data !== undefined ||
      result.isError ||
      !stableStops[index]?.bstopId ||
      stableStops[index].busList.length === 0,
  );
  const dataKey = results.map((result) => result.dataUpdatedAt).join(",");

  useEffect(() => {
    if (!isSettled || !results.some((result) => result.data)) {
      return;
    }

    const merged = stableStops.flatMap((stop, index) => {
      const result = results[index];
      return result?.data
        ? mapStopArrivals(stop.busList, result.data, stop.bstopId, result.dataUpdatedAt)
        : stop.busList;
    });
    const updatedTimes = results
      .map((result) => result.dataUpdatedAt)
      .filter((time) => time > 0);

    setBusArrivalList(merged);
    setLastUpdated(
      updatedTimes.length ? new Date(Math.min(...updatedTimes)) : new Date(),
    );
    // results는 렌더마다 새 배열이라 갱신 시각(dataKey)으로만 다시 돈다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, isSettled, stableStops]);

  const hasError = results.some((result) => result.isError);

  useEffect(() => {
    if (hasError) {
      return;
    }

    const timer = window.setInterval(() => {
      setBusArrivalList((prev) =>
        prev.map((bus) => {
          const info = bus.arrivalInfo;

          if (!info || typeof info.seconds !== "number" || info.seconds <= 0) {
            return bus;
          }

          const nextSeconds = info.seconds - 1;

          // 과거 운행 이력 기반 예측 버스는 초 단위 카운트다운을 수행하지 않고 분 단위 상태 유지
          if (info.station === "시간표 기반" || info.station === "과거 기록 기반" || info.station === "통계 추정") {
            return bus;
          }

          // 0초 이하로 떨어져도 다음 서버 폴링 전까지 강제로 '도착정보 없음'으로 증발시키지 않고 '곧 도착' 유지
          if (nextSeconds <= 0) {
            return {
              ...bus,
              arrivalInfo: {
                ...info,
                seconds: 0,
                time: "곧 도착",
              },
            };
          }

          return {
            ...bus,
            arrivalInfo: {
              ...info,
              seconds: nextSeconds,
              time: toTime(nextSeconds),
            },
          };
        }),
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasError]);

  const refetch = useCallback(() => {
    results.forEach((result) => {
      void result.refetch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, stableStops]);

  const isLoading = results.some((result) => result.isLoading);

  return {
    busArrivalList,
    isLoading: isLoading && busArrivalList.length === 0,
    isFetching: results.some((result) => result.isFetching),
    isError: results.some((result) => result.isError),
    error: results.find((result) => result.error)?.error ?? null,
    refetch,
    lastUpdated,
  };
}

export function getBusArrivalErrorMessage(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 503) {
    return "버스 정보 시스템이 일시적으로 불안정해요. 잠시 후 다시 시도해 주세요.";
  }
  return "인터넷 연결을 확인하고 다시 시도해 주세요.";
}

/** 한 정류장의 도착 정보. */
export default function useBusArrival(
  bstopId: string,
  busList: BusData[],
  enabled: boolean = true,
) {
  const stops = useMemo(() => [{ bstopId, busList }], [bstopId, busList]);
  return useStopsArrival(stops, enabled);
}
