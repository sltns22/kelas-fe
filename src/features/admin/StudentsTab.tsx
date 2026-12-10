import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { useClasses, useClassStudents } from '../academic/queries';
import { useAdminUsers } from './ClassesTab';

type Student = { id: string; nis: string; fullName: string; classId: string | null; className: string | null };

function AddStudentForm({ classId, onDone }: { classId: string; onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const [nis, setNis] = useState('');
  const [fullName, setFullName] = useState('');

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/students', { body: { nis, fullName, classId } })),
    onSuccess: () => {
      setNis('');
      setFullName('');
      onDone('Siswa ditambahkan');
      void queryClient.invalidateQueries({ queryKey: ['class-students'] });
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="card bg-base-100 mb-4 shadow-sm">
      <div className="card-body gap-2 sm:flex-row sm:items-end">
        <input className="input w-full sm:w-36" placeholder="NIS" aria-label="NIS" maxLength={30} value={nis} onChange={(e) => setNis(e.target.value)} required />
        <input className="input w-full flex-1" placeholder="Nama lengkap" aria-label="Nama lengkap" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        <button className="btn btn-primary" disabled={create.isPending || classId === ''}>
          Tambah siswa
        </button>
      </div>
      {create.error && (
        <div className="px-6 pb-4">
          <ErrorAlert error={create.error} />
        </div>
      )}
    </form>
  );
}

function GuardiansDialog({ student, onClose, onDone }: { student: Student | null; onClose: () => void; onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const users = useAdminUsers();
  const [userId, setUserId] = useState('');
  const [relation, setRelation] = useState('ibu');
  const studentId = student?.id ?? '';
  const guardians = useQuery({
    queryKey: ['guardians', studentId],
    queryFn: () => unwrap(api.GET('/api/admin/students/{id}/guardians', { params: { path: { id: studentId } } })),
    enabled: studentId !== '',
  });
  const linked = new Set(guardians.data?.map((g) => g.userId));
  const candidates = users.data?.filter((u) => u.isActive && u.roles.includes('guardian') && !linked.has(u.id)) ?? [];
  const effective = userId || candidates[0]?.id || '';

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['guardians', studentId] });
  const add = useMutation({
    mutationFn: () => unwrap(api.POST('/api/admin/students/{id}/guardians', { params: { path: { id: studentId } }, body: { userId: effective, relation } })),
    onSuccess: () => {
      setUserId('');
      onDone('Wali dihubungkan');
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (guardianId: string) => unwrap(api.DELETE('/api/admin/students/{id}/guardians/{userId}', { params: { path: { id: studentId, userId: guardianId } } })),
    onSuccess: () => {
      onDone('Hubungan wali dilepas');
      refresh();
    },
  });

  return (
    <Modal open={student !== null} title={`Wali ${student?.fullName ?? ''}`} onClose={onClose} actions={<button className="btn" onClick={onClose}>Tutup</button>}>
      {guardians.isPending && <ListSkeleton rows={2} />}
      {guardians.data?.length === 0 && <EmptyState>Belum ada wali yang terhubung.</EmptyState>}
      <ul className="mb-3 flex flex-col gap-2">
        {guardians.data?.map((g) => (
          <li key={g.userId} className="bg-base-200 rounded-field flex items-center justify-between p-2">
            <span>
              {g.fullName} <span className="text-base-content/60 text-xs">({g.loginId}, {g.relation})</span>
            </span>
            <button className="btn btn-ghost btn-xs" disabled={remove.isPending} onClick={() => remove.mutate(g.userId)}>
              Lepas
            </button>
          </li>
        ))}
      </ul>
      {candidates.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <select className="select select-sm min-w-44 flex-1" aria-label="Akun wali" value={effective} onChange={(e) => setUserId(e.target.value)}>
            {candidates.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} ({u.loginId})
              </option>
            ))}
          </select>
          <select className="select select-sm w-28" aria-label="Hubungan" value={relation} onChange={(e) => setRelation(e.target.value)}>
            {['ibu', 'ayah', 'wali'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button className="btn btn-sm btn-primary" disabled={add.isPending} onClick={() => add.mutate()}>
            Hubungkan
          </button>
        </div>
      ) : (
        <p className="text-base-content/60 text-sm">Tidak ada akun wali lain. Buat akun dengan peran Orang tua/wali di tab Pengguna.</p>
      )}
      {(add.error || remove.error) && <ErrorAlert error={add.error ?? remove.error} />}
    </Modal>
  );
}

