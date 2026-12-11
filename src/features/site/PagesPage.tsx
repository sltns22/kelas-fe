import { useMutation } from '@tanstack/react-query';
import { CircleCheck, CircleDashed, FileText } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useToast } from '../../components/feedback';
import { useUnsavedGuard } from '../../components/UnsavedGuard';
import { Field, SaveBar, SectionCard } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { siteKeys, useRefreshSite, useSitePages, type PageSlug, type SitePage } from './queries';
import { RichTextEditor } from './RichTextEditor';
import { ViewSiteButton } from './SiteLayout';

const PAGE_INFO: Record<PageSlug, { label: string; description: string; placeholder: string }> = {
  profil: {
    label: 'Profil sekolah',
    description: 'Sejarah singkat, fasilitas, dan suasana sekolah.',
    placeholder: '## Sejarah singkat\nSekolah kami berdiri sejak tahun ...\n\n## Fasilitas\n- Perpustakaan\n- Kebun sekolah',
  },
  'visi-misi': {
    label: 'Visi dan misi',
    description: 'Arah dan tujuan sekolah.',
    placeholder: '## Visi\nTerwujudnya peserta didik yang ...\n\n## Misi\n- Menumbuhkan ...\n- Membiasakan ...',
  },
  ppdb: {
    label: 'Info PPDB',
    description: 'Syarat, jadwal, dan cara mendaftar murid baru.',
    placeholder: '## Syarat\n- Usia minimal 6 tahun pada 1 Juli\n- Fotokopi akta kelahiran dan KK\n\n## Jadwal\nPendaftaran dibuka ...',
  },
};
const SLUGS = Object.keys(PAGE_INFO) as PageSlug[];
const PUBLIC_PATH: Record<PageSlug, string> = { profil: 'profil', 'visi-misi': 'visi-misi', ppdb: 'ppdb' };

export function PagesPage() {
  const pages = useSitePages();
  const [params] = useSearchParams();
  const raw = params.get('h');
  const slug: PageSlug = SLUGS.includes(raw as PageSlug) ? (raw as PageSlug) : 'profil';

  if (pages.error) return <ErrorAlert error={pages.error} />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      <nav aria-label="Pilih halaman" className="lg:sticky lg:top-24">
        <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
          {SLUGS.map((s) => {
            const page = pages.data?.find((p) => p.slug === s);
            const filled = (page?.body.trim().length ?? 0) > 0;
            const active = s === slug;
            return (
              <li key={s} className="shrink-0">
                <Link
                  to={`?h=${s}`}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-field flex min-h-11 items-center gap-3 border px-3 py-2 transition-colors duration-150 lg:border-transparent ${active ? 'bg-primary/10 border-primary/30 text-primary font-semibold' : 'bg-base-100 border-base-300 hover:bg-base-200 lg:bg-transparent'}`}
                >
                  {filled ? <CircleCheck size={18} className="text-success shrink-0" aria-label="Terisi" /> : <CircleDashed size={18} className="text-base-content/40 shrink-0" aria-label="Masih kosong" />}
                  <span className="whitespace-nowrap">{PAGE_INFO[s].label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {pages.isPending ? (
        <div className="skeleton rounded-box h-[34rem]" role="status" aria-label="Memuat" />
      ) : (
        <PageEditor key={slug} slug={slug} page={pages.data.find((p) => p.slug === slug)} />
      )}
    </div>
  );
}

function PageEditor({ slug, page }: { slug: PageSlug; page: SitePage | undefined }) {
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  const info = PAGE_INFO[slug];
  const initial = { title: page?.title || info.label, body: page?.body ?? '' };
  const [saved, setSaved] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const dirty = title !== saved.title || body !== saved.body;
  const guard = useUnsavedGuard(dirty);
  const titleError = title.trim() === '' ? 'Judul halaman wajib diisi.' : null;

  const save = useMutation({
    mutationFn: () => unwrap(api.PUT('/api/admin/site/pages/{slug}', { params: { path: { slug } }, body: { title: title.trim(), body } })),
    onSuccess: () => {
      setSaved({ title: title.trim(), body });
      setTitle(title.trim());
      show(`${info.label} tersimpan`);
      void refresh(siteKeys.pages);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!titleError) save.mutate();
  }

  return (
    <form onSubmit={submit} noValidate className="min-w-0">
      <SectionCard
        title={info.label}
        description={page?.updatedAt ? `${info.description} Terakhir diubah ${formatDateTime(page.updatedAt)}.` : info.description}
        icon={FileText}
        actions={<ViewSiteButton path={PUBLIC_PATH[slug]} label="Lihat" className="btn-ghost lg:btn-sm" />}
      >
        <div className="flex flex-col gap-5">
          <Field label="Judul halaman" error={titleError}>
            <input className={`input w-full ${titleError ? 'input-error' : ''}`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(titleError)} />
          </Field>
          <RichTextEditor label="Isi halaman" value={body} onChange={setBody} maxLength={20_000} placeholder={info.placeholder} rows={16} />
        </div>
      </SectionCard>

      {save.error && (
        <div className="mt-4">
          <ErrorAlert error={save.error} />
        </div>
      )}

      <SaveBar
        floating={dirty}
        status={dirty ? <span className="font-semibold">Ada perubahan belum disimpan</span> : <span className="text-base-content/70">Halaman sudah tersimpan.</span>}
      >
        {dirty && (
          <button
            type="button"
            className="btn btn-ghost hidden sm:inline-flex"
            disabled={save.isPending}
            onClick={() => {
              setTitle(saved.title);
              setBody(saved.body);
            }}
          >
            Batalkan
          </button>
        )}
        <button className="btn btn-primary" disabled={!dirty || Boolean(titleError) || save.isPending}>
          {save.isPending && <span className="loading loading-spinner loading-sm" />}
          Simpan halaman
        </button>
      </SaveBar>
      {guard.dialog}
      {toast}
    </form>
  );
}
