import { useMutation } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, EyeOff, Pencil, Plus, Trash2, UsersRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { CardGridSkeleton, ErrorAlert, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { Avatar, EmptyState, Field } from '../../components/ui';
import { ImageField } from './ImageField';
import { mediaUrl, siteKeys, useRefreshSite, useSiteStaff, type MediaRef, type Staff, type StaffInput } from './queries';

const POSITIONS = ['Kepala Sekolah', 'Guru Kelas 1', 'Guru Kelas 2', 'Guru Kelas 3', 'Guru Kelas 4', 'Guru Kelas 5', 'Guru Kelas 6', 'Guru PAI', 'Guru PJOK', 'Operator Sekolah', 'Tenaga Perpustakaan', 'Penjaga Sekolah'];

const toInput = (s: Staff, patch: Partial<StaffInput> = {}): StaffInput => ({
  name: s.name,
  position: s.position,
  bio: s.bio,
  photoMediaId: s.photo?.id ?? null,
  sortOrder: s.sortOrder,
  isVisible: s.isVisible,
  ...patch,
});

export function StaffPage() {
  const staff = useSiteStaff();
  const refresh = useRefreshSite();
  const { show, toast } = useToast();
  const [editing, setEditing] = useState<Staff | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);

  const update = useMutation({
    mutationFn: ({ s, patch }: { s: Staff; patch: Partial<StaffInput> }) => unwrap(api.PUT('/api/admin/site/staff/{id}', { params: { path: { id: s.id } }, body: toInput(s, patch) })),
    onSuccess: (_d, { patch }) => {
      if (patch.isVisible !== undefined) show(patch.isVisible ? 'Ditampilkan di website' : 'Disembunyikan dari website');
      void refresh(siteKeys.staff);
    },
  });

  /** Menukar urutan dua orang, lalu menomori ulang seluruh daftar agar tidak ada nomor kembar. */
  const reorder = useMutation({
    mutationFn: async ({ from, to }: { from: number; to: number }) => {
      const list = [...(staff.data ?? [])];
      const [item] = list.splice(from, 1);
      if (!item) return;
      list.splice(to, 0, item);
      for (const [i, s] of list.entries()) {
        const sortOrder = (i + 1) * 10;
        if (s.sortOrder !== sortOrder) await unwrap(api.PUT('/api/admin/site/staff/{id}', { params: { path: { id: s.id } }, body: toInput(s, { sortOrder }) }));
      }
    },
    onSettled: () => void refresh(siteKeys.staff),
  });

  const remove = useMutation({
    mutationFn: (s: Staff) => unwrap(api.DELETE('/api/admin/site/staff/{id}', { params: { path: { id: s.id } } })),
    onSuccess: () => {
      setDeleting(null);
      show('Profil dihapus');
      void refresh(siteKeys.staff);
    },
  });

  const list = staff.data ?? [];
  const nextOrder = (list.at(-1)?.sortOrder ?? 0) + 10;

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base-content/70 max-w-xl">Guru dan tenaga kependidikan yang tampil di website, sesuai urutan di bawah.</p>
        <button type="button" className="btn btn-primary shrink-0" onClick={() => setEditing('new')}>
          <Plus size={18} aria-hidden="true" /> Tambah profil
        </button>
      </div>

      {staff.isPending && <CardGridSkeleton count={6} />}
      {staff.error && <ErrorAlert error={staff.error} />}
      {(update.error || reorder.error) && (
        <div className="mb-4">
          <ErrorAlert error={update.error ?? reorder.error} />
        </div>
      )}
      {staff.data &&
        (list.length === 0 ? (
          <div className="card bg-base-100 border-base-300 border shadow-sm">
            <EmptyState
              icon={UsersRound}
              title="Belum ada profil guru"
              description="Kenalkan kepala sekolah, guru, dan tenaga kependidikan kepada orang tua."
              action={
                <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
                  <Plus size={18} aria-hidden="true" /> Tambah profil pertama
                </button>
              }
            />
          </div>
        ) : (
          <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Urutan guru di website">
            {list.map((s, i) => (
              <li key={s.id} className={`card bg-base-100 border-base-300 border shadow-sm ${s.isVisible ? '' : 'bg-base-200/40'}`}>
                <div className="flex gap-4 p-4">
                  {s.photo ? (
                    <img src={mediaUrl(s.photo.id)} alt="" loading="lazy" className={`size-16 shrink-0 rounded-full object-cover ${s.isVisible ? '' : 'opacity-60 grayscale'}`} />
                  ) : (
                    <Avatar name={s.name} size="xl" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug wrap-anywhere">{s.name}</p>
                    <p className="text-base-content/70 text-sm">{s.position}</p>
                    {!s.isVisible && (
                      <span className="badge badge-ghost badge-sm mt-1.5 gap-1 font-medium">
                        <EyeOff size={12} aria-hidden="true" /> Disembunyikan
                      </span>
                    )}
                    {s.bio && <p className="text-base-content/70 mt-1.5 line-clamp-2 text-sm">{s.bio}</p>}
                  </div>
                </div>
                <div className="border-base-200 mt-auto flex items-center gap-1 border-t px-2 py-1.5">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="toggle toggle-sm toggle-success"
                      checked={s.isVisible}
                      disabled={update.isPending}
                      onChange={(e) => update.mutate({ s, patch: { isVisible: e.target.checked } })}
                      aria-label={`Tampilkan ${s.name} di website`}
                    />
                    Tampil
                  </label>
                  <span className="ml-auto" />
                  <button type="button" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Naikkan ${s.name}`} title="Naikkan" disabled={i === 0 || reorder.isPending} onClick={() => reorder.mutate({ from: i, to: i - 1 })}>
                    <ChevronUp size={18} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Turunkan ${s.name}`} title="Turunkan" disabled={i === list.length - 1 || reorder.isPending} onClick={() => reorder.mutate({ from: i, to: i + 1 })}>
                    <ChevronDown size={18} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-square lg:btn-sm" aria-label={`Ubah ${s.name}`} title="Ubah" onClick={() => setEditing(s)}>
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-square lg:btn-sm text-error" aria-label={`Hapus ${s.name}`} title="Hapus" onClick={() => setDeleting(s)}>
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        ))}

      <StaffDialog key={editing === 'new' ? 'new' : (editing?.id ?? 'none')} staff={editing} nextOrder={nextOrder} onClose={() => setEditing(null)} onSaved={show} />
      <ConfirmDialog
        open={deleting !== null}
        title="Hapus profil?"
        message={`Profil ${deleting?.name ?? ''} dihapus dari website. Fotonya tetap ada di daftar gambar.`}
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

function StaffDialog({ staff, nextOrder, onClose, onSaved }: { staff: Staff | 'new' | null; nextOrder: number; onClose: () => void; onSaved: (m: string) => void }) {
  const refresh = useRefreshSite();
  const existing = staff && staff !== 'new' ? staff : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [position, setPosition] = useState(existing?.position ?? '');
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [photo, setPhoto] = useState<MediaRef | null>(existing?.photo ?? null);
  const [isVisible, setIsVisible] = useState(existing?.isVisible ?? true);
  const [tried, setTried] = useState(false);

  const nameError = tried && name.trim() === '' ? 'Nama wajib diisi.' : null;
  const positionError = tried && position.trim() === '' ? 'Jabatan wajib diisi.' : null;

  const save = useMutation({
    mutationFn: async () => {
      const body: StaffInput = { name: name.trim(), position: position.trim(), bio: bio.trim(), photoMediaId: photo?.id ?? null, sortOrder: existing?.sortOrder ?? Math.min(999, nextOrder), isVisible };
      if (existing) await unwrap(api.PUT('/api/admin/site/staff/{id}', { params: { path: { id: existing.id } }, body }));
      else await unwrap(api.POST('/api/admin/site/staff', { body }));
    },
    onSuccess: () => {
      onSaved(existing ? 'Profil tersimpan' : 'Profil ditambahkan');
      void refresh(siteKeys.staff);
      onClose();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (name.trim() !== '' && position.trim() !== '') save.mutate();
  }

  return (
    <Modal open={staff !== null} title={existing ? 'Ubah profil' : 'Tambah profil'} onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <ImageField label="Foto" shape="square" value={photo} onChange={setPhoto} hint="Foto wajah, tegak, latar polos lebih rapi." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap dan gelar" error={nameError}>
            <input className={`input w-full ${nameError ? 'input-error' : ''}`} maxLength={100} placeholder="Contoh: Sari Wulandari, S.Pd." value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(nameError)} />
          </Field>
          <Field label="Jabatan" error={positionError}>
            <input className={`input w-full ${positionError ? 'input-error' : ''}`} maxLength={100} list="daftar-jabatan" placeholder="Contoh: Guru Kelas 4" value={position} onChange={(e) => setPosition(e.target.value)} aria-invalid={Boolean(positionError)} />
          </Field>
        </div>
        <datalist id="daftar-jabatan">
          {POSITIONS.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <Field label="Perkenalan singkat" hint={`Opsional. Misalnya mata pelajaran atau hobi. ${bio.length}/600`}>
          <textarea className="textarea w-full" rows={3} maxLength={600} value={bio} onChange={(e) => setBio(e.target.value)} />
        </Field>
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
