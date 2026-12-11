import { CircleAlert, CircleCheck, ImagePlus, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { errorMessage } from '../../api/http';
import { ACCEPT, checkSourceFile, prepareImage, sendImage, type UploadedMedia } from '../../lib/image-upload';
import { siteKeys, useRefreshSite } from './queries';

type Status = 'waiting' | 'processing' | 'uploading' | 'done' | 'error';

export interface UploadItem {
  key: number;
  file: File;
  status: Status;
  progress: number;
  error?: string;
  retryable?: boolean;
}

/**
 * Antrean unggah: satu per satu agar ringan di HP dan jaringan lambat.
 * `onUploaded` dipanggil untuk tiap gambar yang berhasil, segera setelah selesai.
 */
export function useImageUploads({ alt = '', onUploaded }: { alt?: string; onUploaded?: (media: UploadedMedia) => void } = {}) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const nextKey = useRef(1);
  const refresh = useRefreshSite();
  const callback = useRef(onUploaded);
  useEffect(() => {
    callback.current = onUploaded;
  }, [onUploaded]);

  const update = useCallback((key: number, patch: Partial<UploadItem>) => {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const run = useCallback(
    async (queue: UploadItem[]) => {
      for (const item of queue) {
        const problem = checkSourceFile(item.file);
        if (problem) {
          update(item.key, { status: 'error', error: problem, retryable: false });
          continue;
        }
        try {
          update(item.key, { status: 'processing', progress: 0, error: undefined });
          const { blob } = await prepareImage(item.file);
          update(item.key, { status: 'uploading' });
          const media = await sendImage(blob, alt, (progress) => update(item.key, { progress }));
          update(item.key, { status: 'done', progress: 1 });
          callback.current?.(media);
        } catch (err) {
          update(item.key, { status: 'error', error: errorMessage(err), retryable: true });
        }
      }
      void refresh(siteKeys.media);
    },
    [alt, refresh, update],
  );

  const start = useCallback(
    (files: FileList | File[]) => {
      const queue = Array.from(files).map((file): UploadItem => ({ key: nextKey.current++, file, status: 'waiting', progress: 0 }));
      if (queue.length === 0) return;
      setItems((list) => [...list.filter((i) => i.status !== 'done'), ...queue]);
      void run(queue);
    },
    [run],
  );

  const retry = useCallback((item: UploadItem) => void run([item]), [run]);
  const dismiss = useCallback((key: number) => setItems((list) => list.filter((i) => i.key !== key)), []);
  const busy = items.some((i) => i.status === 'waiting' || i.status === 'processing' || i.status === 'uploading');

  return { items, start, retry, dismiss, busy };
}

const STATUS_TEXT: Record<Status, string> = {
  waiting: 'Menunggu giliran',
  processing: 'Memperkecil gambar',
  uploading: 'Mengunggah',
  done: 'Selesai',
  error: 'Gagal',
};

/** Daftar berkas yang sedang atau baru selesai diunggah, dengan progres dan galat per berkas. */
export function UploadQueue({ uploads }: { uploads: ReturnType<typeof useImageUploads> }) {
  const visible = uploads.items;
  if (visible.length === 0) return null;
  return (
    <ul className="border-base-300 divide-base-200 rounded-box divide-y border" aria-label="Unggahan">
      {visible.map((item) => {
        const pct = Math.round(item.progress * 100);
        return (
          <li key={item.key} className="flex items-start gap-3 px-3 py-2.5 sm:px-4">
            <span className="mt-0.5 shrink-0">
              {item.status === 'done' ? (
                <CircleCheck size={20} className="text-success" aria-hidden="true" />
              ) : item.status === 'error' ? (
                <CircleAlert size={20} className="text-error" aria-hidden="true" />
              ) : (
                <span className="loading loading-spinner loading-sm text-primary" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-medium">{item.file.name}</p>
                <p className="text-base-content/70 shrink-0 text-xs tabular-nums" aria-live="polite">
                  {STATUS_TEXT[item.status]}
                  {item.status === 'uploading' && ` ${pct}%`}
                </p>
              </div>
              {(item.status === 'uploading' || item.status === 'processing') && (
                <progress className="progress progress-primary mt-1.5 h-1.5 w-full" value={item.status === 'processing' ? 5 : Math.max(5, pct)} max={100} aria-label={`Progres ${item.file.name}`} />
              )}
              {item.error && <p className="text-error mt-0.5 text-sm">{item.error}</p>}
            </div>
            {item.status === 'error' && (
              <div className="flex shrink-0 gap-1">
                {item.retryable && (
                  <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={`Coba lagi ${item.file.name}`} onClick={() => uploads.retry(item)}>
                    <RotateCcw size={16} aria-hidden="true" />
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={`Tutup pesan ${item.file.name}`} onClick={() => uploads.dismiss(item.key)}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Area unggah: klik untuk memilih berkas, atau seret berkas ke sini. */
export function DropZone({
  onFiles,
  multiple = false,
  disabled = false,
  compact = false,
  title,
  children,
}: {
  onFiles: (files: FileList) => void;
  multiple?: boolean;
  disabled?: boolean;
  /** Satu baris mendatar, untuk dialog. */
  compact?: boolean;
  title: string;
  children?: ReactNode;
}) {
  const [over, setOver] = useState(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!disabled && e.dataTransfer.files.length > 0) onFiles(e.dataTransfer.files);
  };
  return (
    <label
      className={`rounded-box grid cursor-pointer items-center border-2 border-dashed transition-colors ${compact ? 'grid-cols-[auto_1fr] gap-x-3 px-4 py-3 text-left' : 'justify-items-center gap-2 px-4 py-6 text-center'} duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${over ? 'border-primary bg-primary/5' : 'border-base-300 hover:border-primary/50 hover:bg-base-200/50'} ${disabled ? 'pointer-events-none opacity-60' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <span className={`bg-primary/10 text-primary flex size-11 items-center justify-center rounded-full ${compact ? 'row-span-2' : ''}`}>
        <ImagePlus size={22} aria-hidden="true" />
      </span>
      <span className="font-semibold">{title}</span>
      <span className="text-base-content/70 text-sm">{children ?? 'JPG, PNG, atau WebP. Klik atau seret ke sini. Diperkecil otomatis sebelum dikirim.'}</span>
      <input
        type="file"
        className="sr-only"
        accept={ACCEPT}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