function MoveDialog({ student, onClose, onDone }: { student: Student | null; onClose: () => void; onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const classes = useClasses();
  const [classId, setClassId] = useState('');
  const effective = classId || student?.classId || '';

  const move = useMutation({
    mutationFn: () => unwrap(api.PATCH('/api/admin/students/{id}', { params: { path: { id: student?.id ?? '' } }, body: { classId: effective } })),
    onSuccess: () => {
      onDone('Siswa dipindahkan');
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['class-students'] });
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  return (
    <Modal
      open={student !== null}
      title={`Pindah kelas: ${student?.fullName ?? ''}`}
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={move.isPending || effective === student?.classId} onClick={() => move.mutate()}>
            Pindahkan
          </button>
        </>
      }
    >
      <select className="select w-full" aria-label="Kelas tujuan" value={effective} onChange={(e) => setClassId(e.target.value)}>
        {classes.data?.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <p className="text-base-content/60 mt-2 text-xs">Riwayat nilai dan absensi lama tetap tersimpan atas nama siswa.</p>
      {move.error && <ErrorAlert error={move.error} />}
    </Modal>
  );
}

export function StudentsTab() {
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const students = useClassStudents(classId);
  const [guardiansOf, setGuardiansOf] = useState<Student | null>(null);
  const [moving, setMoving] = useState<Student | null>(null);
  const [deactivating, setDeactivating] = useState<Student | null>(null);

  const deactivate = useMutation({
    mutationFn: (id: string) => unwrap(api.PATCH('/api/admin/students/{id}', { params: { path: { id } }, body: { isActive: false } })),
    onSuccess: () => {
      setDeactivating(null);
      show('Siswa dinonaktifkan');
      void queryClient.invalidateQueries({ queryKey: ['class-students'] });
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  return (
    <>
      <div className="mb-4">
        <ClassSelect value={classId} onChange={setClassId} />
      </div>
      {classId !== '' && <AddStudentForm classId={classId} onDone={show} />}
      {students.isPending && classId !== '' && <ListSkeleton />}
      {students.error && <ErrorAlert error={students.error} />}
      {students.data?.length === 0 && <EmptyState>Belum ada siswa di kelas ini.</EmptyState>}
      <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
        {students.data?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <div>
              <p className="font-medium">{s.fullName}</p>
              <p className="text-base-content/60 text-xs">NIS {s.nis}</p>
            </div>
            <div className="flex flex-wrap gap-1">
              <button className="btn btn-sm" onClick={() => setGuardiansOf(s)}>Wali</button>
              <button className="btn btn-sm" onClick={() => setMoving(s)}>Pindah kelas</button>
              <button className="btn btn-sm btn-ghost text-error" onClick={() => setDeactivating(s)}>Nonaktifkan</button>
            </div>
          </li>
        ))}
      </ul>
      <GuardiansDialog key={guardiansOf?.id ?? 'g'} student={guardiansOf} onClose={() => setGuardiansOf(null)} onDone={show} />
      <MoveDialog key={moving?.id ?? 'm'} student={moving} onClose={() => setMoving(null)} onDone={show} />
      <ConfirmDialog
        open={deactivating !== null}
        title="Nonaktifkan siswa?"
        message={`${deactivating?.fullName ?? ''} tidak akan muncul di absensi dan nilai. Riwayatnya tetap tersimpan.`}
        confirmLabel="Nonaktifkan"
        danger
        busy={deactivate.isPending}
        onConfirm={() => deactivating && deactivate.mutate(deactivating.id)}
        onCancel={() => setDeactivating(null)}
      />
      {toast}
    </>
  );
}
