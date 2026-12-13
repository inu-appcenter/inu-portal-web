import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  adaptCampusPlaceDto,
  CampusPlaceCreatePayload,
  CampusPlaceReportPayload,
  CampusPlaceRollbackPayload,
  CampusPlaceUpdatePayload,
  createCampusPlace,
  fetchCampusPlaceRevisions,
  fetchCampusPlaces,
  fetchPublicSchoolDepartments,
  reportCampusPlace,
  rollbackCampusPlace,
  updateCampusPlace,
  uploadCampusPlaceImage,
} from "@/apis/campusMap";
import { CampusPlaceEntry, getAllCampusEntries } from "@/components/map/utils/campusSearch";

export const CAMPUS_MAP_QUERY_KEYS = {
  places: ["campus-map", "places"] as const,
  revisions: (placeId: number) => ["campus-map", "revisions", placeId] as const,
  departments: ["campus-map", "school-departments"] as const,
};

export function useSchoolDepartmentsQuery() {
  return useQuery({
    queryKey: CAMPUS_MAP_QUERY_KEYS.departments,
    queryFn: fetchPublicSchoolDepartments,
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

export function useCampusPlacesQuery() {
  const query = useQuery({
    queryKey: CAMPUS_MAP_QUERY_KEYS.places,
    queryFn: fetchCampusPlaces,
    staleTime: 60_000,
    retry: 1,
  });

  const { entries, isUsingFallback } = useMemo<{
    entries: CampusPlaceEntry[];
    isUsingFallback: boolean;
  }>(() => {
    const serverRows = query.data;
    if (Array.isArray(serverRows) && serverRows.length > 0) {
      return {
        entries: serverRows.map(adaptCampusPlaceDto),
        isUsingFallback: false,
      };
    }
    return {
      entries: getAllCampusEntries(),
      isUsingFallback: true,
    };
  }, [query.data]);

  return {
    entries,
    isUsingFallback,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

export function useCampusPlaceRevisionsQuery(placeId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: CAMPUS_MAP_QUERY_KEYS.revisions(placeId ?? 0),
    queryFn: () => fetchCampusPlaceRevisions(placeId!, 0, 30),
    enabled: Boolean(placeId && enabled),
    staleTime: 10_000,
  });
}

export function useCreateCampusPlaceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampusPlaceCreatePayload) => createCampusPlace(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CAMPUS_MAP_QUERY_KEYS.places });
    },
  });
}

export function useUpdateCampusPlaceMutation(placeId: number | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampusPlaceUpdatePayload) => updateCampusPlace(placeId!, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CAMPUS_MAP_QUERY_KEYS.places });
      if (placeId) {
        void queryClient.invalidateQueries({
          queryKey: CAMPUS_MAP_QUERY_KEYS.revisions(placeId),
        });
      }
    },
  });
}

export function useRollbackCampusPlaceMutation(placeId: number | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CampusPlaceRollbackPayload) => rollbackCampusPlace(placeId!, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CAMPUS_MAP_QUERY_KEYS.places });
      if (placeId) {
        void queryClient.invalidateQueries({
          queryKey: CAMPUS_MAP_QUERY_KEYS.revisions(placeId),
        });
      }
    },
  });
}

export function useUploadCampusPlaceImageMutation() {
  return useMutation({
    mutationFn: ({ placeId, file }: { placeId: number; file: File }) =>
      uploadCampusPlaceImage(placeId, file),
  });
}

export function useReportCampusPlaceMutation(placeId: number | undefined) {
  return useMutation({
    mutationFn: (payload: CampusPlaceReportPayload) => reportCampusPlace(placeId!, payload),
  });
}
