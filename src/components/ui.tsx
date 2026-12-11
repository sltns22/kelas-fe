import { CircleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router';
import { avatarTone, initials, scoreBand, type Tone } from '../lib/tone';

/** Warna lembut untuk kotak ikon dan lencana. Ditulis lengkap agar terbaca oleh Tailwind. */
const TONE_SOFT: Record<Tone, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/12 text-success',
  info: 'bg-info/12 text-info',
  warning: 'bg-warning/25 text-warning-content',
  error: 'bg-error/10 text-error',
  neutral: 'bg-base-200 text-base-content/70',
};

const BADGE_TONE: Record<Tone, string> = {
  primary: 'badge-primary',
  success: 'badge-success',
  info: 'badge-info',
  warning: 'badge-warning',
  error: 'badge-error',
  neutral: '',
};

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  /** Pengganti ikon, misalnya avatar siswa. */
  leading?: ReactNode;
  actions?: ReactNode;
}

/** Judul halaman, keterangan, dan tombol aksi. Juga mengatur judul tab browser. */
export function PageHeader({ title, description, icon: Icon, leading, actions }: PageHeaderProps) {
  useEffect(() => {
    document.title = `${title} · KELAS`;
  }, [title]);

  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between lg:mb-8 print:hidden">
      <div className="flex min-w-0 items-center gap-4">
        {leading ??
          (Icon && (
            <span className="bg-primary/10 text-primary rounded-box hidden size-12 shrink-0 items-center justify-center sm:flex">
              <Icon size={24} aria-hidden="true" />
            </span>
          ))}
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
          {description && <p className="text-base-content/70 mt-1 text-base">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

interface SectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  /** false untuk isi yang mengatur jaraknya sendiri, misalnya tabel atau daftar. */
  padded?: boolean;
  className?: string;
  as?: 'section' | 'form' | 'article' | 'div';
  onSubmit?: ComponentProps<'form'>['onSubmit'];
}

/** Kartu bagian: permukaan putih dengan garis halus dan bayangan lembut di atas kanvas abu. */
export function SectionCard({ title, description, icon: Icon, actions, children, padded = true, className = '', as = 'section', onSubmit }: SectionCardProps) {
  const classes = `card bg-base-100 border-base-300 border shadow-sm ${className}`;
  const inner = (
    <>
      {title && (
        <div className="border-base-200 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <span className="bg-base-200 text-base-content/70 rounded-field hidden size-9 shrink-0 items-center justify-center sm:flex">
                <Icon size={18} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-lg leading-snug font-semibold">{title}</h2>
              {description && <p className="text-base-content/70 text-sm">{description}</p>}
            </div>
          </div>
          {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'p-5' : 'pb-2'}>{children}</div>
    </>
  );
  if (as === 'form') {
    return (
      <form className={classes} onSubmit={onSubmit}>
        {inner}
      </form>
    );
  }
  const Tag = as;
  return <Tag className={classes}>{inner}</Tag>;
}

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  hint?: ReactNode;
  to?: string;
}

/** Angka ringkasan dengan ikon. Bisa menjadi tautan ke halaman terkait. */
export function StatCard({ label, value, icon: Icon, tone = 'primary', hint, to }: StatCardProps) {
  const body = (
    <div className="stat gap-y-1 px-3 py-4 sm:px-5">
      {/* Di HP ikon disembunyikan agar dua kartu muat sebaris. */}
      <div className="stat-figure hidden sm:block">
        <span className={`rounded-field flex size-11 items-center justify-center ${TONE_SOFT[tone]}`}>
          <Icon size={22} aria-hidden="true" />
        </span>
      </div>
      <div className="stat-title text-base-content/70 text-sm font-medium whitespace-normal">{label}</div>
      <div className="stat-value text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</div>
      {hint && <div className="stat-desc text-base-content/70 text-sm whitespace-normal">{hint}</div>}
    </div>
  );
  const shell = 'card bg-base-100 border-base-300 border shadow-sm';
  if (!to) return <div className={shell}>{body}</div>;
  return (
    <Link to={to} className={`${shell} hover:border-primary/40 transition-colors duration-150 hover:shadow-md`}>
      {body}
    </Link>
  );
}

const AVATAR_SIZE = {
  sm: 'w-8 text-xs',
  md: 'w-10 text-sm',
  lg: 'w-14 text-lg',
  xl: 'w-16 text-xl',
} as const;

/** Avatar inisial. Warnanya tetap untuk nama yang sama. Hiasan saja; nama selalu tertulis di sebelahnya. */
export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof AVATAR_SIZE }) {
  return (
    <div className="avatar avatar-placeholder shrink-0" aria-hidden="true">
      <div className={`rounded-full font-semibold ${AVATAR_SIZE[size]} ${avatarTone(name)}`}>
        <span>{initials(name)}</span>
      </div>
    </div>
  );
}

