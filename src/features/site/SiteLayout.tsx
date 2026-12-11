import { ExternalLink, FileText, Globe, House, Images, LayoutDashboard, Newspaper, Trophy, UsersRound, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useParams } from 'react-router';
import { PageHeader } from '../../components/ui';
import { SITE_URL } from './queries';

const SECTIONS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/situs', label: 'Ringkasan', icon: LayoutDashboard },
  { to: '/situs/beranda', label: 'Beranda dan kontak', icon: House },
  { to: '/situs/halaman', label: 'Halaman', icon: FileText },
  { to: '/situs/berita', label: 'Berita', icon: Newspaper },
  { to: '/situs/kegiatan', label: 'Kegiatan', icon: Images },
  { to: '/situs/guru', label: 'Guru', icon: UsersRound },
  { to: '/situs/prestasi', label: 'Prestasi', icon: Trophy },
];

export function ViewSiteButton({ path = '', label = 'Lihat website', className = '' }: { path?: string; label?: string; className?: string }) {
  return (
    <a className={`btn ${className}`} href={new URL(path, SITE_URL).toString()} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={18} aria-hidden="true" />
      {label}
      <span className="sr-only">(membuka tab baru)</span>
    </a>
  );
}

/** Kerangka menu Situs web: judul, tombol ke website, dan tab bagian. Halaman ubah (berita/kegiatan) memakai judulnya sendiri. */
export function SiteLayout() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);

  // Di HP tab bisa lebih lebar dari layar: geser agar tab yang aktif selalu terlihat.
  useEffect(() => {
    const box = nav.current;
    const active = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (box && active) box.scrollLeft = active.offsetLeft - box.clientWidth / 2 + active.clientWidth / 2;
  }, [pathname, id]);

  if (id) return <Outlet />;

  return (
    <>
      <PageHeader title="Situs web" description="Atur isi website sekolah yang dilihat orang tua dan masyarakat." icon={Globe} actions={<ViewSiteButton className="bg-base-100 border-base-300 shadow-sm" />} />
      <nav ref={nav} aria-label="Bagian situs web" className="border-base-300 relative -mx-4 mb-6 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0 print:hidden">
        <div className="tabs tabs-border flex-nowrap">
          {SECTIONS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/situs'} className={({ isActive }) => `tab h-12 shrink-0 flex-nowrap gap-2 px-4 text-base whitespace-nowrap ${isActive ? 'tab-active font-semibold' : ''}`}>
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Outlet />
    </>
  );
}
