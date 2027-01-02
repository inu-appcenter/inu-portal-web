import { beforeEach, describe, expect, it, vi } from "vitest";

const bridge = vi.hoisted(() => ({
  executeAgentActionBridge: vi.fn(),
  isMobileAppEnvironment: vi.fn(() => true),
}));
vi.mock("../mobileAgentBridge", () => bridge);

import {
  getMySpaceReservations,
  getSpaceRooms,
  reserveSpace,
} from "../space";

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("공간관리시스템 API", () => {
  beforeEach(() => {
    bridge.executeAgentActionBridge.mockReset();
    bridge.isMobileAppEnvironment.mockReturnValue(true);
  });

  it("앞 요청이 끝난 뒤에 다음 요청을 보내고, 앞이 실패해도 이어진다", async () => {
    let finish: (v: unknown) => void = () => {};
    bridge.executeAgentActionBridge
      .mockImplementationOnce(() => new Promise((r) => (finish = r)))
      .mockResolvedValueOnce({ success: true, data: { reservations: [] } });
    const first = getSpaceRooms("songdo", "27").catch((e) => e.code);
    const second = getMySpaceReservations();
    await flush();
    expect(bridge.executeAgentActionBridge).toHaveBeenCalledTimes(1);
    finish({ success: false, errorCode: "NETWORK_EXCEPTION" });
    expect(await first).toBe("NETWORK_EXCEPTION");
    expect(await second).toEqual([]);
  });

  it("차례가 오기 전에 취소된 조회는 보내지 않는다", async () => {
    const controller = new AbortController();
    const pending = getMySpaceReservations(controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: "ABORTED" });
    expect(bridge.executeAgentActionBridge).not.toHaveBeenCalled();
  });

  it("앱이 아니면 브릿지를 부르지 않는다", async () => {
    bridge.isMobileAppEnvironment.mockReturnValue(false);
    await expect(getSpaceRooms("michuhol")).rejects.toMatchObject({
      code: "NOT_IN_MOBILE_APP",
    });
    expect(bridge.executeAgentActionBridge).not.toHaveBeenCalled();
  });

  it("신청은 앱이 허용하는 형식으로 보낸다", async () => {
    bridge.executeAgentActionBridge.mockResolvedValue({
      success: true,
      data: { reservation: { id: "9" } },
    });
    const body = {
      buildingId: "127", floorId: "FL01", roomId: "102A", date: "2027-01-05",
      start: "13:00", end: "15:00", people: 4, purpose: "스터디", details: "알고리즘",
    };
    expect(await reserveSpace(body)).toEqual({ id: "9" });
    expect(bridge.executeAgentActionBridge.mock.calls[0][0]).toMatchObject({
      authDomain: "SPACE",
      request: {
        method: "POST",
        url: "https://fm.inu.ac.kr/icu/reserve_map_popup_check.jsp",
        body,
      },
    });
  });
});
