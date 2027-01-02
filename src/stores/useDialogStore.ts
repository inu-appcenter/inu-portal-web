import { create } from "zustand";
import type { CapsuleButtonVariant } from "@/components/common/CapsuleButton";

export interface AlertOptions {
  title?: string;
  confirmText?: string;
  variant?: CapsuleButtonVariant;
  closeOnOverlayClick?: boolean;
  closeOnBack?: boolean;
  /** 확인 버튼 클릭 시 동기 이벤트 콜스택 안에서 바로 실행할 콜백 (예: window.open 팝업 차단 방지) */
  onConfirm?: () => void;
}

export interface ConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: CapsuleButtonVariant;
  closeOnOverlayClick?: boolean;
  closeOnBack?: boolean;
}

interface BaseDialogItem {
  id: string;
  message: string;
  title?: string;
  confirmText: string;
  closeOnOverlayClick: boolean;
  closeOnBack: boolean;
  resolved: boolean;
}

export interface AlertDialogItem extends BaseDialogItem {
  type: "alert";
  variant: CapsuleButtonVariant;
  onConfirm?: () => void;
  promise: Promise<void>;
  resolve: () => void;
}

export interface ConfirmDialogItem extends BaseDialogItem {
  type: "confirm";
  cancelText: string;
  confirmVariant: CapsuleButtonVariant;
  promise: Promise<boolean>;
  resolve: (value: boolean) => void;
}

export type DialogItem = AlertDialogItem | ConfirmDialogItem;

interface DialogStore {
  queue: DialogItem[];
  enqueueAlert: (message: string, options?: AlertOptions) => Promise<void>;
  enqueueConfirm: (
    message: string,
    options?: ConfirmOptions,
  ) => Promise<boolean>;
  resolveCurrent: (confirmed?: boolean) => void;
  clearDialogs: () => void;
}

let dialogIdCounter = 0;

export const useDialogStore = create<DialogStore>((set, get) => ({
  queue: [],

  enqueueAlert: (message, options) => {
    const normalizedMessage = message == null ? "" : String(message);
    const title = options?.title;

    const duplicate = get().queue.find(
      (item): item is AlertDialogItem =>
        item.type === "alert" &&
        !item.resolved &&
        item.message === normalizedMessage &&
        item.title === title,
    );
    if (duplicate) {
      return duplicate.promise;
    }

    let resolveFn!: () => void;
    const promise = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });

    const item: AlertDialogItem = {
      id: `dialog-${++dialogIdCounter}`,
      type: "alert",
      message: normalizedMessage,
      title,
      confirmText: options?.confirmText ?? "확인",
      variant: options?.variant ?? "brand",
      closeOnOverlayClick: options?.closeOnOverlayClick ?? true,
      closeOnBack: options?.closeOnBack ?? true,
      onConfirm: options?.onConfirm,
      resolved: false,
      promise,
      resolve: resolveFn,
    };

    set((state) => ({ queue: [...state.queue, item] }));
    return promise;
  },

  enqueueConfirm: (message, options) => {
    const normalizedMessage = message == null ? "" : String(message);

    let resolveFn!: (value: boolean) => void;
    const promise = new Promise<boolean>((resolve) => {
      resolveFn = resolve;
    });

    const item: ConfirmDialogItem = {
      id: `dialog-${++dialogIdCounter}`,
      type: "confirm",
      message: normalizedMessage,
      title: options?.title,
      confirmText: options?.confirmText ?? "확인",
      cancelText: options?.cancelText ?? "취소",
      confirmVariant: options?.confirmVariant ?? "brand",
      closeOnOverlayClick: options?.closeOnOverlayClick ?? true,
      closeOnBack: options?.closeOnBack ?? true,
      resolved: false,
      promise,
      resolve: resolveFn,
    };

    set((state) => ({ queue: [...state.queue, item] }));
    return promise;
  },

  resolveCurrent: (confirmed = false) => {
    const current = get().queue[0];
    if (!current || current.resolved) return;

    current.resolved = true;
    set((state) => ({ queue: state.queue.slice(1) }));

    if (current.type === "alert") {
      current.resolve();
    } else {
      current.resolve(Boolean(confirmed));
    }
  },

  clearDialogs: () => {
    const pending = get().queue;
    set({ queue: [] });
    for (const item of pending) {
      if (item.resolved) continue;
      item.resolved = true;
      if (item.type === "alert") {
        item.resolve();
      } else {
        item.resolve(false);
      }
    }
  },
}));

export function showAlert(
  message: string,
  options?: AlertOptions,
): Promise<void> {
  return useDialogStore.getState().enqueueAlert(message, options);
}

export function showConfirm(
  message: string,
  options?: ConfirmOptions,
): Promise<boolean> {
  return useDialogStore.getState().enqueueConfirm(message, options);
}
