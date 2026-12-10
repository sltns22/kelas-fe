import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, PageHeader } from '../../components/feedback';
import { ME_KEY, useMe } from './useAuth';

const MIN_LENGTH = 10;

export function ChangePasswordPage() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/auth/change-password', { body: { currentPassword: current, newPassword: next } })),
    onSuccess: (data) => {
      queryClient.setQueryData(ME_KEY, data);
      void navigate('/', { replace: true });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (next.length < MIN_LENGTH) return setLocalError(`Kata sandi baru minimal ${MIN_LENGTH} karakter.`);
    if (next !== confirm) return setLocalError('Konfirmasi kata sandi tidak sama.');
    setLocalError(null);
    change.mutate();
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <PageHeader title="Ganti kata sandi" />
      {me.mustChangePassword && (
        <div role="alert" className="alert alert-info alert-soft mb-4">
          <span>Akun Anda baru dibuat atau diatur ulang. Buat kata sandi baru sebelum melanjutkan.</span>
        </div>
      )}
      <form onSubmit={submit} className="card bg-base-100 shadow-sm">
        <div className="card-body gap-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Kata sandi saat ini</legend>
            <input className="input w-full" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </fieldset>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Kata sandi baru</legend>
            <input className="input w-full" type="password" autoComplete="new-password" minLength={MIN_LENGTH} value={next} onChange={(e) => setNext(e.target.value)} required />
            <p className="label">Minimal {MIN_LENGTH} karakter. Jangan memakai ID pengguna.</p>
          </fieldset>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Ulangi kata sandi baru</legend>
            <input className="input w-full" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </fieldset>
          {localError && (
            <div role="alert" className="alert alert-error alert-soft">
              <span>{localError}</span>
            </div>
          )}
          {change.error && <ErrorAlert error={change.error} />}
          <button className="btn btn-primary" disabled={change.isPending}>
            {change.isPending && <span className="loading loading-spinner" />}
            Simpan kata sandi
          </button>
          {!me.mustChangePassword && (
            <button type="button" className="btn btn-ghost" onClick={() => void navigate(-1)}>
              Batal
            </button>
          )}
          <p className="text-base-content/60 text-xs">Setelah diganti, perangkat lain yang sedang masuk akan keluar otomatis.</p>
        </div>
      </form>
    </main>
  );
}
