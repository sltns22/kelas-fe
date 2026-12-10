import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert } from '../../components/feedback';
import { ME_KEY, useMeQuery } from './useAuth';

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMeQuery();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    document.title = 'Masuk · KELAS';
  }, []);

  const login = useMutation({
    mutationFn: () => unwrap(api.POST('/api/auth/login', { body: { loginId, password } })),
    onSuccess: (data) => {
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, data);
      void navigate('/', { replace: true });
    },
  });

  if (me) return <Navigate to="/" replace />;

  function submit(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  return (
    <main className="bg-base-200 flex min-h-dvh flex-col items-center justify-center gap-6 p-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src="/icon-192.png" alt="" width={72} height={72} className="rounded-2xl shadow-md" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">KELAS</h1>
          <p className="text-base-content/70">Kelola Layanan dan Akademik Sekolah</p>
        </div>
      </div>

      <form onSubmit={submit} className="card bg-base-100 w-full max-w-sm shadow-md">
        <div className="card-body gap-3">
          <h2 className="text-lg font-semibold">Masuk</h2>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">ID pengguna</legend>
            <input
              className="input w-full"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
            />
          </fieldset>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Kata sandi</legend>
            <input
              className="input w-full"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </fieldset>

          {login.error && <ErrorAlert error={login.error} />}

          <button className="btn btn-primary mt-1" disabled={login.isPending}>
            {login.isPending && <span className="loading loading-spinner" />}
            Masuk
          </button>
          <p className="text-base-content/60 text-center text-xs">
            Lupa kata sandi? Hubungi admin sekolah.
          </p>
        </div>
      </form>
    </main>
  );
}
