import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Globe,
  House,
  KeyRound,
  LayoutGrid,
  LogOut,
  MailCheck,
  PenLine,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api } from '../api/client';
import { canManageSite, canTeach, isAdmin, isStaff, ROLE_LABEL, type Role } from '../features/auth/roles';
import { useMeQuery } from '../features/auth/useAuth';
import { Loading } from './feedback';
import { BrandMark } from './BrandMark';
import { Modal } from './Modal';
import { Avatar } from './ui';

type Group = 'Utama' | 'Akademik' | 'Layanan' | 'Kelola';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: Group;
  show: (roles: readonly Role[]) => boolean;
}

/** Urutan menentukan isi bilah bawah di HP (empat pertama), sisanya masuk "Lainnya". */
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Beranda', icon: House, group: 'Utama', show: () => true },
  { to: '/anak', label: 'Anak saya', icon: Users, group: 'Utama', show: (roles) => !isStaff(roles) },
  { to: '/absensi', label: 'Absensi', icon: ClipboardCheck, group: 'Akademik', show: isStaff },
  { to: '/nilai', label: 'Nilai', icon: PenLine, group: 'Akademik', show: canTeach },
  { to: '/tugas', label: 'Tugas', icon: BookOpen, group: 'Akademik', show: isStaff },
  { to: '/izin', label: 'Izin', icon: MailCheck, group: 'Layanan', show: () => true },
  { to: '/jadwal', label: 'Jadwal', icon: CalendarDays, group: 'Akademik', show: () => true },
  { to: '/rapor', label: 'Rapor', icon: FileText, group: 'Akademik', show: isStaff },
  { to: '/pengumuman', label: 'Pengumuman', icon: Bell, group: 'Layanan', show: () => true },
  { to: '/kelola', label: 'Kelola sekolah', icon: Settings, group: 'Kelola', show: isAdmin },
  { to: '/situs', label: 'Situs web', icon: Globe, group: 'Kelola', show: canManageSite },
];

/** Nama halaman turunan untuk remah roti, per menu. */
const SUB_PAGES: Record<string, Record<string, string>> = {
  '/situs': { beranda: 'Beranda dan kontak', halaman: 'Halaman', berita: 'Berita', kegiatan: 'Kegiatan', guru: 'Guru dan tendik', prestasi: 'Prestasi' },
};

const GROUPS: Group[] = ['Utama', 'Akademik', 'Layanan', 'Kelola'];
const DOCK_SLOTS = 5;
const DOCK_LABEL: Record<string, string> = { '/kelola': 'Kelola', '/situs': 'Situs' };

interface Crumb {
  label: string;
  to?: string;
}

/** Remah roti untuk bilah atas: kelompok menu, halaman, dan halaman turunan bila ada. Butir terakhir = halaman ini. */
function useCrumbs(): { group?: string; trail: Crumb[] } {
  const { pathname } = useLocation();
  const [, first = '', second, third] = pathname.split('/');
  if (first === '') return { trail: [{ label: 'Beranda' }] };
  // Orang tua juga membuka rapor anak, tetapi tidak punya halaman daftar rapor.
  if (first === 'rapor' && second) return { group: 'Akademik', trail: [{ label: 'Rapor siswa' }] };
  const item = NAV_ITEMS.find((n) => n.to === `/${first}`);
  if (!item) return { trail: [{ label: 'KELAS' }] };
  // Kelompok yang isinya satu atau dua halaman utama tidak perlu disebut.
  const group = item.group === 'Akademik' || item.group === 'Layanan' ? item.group : undefined;
  if (!second) return { group, trail: [{ label: item.label }] };
  const subLabel = SUB_PAGES[item.to]?.[second];
  if (!subLabel) return { group, trail: [{ label: item.label, to: item.to }, { label: 'Detail' }] };
  const subTo = `${item.to}/${second}`;
  if (!third) return { group, trail: [{ label: item.label, to: item.to }, { label: subLabel }] };
  return { group, trail: [{ label: item.label, to: item.to }, { label: subLabel, to: subTo }, { label: third === 'baru' ? 'Baru' : 'Ubah' }] };
}

function Brand({ schoolName }: { schoolName: string }) {
  return (
    <Link to="/" className="flex min-w-0 items-center gap-3 rounded-field">
      <BrandMark size={40} />
      <span className="min-w-0 leading-tight">
        <span className="block text-lg font-bold tracking-tight">KELAS</span>
        <span className="text-base-content/70 block truncate text-sm">{schoolName}</span>
      </span>
    </Link>
  );
}

/**
 * Saat keluar, data akun dihapus sebelum pindah ke halaman masuk selesai. Di jeda itu cangkang
 * tampil kosong sebentar, bukan memanggil useMe() tanpa data (yang akan melempar galat).
 */
export function AppShell() {
  const { data: me } = useMeQuery();
  if (!me) return <Loading />;
  return <Shell me={me} />;
}

