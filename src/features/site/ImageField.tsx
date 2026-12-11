import { ImagePlus, RefreshCw, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';
import { MediaPicker } from './MediaPicker';
import { mediaUrl, type MediaRef } from './queries';

interface Props {
  label: string;
  value: MediaRef | null;
  onChange: (value: MediaRef | null) => void;
  hint?: string;
  /** Bentuk pratinjau: lebar (sampul, gambar utama) atau persegi (foto guru). */
  shape?: 'wide' | 'square';
}

/** Isian gambar: pratinjau, tombol pilih atau ganti, dan lepas. Membuka MediaPicker. */
export function ImageField({ label, value, onChange, hint, shape = 'wide' }: Props) {
  const [open, setOpen] = useState(false);
  const frame = shape === 'wide' ? 'aspect-video w-full' : 'size-28 shrink-0';

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-base-content/80 text-sm font-medium">{label}</span>
      <div className={`flex gap-4 ${shape === 'wide' ? 'flex-col' : 'items-center'}`}>
        {value ? (
          <div className={`bg-base-200 border-base-300 rounded-box overflow-hidden border ${frame}`}>
            <img src={mediaUrl(value.id)} alt={value.alt} className="size-full object-cover" />
          </div>
        ) : (
          <button
            type="button"
            className={`border-base-300 text-base-content/60 hover:border-primary/50 hover:text-primary rounded-box flex flex-col items-center justify-center gap-1.5 border-2 border-dashed text-sm transition-colors duration-150 ${frame}`}
            onClick={() => setOpen(true)}
          >
            <ImagePlus size={24} aria-hidden="true" />
            <span className="font-medium">Pilih gambar</span>
          </button>
        )}
        <div className="flex min-w-0 flex-col gap-2">
          {value && (
            <p className={`text-sm ${value.alt ? 'text-base-content/70' : 'text-warning-content flex items-start gap-1.5 font-medium'}`}>
              {value.alt ? (
                <>
                  <span className="font-medium">Teks alternatif:</span> {value.alt}
                </>
              ) : (
                <>
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> Belum ada teks alternatif. Klik Ganti untuk mengisinya.
                </>
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {value ? (
              <>
                <button type="button" className="btn lg:btn-sm" onClick={() => setOpen(true)}>
                  <RefreshCw size={16} aria-hidden="true" /> Ganti
                </button>
                <button type="button" className="btn btn-ghost lg:btn-sm text-error" onClick={() => onChange(null)}>
                  <X size={16} aria-hidden="true" /> Lepas
                </button>
              </>
            ) : (
              shape === 'square' && (
                <button type="button" className="btn lg:btn-sm" onClick={() => setOpen(true)}>
                  <ImagePlus size={16} aria-hidden="true" /> Pilih gambar
                </button>
              )
            )}
          </div>
          {hint && <p className="text-base-content/70 text-sm">{hint}</p>}
        </div>
      </div>
      <MediaPicker open={open} onClose={() => setOpen(false)} selectedId={value?.id ?? null} onSelect={onChange} title={`${label}: pilih gambar`} />
    </div>
  );
}
