import { useEffect, useState } from "react";
import {
  fetchUpcomingLmsAssignments,
  type LmsAssignmentEvent,
} from "@/apis/lms";
import {
  checkLmsAccountLinked,
  isMobileAppEnvironment,
} from "@/apis/mobileAgentBridge";
import { getWeathers } from "@/apis/weathers";
import type { WeatherInfo } from "@/types/weathers";
import { hasPortalSyncConsent } from "@/utils/portalSyncConsent";

export type DailyBriefLmsStatus =
  | "loading"
  | "ready"
  | "not_in_app"
  | "unlinked"
  | "consent_required"
  | "error";

let weatherCache: WeatherInfo | null = null;
let weatherRequest: Promise<WeatherInfo | null> | null = null;
let assignmentsCache: LmsAssignmentEvent[] | null = null;
let assignmentsStatusCache: DailyBriefLmsStatus | null = null;
let assignmentsRequest: Promise<{
  assignments: LmsAssignmentEvent[];
  status: DailyBriefLmsStatus;
}> | null = null;

const loadWeather = () => {
  if (weatherCache) return Promise.resolve(weatherCache);
  if (!weatherRequest) {
    weatherRequest = getWeathers()
      .then((response) => {
        weatherCache = response.data ?? null;
        return weatherCache;
      })
      .catch(() => null)
      .finally(() => {
        weatherRequest = null;
      });
  }
  return weatherRequest;
};

const loadAssignments = () => {
  if (!isMobileAppEnvironment()) {
    return Promise.resolve({
      assignments: [] as LmsAssignmentEvent[],
      status: "not_in_app" as DailyBriefLmsStatus,
    });
  }
  if (!hasPortalSyncConsent()) {
    return Promise.resolve({
      assignments: [] as LmsAssignmentEvent[],
      status: "consent_required" as DailyBriefLmsStatus,
    });
  }
  if (assignmentsCache !== null && assignmentsStatusCache === "ready") {
    return Promise.resolve({
      assignments: assignmentsCache,
      status: "ready" as DailyBriefLmsStatus,
    });
  }
  if (!assignmentsRequest) {
    assignmentsRequest = (async () => {
      const linkRes = await checkLmsAccountLinked().catch(() => ({
        linked: false,
      }));
      if (!linkRes.linked) {
        return {
          assignments: [] as LmsAssignmentEvent[],
          status: "unlinked" as DailyBriefLmsStatus,
        };
      }

      const res = await fetchUpcomingLmsAssignments(7);
      if (res.ok) {
        assignmentsCache = res.data;
        assignmentsStatusCache = "ready";
        return {
          assignments: res.data,
          status: "ready" as DailyBriefLmsStatus,
        };
      }

      const mappedStatus: DailyBriefLmsStatus =
        res.reason === "CONSENT_REQUIRED"
          ? "consent_required"
          : res.reason === "NOT_IN_APP"
            ? "not_in_app"
            : res.reason === "AUTH_EXPIRED"
              ? "unlinked"
              : "error";

      return {
        assignments: [] as LmsAssignmentEvent[],
        status: mappedStatus,
      };
    })().finally(() => {
      assignmentsRequest = null;
    });
  }
  return assignmentsRequest;
};

export function useDailyBriefWeather() {
  const [weather, setWeather] = useState<WeatherInfo | null>(weatherCache);
  const [isLoading, setIsLoading] = useState(weatherCache === null);

  useEffect(() => {
    let mounted = true;
    void loadWeather().then((data) => {
      if (mounted) {
        setWeather(data);
        setIsLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  return { weather, isLoading };
}

export function useDailyBriefAssignments() {
  const [assignments, setAssignments] = useState<LmsAssignmentEvent[]>(
    assignmentsCache ?? [],
  );
  const [status, setStatus] = useState<DailyBriefLmsStatus>(
    assignmentsStatusCache ?? "loading",
  );
  const [isLoading, setIsLoading] = useState(assignmentsCache === null);

  useEffect(() => {
    let mounted = true;
    void loadAssignments().then((result) => {
      if (mounted) {
        setAssignments(result.assignments);
        setStatus(result.status);
        setIsLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  return { assignments, status, isLoading };
}
