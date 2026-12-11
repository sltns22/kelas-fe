import { ArrowRight, CircleCheck, CircleDashed, DoorOpen, Image as ImageIcon, Images, ListChecks, Newspaper, PenSquare, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorAlert } from '../../components/feedback';
import { SectionCard, StatCard, StatusBadge } from '../../components/ui';
import { formatInstantDate } from '../../lib/format';
import { POST_KIND_LABEL, POST_STATE_LABEL, POST_STATE_TONE as STATE_TONE, postState, useSiteAlbums, useSiteMedia, useSitePages, useSitePosts, useSiteSettings, useSiteStaff } from './queries';

interface Check {
  label: string;
  hint: string;
  done: boolean;
  to: string;
}

export function OverviewPage() {
  const settings = useSiteSettings();
  const pages = useSitePages();
  const posts = useSitePosts();
  const albums = useSiteAlbums();
  const staff = useSiteStaff();
  const media = useSiteMedia();

  const error = settings.error ?? pages.error ?? posts.error ?? albums.error ?? staff.error ?? media.error;
  const ready = settings.data && pages.data && posts.data && albums.data && staff.data && media.data;

  if (error) return <ErrorAlert error={error} />;
  if (!ready) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Memuat">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton rounded-box h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="skeleton rounded-box h-80" />
          <div className="skeleton rounded-box h-80" />
        </div>
      </div>
    );
  }

  const s = settings.data;
  const states = posts.data.map((p) => postState(p));
  const published = states.filter((x) => x === 'published').length;
  const drafts = states.filter((x) => x === 'draft').length;
  const scheduled = states.filter((x) => x === 'scheduled').length;
  const publishedAlbums = albums.data.filter((a) => a.status === 'published');
  const photoCount = albums.data.reduce((sum, a) => sum + a.photoCount, 0);
  const page = (slug: string) => pages.data.find((p) => p.slug === slug);
  const filled = (slug: string) => (page(slug)?.body.trim().length ?? 0) > 20;

  const checks: Check[] = [
    { label: 'Judul dan gambar beranda', hint: 'Kesan pertama pengunjung website.', done: s.heroTitle.trim() !== '' && s.heroMediaId !== null, to: '/situs/beranda' },
    { label: 'Kontak sekolah', hint: 'Alamat dan minimal satu nomor atau email.', done: s.address.trim() !== '' && (s.phone.trim() !== '' || s.whatsapp.trim() !== '' || s.email.trim() !== ''), to: '/situs/beranda' },
    { label: 'Profil sekolah', hint: 'Sejarah singkat, fasilitas, dan suasana sekolah.', done: filled('profil'), to: '/situs/halaman?h=profil' },
    { label: 'Visi dan misi', hint: 'Arah dan tujuan sekolah.', done: filled('visi-misi'), to: '/situs/halaman?h=visi-misi' },
    { label: 'Berita terbit', hint: 'Minimal satu kabar terbaru.', done: published > 0, to: '/situs/berita' },
    { label: 'Album kegiatan berfoto', hint: 'Kenangan kegiatan siswa untuk orang tua.', done: publishedAlbums.some((a) => a.photoCount > 0), to: '/situs/kegiatan' },
    { label: 'Guru dan tenaga kependidikan', hint: 'Kenalkan para pendidik.', done: staff.data.some((p) => p.isVisible), to: '/situs/guru' },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const noAlt = media.data.filter((m) => !m.alt).length;
  const recent = posts.data.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Berita terbit" value={published} icon={Newspaper} tone="primary" to="/situs/berita" hint={`${drafts} draf${scheduled > 0 ? `, ${scheduled} terjadwal` : ''}`} />
        <StatCard label="Album kegiatan" value={albums.data.length} icon={Images} tone="info" to="/situs/kegiatan" hint={`${publishedAlbums.length} terbit, ${photoCount} foto`} />
        <StatCard label="Gambar" value={media.data.length >= 100 ? '100+' : media.data.length} icon={ImageIcon} tone="neutral" hint={noAlt === 0 ? 'Semua punya teks alt' : `${noAlt} tanpa teks alt`} />
        <StatCard label="PPDB" value={s.ppdbOpen ? 'Dibuka' : 'Ditutup'} icon={DoorOpen} tone={s.ppdbOpen ? 'success' : 'warning'} to="/situs/beranda" hint={s.ppdbOpen ? 'Tombol daftar tampil' : 'Info tetap bisa dibaca'} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <SectionCard title="Lengkapi website" description={`${doneCount} dari ${checks.length} bagian sudah terisi`} icon={ListChecks} padded={false}>
          <div className="px-5 pt-4 pb-2">
            <progress className="progress progress-success h-2 w-full" value={doneCount} max={checks.length} aria-label={`${doneCount} dari ${checks.length} selesai`} />
          </div>
          <ul className="divide-base-200 divide-y">
            {checks.map((c) => (
              <li key={c.label}>
                <Link to={c.to} className="hover:bg-base-200/60 flex items-center gap-3 px-5 py-3 transition-colors duration-150">
                  {c.done ? (
                    <CircleCheck size={22} className="text-success shrink-0" aria-label="Selesai" />
                  ) : (
                    <CircleDashed size={22} className="text-base-content/40 shrink-0" aria-label="Belum" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block font-medium ${c.done ? 'text-base-content/70' : ''}`}>{c.label}</span>
                    {!c.done && <span className="text-base-content/70 block text-sm">{c.hint}</span>}
                  </span>
                  {!c.done && (
                    <span className="text-primary flex shrink-0 items-center gap-1 text-sm font-medium">
                      Isi <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Berita terbaru"
          icon={Newspaper}
          padded={false}
          actions={
            <Link to="/situs/berita/baru" className="btn btn-primary lg:btn-sm">
              <Plus size={16} aria-hidden="true" /> Tulis berita
            </Link>
          }
        >
          {recent.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <PenSquare size={26} className="text-base-content/50" aria-hidden="true" />
              <p className="font-semibold">Belum ada berita</p>
              <p className="text-base-content/70 max-w-xs text-sm">Tulis kabar pertama, misalnya kegiatan upacara atau jadwal libur.</p>
            </div>
          ) : (
            <ul className="divide-base-200 divide-y">
              {recent.map((p) => {
                const state = postState(p);
                return (
                  <li key={p.id}>
                    <Link to={`/situs/berita/${p.id}`} className="hover:bg-base-200/60 flex items-center gap-3 px-5 py-3 transition-colors duration-150">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.title}</span>
                        <span className="text-base-content/70 block text-sm">
                          {POST_KIND_LABEL[p.kind]} · {p.publishedAt ? formatInstantDate(p.publishedAt) : `diubah ${formatInstantDate(p.updatedAt)}`}
                        </span>
                      </span>
                      <StatusBadge tone={STATE_TONE[state]}>{POST_STATE_LABEL[state]}</StatusBadge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-base-200 border-t px-5 py-3">
            <Link to="/situs/berita" className="link link-hover text-primary text-sm font-medium">
              Semua berita
            </Link>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
