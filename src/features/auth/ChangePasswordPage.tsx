import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Info, KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert } from '../../components/feedback';
import { Field } from '../../components/ui';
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

  useEffect(() => {
    document.title = 'Ganti kata sandi · KELAS';
  }, []);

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
    <main className="bg-base-200 flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icon-192.png" alt="" width={40} height={40} className="size-10 rounded-xl shadow-sm" />
          <div className="leading-tight">
            <p className="text-lg font-bold tracking-tight">KELAS</p>
            <p className="text-base-content/70 text-sm">{me.schoolName}</p>
          </div>
        </div>

        <form onSubmit={submit} className="card bg-base-100 border-base-300 border shadow-sm">
          <div className="flex flex-col gap-5 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="bg-primary/10 text-primary rounded-box flex size-12 shrink-0 items-center justify-center">
                <KeyRound size={24} aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Ganti kata sandi</h1>
                <p className="text-base-content/70 mt-1">Masuk sebagai {me.fullName}.</p>
              </div>
            </div>

            {me.mustChangePassword && (
              <div role="alert" className="alert alert-info alert-soft">
                <Info size={20} aria-hidden="true" />
                <span>Akun Anda baru dibuat atau diatur ulang. Buat kata sandi baru sebelum melanjutkan.</span>
              </div>
            )}

            <Field label="Kata sandi saat ini">
              <input className="input w-full" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </Field>
            <Field label="Kata sandi baru" hint={`Minimal ${MIN_LENGTH} karakter. Jangan memakai ID pengguna.`}>
              <input className="input w-full" type="password" autoComplete="new-password" minLength={MIN_LENGTH} value={next} onChange={(e) => setNext(e.target.value)} required />
            </Field>
            <Field label="Ulangi kata sandi baru">
              <input className="input w-full" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </Field>

            {localError && (
              <div role="alert" className="alert alert-error alert-soft">
                <span>{localError}</span>
              </div>
            )}
            {change.error && <ErrorAlert error={change.error} />}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {!me.mustChangePassword && (
                <button type="button" className="btn btn-ghost" onClick={() => void navigate(-1)}>
                  <ArrowLeft size={18} aria-hidden="true" /> Kembali
                </button>
              )}
              <button className="btn btn-primary" disabled={change.isPending}>
                {change.isPending && <span className="loading loading-spinner loading-sm" />}
                Simpan kata sandi
              </button>
            </div>
            <p className="text-base-content/70 text-sm">Setelah diganti, perangkat lain yang sedang masuk akan keluar otomatis.</p>
          </div>
        </form>
      </div>
    </main>
  );
}
