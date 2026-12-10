import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Eye, EyeOff, LockKeyhole, MessageCircle, PenLine, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert } from '../../components/feedback';
import { Field } from '../../components/ui';
import { ME_KEY, useMeQuery } from './useAuth';

const POINTS = [
  { icon: ClipboardCheck, title: 'Absensi dalam hitungan menit', text: 'Satu ketukan per siswa, rekap kelas langsung terlihat.' },
  { icon: PenLine, title: 'Nilai dan rapor terhitung otomatis', text: 'Nilai akhir dan rapor siap cetak tanpa rumus manual.' },
  { icon: MessageCircle, title: 'Orang tua ikut memantau', text: 'Tugas, kehadiran, dan pengumuman sampai ke rumah.' },
  { icon: ShieldCheck, title: 'Data sekolah terjaga', text: 'Setiap akses diperiksa sesuai peran pengguna.' },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMeQuery();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="bg-base-200 grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:bg-base-100">
      {/* Panel merek: hanya di layar lebar. */}
      <aside className="bg-primary text-primary-content relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div aria-hidden="true" className="bg-primary-content/5 absolute -top-32 -right-32 size-[28rem] rounded-full" />
        <div aria-hidden="true" className="bg-primary-content/5 absolute -bottom-40 -left-24 size-[32rem] rounded-full" />
        <div className="relative flex items-center gap-3">
          <img src="/icon-192.png" alt="" width={48} height={48} className="ring-primary-content/20 size-12 rounded-xl ring-2" />
          <div className="leading-tight">
            <p className="text-xl font-bold tracking-tight">KELAS</p>
            <p className="text-primary-content/80 text-sm">Kelola Layanan dan Akademik Sekolah</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <p className="text-4xl leading-tight font-semibold tracking-tight text-balance">Satu tempat untuk urusan kelas sehari-hari.</p>
          <p className="text-primary-content/80 mt-4 text-lg">Guru, kepala sekolah, dan orang tua bekerja dari data yang sama.</p>
          <ul className="mt-10 grid gap-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="bg-primary-content/10 rounded-field flex size-11 shrink-0 items-center justify-center">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-primary-content/80">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-primary-content/70 relative text-sm">Dibuat untuk sekolah dasar di desa: ringan di HP dan jaringan lambat.</p>
      </aside>

      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/icon-192.png" alt="" width={48} height={48} className="size-12 rounded-xl shadow-sm" />
            <div className="leading-tight">
              <p className="text-xl font-bold tracking-tight">KELAS</p>
              <p className="text-base-content/70 text-sm">Kelola Layanan dan Akademik Sekolah</p>
            </div>
          </div>

          <form onSubmit={submit} className="card bg-base-100 border-base-300 border shadow-sm lg:border-0 lg:shadow-none">
            <div className="flex flex-col gap-5 p-6 sm:p-8 lg:p-0">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Masuk ke akun Anda</h1>
                <p className="text-base-content/70 mt-1">Gunakan ID dan kata sandi dari admin sekolah.</p>
              </div>

              <Field label="ID pengguna">
                <span className="input w-full">
                  <UserRound size={18} className="text-base-content/50" aria-hidden="true" />
                  <input
                    className="grow"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="contoh: guru1"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    required
                  />
                </span>
              </Field>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="sandi" className="text-base-content/80 text-sm font-medium">
                  Kata sandi
                </label>
                <span className="input w-full">
                  <LockKeyhole size={18} className="text-base-content/50" aria-hidden="true" />
                  <input
                    id="sandi"
                    className="grow"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-square -mr-2"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </span>
              </div>

              {login.error && <ErrorAlert error={login.error} />}

              <button className="btn btn-primary btn-block" disabled={login.isPending}>
                {login.isPending && <span className="loading loading-spinner loading-sm" />}
                Masuk
              </button>
              <p className="text-base-content/70 text-center text-sm">Lupa kata sandi? Hubungi admin sekolah untuk mengatur ulang.</p>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
