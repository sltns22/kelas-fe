import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, HeartHandshake, UserMinus, UserPlus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { DataTable, EmptyState, Field, FilterBar, PersonCell, SectionCard } from '../../components/ui';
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
    <SectionCard as="form" onSubmit={submit} title="Tambah siswa ke kelas ini" icon={UserPlus} className="mb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field label="NIS" className="sm:w-40">
          <input className="input w-full" aria-label="NIS" maxLength={30} value={nis} onChange={(e) => setNis(e.target.value)} required />
        </Field>
        <Field label="Nama lengkap" className="flex-1">
          <input className="input w-full" aria-label="Nama lengkap" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </Field>
        <button className="btn btn-primary" disabled={create.isPending || classId === ''}>
          {create.isPending && <span className="loading loading-spinner loading-sm" />}
          Tambah siswa
        </button>
      </div>
      {create.error && (
        <div className="mt-4">
          <ErrorAlert error={create.error} />
        </div>
      )}
    </SectionCard>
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
    <Modal
      open={student !== null}
      title={`Wali ${student?.fullName ?? ''}`}
      description="Akun orang tua atau wali yang bisa melihat data siswa ini."
      onClose={onClose}
      actions={
        <button className="btn" onClick={onClose}>
          Tutup
        </button>
      }
    >
      {guardians.isPending && <ListSkeleton rows={1} />}
      {guardians.data?.length === 0 && <p className="text-base-content/70 mb-4">Belum ada wali yang terhubung.</p>}
      <ul className="mb-5 flex flex-col gap-2">
        {guardians.data?.map((g) => (
          <li key={g.userId} className="bg-base-200 rounded-field flex items-center justify-between gap-2 px-3 py-2">
            <PersonCell name={g.fullName} detail={`${g.loginId} · ${g.relation}`} size="sm" />
            <button className="btn btn-ghost btn-sm text-error" disabled={remove.isPending} onClick={() => remove.mutate(g.userId)}>
              Lepas
            </button>
          </li>
        ))}
      </ul>
      {candidates.length > 0 ? (
        <div className="flex flex-col gap-3">
          <p className="font-medium">Hubungkan akun wali</p>
          <div className="flex flex-wrap gap-2">
            <select className="select min-w-48 flex-1" aria-label="Akun wali" value={effective} onChange={(e) => setUserId(e.target.value)}>
              {candidates.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.loginId})
                </option>
              ))}
            </select>
            <select className="select w-28" aria-label="Hubungan" value={relation} onChange={(e) => setRelation(e.target.value)}>
              {['ibu', 'ayah', 'wali'].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button className="btn btn-primary" disabled={add.isPending} onClick={() => add.mutate()}>
              Hubungkan
            </button>
          </div>
        </div>
      ) : (
        <p className="text-base-content/70 text-sm">Tidak ada akun wali lain. Buat akun dengan peran Orang tua/wali di tab Pengguna.</p>
      )}
      {(add.error || remove.error) && (
        <div className="mt-3">
          <ErrorAlert error={add.error ?? remove.error} />
        </div>
      )}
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
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={move.isPending || effective === student?.classId} onClick={() => move.mutate()}>
            Pindahkan
          </button>
        </>
      }
    >
      <Field label="Kelas tujuan" hint="Riwayat nilai dan absensi lama tetap tersimpan atas nama siswa.">
        <select className="select w-full" aria-label="Kelas tujuan" value={effective} onChange={(e) => setClassId(e.target.value)}>
          {classes.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      {move.error && (
        <div className="mt-3">
          <ErrorAlert error={move.error} />
        </div>
      )}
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
      <FilterBar>
        <Field label="Kelas">
          <ClassSelect value={classId} onChange={setClassId} />
        </Field>
        {students.data && <p className="text-base-content/70 sm:ml-auto sm:self-center">{students.data.length} siswa aktif</p>}
      </FilterBar>
      {classId !== '' && <AddStudentForm classId={classId} onDone={show} />}
      {students.isPending && classId !== '' && <ListSkeleton rows={5} />}
      {students.error && <ErrorAlert error={students.error} />}
      {students.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={Users} title="Belum ada siswa di kelas ini" description="Tambahkan dengan formulir di atas atau lewat tab Impor siswa." />
        </SectionCard>
      )}
      {students.data && students.data.length > 0 && (
        <SectionCard title="Siswa" icon={Users} padded={false}>
          <DataTable label="Daftar siswa">
            <thead>
              <tr>
                <th>Siswa</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {students.data.map((s) => (
                <tr key={s.id}>
                  <td className="min-w-56">
                    <PersonCell name={s.fullName} detail={`NIS ${s.nis}`} />
                  </td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-1">
                      <button className="btn btn-sm btn-ghost" onClick={() => setGuardiansOf(s)}>
                        <HeartHandshake size={16} aria-hidden="true" /> Wali
                      </button>
                      <button className="btn btn-sm btn-ghost" onClick={() => setMoving(s)}>
                        <ArrowRightLeft size={16} aria-hidden="true" /> Pindah kelas
                      </button>
                      <button className="btn btn-sm btn-ghost text-error" onClick={() => setDeactivating(s)}>
                        <UserMinus size={16} aria-hidden="true" /> Nonaktifkan
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </SectionCard>
      )}
      <GuardiansDialog key={guardiansOf?.id ?? 'g'} student={guardiansOf} onClose={() => setGuardiansOf(null)} onDone={show} />
      <MoveDialog key={moving?.id ?? 'm'} student={moving} onClose={() => setMoving(null)} onDone={show} />
      <ConfirmDialog
        open={deactivating !== null}
        title="Nonaktifkan siswa?"
        message={`${deactivating?.fullName ?? ''} tidak akan muncul di absensi dan nilai. Riwayatnya tetap tersimpan.`}
        confirmLabel="Nonaktifkan"
        danger
        busy={deactivating !== null && deactivate.isPending}
        onConfirm={() => deactivating && deactivate.mutate(deactivating.id)}
        onCancel={() => setDeactivating(null)}
      />
      {toast}
    </>
  );
}
