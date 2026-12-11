import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, FolderOpen, Images, Info, ShieldCheck, Star, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useFlashToast, useToast } from '../../components/feedback';
import { ConfirmDialog } from '../../components/Modal';
import { useUnsavedGuard } from '../../components/UnsavedGuard';
import { EmptyState, Field, PageHeader, SaveBar, SectionCard, StatusBadge } from '../../components/ui';
import { today } from '../../lib/format';
import { MediaPicker } from './MediaPicker';
import { mediaUrl, siteKeys, useAlbum, useRefreshSite, type AlbumDetail, type MediaRef } from './queries';
import { ViewSiteButton } from './SiteLayout';
import { DropZone, UploadQueue, useImageUploads } from './uploads';

const MAX_PHOTOS = 60;
export const PRIVACY_NOTE = 'Pastikan orang tua mengizinkan foto anak tampil di internet. Jangan menulis nama lengkap anak tanpa izin.';

interface Photo {
  media: MediaRef;
  caption: string;
}

interface Details {
  title: string;
  description: string;
  eventDate: string;
}

interface Snapshot {
  details: Details;
  photos: Photo[];
  coverId: string | null;
}

export function AlbumEditPage() {
  const { id = 'baru' } = useParams();
  const isNew = id === 'baru';
  const album = useAlbum(isNew ? undefined : id);

  if (!isNew && album.error) {
    return (
      <>
        <BackLink />
        <ErrorAlert error={album.error} />
      </>
    );
  }
  if (!isNew && !album.data) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label="Memuat">
        <div className="skeleton h-10 w-64" />
        <div className="skeleton rounded-box h-56" />
        <div className="skeleton rounded-box h-96" />
      </div>
    );
  }
  return isNew ? <NewAlbumForm /> : album.data ? <AlbumForm key={id} album={album.data} /> : null;
}

function BackLink() {
  return (
    <Link to="/situs/kegiatan" className="btn btn-ghost btn-sm text-base-content/70 mb-3 -ml-2 gap-1.5">
      <ArrowLeft size={16} aria-hidden="true" /> Semua kegiatan
    </Link>
  );
}

function DetailFields({ value, onChange, tried }: { value: Details; onChange: (v: Details) => void; tried: boolean }) {
  const titleError = tried && value.title.trim() === '' ? 'Judul kegiatan wajib diisi.' : null;
  const dateError = tried && value.eventDate === '' ? 'Tanggal kegiatan wajib diisi.' : null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
      <Field label="Judul kegiatan" error={titleError}>
        <input className={`input w-full ${titleError ? 'input-error' : ''}`} maxLength={150} placeholder="Contoh: Peringatan Hari Kemerdekaan" value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} aria-invalid={Boolean(titleError)} />
      </Field>
      <Field label="Tanggal kegiatan" error={dateError}>
        <input className={`input w-full ${dateError ? 'input-error' : ''}`} type="date" max="2100-12-31" value={value.eventDate} onChange={(e) => onChange({ ...value, eventDate: e.target.value })} aria-invalid={Boolean(dateError)} />
      </Field>
      <Field label="Cerita singkat" className="sm:col-span-2" hint={`Apa kegiatannya dan siapa yang ikut. ${value.description.length}/1000`}>
        <textarea className="textarea w-full" rows={3} maxLength={1000} value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} />
      </Field>
    </div>
  );
}

