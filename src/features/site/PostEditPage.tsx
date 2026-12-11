import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Newspaper, Settings2, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useFlashToast, useToast } from '../../components/feedback';
import { ConfirmDialog } from '../../components/Modal';
import { useUnsavedGuard } from '../../components/UnsavedGuard';
import { Field, PageHeader, SaveBar, SectionCard, StatusBadge } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { ImageField } from './ImageField';
import { POST_STATE_LABEL, POST_STATE_TONE, postState, siteKeys, usePost, useRefreshSite, type MediaRef, type PostDetail, type PostState } from './queries';
import { RichTextEditor } from './RichTextEditor';
import { ViewSiteButton } from './SiteLayout';

interface Form {
  kind: 'berita' | 'pengumuman';
  title: string;
  excerpt: string;
  body: string;
  cover: MediaRef | null;
  /** Nilai input datetime-local (waktu perangkat). Kosong = saat disimpan. */
  date: string;
}

const EMPTY: Form = { kind: 'berita', title: '', excerpt: '', body: '', cover: null, date: '' };

const pad = (n: number) => String(n).padStart(2, '0');
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fromPost = (p: PostDetail): Form => ({ kind: p.kind, title: p.title, excerpt: p.excerpt, body: p.body, cover: p.cover, date: p.status === 'published' ? toLocalInput(p.publishedAt) : '' });

export function PostEditPage() {
  const { id = 'baru' } = useParams();
  const isNew = id === 'baru';
  const post = usePost(isNew ? undefined : id);

  if (!isNew && post.error) {
    return (
      <>
        <BackLink />
        <ErrorAlert error={post.error} />
      </>
    );
  }
  if (!isNew && !post.data) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Memuat">
        <div className="skeleton h-10 w-64" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="skeleton rounded-box h-[36rem]" />
          <div className="skeleton rounded-box h-80" />
        </div>
      </div>
    );
  }
  return <PostForm key={id} post={isNew ? null : (post.data ?? null)} />;
}

function BackLink() {
  return (
    <Link to="/situs/berita" className="btn btn-ghost btn-sm text-base-content/70 mb-3 -ml-2 gap-1.5">
      <ArrowLeft size={16} aria-hidden="true" /> Semua berita
    </Link>
  );
}

