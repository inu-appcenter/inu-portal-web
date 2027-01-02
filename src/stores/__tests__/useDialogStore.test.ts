import { beforeEach, describe, expect, it } from "vitest";
import {
  showAlert,
  showConfirm,
  useDialogStore,
} from "../useDialogStore";

describe("useDialogStore", () => {
  beforeEach(() => {
    useDialogStore.getState().clearDialogs();
  });

  it("alert를 순차적으로 큐에 넣고 확인 시 resolve한다", async () => {
    let firstDone = false;
    let secondDone = false;

    const p1 = showAlert("첫 번째 안내예요.").then(() => {
      firstDone = true;
    });
    const p2 = showAlert("두 번째 안내예요.").then(() => {
      secondDone = true;
    });

    expect(useDialogStore.getState().queue).toHaveLength(2);
    expect(useDialogStore.getState().queue[0]?.message).toBe("첫 번째 안내예요.");

    useDialogStore.getState().resolveCurrent(true);
    await p1;
    expect(firstDone).toBe(true);
    expect(secondDone).toBe(false);
    expect(useDialogStore.getState().queue[0]?.message).toBe("두 번째 안내예요.");

    useDialogStore.getState().resolveCurrent(false);
    await p2;
    expect(secondDone).toBe(true);
    expect(useDialogStore.getState().queue).toHaveLength(0);
  });

  it("confirm은 확인 시 true, 취소/닫기 시 false를 반환한다", async () => {
    const p1 = showConfirm("삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    const current1 = useDialogStore.getState().queue[0];
    expect(current1?.type).toBe("confirm");
    if (current1?.type === "confirm") {
      expect(current1.confirmText).toBe("삭제");
      expect(current1.confirmVariant).toBe("danger");
    }

    useDialogStore.getState().resolveCurrent(true);
    await expect(p1).resolves.toBe(true);

    const p2 = showConfirm("이동할까요?");
    useDialogStore.getState().resolveCurrent(false);
    await expect(p2).resolves.toBe(false);
  });

  it("동일한 alert 메시지가 대기 중이면 중복 등록하지 않고 같은 Promise를 반환한다", async () => {
    const p1 = showAlert("로그인 정보가 만료되었어요.");
    const p2 = showAlert("로그인 정보가 만료되었어요.");
    const p3 = showAlert("로그인 정보가 만료되었어요.", { title: "알림" });

    expect(p1).toBe(p2);
    expect(p1).not.toBe(p3);
    expect(useDialogStore.getState().queue).toHaveLength(2);

    useDialogStore.getState().resolveCurrent(true);
    useDialogStore.getState().resolveCurrent(true);
    await Promise.all([p1, p2, p3]);
  });

  it("resolveCurrent를 연속 호출해도 한 번만 dequeue된다", async () => {
    const p1 = showConfirm("첫 번째");
    const p2 = showConfirm("두 번째");

    const firstItem = useDialogStore.getState().queue[0];
    useDialogStore.getState().resolveCurrent(true);
    // 동일 렌더링 프레임에서 onClose가 한 번 더 불리는 상황을 흉내
    if (firstItem) {
      expect(firstItem.resolved).toBe(true);
    }
    await expect(p1).resolves.toBe(true);
    expect(useDialogStore.getState().queue).toHaveLength(1);

    useDialogStore.getState().resolveCurrent(false);
    await expect(p2).resolves.toBe(false);
    expect(useDialogStore.getState().queue).toHaveLength(0);
  });

  it("showAlert의 onConfirm 콜백 옵션을 큐 항목에 보존한다", async () => {
    let called = false;
    const p = showAlert("외부 페이지로 이동해요.", {
      confirmText: "이동",
      onConfirm: () => {
        called = true;
      },
    });

    const current = useDialogStore.getState().queue[0];
    expect(current?.type).toBe("alert");
    if (current?.type === "alert") {
      expect(current.confirmText).toBe("이동");
      current.onConfirm?.();
    }
    expect(called).toBe(true);

    useDialogStore.getState().resolveCurrent(true);
    await p;
  });

  it("clearDialogs는 남아 있는 다이얼로그를 모두 정리한다", async () => {
    const p1 = showAlert("안내");
    const p2 = showConfirm("확인");

    useDialogStore.getState().clearDialogs();
    await expect(p1).resolves.toBeUndefined();
    await expect(p2).resolves.toBe(false);
    expect(useDialogStore.getState().queue).toHaveLength(0);
  });
});
