import { ShieldX } from 'lucide-react';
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
    <div role="alert" className="card bg-base-100 border-base-300 mx-auto mt-8 max-w-lg border shadow-sm">
      <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="bg-error/10 text-error flex size-14 items-center justify-center rounded-full">
          <ShieldX size={28} aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tidak ada akses</h1>
          <p className="text-base-content/70 mt-1">Halaman ini tidak tersedia untuk peran Anda.</p>
        </div>
        <Link className="btn btn-primary" to="/">
          Ke beranda
        </Link>
      </div>
    </div>
  );
}
