import { useEffect, useState } from 'react';
import { api } from '../../api/client';

type Status = 'memeriksa' | 'tersambung' | 'terputus';

const BADGE_CLASS: Record<Status, string> = {
  memeriksa: 'badge-ghost',
  tersambung: 'badge-success',
  terputus: 'badge-error',
};

export function ServerStatus() {
  const [status, setStatus] = useState<Status>('memeriksa');

  useEffect(() => {
    const controller = new AbortController();
    api
      .GET('/api/health', { signal: controller.signal })
      .then(({ response }) => setStatus(response.ok ? 'tersambung' : 'terputus'))
      .catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) setStatus('terputus');
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="flex items-center justify-between">
      <span>Server</span>
      <span className={`badge ${BADGE_CLASS[status]}`}>{status}</span>
    </div>
  );
}
