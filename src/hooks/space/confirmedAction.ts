import { createStore } from "zustand/vanilla";
import { SpaceApiError } from "@/apis/space";
import { isNotApplied, toSpaceError } from "@/utils/spaceReservation";

/**
 * 사용자 확인을 거쳐야만 전송되는 쓰기(신청·취소).
 *
 * idle → request → confirming → confirm → submitting → succeeded | failed | unknown
 * unknown(반영됐는지 모름) → verify → verifying → succeeded | failed | unknown
 */
export type ConfirmedActionState<I, R> =
  | { status: "idle" }
  | { status: "confirming"; input: I }
  | { status: "submitting"; input: I }
  | { status: "succeeded"; input: I; result: R }
  | { status: "failed"; input: I; error: SpaceApiError }
  | { status: "unknown"; input: I; error: SpaceApiError }
  | { status: "verifying"; input: I; error: SpaceApiError };

interface ConfirmedActionDeps<I, R> {
  /** 확인을 받은 뒤 한 번만 부른다. */
  run: (input: I) => Promise<R>;
  /** 실제로 반영됐는지 다시 조회한다. 반영되지 않았으면 null. */
  verify: (input: I) => Promise<R | null>;
  /** 결과와 상관없이 전송이나 확인 조회가 끝나면 부른다. */
  onSettled?: () => void;
}

export function createConfirmedAction<I, R>(deps: ConfirmedActionDeps<I, R>) {
  const store = createStore<ConfirmedActionState<I, R>>(() => ({
    status: "idle",
  }));
  const set = (state: ConfirmedActionState<I, R>) =>
    store.setState(state, true);

  return {
    store,

    /** 확인 단계로 보낸다. 아직 전송하지 않는다. */
    request(input: I): void {
      const { status } = store.getState();
      if (
        status === "submitting" ||
        status === "verifying" ||
        status === "unknown"
      )
        return;
      set({ status: "confirming", input });
    },

    /** 사용자가 확인했다. 확인 단계가 아니면 무시하므로 두 번 눌러도 한 번만 전송한다. */
    async confirm(): Promise<void> {
      const state = store.getState();
      if (state.status !== "confirming") return;
      const { input } = state;
      set({ status: "submitting", input });
      try {
        set({ status: "succeeded", input, result: await deps.run(input) });
      } catch (e) {
        const error = toSpaceError(e);
        set({ status: isNotApplied(error) ? "failed" : "unknown", input, error });
      }
      deps.onSettled?.();
    },

    /** 결과를 모를 때 다시 보내지 않고 학교에 반영됐는지만 조회한다. */
    async verify(): Promise<void> {
      const state = store.getState();
      if (state.status !== "unknown") return;
      const { input, error } = state;
      set({ status: "verifying", input, error });
      try {
        const result = await deps.verify(input);
        set(
          result === null
            ? {
                status: "failed",
                input,
                error: new SpaceApiError(
                  "NOT_APPLIED",
                  "처리되지 않았어요. 다시 시도해 주세요.",
                ),
              }
            : { status: "succeeded", input, result },
        );
      } catch {
        set({ status: "unknown", input, error });
      }
      deps.onSettled?.();
    },

    /** 확인을 취소하거나 결과 안내를 닫는다. 전송 중에는 닫히지 않는다. */
    dismiss(): void {
      const { status } = store.getState();
      if (status === "submitting" || status === "verifying") return;
      set({ status: "idle" });
    },
  };
}
