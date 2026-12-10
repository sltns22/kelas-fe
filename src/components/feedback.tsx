import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '../api/http';

export function Loading() {
  return (
    <div className="flex justify-center p-8" role="status" aria-label="Memuat">
      <span className="loading loading-spinner loading-lg" />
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
