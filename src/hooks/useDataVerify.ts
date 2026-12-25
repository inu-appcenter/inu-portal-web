import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  ApproveDataProposalRequest,
  approveDataProposal,
  DataProposalStatus,
  getDataProposals,
  getDataVerifyTargets,
  RejectDataProposalRequest,
  rejectDataProposal,
  seedCampusMapVerifyTarget,
  TriggerDataVerifyRequest,
  triggerDataVerify,
} from "@/apis/dataVerify";
import { CAMPUS_MAP_QUERY_KEYS } from "@/hooks/useCampusPlaces";

export const DATA_VERIFY_QUERY_KEYS = {
  proposalsRoot: ["adminDataVerify", "proposals"] as const,
  proposals: (
    domain: string | undefined,
    status: DataProposalStatus | undefined,
    page: number,
  ) => ["adminDataVerify", "proposals", domain ?? "ALL", status ?? "ALL", page] as const,
  targets: ["adminDataVerify", "targets"] as const,
};

export function useDataProposalsQuery(params: {
  domain?: string;
  status?: DataProposalStatus;
  page?: number;
  size?: number;
  enabled?: boolean;
}) {
  const page = params.page ?? 0;
  return useQuery({
    queryKey: DATA_VERIFY_QUERY_KEYS.proposals(params.domain, params.status, page),
    queryFn: () =>
      getDataProposals({
        domain: params.domain,
        status: params.status,
        page,
        size: params.size ?? 20,
      }),
    enabled: params.enabled ?? true,
    staleTime: 1000 * 30,
  });
}

export function useDataVerifyTargetsQuery(enabled = true) {
  return useQuery({
    queryKey: DATA_VERIFY_QUERY_KEYS.targets,
    queryFn: getDataVerifyTargets,
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useApproveDataProposalMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      proposalId,
      body,
    }: {
      proposalId: number;
      body?: ApproveDataProposalRequest;
    }) => approveDataProposal(proposalId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: DATA_VERIFY_QUERY_KEYS.proposalsRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: CAMPUS_MAP_QUERY_KEYS.places,
      });
      void queryClient.invalidateQueries({
        queryKey: CAMPUS_MAP_QUERY_KEYS.adminRevisions,
      });
    },
  });
}

export function useRejectDataProposalMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      proposalId,
      body,
    }: {
      proposalId: number;
      body?: RejectDataProposalRequest;
    }) => rejectDataProposal(proposalId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: DATA_VERIFY_QUERY_KEYS.proposalsRoot,
      });
    },
  });
}

export function useSeedCampusMapTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: seedCampusMapVerifyTarget,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: DATA_VERIFY_QUERY_KEYS.targets,
      });
    },
  });
}

export function useTriggerDataVerifyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TriggerDataVerifyRequest) => triggerDataVerify(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: DATA_VERIFY_QUERY_KEYS.targets,
      });
    },
  });
}
