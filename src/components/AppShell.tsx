import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Home,
  KeyRound,
  LogOut,
  MailCheck,
  Menu,
  Pencil,
  Settings,
  Users,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { api } from '../api/client';
import { canTeach, isAdmin, isStaff, ROLE_LABEL, type Role } from '../features/auth/roles';
import { useMe } from '../features/auth/useAuth';
import { Modal } from './Modal';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  show: (roles: readonly Role[]) => boolean;
}

/** Urutan menentukan isi bilah bawah di HP (empat pertama), sisanya masuk "Lainnya". */
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Beranda', icon: Home, show: () => true },
  { to: '/anak', label: 'Anak saya', icon: Users, show: (roles) => !isStaff(roles) },
  { to: '/absensi', label: 'Absensi', icon: ClipboardCheck, show: isStaff },
  { to: '/nilai', label: 'Nilai', icon: Pencil, show: canTeach },
  { to: '/tugas', label: 'Tugas', icon: BookOpen, show: isStaff },
  { to: '/izin', label: 'Izin', icon: MailCheck, show: () => true },
  { to: '/jadwal', label: 'Jadwal', icon: CalendarDays, show: () => true },
  { to: '/rapor', label: 'Rapor', icon: FileText, show: isStaff },
  { to: '/pengumuman', label: 'Pengumuman', icon: Bell, show: () => true },
  { to: '/kelola', label: 'Kelola', icon: Settings, show: isAdmin },
];

const DOCK_SLOTS = 5;

export function AppShell() {
  const me = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [moreOpen, setMoreOpen] = useState(false);
  const items = NAV_ITEMS.filter((item) => item.show(me.roles));
  const needsMore = items.length > DOCK_SLOTS;
  const dockItems = needsMore ? items.slice(0, DOCK_SLOTS - 1) : items;

  const logout = useMutation({
    mutationFn: () => api.POST('/api/auth/logout'),
    onSettled: () => {
      queryClient.clear();
      void navigate('/masuk', { replace: true });
    },
  });

  return (
    <div className="min-h-dvh">
      <a href="#isi" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:btn focus:btn-primary">
        Lompat ke isi
      </a>
      <header className="navbar bg-base-100 sticky top-0 z-10 shadow-sm print:hidden">
        <div className="flex flex-1 items-center gap-2">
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
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box z-20 w-60 p-2 shadow">
              <li className="menu-title">{me.roles.map((r) => ROLE_LABEL[r]).join(', ')}</li>
              <li>
                <Link to="/ganti-sandi">
                  <KeyRound size={16} /> Ganti kata sandi
                </Link>
              </li>
              <li>
                <button onClick={() => logout.mutate()}>
                  <LogOut size={16} /> Keluar
                </button>
              </li>
            </ul>
          </div>
        </div>
      </header>

      <main id="isi" className="mx-auto max-w-5xl p-4 pb-24 lg:pb-8 print:max-w-none print:p-0">
        <Outlet />
      </main>

      <nav className="dock lg:hidden print:hidden" aria-label="Menu utama">
        {dockItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'dock-active' : '')}>
            <Icon size={20} />
            <span className="dock-label">{label}</span>
          </NavLink>
        ))}
        {needsMore && (
          <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
            <Menu size={20} />
            <span className="dock-label">Lainnya</span>
          </button>
        )}
      </nav>

      <Modal open={moreOpen} title="Semua menu" onClose={() => setMoreOpen(false)}>
        <ul className="menu w-full">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} end={to === '/'} onClick={() => setMoreOpen(false)}>
                <Icon size={18} /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
