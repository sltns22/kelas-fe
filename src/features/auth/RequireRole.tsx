import { Link, Outlet } from 'react-router';
import type { Role } from './roles';
import { useMe } from './useAuth';

interface Props {
  allow: (roles: readonly Role[]) => boolean;
}

/**
 * Menyembunyikan halaman yang tidak sesuai peran. Ini hanya kenyamanan tampilan:
 * server tetap menolak data yang bukan hak pengguna.
 */
export function RequireRole({ allow }: Props) {
  const me = useMe();
  if (allow(me.roles)) return <Outlet />;
  return (
    <div role="alert" className="mx-auto mt-8 flex max-w-md flex-col items-center gap-3 text-center">
      <h1 className="text-2xl font-semibold">Tidak ada akses</h1>
      <p className="text-base-content/70">Halaman ini tidak tersedia untuk peran Anda.</p>
      <Link className="btn btn-primary" to="/">Ke beranda</Link>
    </div>
  );
}
