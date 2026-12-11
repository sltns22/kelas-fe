import { useMutation } from '@tanstack/react-query';
import { EyeOff, Medal, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { EmptyState, Field } from '../../components/ui';
import { ImageField } from './ImageField';
import { mediaUrl, siteKeys, useRefreshSite, useSiteAchievements, type Achievement, type AchievementInput, type MediaRef } from './queries';

const LEVELS = ['Sekolah', 'Gugus', 'Kecamatan', 'Kabupaten', 'Provinsi', 'Nasional', 'Internasional'];
const MIN_YEAR = 1990;
const MAX_YEAR = 2100;

const toInput = (a: Achievement, patch: Partial<AchievementInput> = {}): AchievementInput => ({
  title: a.title,
  description: a.description,
  year: a.year,
  level: a.level,
  mediaId: a.media?.id ?? null,
  isVisible: a.isVisible,
  ...patch,
});

export function AchievementsPage() {
  const achievements = useSiteAchievements();
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  const [editing, setEditing] = useState<Achievement | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Achievement | null>(null);

  const toggle = useMutation({
    mutationFn: ({ a, isVisible }: { a: Achievement; isVisible: boolean }) => unwrap(api.PUT('/api/admin/site/achievements/{id}', { params: { path: { id: a.id } }, body: toInput(a, { isVisible }) })),
    onSuccess: (_d, { isVisible }) => {
      show(isVisible ? 'Ditampilkan di website' : 'Disembunyikan dari website');
      void refresh(siteKeys.achievements);
    },
  });

  const remove = useMutation({
    mutationFn: (a: Achievement) => unwrap(api.DELETE('/api/admin/site/achievements/{id}', { params: { path: { id: a.id } } })),
    onSuccess: () => {
      setDeleting(null);
      show('Prestasi dihapus');
      void refresh(siteKeys.achievements);
    },
  });

  const list = achievements.data ?? [];
  const years = [...new Set(list.map((a) => a.year))].sort((x, y) => y - x);

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base-content/70 max-w-xl">Prestasi siswa, guru, dan sekolah. Dikelompokkan per tahun, terbaru di atas.</p>
        <button type="button" className="btn btn-primary shrink-0" onClick={() => setEditing('new')}>
          <Plus size={18} aria-hidden="true" /> Tambah prestasi
        </button>
      </div>

      {achievements.isPending && <ListSkeleton rows={4} />}
      {achievements.error && <ErrorAlert error={achievements.error} />}
      {toggle.error && (
        <div className="mb-4">
          <ErrorAlert error={toggle.error} />
        </div>
      )}
      {achievements.data &&
        (list.length === 0 ? (
          <div className="card bg-base-100 border-base-300 border shadow-sm">
            <EmptyState
              icon={Trophy}
              title="Belum ada prestasi"
              description="Catat juara lomba, penghargaan, atau capaian sekolah agar bisa dibanggakan bersama."
              action={
                <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
                  <Plus size={18} aria-hidden="true" /> Tambah prestasi pertama
                </button>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {years.map((year) => (
              <section key={year} aria-labelledby={`tahun-${year}`}>
                <h2 id={`tahun-${year}`} className="mb-3 flex items-center gap-3 text-lg font-semibold tabular-nums">
                  {year}
                  <span className="bg-base-300 h-px flex-1" aria-hidden="true" />
                </h2>
                <ul className="card bg-base-100 border-base-300 divide-base-200 divide-y border shadow-sm">
                  {list
                    .filter((a) => a.year === year)
                    .map((a) => (
                      <li key={a.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5 ${a.isVisible ? '' : 'bg-base-200/40'}`}>
                        <div className="flex min-w-0 flex-1 gap-4">
                          <div className="bg-warning/20 text-warning-content rounded-field flex size-14 shrink-0 items-center justify-center overflow-hidden">
                            {a.media ? <img src={mediaUrl(a.media.id)} alt="" loading="lazy" className={`size-full object-cover ${a.isVisible ? '' : 'opacity-60 grayscale'}`} /> : <Medal size={24} aria-hidden="true" />}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold leading-snug wrap-anywhere">{a.title}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {a.level && <span className="badge badge-ghost font-medium">Tingkat {a.level}</span>}
                              {!a.isVisible && (
                                <span className="badge badge-ghost gap-1 font-medium">
                                  <EyeOff size={12} aria-hidden="true" /> Disembunyikan
                                </span>
                              )}
                            </div>
                            {a.description && <p className="text-base-content/70 mt-1 line-clamp-2 text-sm">{a.description}</p>}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 sm:ml-4">
                          <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-medium">
                            <input type="checkbox" className="toggle toggle-sm toggle-success" checked={a.isVisible} disabled={toggle.isPending} onChange={(e) => toggle.mutate({ a, isVisible: e.target.checked })} aria-label={`Tampilkan "${a.title}" di website`} />
                            Tampil
                          </label>
                          <span className="ml-auto sm:hidden" />
                          <button type="button" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Ubah ${a.title}`} title="Ubah" onClick={() => setEditing(a)}>
                            <Pencil size={17} aria-hidden="true" />
                          </button>
                          <button type="button" className="btn btn-ghost btn-square lg:btn-sm text-error" aria-label={`Hapus ${a.title}`} title="Hapus" onClick={() => setDeleting(a)}>
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        ))}

      <AchievementDialog key={editing === 'new' ? 'new' : (editing?.id ?? 'none')} achievement={editing} onClose={() => setEditing(null)} onSaved={show} />
      <ConfirmDialog
        open={deleting !== null}
        title="Hapus prestasi?"
        message={`"${deleting?.title ?? ''}" dihapus dari website.`}
        confirmLabel="Hapus"
        danger
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      />
      {toast}
    </>
  );
}

function AchievementDialog({ achievement, onClose, onSaved }: { achievement: Achievement | 'new' | null; onClose: () => void; onSaved: (m: string) => void }) {
  const refresh = useRefreshSite();
  const existing = achievement && achievement !== 'new' ? achievement : null;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [year, setYear] = useState(String(existing?.year ?? new Date().getFullYear()));
  const [level, setLevel] = useState(existing?.level ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [media, setMedia] = useState<MediaRef | null>(existing?.media ?? null);
  const [isVisible, setIsVisible] = useState(existing?.isVisible ?? true);
  const [tried, setTried] = useState(false);

  const yearNumber = Number(year);
  const titleError = tried && title.trim() === '' ? 'Nama prestasi wajib diisi.' : null;
  const yearError = tried && !(Number.isInteger(yearNumber) && yearNumber >= MIN_YEAR && yearNumber <= MAX_YEAR) ? `Tahun antara ${MIN_YEAR} dan ${MAX_YEAR}.` : null;

  const save = useMutation({
    mutationFn: async () => {
      const body: AchievementInput = { title: title.trim(), description: description.trim(), year: yearNumber, level: level.trim(), mediaId: media?.id ?? null, isVisible };
      if (existing) await unwrap(api.PUT('/api/admin/site/achievements/{id}', { params: { path: { id: existing.id } }, body }));
      else await unwrap(api.POST('/api/admin/site/achievements', { body }));
    },
    onSuccess: () => {
      onSaved(existing ? 'Prestasi tersimpan' : 'Prestasi ditambahkan');
      void refresh(siteKeys.achievements);
      onClose();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (title.trim() !== '' && Number.isInteger(yearNumber) && yearNumber >= MIN_YEAR && yearNumber <= MAX_YEAR) save.mutate();
  }

  return (
    <Modal open={achievement !== null} title={existing ? 'Ubah prestasi' : 'Tambah prestasi'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Nama prestasi" error={titleError}>
          <input className={`input w-full ${titleError ? 'input-error' : ''}`} maxLength={150} placeholder="Contoh: Juara 1 Lomba Cerdas Cermat" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={Boolean(titleError)} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tahun" error={yearError}>
            <input className={`input w-full ${yearError ? 'input-error' : ''}`} type="number" inputMode="numeric" min={MIN_YEAR} max={MAX_YEAR} value={year} onChange={(e) => setYear(e.target.value)} aria-invalid={Boolean(yearError)} />
          </Field>
          <Field label="Tingkat" hint="Pilih dari daftar atau ketik sendiri.">
            <input className="input w-full" maxLength={60} list="daftar-tingkat" placeholder="Contoh: Kabupaten" value={level} onChange={(e) => setLevel(e.target.value)} />
          </Field>
        </div>
        <datalist id="daftar-tingkat">
          {LEVELS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
        <Field label="Keterangan" hint={`Siapa yang meraih dan di acara apa. Tulis nama panggilan saja bila siswa. ${description.length}/600`}>
          <textarea className="textarea w-full" rows={3} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <ImageField label="Foto atau piagam" value={media} onChange={setMedia} />
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="toggle toggle-success" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} />
          <span className="font-medium">Tampilkan di website</span>
        </label>
        {save.error && <ErrorAlert error={save.error} />}
        <div className="modal-action mt-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={save.isPending}>
            {save.isPending && <span className="loading loading-spinner loading-sm" />}
            {existing ? 'Simpan' : 'Tambah'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
