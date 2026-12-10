import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { useClasses, useSubjects } from '../academic/queries';
import { useAdminUsers } from './ClassesTab';

const KEY = ['admin-assignments'] as const;

export function AssignmentsTab() {
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const classes = useClasses();
  const subjects = useSubjects();
  const users = useAdminUsers();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const teachers = users.data?.filter((u) => u.isActive && u.roles.some((r) => r === 'teacher' || r === 'homeroom_teacher')) ?? [];

  const list = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET('/api/admin/teaching-assignments')) });

  const effClass = classId || classes.data?.[0]?.id || '';
  const effSubject = subjectId || subjects.data?.[0]?.id || '';
  const effTeacher = teacherId || teachers[0]?.id || '';

  const save = useMutation({
    mutationFn: () => unwrap(api.PUT('/api/admin/teaching-assignments', { body: { classId: effClass, subjectId: effSubject, teacherUserId: effTeacher } })),
    onSuccess: () => {
      show('Penugasan disimpan');
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });
  const remove = useMutation({
    mutationFn: (a: { classId: string; subjectId: string }) => unwrap(api.DELETE('/api/admin/teaching-assignments', { params: { query: a } })),
    onSuccess: () => {
      show('Penugasan dihapus');
      void queryClient.invalidateQueries({ queryKey: KEY });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <>
      <form onSubmit={submit} className="card bg-base-100 mb-4 shadow-sm">
        <div className="card-body gap-2">
          <h2 className="card-title text-lg">Tugaskan guru mengajar</h2>
          <p className="text-base-content/60 text-sm">Guru hanya bisa mengisi nilai dan tugas untuk kelas dan mata pelajaran yang ditugaskan di sini.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <select className="select w-full" aria-label="Kelas" value={effClass} onChange={(e) => setClassId(e.target.value)}>
              {classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="select w-full" aria-label="Mata pelajaran" value={effSubject} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select className="select w-full" aria-label="Guru" value={effTeacher} onChange={(e) => setTeacherId(e.target.value)}>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
          </div>
          {teachers.length === 0 && <p className="text-warning text-sm">Belum ada akun guru. Buat dulu di tab Pengguna.</p>}
          {save.error && <ErrorAlert error={save.error} />}
          <button className="btn btn-primary self-end" disabled={save.isPending || effTeacher === ''}>Simpan penugasan</button>
        </div>
      </form>

      {list.isPending && <ListSkeleton />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && <EmptyState>Belum ada penugasan.</EmptyState>}
      {remove.error && <ErrorAlert error={remove.error} />}
      <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
        {list.data?.map((a) => (
          <li key={`${a.classId}-${a.subjectId}`} className="flex items-center justify-between gap-2 p-3">
            <span>
              <span className="font-medium">{a.className}</span> · {a.subjectName}
              <span className="text-base-content/60"> · {a.teacherName}</span>
            </span>
            <button className="btn btn-ghost btn-xs" aria-label={`Hapus ${a.className} ${a.subjectName}`} disabled={remove.isPending} onClick={() => remove.mutate({ classId: a.classId, subjectId: a.subjectId })}>
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
      {toast}
    </>
  );
}
