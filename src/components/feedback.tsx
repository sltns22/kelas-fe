import { Component, useCallback, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { errorMessage } from '../api/http';

export function Loading() {
  return (
    <div className="flex justify-center p-8" role="status" aria-label="Memuat">
      <span className="loading loading-spinner loading-lg" />
    </div>
  );
}

/** Kerangka daftar saat memuat. Lebih tenang dibanding spinner untuk daftar panjang. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="Memuat">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-16 w-full" />
      ))}
    </div>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  return (
    <div role="alert" className="alert alert-error alert-soft">
      <span>{errorMessage(error)}</span>
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-base-content/60 p-6 text-center">{children}</p>;
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · KELAS`;
  }, [title]);
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}

const TOAST_MS = 2500;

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
    <div className="toast toast-center toast-bottom mb-16 lg:mb-0 print:hidden" role="status">
      <div className="alert alert-success">
        <span>{message}</span>
      </div>
    </div>
  ) : null;

  return { show, toast };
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
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-4 text-center">
        <h1 className="text-2xl font-semibold">Terjadi kesalahan</h1>
        <p className="text-base-content/70">Muat ulang halaman. Data yang sudah disimpan tidak hilang.</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          Muat ulang
        </button>
      </main>
    );
  }
}