/** Nama orang dengan avatar dan keterangan kecil di bawahnya. */
export function PersonCell({ name, detail, size = 'md' }: { name: string; detail?: ReactNode; size?: keyof typeof AVATAR_SIZE }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size={size} />
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        {detail && <p className="text-base-content/70 truncate text-sm">{detail}</p>}
      </div>
    </div>
  );
}

/** Lencana status dengan satu gaya untuk seluruh aplikasi. */
export function StatusBadge({ tone = 'neutral', icon: Icon, children, className = '' }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={`badge badge-soft ${BADGE_TONE[tone]} gap-1.5 font-medium whitespace-nowrap ${className}`}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Nilai dengan warna capaian. Angka berdiri sendiri di elemennya agar mudah dibaca alat bantu. */
export function ScoreBadge({ score }: { score: number }) {
  const band = scoreBand(score);
  return (
    <span className={`badge badge-soft ${BADGE_TONE[band.tone]} badge-lg min-w-14 justify-center font-semibold tabular-nums`} title={band.label}>
      {score}
    </span>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}

/** Keadaan kosong: ikon, kalimat yang jelas, dan langkah berikutnya. */
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="bg-base-200 text-base-content/60 flex size-14 items-center justify-center rounded-full">
        <Icon size={26} aria-hidden="true" />
      </span>
      <div>
        <p className="text-lg font-semibold">{title}</p>
        {description && <p className="text-base-content/70 mx-auto mt-1 max-w-md">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Label yang terlihat di atas isian. `error` menggantikan petunjuk dan berwarna merah. */
export function Field({ label, hint, error, children, className = '' }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-base-content/80 text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <span className="text-error flex items-start gap-1.5 text-sm font-medium">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {error}
        </span>
      ) : (
        hint && <span className="text-base-content/70 text-sm">{hint}</span>
      )}
    </label>
  );
}

/** Bilah penyaring di atas daftar: kelas, tanggal, mata pelajaran. */
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="card bg-base-100 border-base-300 mb-6 border shadow-sm print:hidden">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-end">{children}</div>
    </div>
  );
}

/**
 * Tabel data: teks 16 px, garis halus, kepala tabel lekat di bawah bilah atas saat halaman digulir (desktop).
 * Di HP tabel bisa digeser ke samping; dengan pinCols, sel <th> di tiap baris (misalnya nama) tetap terlihat.
 */
export function DataTable({ children, zebra = true, pinCols = false, label }: { children: ReactNode; zebra?: boolean; pinCols?: boolean; label?: string }) {
  return (
    <div className="overflow-x-auto lg:overflow-x-visible">
      <table aria-label={label} className={`table-pin-rows table text-base lg:[&_thead]:top-16 ${zebra ? 'table-zebra' : ''} ${pinCols ? 'table-pin-cols' : ''}`}>
        {children}
      </table>
    </div>
  );
}

/**
 * Bilah simpan. Selama ada yang perlu disimpan (`floating`), bilah menempel di bawah layar,
 * di atas bilah menu HP. Bila tidak, bilah diam di akhir isi agar tidak menutupi data.
 */
export function SaveBar({ status, floating, children }: { status: ReactNode; floating: boolean; children: ReactNode }) {
  return (
    <div className={`z-10 mt-6 print:hidden ${floating ? 'sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6' : ''}`}>
      <div className={`bg-base-100 rounded-box flex items-center gap-3 border p-2.5 pl-4 sm:p-3 sm:pl-5 ${floating ? 'border-primary/30 shadow-lg' : 'border-base-300 shadow-sm'}`}>
        <p className="min-w-0 flex-1 text-sm leading-snug sm:text-base" aria-live="polite">
          {status}
        </p>
        <div className="flex shrink-0 gap-2">{children}</div>
      </div>
    </div>
  );
}
