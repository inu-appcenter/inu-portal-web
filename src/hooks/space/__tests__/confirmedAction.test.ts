import { describe, expect, it, vi } from "vitest";
import { SpaceApiError } from "../../../apis/space";
import { createConfirmedAction } from "../confirmedAction";

function setup(run = vi.fn(async (input: string) => `${input}-완료`)) {
  const verify = vi.fn(async (): Promise<string | null> => null);
  const onSettled = vi.fn();
  const action = createConfirmedAction<string, string>({ run, verify, onSettled });
  return { action, run, verify, onSettled, state: () => action.store.getState() };
}
const failing = (code: string) =>
  vi.fn(async () => {
    throw new SpaceApiError(code, code);
  });

describe("확인을 거치는 쓰기", () => {
  it("확인하기 전에는 전송하지 않고, 취소하면 전송 없이 끝난다", async () => {
    const { action, run, state } = setup();
    await action.confirm();
    action.request("a");
    expect(state()).toEqual({ status: "confirming", input: "a" });
    action.dismiss();
    await action.confirm();
    expect(state().status).toBe("idle");
    expect(run).not.toHaveBeenCalled();
  });

  it("확인을 연달아 눌러도 한 번만 전송한다", async () => {
    const { action, run, onSettled, state } = setup();
    action.request("a");
    const first = action.confirm();
    void action.confirm();
    action.request("b");
    action.dismiss();
    expect(state()).toEqual({ status: "submitting", input: "a" });
    await first;
    await action.confirm();
    expect(run).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(state()).toMatchObject({ status: "succeeded", result: "a-완료" });
  });

  it("반영되지 않은 것이 확실하면 실패로 본다", async () => {
    const { action, state } = setup(failing("SLOT_UNAVAILABLE"));
    action.request("a");
    await action.confirm();
    expect(state()).toMatchObject({ status: "failed", error: { code: "SLOT_UNAVAILABLE" } });
  });

  it.each(["RESULT_UNKNOWN", "TIMEOUT", "IN_PROGRESS", "처음 보는 코드"])(
    "%s이면 결과를 모르는 것으로 보고 다시 보내지 못하게 한다",
    async (code) => {
      const { action, run, state } = setup(failing(code));
      action.request("a");
      await action.confirm();
      action.request("a");
      await action.confirm();
      expect(state().status).toBe("unknown");
      expect(run).toHaveBeenCalledTimes(1);
    },
  );

  it("결과를 모르면 조회로 판정하고, 조회도 실패하면 그대로 둔다", async () => {
    const { action, run, verify, state } = setup(failing("TIMEOUT"));
    action.request("a");
    await action.confirm();
    verify.mockRejectedValueOnce(new Error("offline"));
    await action.verify();
    expect(state()).toMatchObject({ status: "unknown", error: { code: "TIMEOUT" } });
    verify.mockResolvedValueOnce("찾음");
    await action.verify();
    expect(state()).toMatchObject({ status: "succeeded", result: "찾음" });

    action.request("b");
    await action.confirm();
    await action.verify();
    expect(state()).toMatchObject({ status: "failed", error: { code: "NOT_APPLIED" } });
    expect(run).toHaveBeenCalledTimes(2);
  });
});
