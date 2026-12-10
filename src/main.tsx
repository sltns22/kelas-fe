import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { ApiError } from './api/http';
import { ErrorBoundary } from './components/feedback';
import './index.css';
import { router } from './router';

/** Sesi habis di tengah pemakaian: kembali ke halaman masuk. Wajib ganti sandi: ke halaman ganti sandi. */
function handleGlobalError(error: unknown) {
  if (!(error instanceof ApiError)) return;
  const path = window.location.pathname;
  if (error.status === 401 && path !== '/masuk') {
    queryClient.clear();
    void router.navigate('/masuk', { replace: true });
  }
  if (error.code === 'PASSWORD_CHANGE_REQUIRED' && path !== '/ganti-sandi') {
    void queryClient.invalidateQueries({ queryKey: ['me'] });
    void router.navigate('/ganti-sandi', { replace: true });
  }
}

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleGlobalError }),
  mutationCache: new MutationCache({ onError: handleGlobalError }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Galat 4xx tidak akan berubah bila diulang.
      retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
    },
  },
});

const root = document.getElementById('root');
if (!root) throw new Error('Elemen #root tidak ditemukan');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js');
  });
}
