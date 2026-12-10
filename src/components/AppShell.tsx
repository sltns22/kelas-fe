import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, ClipboardCheck, FileText, Home, LogOut, Pencil, Settings, Users } from 'lucide-react';
import type { ComponentType } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { api } from '../api/client';
import { canTeach, isAdmin, isStaff, ROLE_LABEL, type Role } from '../features/auth/roles';
import { useMe } from '../features/auth/useAuth';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  show: (roles: readonly Role[]) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Beranda', icon: Home, show: () => true },
  { to: '/absensi', label: 'Absensi', icon: ClipboardCheck, show: isStaff },
  { to: '/nilai', label: 'Nilai', icon: Pencil, show: canTeach },
  { to: '/rapor', label: 'Rapor', icon: FileText, show: isStaff },
  { to: '/anak', label: 'Anak saya', icon: Users, show: (roles) => !isStaff(roles) },
  { to: '/pengumuman', label: 'Pengumuman', icon: Bell, show: () => true },
  { to: '/kelola', label: 'Kelola', icon: Settings, show: isAdmin },
];

export function AppShell() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const items = NAV_ITEMS.filter((item) => item.show(me.roles));

  const logout = useMutation({
    mutationFn: () => api.POST('/api/auth/logout'),
    onSettled: () => {
      queryClient.clear();
      void navigate('/masuk', { replace: true });
    },
  });

  return (
    <div className="min-h-dvh">
      <header className="navbar bg-base-100 sticky top-0 z-10 shadow-sm print:hidden">
        <div className="flex-1">
          <div className="px-2">
            <p className="text-lg leading-tight font-bold">KELAS</p>
            <p className="text-base-content/60 text-xs">{me.schoolName}</p>
          </div>
          <nav aria-label="Menu utama" className="hidden lg:block">
            <ul className="menu menu-horizontal">
              {items.map(({ to, label }) => (
                <li key={to}>
                  <NavLink to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'menu-active' : '')}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex-none">
          <div className="dropdown dropdown-end">
            <button className="btn btn-ghost" aria-label="Menu akun">
              <span className="max-w-40 truncate">{me.fullName}</span>
            </button>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-20 w-56 p-2 shadow">
              <li className="menu-title">{me.roles.map((r) => ROLE_LABEL[r]).join(', ')}</li>
              <li>
                <button onClick={() => logout.mutate()}>
                  <LogOut size={16} /> Keluar
                </button>
              </li>
            </ul>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-4 pb-24 lg:pb-8 print:max-w-none print:p-0">
        <Outlet />
      </main>

      <nav className="dock lg:hidden print:hidden" aria-label="Menu utama">
        {items.slice(0, 5).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'dock-active' : '')}>
            <Icon size={20} />
            <span className="dock-label">{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
