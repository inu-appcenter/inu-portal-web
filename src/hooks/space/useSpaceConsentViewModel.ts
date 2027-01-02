import { useMutation, useQueryClient } from "@tanstack/react-query";
import { giveSpaceConsent } from "@/apis/space";
import type { SpaceConsent } from "@/types/space";
import { toSpaceError } from "@/utils/spaceReservation";
import { toBlockerView } from "./blockerView";
import {
  spaceKeys,
  useSpaceConsentQuery,
  useSpaceStudentKey,
} from "./useSpaceQueries";

/** 학교의 학기별 개인정보 처리 동의. 사용자가 `agree`를 부르기 전에는 제출하지 않는다. */
export function useSpaceConsentViewModel() {
  const queryClient = useQueryClient();
  const queryKey = spaceKeys.consent(useSpaceStudentKey());
  const query = useSpaceConsentQuery();
  const mutationKey = [...queryKey, "give"];
  const mutation = useMutation({
    mutationKey,
    mutationFn: giveSpaceConsent,
    onSuccess: () =>
      queryClient.setQueryData<SpaceConsent>(queryKey, (prev) => ({
        notice: prev?.notice ?? "",
        given: true,
      })),
    // 응답을 못 받았어도 제출됐을 수 있으므로 상태를 다시 읽는다.
    onError: () => queryClient.invalidateQueries({ queryKey }),
  });

  return {
    isLoading: query.isLoading,
    blocker: toBlockerView(query.error, query.refetch),
    /** 확인되기 전에는 false */
    given: query.data?.given === true,
    /** 동의 화면을 보여 줘야 하는지 */
    required: query.data?.given === false,
    notice: query.data?.notice ?? "",
    isSubmitting: mutation.isPending,
    submitError: mutation.error ? toSpaceError(mutation.error) : null,
    agree: () => {
      // isPending은 다음 렌더링에야 바뀌므로, 빠르게 두 번 누른 것까지 막으려면 캐시를 본다.
      const isSubmitting = queryClient.isMutating({ mutationKey }) > 0;
      if (query.data?.given === false && !isSubmitting) mutation.mutate();
    },
  };
}
