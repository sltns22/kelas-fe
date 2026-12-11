import { Eye, Heading2, List, PenLine, Pilcrow, type LucideIcon } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { formatLines, type LineFormat } from '../../lib/richtext';
import { RichText } from './RichText';

const TOOLS: { format: LineFormat; label: string; icon: LucideIcon }[] = [
  { format: 'heading', label: 'Judul bagian', icon: Heading2 },
  { format: 'list', label: 'Daftar', icon: List },
  { format: 'paragraph', label: 'Paragraf', icon: Pilcrow },
];

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
  /** Tinggi kotak tulis dalam baris. */
  rows?: number;
  hint?: string;
}

/**
 * Penyunting teks sederhana: bilah alat, kotak tulis, dan pratinjau langsung.
 * Desktop: tulis dan pratinjau berdampingan. HP: berpindah lewat dua tombol di atasnya.
 */
export function RichTextEditor({ label, value, onChange, maxLength, placeholder, rows = 14, hint }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [mode, setMode] = useState<'write' | 'preview'>('write');

  function apply(format: LineFormat) {
    const area = ref.current;
    if (!area) return;
    const edit = formatLines(value, area.selectionStart, area.selectionEnd, format);
    onChange(edit.text);
    // Kembalikan fokus dan pilihan setelah React menulis nilai baru.
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    });
  }

  const near = value.length > maxLength * 0.9;

  // Lebar penyunting (bukan lebar layar) menentukan tata letak: berdampingan bila muat, bila tidak pakai tombol Tulis/Pratinjau.
  return (
    <div className="@container flex flex-col gap-1.5">
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="text-base-content/80 text-sm font-medium">
          {label}
        </label>
        <div className="join @min-[38rem]:hidden" role="group" aria-label="Tampilan penyunting">
          <button type="button" className={`btn join-item btn-sm h-10 gap-1.5 ${mode === 'write' ? 'btn-active' : ''}`} aria-pressed={mode === 'write'} onClick={() => setMode('write')}>
            <PenLine size={16} aria-hidden="true" /> Tulis
          </button>
          <button type="button" className={`btn join-item btn-sm h-10 gap-1.5 ${mode === 'preview' ? 'btn-active' : ''}`} aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>
            <Eye size={16} aria-hidden="true" /> Pratinjau
          </button>
        </div>
      </div>

      <div className="border-base-300 rounded-box bg-base-100 focus-within:border-primary focus-within:ring-primary/20 overflow-hidden border focus-within:ring-2">
        <div className="grid grid-cols-1 @min-[38rem]:grid-cols-2">
          <div className={`flex min-w-0 flex-col ${mode === 'preview' ? 'hidden @min-[38rem]:flex' : ''}`}>
            <div className="border-base-200 bg-base-200/50 flex flex-wrap items-center gap-1 border-b px-2 py-1.5 @min-[38rem]:h-13 @min-[38rem]:flex-nowrap @min-[38rem]:py-0" role="toolbar" aria-label="Format teks" aria-controls={id}>
              {TOOLS.map(({ format, label: toolLabel, icon: Icon }) => (
                <button key={format} type="button" className="btn btn-ghost lg:btn-sm gap-1.5 px-2.5 font-medium" onClick={() => apply(format)}>
                  <Icon size={16} aria-hidden="true" />
                  {toolLabel}
                </button>
              ))}
            </div>
            <textarea
              id={id}
              ref={ref}
              className="textarea textarea-ghost w-full flex-1 resize-y rounded-none px-4 py-3 leading-relaxed focus:outline-none"
              rows={rows}
              maxLength={maxLength}
              placeholder={placeholder}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              aria-describedby={`${id}-help`}
            />
          </div>
          <div className={`border-base-200 bg-base-200/30 min-w-0 @min-[38rem]:border-l ${mode === 'write' ? 'hidden @min-[38rem]:block' : 'min-h-64'}`} aria-label="Pratinjau" role="region">
            <p className="border-base-200 text-base-content/60 hidden h-13 items-center border-b px-4 text-xs font-semibold tracking-wider uppercase @min-[38rem]:flex">Pratinjau</p>
            <div className="max-h-[32rem] overflow-y-auto px-4 py-3 @min-[38rem]:px-5 @min-[38rem]:py-4">
              <RichText text={value} empty="Pratinjau muncul di sini saat Anda mulai menulis." />
            </div>
          </div>
        </div>
      </div>

      <div id={`${id}-help`} className="text-base-content/70 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
        <span>
          {hint ?? (
            <>
              <code className="bg-base-200 rounded px-1">##</code> di awal baris untuk judul bagian, <code className="bg-base-200 rounded px-1">-</code> untuk butir daftar, baris kosong untuk paragraf baru.
            </>
          )}
        </span>
        <span className={`tabular-nums ${near ? 'text-warning-content font-medium' : ''}`}>
          {value.length.toLocaleString('id-ID')} / {maxLength.toLocaleString('id-ID')}
        </span>
      </div>
    </div>
  );
}
