import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, Loading, PageHeader, useToast } from '../../components/feedback';
import { useClasses } from '../academic/queries';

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

function StudentForm({ onDone }: { onDone: (message: string) => void }) {
  const queryClient = useQueryClient();
  const classes = useClasses();
  const [classId, setClassId] = useState('');
  const [nis, setNis] = useState('');
  const [fullName, setFullName] = useState('');
  const effectiveClass = classId || classes.data?.[0]?.id || '';

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/students', { body: { nis, fullName, classId: effectiveClass } })),
    onSuccess: () => {
      setNis('');
      setFullName('');
      onDone('Siswa ditambahkan');
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      void queryClient.invalidateQueries({ queryKey: ['class-students'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-2">
        <h2 className="card-title text-lg">Tambah siswa</h2>
        <select className="select w-full" aria-label="Kelas" value={effectiveClass} onChange={(e) => setClassId(e.target.value)}>
          {classes.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input className="input w-full" placeholder="NIS" aria-label="NIS" maxLength={30} value={nis} onChange={(e) => setNis(e.target.value)} required />
        <input className="input w-full" placeholder="Nama lengkap" aria-label="Nama lengkap" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending || effectiveClass === ''}>
          Simpan siswa
        </button>
      </div>
    </form>
  );
}

export function AdminPage() {
  const classes = useClasses();
  const { show, toast } = useToast();

  return (
    <>
      <PageHeader title="Kelola sekolah" />
      {classes.isPending && <Loading />}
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
                  <td>{c.homeroomName ?? '-'}</td>
                  <td className="text-right">{c.studentCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <ClassForm onDone={show} />
        <StudentForm onDone={show} />
      </div>
      {toast}
    </>
  );
}
