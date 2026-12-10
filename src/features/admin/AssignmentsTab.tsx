import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookUser, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { Avatar, EmptyState, Field, SectionCard } from '../../components/ui';
import { subjectTone } from '../../lib/tone';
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

  // Kelompokkan per kelas agar admin melihat kelengkapan tiap kelas sekaligus.
  const byClass = new Map<string, NonNullable<typeof list.data>>();
  for (const a of list.data ?? []) byClass.set(a.className, [...(byClass.get(a.className) ?? []), a]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-24">
        <SectionCard as="form" onSubmit={submit} title="Tugaskan guru mengajar" description="Guru hanya bisa mengisi nilai dan tugas untuk kelas dan mata pelajaran yang ditugaskan." icon={BookUser}>
          <div className="flex flex-col gap-4">
            <Field label="Kelas">
              <select className="select w-full" aria-label="Kelas" value={effClass} onChange={(e) => setClassId(e.target.value)}>
                {classes.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mata pelajaran">
              <select className="select w-full" aria-label="Mata pelajaran" value={effSubject} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Guru">
              <select className="select w-full" aria-label="Guru" value={effTeacher} onChange={(e) => setTeacherId(e.target.value)}>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </Field>
            {teachers.length === 0 && <p className="text-error text-sm">Belum ada akun guru. Buat dulu di tab Pengguna.</p>}
            {save.error && <ErrorAlert error={save.error} />}
            <button className="btn btn-primary" disabled={save.isPending || effTeacher === ''}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              Simpan penugasan
            </button>
          </div>
        </SectionCard>
      </div>

      <div className="flex flex-col gap-4">
        {list.isPending && <ListSkeleton rows={4} />}
        {list.error && <ErrorAlert error={list.error} />}
        {remove.error && <ErrorAlert error={remove.error} />}
        {list.data?.length === 0 && (
          <SectionCard>
            <EmptyState icon={BookUser} title="Belum ada penugasan" description="Pilih kelas, mata pelajaran, dan guru di formulir." />
          </SectionCard>
        )}
        {[...byClass.entries()].map(([className, items]) => (
          <SectionCard key={className} title={className} description={`${items.length} mata pelajaran`} padded={false}>
            <ul className="list">
              {items.map((a) => (
                <li key={`${a.classId}-${a.subjectId}`} className="list-row items-center px-5">
                  <span className={`size-2.5 rounded-full ${subjectTone(a.subjectName).dot}`} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-medium">{a.subjectName}</p>
                    <div className="text-base-content/70 mt-0.5 flex items-center gap-2 text-sm">
                      <Avatar name={a.teacherName} size="sm" /> {a.teacherName}
                    </div>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-error"
                    aria-label={`Hapus ${a.className} ${a.subjectName}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate({ classId: a.classId, subjectId: a.subjectId })}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        ))}
      </div>
      {toast}
    </div>
  );
}
