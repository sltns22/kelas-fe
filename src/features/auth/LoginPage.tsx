import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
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
    <main className="bg-base-200 flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className="card bg-base-100 w-full max-w-sm shadow-sm">
        <div className="card-body gap-3">
          <div>
            <h1 className="card-title text-3xl">KELAS</h1>
            <p className="text-base-content/70">Kelola Layanan dan Akademik Sekolah</p>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">ID pengguna</legend>
            <input
              className="input w-full"
              autoComplete="username"
              autoCapitalize="none"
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

          <button className="btn btn-primary" disabled={login.isPending}>
            {login.isPending && <span className="loading loading-spinner" />}
            Masuk
          </button>
        </div>
      </form>
    </main>
  );
}