function Shell({ me }: { me: NonNullable<ReturnType<typeof useMeQuery>['data']> }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const crumbs = useCrumbs();
  const [moreOpen, setMoreOpen] = useState(false);
  const items = NAV_ITEMS.filter((item) => item.show(me.roles));
  const needsMore = items.length > DOCK_SLOTS;
  const dockItems = needsMore ? items.slice(0, DOCK_SLOTS - 1) : items;
  const roleText = me.roles.map((r) => ROLE_LABEL[r]).join(', ');

  const logout = useMutation({
    mutationFn: () => api.POST('/api/auth/logout'),
    onSettled: () => {
      queryClient.clear();
      void navigate('/masuk', { replace: true });
    },
  });

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `gap-3 py-2.5 text-base transition-colors duration-150 ${isActive ? 'bg-primary/10 text-primary font-semibold' : 'text-base-content/80 hover:text-base-content'}`;

  return (
    <div className="drawer lg:drawer-open">
      <input id="menu-samping" type="checkbox" className="drawer-toggle" aria-hidden="true" tabIndex={-1} />
      <div className="drawer-content bg-base-200 flex min-h-dvh flex-col print:bg-white">
        <a href="#isi" className="focus:btn focus:btn-primary sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">
          Lompat ke isi
        </a>
        <header className="bg-base-100/90 border-base-300 sticky top-0 z-20 border-b backdrop-blur print:hidden">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-10">
            <div className="min-w-0 flex-1 lg:hidden">
              <Brand schoolName={me.schoolName} />
            </div>
            <nav aria-label="Remah roti" className="breadcrumbs hidden min-w-0 flex-1 py-0 text-sm lg:block">
              <ul>
                {crumbs.group && <li className="text-base-content/60">{crumbs.group}</li>}
                {crumbs.trail.map((crumb, i) =>
                  crumb.to && i < crumbs.trail.length - 1 ? (
                    <li key={crumb.label}>
                      <Link to={crumb.to} className="text-base-content/70">
                        {crumb.label}
                      </Link>
                    </li>
                  ) : (
                    <li key={crumb.label} className="font-medium" aria-current="page">
                      {crumb.label}
                    </li>
                  ),
                )}
              </ul>
            </nav>
            <span className="badge badge-ghost hidden font-medium md:inline-flex">Periode {me.term}</span>
            <div className="dropdown dropdown-end">
              <button className="btn btn-ghost h-11 gap-2 px-1.5 sm:px-2" aria-label="Menu akun">
                <Avatar name={me.fullName} size="sm" />
                <span className="hidden max-w-44 truncate text-left leading-tight sm:block">
                  <span className="block text-sm font-semibold">{me.fullName}</span>
                  <span className="text-base-content/70 block truncate text-xs font-normal">{roleText}</span>
                </span>
                <ChevronDown size={16} className="text-base-content/60 hidden sm:block" aria-hidden="true" />
              </button>
              <ul tabIndex={0} className="menu dropdown-content bg-base-100 rounded-box border-base-300 z-30 mt-2 w-64 border p-2 text-base shadow-lg">
                <li className="border-base-200 mb-1 border-b px-3 pt-1 pb-3">
                  <div className="pointer-events-none flex flex-col items-start gap-0 p-0">
                    <span className="font-semibold">{me.fullName}</span>
                    <span className="text-base-content/70 text-sm">{roleText}</span>
                  </div>
                </li>
                <li>
                  <Link to="/ganti-sandi" className="py-2.5">
                    <KeyRound size={18} aria-hidden="true" /> Ganti kata sandi
                  </Link>
                </li>
                <li>
                  <button className="text-error py-2.5" onClick={() => logout.mutate()}>
                    <LogOut size={18} aria-hidden="true" /> Keluar
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </header>

        <main id="isi" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>

      <div className="drawer-side z-30 print:hidden">
        <label htmlFor="menu-samping" aria-label="Tutup menu" className="drawer-overlay" />
        <aside className="bg-base-100 border-base-300 flex min-h-full w-68 flex-col border-r">
          <div className="flex h-16 items-center px-5">
            <Brand schoolName={me.schoolName} />
          </div>
          <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4">
            {GROUPS.map((group) => {
              const groupItems = items.filter((i) => i.group === group);
              if (groupItems.length === 0) return null;
              return (
                <ul key={group} className="menu w-full gap-0.5 p-0 pb-4">
                  <li className="menu-title text-base-content/60 px-3 pt-0 pb-1.5 text-xs font-semibold tracking-wider uppercase">{group}</li>
                  {groupItems.map(({ to, label, icon: Icon }) => (
                    <li key={to}>
                      <NavLink to={to} end={to === '/'} className={navLinkClass}>
                        <Icon size={20} aria-hidden="true" />
                        {label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              );
            })}
          </nav>
          <p className="border-base-200 text-base-content/60 border-t px-6 py-4 text-sm">Lupa kata sandi? Hubungi admin sekolah.</p>
        </aside>
      </div>

      <nav className="dock dock-lg border-base-300 z-20 border-t lg:hidden print:hidden" aria-label="Menu bawah">
        {dockItems.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'dock-active text-primary' : 'text-base-content/70')}>
            <Icon size={22} aria-hidden="true" />
            <span className="dock-label text-xs font-medium">{DOCK_LABEL[to] ?? label}</span>
          </NavLink>
        ))}
        {needsMore && (
          <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog" className="text-base-content/70">
            <LayoutGrid size={22} aria-hidden="true" />
            <span className="dock-label text-xs font-medium">Lainnya</span>
          </button>
        )}
      </nav>

      <Modal open={moreOpen} title="Semua menu" onClose={() => setMoreOpen(false)}>
        <ul className="grid grid-cols-3 gap-2">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `rounded-box flex min-h-20 flex-col items-center justify-center gap-2 p-2 text-center text-sm font-medium transition-colors duration-150 ${isActive ? 'bg-primary/10 text-primary' : 'bg-base-200 hover:bg-base-300'}`
                }
              >
                <Icon size={22} aria-hidden="true" />
                {DOCK_LABEL[to] ?? label}
              </NavLink>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
