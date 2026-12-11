import { useMutation } from '@tanstack/react-query';
import { Check, ImageOff, Images, TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { EmptyState, Field } from '../../components/ui';
import type { UploadedMedia } from '../../lib/image-upload';
import { mediaUrl, siteKeys, useRefreshSite, useSiteMedia, type MediaRef } from './queries';
import { DropZone, UploadQueue, useImageUploads } from './uploads';

export const ALT_EXAMPLE = 'Contoh: Siswa kelas 4 menanam pohon di halaman sekolah';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (media: MediaRef) => void;
  selectedId?: string | null;
  title?: string;
}

/**
 * Dialog pemilih gambar: kisi gambar yang sudah diunggah, unggah baru, dan teks alternatif.
 * Gambar yang baru diunggah langsung terpilih dan kolom teks alternatif siap diisi.
 */
export function MediaPicker({ open, onClose, onSelect, selectedId = null, title = 'Pilih gambar' }: Props) {
  const media = useSiteMedia(open);
  const refresh = useRefreshSite();
  const [picked, setPicked] = useState<MediaRef | null>(null);
  const [alt, setAlt] = useState('');
  const [justUploaded, setJustUploaded] = useState<UploadedMedia[]>([]);
  const detail = useRef<HTMLElement>(null);

  const current = picked ?? media.data?.find((m) => m.id === selectedId) ?? null;
  const altValue = picked ? alt : (current?.alt ?? '');

  function pick(item: MediaRef) {
    setPicked(item);
    setAlt(item.alt);
    // Di layar sempit panel detail ada di bawah kisi: tunjukkan agar teks alternatif terlihat.
    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    }
  }

  const uploads = useImageUploads({
    onUploaded: (item) => {
      setJustUploaded((list) => [item, ...list]);
      pick(item);
    },
  });

  const saveAlt = useMutation({
    mutationFn: (item: MediaRef) => unwrap(api.PUT('/api/admin/site/media/{id}', { params: { path: { id: item.id } }, body: { alt: alt.trim() } })),
  });

  function close() {
    setPicked(null);
    setJustUploaded([]);
    saveAlt.reset();
    onClose();
  }

  async function confirm() {
    if (!current) return;
    let chosen: MediaRef = current;
    if (picked && alt.trim() !== current.alt) {
      await saveAlt.mutateAsync(current);
      chosen = { ...current, alt: alt.trim() };
      void refresh(siteKeys.media);
    }
    onSelect(chosen);
    close();
  }

  // Gambar baru tampil paling depan walau daftar dari server belum disegarkan.
  const known = new Set(media.data?.map((m) => m.id));
  const items: MediaRef[] = [...justUploaded.filter((m) => !known.has(m.id)), ...(media.data ?? [])];

  return (
    <Modal
      open={open}
      title={title}
      description="Pilih dari gambar yang sudah diunggah, atau unggah yang baru."
      onClose={close}
      size="xl"
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={close}>
            Batal
          </button>
          <button type="button" className="btn btn-primary" disabled={!current || saveAlt.isPending || uploads.busy} onClick={() => void confirm()}>
            {saveAlt.isPending && <span className="loading loading-spinner loading-sm" />}
            Pakai gambar ini
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <DropZone title="Unggah gambar baru" onFiles={uploads.start} multiple compact />
          <UploadQueue uploads={uploads} />
          {media.isPending && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="status" aria-label="Memuat gambar">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="skeleton rounded-field aspect-square" />
              ))}
            </div>
          )}
          {media.error && <ErrorAlert error={media.error} />}
          {media.data && items.length === 0 && <EmptyState icon={Images} title="Belum ada gambar" description="Unggah foto pertama sekolah Anda di atas." />}
          {items.length > 0 && (
            <div className="p-1">
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5" aria-label="Gambar yang sudah diunggah">
                {items.map((item, index) => {
                  const active = current?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`rounded-field bg-base-200 relative block aspect-square w-full overflow-hidden ring-offset-2 transition-shadow duration-150 ${active ? 'ring-primary ring-3' : 'hover:ring-base-300 hover:ring-2'}`}
                        aria-pressed={active}
                        aria-label={item.alt ? `Gambar: ${item.alt}` : `Gambar ${index + 1} tanpa teks alternatif`}
                        onClick={() => pick(item)}
                      >
                        <img src={mediaUrl(item.id)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                        {active && (
                          <span className="bg-primary text-primary-content absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full shadow">
                            <Check size={16} strokeWidth={3} aria-hidden="true" />
                          </span>
                        )}
                        {!item.alt && (
                          <span className="badge badge-warning badge-sm absolute bottom-1.5 left-1.5 font-medium shadow-sm">Tanpa alt</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        <aside ref={detail} className="bg-base-200/50 border-base-300 rounded-box flex flex-col gap-3 border p-4 lg:sticky lg:top-0 lg:self-start">
          {current ? (
            <>
              <div className="bg-base-300 rounded-field overflow-hidden">
                <img src={mediaUrl(current.id)} alt="" className="aspect-[4/3] w-full object-contain" />
              </div>
              <p className="text-base-content/70 text-sm tabular-nums">
                {current.width} × {current.height} px
              </p>
              <Field label="Teks alternatif" hint={`Jelaskan isi gambar untuk pembaca layar dan saat gambar gagal dimuat. ${ALT_EXAMPLE}.`}>
                <textarea
                  className={`textarea w-full ${altValue.trim() === '' ? 'textarea-warning' : ''}`}
                  rows={3}
                  maxLength={200}
                  value={altValue}
                  placeholder={ALT_EXAMPLE}
                  onChange={(e) => {
                    if (!picked) setPicked(current);
                    setAlt(e.target.value);
                  }}
                />
              </Field>
              {altValue.trim() === '' && (
                <p className="text-warning-content bg-warning/20 rounded-field flex items-start gap-2 px-3 py-2 text-sm">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  Sebaiknya diisi. Tanpa teks alternatif, tunanetra tidak tahu isi gambar.
                </p>
              )}
              {saveAlt.error && <ErrorAlert error={saveAlt.error} />}
            </>
          ) : (
            <div className="text-base-content/60 flex flex-col items-center gap-2 py-8 text-center text-sm">
              <ImageOff size={28} aria-hidden="true" />
              Pilih satu gambar untuk melihat detail dan mengisi teks alternatif.
            </div>
          )}
        </aside>
      </div>
    </Modal>
  );
}
