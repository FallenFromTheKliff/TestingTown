import { useEffect, useRef } from "react";

import { townStyles } from "../../utils/styles";

interface ConfirmModalProps {
  open: boolean;
  message: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  open,
  message,
  description,
  confirmText = "LEAVE",
  cancelText = "STAY",
  onConfirm,
  onCancel
}: ConfirmModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className={`${townStyles.dialog} max-w-md overflow-visible animated:transition animated:duration-200 animated:starting:scale-90 animated:starting:opacity-0`}
    >
      <span
        aria-hidden="true"
        className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-3 bg-diwa-cyan/85 minimal:hidden"
      />
      <h2 className="font-helvetica text-2xl font-bold">{message}</h2>
      <p className="mt-2">{description}</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onCancel} className={`${townStyles.pill} flex-1 bg-white`}>
          {cancelText}
        </button>
        <button type="button" onClick={onConfirm} className={`${townStyles.pill} flex-1 bg-diwa-magenta text-white`}>
          {confirmText}
        </button>
      </div>
    </dialog>
  )
}