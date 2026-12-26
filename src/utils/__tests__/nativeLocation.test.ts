import { beforeEach, describe, expect, it, vi } from "vitest";
import { getNativeLocation } from "../nativeLocation";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  whenCapabilities: vi.fn(),
}));
vi.mock("../bridgeChannel", () => ({
  bridgeChannel: { request: mocks.request },
}));
vi.mock("../bridgeCapabilities", () => ({
  whenCapabilities: mocks.whenCapabilities,
}));

const coords = { latitude: 37.37469, longitude: 126.6327 };

describe("getNativeLocation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.whenCapabilities.mockResolvedValue(new Set(["getLocation"]));
  });

  it("앱이 보낸 좌표를 돌려준다", async () => {
    mocks.request.mockResolvedValue({
      event: "locationResult",
      value: { coords },
    });
    expect(await getNativeLocation()).toEqual(coords);
  });

  it("권한이 없으면 null", async () => {
    mocks.request.mockResolvedValue({
      event: "locationResult",
      value: { coords: null },
    });
    expect(await getNativeLocation()).toBeNull();
  });

  it("구버전 앱에는 요청하지 않는다", async () => {
    mocks.whenCapabilities.mockResolvedValue(new Set(["share"]));
    expect(await getNativeLocation()).toBeNull();
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("응답이 없으면 null", async () => {
    mocks.request.mockRejectedValue(new Error("timed out"));
    expect(await getNativeLocation()).toBeNull();
  });
});
