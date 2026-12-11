import { CircleAlert, CircleCheck, RotateCcw } from 'lucide-react';
import { Component, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { errorMessage } from '../api/http';

export function Loading() {
  return (
    <div className="flex justify-center p-10" role="status" aria-label="Memuat">
      <span className="loading loading-spinner loading-lg text-primary" />
    </div>
  );
}

/** Kerangka baris berisi avatar dan dua baris teks, seperti daftar siswa atau pengajuan. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card bg-base-100 border-base-300 divide-base-200 divide-y border shadow-sm" role="status" aria-label="Memuat">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <div className="skeleton size-10 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3.5 w-1/4" />
          </div>
          <div className="skeleton hidden h-9 w-28 sm:block" />
        </div>
      ))}
    </div>
  );
}

/** Kerangka tabel: kepala dan beberapa baris. */
export function TableSkeleton({ rows = 6, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="card bg-base-100 border-base-300 border p-4 shadow-sm" role="status" aria-label="Memuat">
      <div className="mb-4 flex gap-4">
        {Array.from({ length: cols }, (_, i) => (
          <div key={i} className={`skeleton h-4 ${i === 0 ? 'w-1/3' : 'flex-1'}`} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="border-base-200 flex items-center gap-4 border-t py-3">
          <div className="flex w-1/3 items-center gap-3">
            <div className="skeleton size-8 shrink-0 rounded-full" />
            <div className="skeleton h-4 flex-1" />
          </div>
          {Array.from({ length: cols - 1 }, (_, c) => (
            <div key={c} className="skeleton h-10 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Kerangka kisi kartu, misalnya daftar tugas atau kartu anak. */
export function CardGridSkeleton({ count = 3, className = 'sm:grid-cols-2 lg:grid-cols-3' }: { count?: number; className?: string }) {
  return (
    <div className={`grid gap-4 ${className}`} role="status" aria-label="Memuat">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card bg-base-100 border-base-300 flex flex-col gap-3 border p-5 shadow-sm">
          <div className="skeleton h-5 w-24" />
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-4 w-1/2" />
          <div className="skeleton mt-2 h-2 w-full" />
        </div>
      ))}
    </div>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  return (
    <div role="alert" className="alert alert-error alert-soft">
      <CircleAlert size={20} aria-hidden="true" />
      <span>{errorMessage(error)}</span>
    </div>
  );
}

const TOAST_MS = 2800;

/** Pemberitahuan singkat. Panggil show('Tersimpan') dan tampilkan `toast` di JSX. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), TOAST_MS);
  }, []);

  const toast = message ? (
    <div className="toast toast-center toast-bottom z-50 mb-20 lg:mb-4 print:hidden" role="status">
      <div className="alert bg-neutral text-neutral-content border-0 shadow-lg">
        <CircleCheck size={20} className="text-success" aria-hidden="true" />
        <span className="font-medium">{message}</span>
      </div>
    </div>
  ) : null;

  return { show, toast };
}

/**
 * Pesan yang dibawa lewat navigasi: navigate(to, { state: { toast: 'Tersimpan' } }).
 * Dipakai bila halaman asal ditutup setelah simpan (misalnya pindah dari "baru" ke halaman ubah).
 */
export function useFlashToast(show: (text: string) => void) {
  const location = useLocation();
  const navigate = useNavigate();
  const flash = (location.state as { toast?: unknown } | null)?.toast;
  useEffect(() => {
    if (typeof flash !== 'string') return;
    show(flash);
    // Hapus pesan dari riwayat agar tidak muncul lagi saat halaman dimuat ulang.
    void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [flash, show, navigate, location.pathname, location.search]);
}

interface BoundaryState {
  failed: boolean;
}

/** Menangkap galat tampilan agar pengguna tidak melihat layar putih. */
export class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  override state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Galat tampilan', error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="bg-base-200 flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <span className="bg-error/10 text-error flex size-14 items-center justify-center rounded-full">
          <CircleAlert size={28} aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Terjadi kesalahan</h1>
        <p className="text-base-content/70 max-w-sm">Muat ulang halaman. Data yang sudah disimpan tidak hilang.</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          <RotateCcw size={18} aria-hidden="true" /> Muat ulang
        </button>
      </main>
    );
  }
}
