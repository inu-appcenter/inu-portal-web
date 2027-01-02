import Modal from "@/components/common/Modal";
import { useDialogStore } from "@/stores/useDialogStore";

export default function GlobalDialogHost() {
  const current = useDialogStore((state) => state.queue[0]);
  const resolveCurrent = useDialogStore((state) => state.resolveCurrent);

  if (!current) return null;

  if (current.type === "alert") {
    return (
      <Modal
        key={current.id}
        isOpen
        elevated
        title={current.title}
        description={current.message}
        closeOnOverlayClick={current.closeOnOverlayClick}
        closeOnBack={current.closeOnBack}
        onClose={() => resolveCurrent(false)}
        primaryButton={{
          text: current.confirmText,
          variant: current.variant,
          onClick: () => {
            current.onConfirm?.();
            resolveCurrent(true);
          },
        }}
      />
    );
  }

  return (
    <Modal
      key={current.id}
      isOpen
      elevated
      title={current.title}
      description={current.message}
      closeOnOverlayClick={current.closeOnOverlayClick}
      closeOnBack={current.closeOnBack}
      onClose={() => resolveCurrent(false)}
      secondaryButton={{
        text: current.cancelText,
        variant: "secondary",
        onClick: () => resolveCurrent(false),
      }}
      primaryButton={{
        text: current.confirmText,
        variant: current.confirmVariant,
        onClick: () => resolveCurrent(true),
      }}
    />
  );
}