function NewAlbumForm() {
  const navigate = useNavigate();
  const refresh = useRefreshSite();
  const [details, setDetails] = useState<Details>({ title: '', description: '', eventDate: today() });
  const [tried, setTried] = useState(false);
  const dirty = details.title !== '' || details.description !== '';
  const guard = useUnsavedGuard(dirty);

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/admin/site/albums', { body: { ...details, title: details.title.trim(), description: details.description.trim(), coverMediaId: null, status: 'draft' } })),
    onSuccess: ({ id }) => {
      void refresh(siteKeys.albums);
      guard.allowNext();
      void navigate(`/situs/kegiatan/${id}`, { replace: true, state: { toast: 'Album dibuat. Sekarang tambahkan foto.' } });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (details.title.trim() !== '' && details.eventDate !== '') create.mutate();
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl">
      <BackLink />
      <PageHeader title="Album baru" icon={Images} description="Isi data kegiatan dulu. Foto ditambahkan setelah album dibuat." />
      <SectionCard>
        <DetailFields value={details} onChange={setDetails} tried={tried} />
        {create.error && (
          <div className="mt-4">
            <ErrorAlert error={create.error} />
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Link to="/situs/kegiatan" className="btn btn-ghost">
            Batal
          </Link>
          <button className="btn btn-primary" disabled={create.isPending}>
            {create.isPending && <span className="loading loading-spinner loading-sm" />}
            Buat album
          </button>
        </div>
      </SectionCard>
      {guard.dialog}
    </form>
  );
}

function snapshotOf(album: AlbumDetail): Snapshot {
  return {
    details: { title: album.title, description: album.description, eventDate: album.eventDate },
    photos: album.photos.map((p) => ({ media: p.media, caption: p.caption })),
    coverId: album.coverMediaId,
  };
}

function AlbumForm({ album }: { album: AlbumDetail }) {
  const navigate = useNavigate();
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  useFlashToast(show);
  const [saved, setSaved] = useState(() => snapshotOf(album));
  const [details, setDetails] = useState(saved.details);
  const [photos, setPhotos] = useState(saved.photos);
  const [coverId, setCoverId] = useState(saved.coverId);
  const [tried, setTried] = useState(false);
  const [limitNote, setLimitNote] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const focusAfter = useRef<string | null>(null);

  const published = album.status === 'published';
  const current: Snapshot = { details, photos, coverId };
  const dirty = JSON.stringify(current) !== JSON.stringify(saved);
  const guard = useUnsavedGuard(dirty);
  const invalid = details.title.trim() === '' || details.eventDate === '';

  function addPhoto(media: MediaRef) {
    setPhotos((list) => (list.some((p) => p.media.id === media.id) || list.length >= MAX_PHOTOS ? list : [...list, { media, caption: '' }]));
    setCoverId((c) => c ?? media.id);
  }

  const uploads = useImageUploads({ alt: `Foto kegiatan ${details.title.trim()}`.trim(), onUploaded: addPhoto });

  function addFiles(files: FileList) {
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files);
    setLimitNote(list.length > room ? `Album paling banyak ${MAX_PHOTOS} foto. Hanya ${room} foto pertama yang diunggah.` : null);
    uploads.start(list.slice(0, Math.max(0, room)));
  }

  function move(index: number, to: number, focusSelector?: string) {
    if (to < 0 || to >= photos.length || index === to) return;
    setPhotos((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      if (item) next.splice(to, 0, item);
      return next;
    });
    if (focusSelector) focusAfter.current = focusSelector;
  }

  // Setelah tombol naik/turun dipakai, fokus mengikuti foto yang dipindah (papan ketik dan pembaca layar).
  useEffect(() => {
    if (!focusAfter.current) return;
    const target = document.querySelector<HTMLButtonElement>(focusAfter.current);
    focusAfter.current = null;
    if (target && !target.disabled) target.focus();
    else target?.parentElement?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [photos]);

  function removePhoto(id: string) {
    const next = photos.filter((p) => p.media.id !== id);
    setPhotos(next);
    if (coverId === id) setCoverId(next[0]?.media.id ?? null);
  }

  const save = useMutation({
    mutationFn: async (status: 'draft' | 'published') => {
      const body = { title: details.title.trim(), description: details.description.trim(), eventDate: details.eventDate, coverMediaId: coverId, status };
      await unwrap(api.PUT('/api/admin/site/albums/{id}', { params: { path: { id: album.id } }, body }));
      await unwrap(api.PUT('/api/admin/site/albums/{id}/photos', { params: { path: { id: album.id } }, body: { photos: photos.map((p) => ({ mediaId: p.media.id, caption: p.caption.trim() })) } }));
      // Keterangan juga menjadi teks alternatif gambar di website.
      for (const p of photos) {
        const caption = p.caption.trim();
        if (caption && caption !== p.media.alt) {
          await unwrap(api.PUT('/api/admin/site/media/{id}', { params: { path: { id: p.media.id } }, body: { alt: caption } }));
        }
      }
      return status;
    },
    onSuccess: (status) => {
      const next: Snapshot = {
        details: { ...details, title: details.title.trim(), description: details.description.trim() },
        photos: photos.map((p) => ({ media: p.caption.trim() ? { ...p.media, alt: p.caption.trim() } : p.media, caption: p.caption.trim() })),
        coverId,
      };
      setSaved(next);
      setDetails(next.details);
      setPhotos(next.photos);
      setTried(false);
      show(status === 'published' ? (published ? 'Album tersimpan' : 'Album diterbitkan') : published ? 'Album dijadikan draf' : 'Draf album tersimpan');
      void refresh(siteKeys.albums);
      void refresh(siteKeys.album(album.id));
      void refresh(siteKeys.media);
    },
  });

  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/admin/site/albums/{id}', { params: { path: { id: album.id } } })),
    onSuccess: () => {
      guard.allowNext();
      void refresh(siteKeys.albums);
      void navigate('/situs/kegiatan', { replace: true, state: { toast: 'Album dihapus' } });
    },
  });

  function submit(status: 'draft' | 'published') {
    setTried(true);
    if (!invalid && !uploads.busy) save.mutate(status);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit(album.status);
  }

  const full = photos.length >= MAX_PHOTOS;

  return (
    <form onSubmit={onSubmit} noValidate>
      <BackLink />
      <PageHeader
        title="Ubah album"
        icon={Images}
        description={album.title}
        actions={published && <ViewSiteButton path={`kegiatan/${album.slug}`} label="Lihat di website" className="btn-ghost" />}
      />

      <div className="flex flex-col gap-6">
        <SectionCard
          title="Data kegiatan"
          actions={<StatusBadge tone={published ? 'success' : 'neutral'}>{published ? 'Terbit' : 'Draf'}</StatusBadge>}
        >
          <DetailFields value={details} onChange={setDetails} tried={tried} />
        </SectionCard>

        <SectionCard title="Foto" description={`${photos.length} dari ${MAX_PHOTOS} foto. Urutan di sini sama dengan urutan di website.`} icon={Images} padded={false}>
          <div className="flex flex-col gap-4 p-5">
            <div role="note" className="alert alert-info alert-soft items-start">
              <ShieldCheck size={20} className="mt-0.5" aria-hidden="true" />
              <span>
                <span className="font-semibold">Jaga privasi anak.</span> {PRIVACY_NOTE}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <DropZone title={full ? 'Album sudah penuh' : 'Tambah foto'} multiple disabled={full} onFiles={addFiles}>
                Pilih atau seret banyak foto sekaligus. Diperkecil otomatis agar hemat kuota.
              </DropZone>
              <button type="button" className="btn btn-ghost border-base-300 h-auto min-h-14 flex-col gap-1 border py-3 sm:w-44" disabled={full} onClick={() => setPicking(true)}>
                <FolderOpen size={22} aria-hidden="true" />
                Pilih dari gambar tersimpan
              </button>
            </div>
            {limitNote && (
              <p className="text-warning-content bg-warning/20 rounded-field flex items-center gap-2 px-3 py-2 text-sm">
                <Info size={16} className="shrink-0" aria-hidden="true" /> {limitNote}
              </p>
            )}
            <UploadQueue uploads={uploads} />
          </div>

          {photos.length === 0 ? (
            <div className="border-base-200 border-t">
              <EmptyState icon={Images} title="Belum ada foto" description="Foto pertama yang diunggah otomatis menjadi sampul album." />
            </div>
          ) : (
            <ol className="border-base-200 grid gap-4 border-t p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Urutan foto">
              {photos.map((p, i) => {
                const isCover = p.media.id === coverId;
                const n = i + 1;
                return (
                  <li
                    key={p.media.id}
                    data-photo={p.media.id}
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(i);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      if (dragIndex !== null) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null) move(dragIndex, i);
                      setDragIndex(null);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={`bg-base-100 border-base-300 rounded-box flex overflow-hidden border transition-shadow duration-150 sm:flex-col ${dragIndex === i ? 'opacity-50' : ''} ${isCover ? 'ring-primary/40 ring-2' : ''}`}
                  >
                    {/* HP: foto kecil di kiri agar daftar panjang tetap ringkas. Layar lebar: kartu dengan foto di atas. */}
                    <div className="bg-base-200 relative w-28 shrink-0 cursor-grab active:cursor-grabbing sm:aspect-[4/3] sm:w-auto">
                      <img src={mediaUrl(p.media.id)} alt={p.caption || p.media.alt || `Foto ${n}`} loading="lazy" className="absolute inset-0 size-full object-cover sm:static" draggable={false} />
                      <span className="badge bg-base-100/95 absolute top-2 left-2 border-0 font-semibold tabular-nums shadow-sm">{n}</span>
                      {isCover && (
                        <span className="badge badge-primary absolute top-2 right-2 gap-1 font-medium shadow-sm">
                          <Star size={12} fill="currentColor" aria-hidden="true" /> <span className="hidden sm:inline">Sampul</span>
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-2 p-3">
                      <label className="flex flex-col gap-1">
                        <span className="text-base-content/70 text-xs font-medium">Keterangan foto {n}</span>
                        <input
                          className="input input-sm h-10 w-full"
                          maxLength={200}
                          placeholder="Contoh: Balap karung"
                          value={p.caption}
                          onChange={(e) => setPhotos((list) => list.map((x) => (x.media.id === p.media.id ? { ...x, caption: e.target.value } : x)))}
                        />
                      </label>
                      <div className="mt-auto flex items-center gap-1">
                        <button type="button" data-move="up" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Pindah foto ${n} ke depan`} title="Pindah ke depan" disabled={i === 0} onClick={() => move(i, i - 1, `[data-photo="${p.media.id}"] [data-move="up"]`)}>
                          <ChevronLeft size={18} aria-hidden="true" />
                        </button>
                        <button type="button" data-move="down" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Pindah foto ${n} ke belakang`} title="Pindah ke belakang" disabled={i === photos.length - 1} onClick={() => move(i, i + 1, `[data-photo="${p.media.id}"] [data-move="down"]`)}>
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                        <button type="button" className={`btn btn-ghost lg:btn-sm ml-auto gap-1 px-2 ${isCover ? 'text-primary' : ''}`} aria-pressed={isCover} aria-label={isCover ? `Foto ${n} adalah sampul` : `Jadikan foto ${n} sampul`} title="Jadikan sampul" onClick={() => setCoverId(p.media.id)}>
                          <Star size={16} fill={isCover ? 'currentColor' : 'none'} aria-hidden="true" />
                          <span className="hidden sm:inline">Sampul</span>
                        </button>
                        <button type="button" className="btn btn-ghost btn-square lg:btn-sm text-error" aria-label={`Keluarkan foto ${n} dari album`} title="Keluarkan dari album" onClick={() => removePhoto(p.media.id)}>
                          <X size={18} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </SectionCard>

        <button type="button" className="btn btn-ghost text-error self-start" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={18} aria-hidden="true" /> Hapus album
        </button>
      </div>

      {save.error && (
        <div className="mt-4">
          <ErrorAlert error={save.error} />
        </div>
      )}

      <SaveBar
        floating
        status={
          uploads.busy ? (
            <span className="font-medium">Menunggu unggahan selesai…</span>
          ) : tried && invalid ? (
            <span className="text-error font-medium">Lengkapi judul dan tanggal kegiatan.</span>
          ) : dirty ? (
            <span className="font-semibold">
              <span className="sm:hidden">Belum disimpan</span>
              <span className="hidden sm:inline">Ada perubahan belum disimpan</span>
            </span>
          ) : (
            <span className="text-base-content/70">
              <span className="sm:hidden">{published ? 'Terbit' : 'Draf'}</span>
              <span className="hidden sm:inline">{published ? 'Album tampil di website.' : 'Draf: belum tampil di website.'}</span>
            </span>
          )
        }
      >
        {published ? (
          <>
            <button type="button" className="btn btn-ghost" disabled={save.isPending || uploads.busy} onClick={() => submit('draft')}>
              Jadikan draf
            </button>
            <button type="button" className="btn btn-primary" disabled={save.isPending || uploads.busy || !dirty} onClick={() => submit('published')}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              Simpan
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn" disabled={save.isPending || uploads.busy || !dirty} onClick={() => submit('draft')}>
              Simpan draf
            </button>
            <button type="button" className="btn btn-primary" disabled={save.isPending || uploads.busy} onClick={() => submit('published')}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              Terbitkan
            </button>
          </>
        )}
      </SaveBar>

      <MediaPicker open={picking} onClose={() => setPicking(false)} onSelect={addPhoto} title="Tambah foto dari gambar tersimpan" />
      <ConfirmDialog
        open={confirmDelete}
        title="Hapus album ini?"
        message={`Album "${album.title}" dihapus dari website. Foto-fotonya tetap ada di daftar gambar.`}
        confirmLabel="Hapus album"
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
