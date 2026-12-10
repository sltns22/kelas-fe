import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { useClasses, useSubjects } from '../academic/queries';

export function useAdminUsers() {
  return useQuery({ queryKey: ['admin-users'], queryFn: () => unwrap(api.GET('/api/admin/users')) });
}

function HomeroomSelect({ classId, current }: { classId: string; current: string | null }) {
  const queryClient = useQueryClient();
  const users = useAdminUsers();
  const candidates = users.data?.filter((u) => u.isActive && u.roles.includes('homeroom_teacher')) ?? [];
  const currentId = candidates.find((u) => u.fullName === current)?.id ?? '';

  const set = useMutation({
    mutationFn: (userId: string) =>
      unwrap(api.PUT('/api/admin/classes/{id}/homeroom', { params: { path: { id: classId } }, body: { userId: userId || null } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['classes'] }),
  });

  return (
    <>
      <select className="select select-sm w-full min-w-44" aria-label="Wali kelas" value={currentId} disabled={set.isPending} onChange={(e) => set.mutate(e.target.value)}>
        <option value="">Belum ada</option>
        {candidates.map((u) => (
          <option key={u.id} value={u.id}>
            {u.fullName}
          </option>
        ))}
      </select>
      {set.error && <p className="text-error text-xs">{set.error.message}</p>}
    </>
  );
}

function ClassForm({ onDone }: { onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [gradeLevel, setGradeLevel] = useState(1);

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/classes', { body: { name, gradeLevel } })),
    onSuccess: () => {
      setName('');
      onDone('Kelas dibuat');
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-2">
        <h2 className="card-title text-lg">Tambah kelas</h2>
        <input className="input w-full" placeholder="Nama kelas, contoh: Kelas 3A" aria-label="Nama kelas" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} required />
        <select className="select w-full" aria-label="Tingkat" value={gradeLevel} onChange={(e) => setGradeLevel(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <option key={g} value={g}>
              Tingkat {g}
            </option>
          ))}
        </select>
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending}>
          Simpan kelas
        </button>
      </div>
    </form>
  );
}

function SubjectForm({ onDone }: { onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const subjects = useSubjects();
  const [name, setName] = useState('');

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/admin/subjects', { body: { name } })),
    onSuccess: () => {
      setName('');
      onDone('Mata pelajaran ditambahkan');
      void queryClient.invalidateQueries({ queryKey: ['subjects'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-2">
        <h2 className="card-title text-lg">Mata pelajaran</h2>
        <div className="flex flex-wrap gap-1">
          {subjects.data?.map((s) => (
            <span key={s.id} className="badge badge-ghost">
              {s.name}
            </span>
          ))}
        </div>
        <input className="input w-full" placeholder="Nama mata pelajaran" aria-label="Nama mata pelajaran" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending}>
          Tambah
        </button>
      </div>
    </form>
  );
}

export function ClassesTab() {
  const classes = useClasses();
  const { show, toast } = useToast();

  return (
    <>
      {classes.isPending && <ListSkeleton />}
      {classes.error && <ErrorAlert error={classes.error} />}
      {classes.data && (
        <div className="bg-base-100 rounded-box mb-4 overflow-x-auto shadow-sm">
          <table className="table">
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Wali kelas</th>
                <th className="text-right">Siswa</th>
              </tr>
            </thead>
            <tbody>
              {classes.data.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    <HomeroomSelect classId={c.id} current={c.homeroomName} />
                  </td>
                  <td className="text-right">{c.studentCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <ClassForm onDone={show} />
        <SubjectForm onDone={show} />
      </div>
      {toast}
    </>
  );
}