function PostForm({ post }: { post: PostDetail | null }) {
  const navigate = useNavigate();
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  useFlashToast(show);
  const initial = post ? fromPost(post) : EMPTY;
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Waktu saat halaman dibuka, untuk membedakan "terbit sekarang" dan "terjadwal".
  const [openedAt] = useState(() => Date.now());

  const state: PostState | 'new' = post ? postState(post) : 'new';
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const guard = useUnsavedGuard(dirty);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const titleError = form.title.trim() === '' ? 'Judul wajib diisi.' : null;
  const future = form.date !== '' && new Date(form.date).getTime() > openedAt;
  const isLive = state === 'published' || state === 'scheduled';

  const save = useMutation({
    mutationFn: async (status: 'draft' | 'published') => {
      // Tanggal selalu dikirim saat terbit, supaya simpan ulang tidak menggeser tanggal berita lama.
      const publishedAt = status === 'draft' ? null : form.date ? new Date(form.date).toISOString() : new Date().toISOString();
      const body = { kind: form.kind, title: form.title.trim(), excerpt: form.excerpt.trim(), body: form.body, coverMediaId: form.cover?.id ?? null, status, publishedAt };
      if (post) {
        await unwrap(api.PUT('/api/admin/site/posts/{id}', { params: { path: { id: post.id } }, body }));
        return { id: post.id, status, publishedAt };
      }
      const created = await unwrap(api.POST('/api/admin/site/posts', { body }));
      return { id: created.id, status, publishedAt };
    },
    onSuccess: ({ id, status, publishedAt }) => {
      const message = status === 'draft' ? (isLive ? 'Berita dijadikan draf' : 'Draf tersimpan') : future ? 'Berita dijadwalkan' : isLive ? 'Perubahan tersimpan' : 'Berita diterbitkan';
      if (post) show(message);
      const next = { ...form, title: form.title.trim(), excerpt: form.excerpt.trim(), date: status === 'draft' ? (isLive ? '' : form.date) : toLocalInput(publishedAt) };
      setSaved(next);
      setForm(next);
      setTried(false);
      void refresh(siteKeys.posts);
      void refresh(siteKeys.post(id));
      if (!post) {
        guard.allowNext();
        void navigate(`/situs/berita/${id}`, { replace: true, state: { toast: message } });
      }
    },
  });

  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/admin/site/posts/{id}', { params: { path: { id: post?.id ?? '' } } })),
    onSuccess: () => {
      guard.allowNext();
      void refresh(siteKeys.posts);
      void navigate('/situs/berita', { replace: true, state: { toast: 'Berita dihapus' } });
    },
  });

  function submit(status: 'draft' | 'published') {
    setTried(true);
    if (!titleError) save.mutate(status);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit(isLive ? 'published' : 'draft');
  }

  const statusLine =
    state === 'new' ? 'Berita baru, belum disimpan' : state === 'draft' ? 'Draf: belum tampil di website' : state === 'scheduled' ? `Terjadwal tampil ${formatDateTime(post?.publishedAt ?? '')}` : 'Terbit: tampil di website';

  return (
    <form onSubmit={onSubmit} noValidate>
      <BackLink />
      <PageHeader
        title={post ? 'Ubah berita' : 'Tulis berita'}
        icon={Newspaper}
        description={post ? post.title : 'Kabar kegiatan, prestasi, atau pengumuman untuk orang tua dan masyarakat.'}
        actions={post && state === 'published' && <ViewSiteButton path={`berita/${post.slug}`} label="Lihat di website" className="btn-ghost" />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <SectionCard>
          <div className="flex flex-col gap-5">
            <Field label="Judul" error={tried ? titleError : null}>
              <input
                className={`input input-lg w-full font-semibold ${tried && titleError ? 'input-error' : ''}`}
                maxLength={150}
                placeholder="Contoh: Siswa kelas 5 juara lomba cerdas cermat"
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
                aria-invalid={Boolean(tried && titleError)}
              />
            </Field>
            <Field label="Ringkasan" hint={`Satu atau dua kalimat. Tampil di daftar berita dan saat tautan dibagikan. ${form.excerpt.length}/300`}>
              <textarea className="textarea w-full" rows={2} maxLength={300} value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
            </Field>
            <RichTextEditor label="Isi berita" value={form.body} onChange={(v) => set('body', v)} maxLength={20_000} rows={16} placeholder={'Ceritakan apa, siapa, kapan, dan di mana.\n\n## Rangkaian acara\n- Upacara pembukaan\n- Lomba antarkelas'} />
          </div>
        </SectionCard>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <SectionCard title="Pengaturan" icon={Settings2}>
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-base-content/80 text-sm font-medium">Status</span>
                {state === 'new' ? <StatusBadge>Belum disimpan</StatusBadge> : <StatusBadge tone={POST_STATE_TONE[state]}>{POST_STATE_LABEL[state]}</StatusBadge>}
              </div>
              <Field label="Jenis">
                <select className="select w-full" value={form.kind} onChange={(e) => set('kind', e.target.value as Form['kind'])}>
                  <option value="berita">Berita</option>
                  <option value="pengumuman">Pengumuman</option>
                </select>
              </Field>
              <Field label="Tanggal terbit" hint={future ? 'Tanggal di masa depan: berita tampil otomatis pada waktu itu.' : 'Kosongkan untuk memakai waktu saat diterbitkan.'}>
                <input className="input w-full" type="datetime-local" value={form.date} onChange={(e) => set('date', e.target.value)} />
              </Field>
              {future && (
                <p className="bg-info/10 text-info rounded-field flex items-start gap-2 px-3 py-2 text-sm font-medium">
                  <CalendarClock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  Tayang {formatDateTime(new Date(form.date).toISOString())}
                </p>
              )}
              <ImageField label="Sampul" value={form.cover} onChange={(m) => set('cover', m)} hint="Foto mendatar. Tampil di daftar berita." />
            </div>
          </SectionCard>
          {post && (
            <button type="button" className="btn btn-ghost text-error justify-start self-start" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={18} aria-hidden="true" /> Hapus berita
            </button>
          )}
        </div>
      </div>

      {(save.error || remove.error) && (
        <div className="mt-4">
          <ErrorAlert error={save.error ?? remove.error} />
        </div>
      )}

      <SaveBar
        floating
        status={
          tried && titleError ? (
            <span className="text-error font-medium">Judul wajib diisi sebelum disimpan.</span>
          ) : (
            <>
              <span className="hidden sm:inline">{statusLine}</span>
              {dirty && <span className="font-semibold sm:before:content-['_·_']">Belum disimpan</span>}
              {!dirty && <span className="text-base-content/70 sm:hidden">{state === 'new' ? 'Belum disimpan' : POST_STATE_LABEL[state]}</span>}
            </>
          )
        }
      >
        {isLive ? (
          <>
            <button type="button" className="btn btn-ghost" disabled={save.isPending} onClick={() => submit('draft')}>
              Jadikan draf
            </button>
            <button type="button" className="btn btn-primary" disabled={save.isPending || !dirty} onClick={() => submit('published')}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              Simpan
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" disabled={save.isPending || (!dirty && post !== null)} onClick={() => submit('draft')}>
              Simpan draf
            </button>
            <button type="button" className="btn btn-primary" disabled={save.isPending} onClick={() => submit('published')}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              {future ? 'Jadwalkan' : 'Terbitkan'}
            </button>
          </>
        )}
      </SaveBar>

      <ConfirmDialog
        open={confirmDelete}
        title="Hapus berita ini?"
        message={`"${post?.title ?? ''}" dihapus dari website dan tidak bisa dikembalikan. Gambar sampulnya tetap tersimpan.`}
        confirmLabel="Hapus"
        danger
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
      {guard.dialog}
      {toast}
    </form>
  );
}
