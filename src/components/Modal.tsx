import { TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}

/** Dialog bawaan browser (fokus terkunci, Esc menutup). Klik di luar kotak juga menutup. */
export function Modal({ open, title, description, onClose, children, actions }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" onClose={onClose} aria-labelledby={titleId}>
      <div className="modal-box p-0 sm:max-w-lg">
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <h3 id={titleId} className="text-xl leading-snug font-semibold tracking-tight">
              {title}
            </h3>
            {description && <p className="text-base-content/70 mt-1">{description}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-square -mr-2" aria-label="Tutup dialog" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="px-6 py-4">{children}</div>
        {actions && <div className="modal-action border-base-200 mt-0 border-t px-6 py-4">{actions}</div>}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button tabIndex={-1} aria-label="Tutup jendela">
          tutup
        </button>
      </form>
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, danger, busy, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      actions={
        <>
          <button className="btn btn-ghost" onClick={onCancel}>
            Batal
          </button>
          <button className={`btn ${danger ? 'btn-error' : 'btn-primary'}`} disabled={busy} onClick={onConfirm}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-4">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${danger ? 'bg-error/10 text-error' : 'bg-warning/25 text-warning-content'}`}>
          <TriangleAlert size={20} aria-hidden="true" />
        </span>
        <p className="text-base-content/80 pt-2">{message}</p>
      </div>
    </Modal>
  );
}
