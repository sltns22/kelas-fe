import { CalendarClock, ImageOff, Newspaper, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorAlert, ListSkeleton, useFlashToast, useToast } from '../../components/feedback';
import { EmptyState, StatusBadge } from '../../components/ui';
import { formatDateTime, formatInstantDate } from '../../lib/format';
import { mediaUrl, POST_KIND_LABEL, POST_STATE_LABEL, POST_STATE_TONE, postState, useSitePosts, type PostState } from './queries';

type StateFilter = 'all' | PostState;
type KindFilter = 'all' | 'berita' | 'pengumuman';

const STATE_FILTERS: { id: StateFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'published', label: 'Terbit' },
  { id: 'scheduled', label: 'Terjadwal' },
  { id: 'draft', label: 'Draf' },
];

export function PostsPage() {
  const posts = useSitePosts();
  const { show, toast } = useToast();
  useFlashToast(show);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [state, setState] = useState<StateFilter>('all');

  const withState = (posts.data ?? []).map((p) => ({ ...p, state: postState(p) }));
  const byKind = withState.filter((p) => kind === 'all' || p.kind === kind);
  const q = query.trim().toLowerCase();
  const filtered = byKind.filter((p) => (state === 'all' || p.state === state) && (q === '' || p.title.toLowerCase().includes(q)));
  const count = (s: StateFilter) => (s === 'all' ? byKind.length : byKind.filter((p) => p.state === s).length);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="input w-full sm:w-72">
          <Search size={18} className="text-base-content/50" aria-hidden="true" />
          <input type="search" className="grow" placeholder="Cari judul" aria-label="Cari judul berita" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="select w-full sm:w-48" aria-label="Jenis tulisan" value={kind} onChange={(e) => setKind(e.target.value as KindFilter)}>
          <option value="all">Semua jenis</option>
          <option value="berita">Berita</option>
          <option value="pengumuman">Pengumuman</option>
        </select>
        <Link to="/situs/berita/baru" className="btn btn-primary sm:ml-auto">
          <Plus size={18} aria-hidden="true" /> Tulis berita
        </Link>
      </div>

      <div role="group" aria-label="Saring status" className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {STATE_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={state === f.id}
            className={`btn btn-sm h-10 shrink-0 rounded-full px-4 text-sm ${state === f.id ? 'btn-neutral' : 'btn-ghost border-base-300 bg-base-100'}`}
            onClick={() => setState(f.id)}
          >
            {f.label}
            <span className={`tabular-nums ${state === f.id ? 'opacity-80' : 'text-base-content/60'}`}>{posts.data ? count(f.id) : ''}</span>
          </button>
        ))}
      </div>

      {posts.isPending && <ListSkeleton rows={5} />}
      {posts.error && <ErrorAlert error={posts.error} />}
      {posts.data &&
        (posts.data.length === 0 ? (
          <div className="card bg-base-100 border-base-300 border shadow-sm">
            <EmptyState
              icon={Newspaper}
              title="Belum ada berita"
              description="Kabar sekolah membuat orang tua merasa dekat. Mulai dari kegiatan minggu ini."
              action={
                <Link to="/situs/berita/baru" className="btn btn-primary">
                  <Plus size={18} aria-hidden="true" /> Tulis berita pertama
                </Link>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card bg-base-100 border-base-300 border shadow-sm">
            <EmptyState icon={Search} title="Tidak ada yang cocok" description="Ubah kata kunci atau saringan." />
          </div>
        ) : (
          <ul className="card bg-base-100 border-base-300 divide-base-200 divide-y border shadow-sm" aria-label="Daftar berita">
            {filtered.map((p) => (
              <li key={p.id}>
                <Link to={`/situs/berita/${p.id}`} className="hover:bg-base-200/50 flex gap-4 p-4 transition-colors duration-150 first:rounded-t-box last:rounded-b-box sm:items-center sm:px-5">
                  <div className="bg-base-200 rounded-field flex aspect-[4/3] w-20 shrink-0 items-center justify-center overflow-hidden sm:w-28">
                    {p.cover ? <img src={mediaUrl(p.cover.id)} alt="" loading="lazy" className="size-full object-cover" /> : <ImageOff size={22} className="text-base-content/40" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone={POST_STATE_TONE[p.state]}>{POST_STATE_LABEL[p.state]}</StatusBadge>
                      <span className="badge badge-ghost font-medium">{POST_KIND_LABEL[p.kind]}</span>
                    </div>
                    <p className="line-clamp-2 font-semibold leading-snug wrap-anywhere sm:truncate sm:line-clamp-none">{p.title}</p>
                    {p.excerpt && <p className="text-base-content/70 mt-0.5 line-clamp-1 hidden text-sm sm:block">{p.excerpt}</p>}
                    <p className="text-base-content/70 mt-1 flex items-center gap-1.5 text-sm">
                      {p.state === 'scheduled' && <CalendarClock size={14} aria-hidden="true" />}
                      {p.state === 'draft' ? `Diubah ${formatInstantDate(p.updatedAt)}` : p.state === 'scheduled' ? `Tayang ${formatDateTime(p.publishedAt ?? '')}` : `Terbit ${formatInstantDate(p.publishedAt ?? p.updatedAt)}`}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      {toast}
    </>
  );
}
