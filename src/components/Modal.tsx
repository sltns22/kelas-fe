import { TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  /** Lebar kotak di layar besar. Bawaan "md" untuk formulir singkat. */
  size?: 'md' | 'lg' | 'xl';
}

const SIZE = { md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' } as const;

/** Dialog bawaan browser (fokus terkunci, Esc menutup). Klik di luar kotak juga menutup. */
export function Modal({ open, title, description, onClose, children, actions, size = 'md' }: Props) {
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
      {/* Judul dan tombol aksi tetap terlihat; hanya isi yang digulir bila dialog lebih tinggi dari layar. */}
      <div className={`modal-box flex flex-col overflow-hidden p-0 ${SIZE[size]}`}>
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-5">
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
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
        {actions && <div className="modal-action border-base-200 mt-0 shrink-0 border-t px-6 py-4">{actions}</div>}
      </div>
      {/* Bukan <form method="dialog"> agar dialog aman dipakai di dalam formulir lain. */}
      <div className="modal-backdrop">
        <button type="button" tabIndex={-1} aria-label="Tutup jendela" onClick={onClose}>
          tutup
        </button>
      </div>
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = 'Batal', danger, busy, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`btn ${danger ? 'btn-error' : 'btn-primary'}`} disabled={busy} onClick={onConfirm}>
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
