import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookMarked, Plus, School } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, TableSkeleton, useToast } from '../../components/feedback';
import { DataTable, EmptyState, Field, SectionCard } from '../../components/ui';
import { subjectTone } from '../../lib/tone';
import { useClasses, useSubjects } from '../academic/queries';

export function useAdminUsers() {
  return useQuery({ queryKey: ['admin-users'], queryFn: () => unwrap(api.GET('/api/admin/users')) });
}

function HomeroomSelect({ classId, className, current }: { classId: string; className: string; current: string | null }) {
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
      <select className="select w-full min-w-48" aria-label={`Wali kelas ${className}`} value={currentId} disabled={set.isPending} onChange={(e) => set.mutate(e.target.value)}>
        <option value="">Belum ada</option>
        {candidates.map((u) => (
          <option key={u.id} value={u.id}>
            {u.fullName}
          </option>
        ))}
      </select>
      {set.error && <p className="text-error mt-1 text-sm">{set.error.message}</p>}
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
    <SectionCard as="form" onSubmit={submit} title="Tambah kelas" icon={Plus}>
      <div className="flex flex-col gap-4">
        <Field label="Nama kelas">
          <input className="input w-full" placeholder="Contoh: Kelas 3A" aria-label="Nama kelas" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Tingkat">
          <select className="select w-full" aria-label="Tingkat" value={gradeLevel} onChange={(e) => setGradeLevel(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((g) => (
              <option key={g} value={g}>
                Tingkat {g}
              </option>
            ))}
          </select>
        </Field>
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary self-start" disabled={create.isPending}>
          Simpan kelas
        </button>
      </div>
    </SectionCard>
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
    <SectionCard as="form" onSubmit={submit} title="Mata pelajaran" description={subjects.data ? `${subjects.data.length} mata pelajaran` : undefined} icon={BookMarked}>
      <div className="flex flex-col gap-4">
        <ul className="flex flex-wrap gap-2">
          {subjects.data?.map((s) => (
            <li key={s.id} className={`badge badge-lg border-0 font-medium ${subjectTone(s.name).soft}`}>
              {s.name}
            </li>
          ))}
        </ul>
        <Field label="Mata pelajaran baru">
          <div className="join w-full">
            <input className="input join-item w-full" placeholder="Contoh: Seni Budaya" aria-label="Nama mata pelajaran" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required />
            <button className="btn btn-primary join-item" disabled={create.isPending}>
              Tambah
            </button>
          </div>
        </Field>
        {create.error && <ErrorAlert error={create.error} />}
      </div>
    </SectionCard>
  );
}

export function ClassesTab() {
  const classes = useClasses();
  const { show, toast } = useToast();
  const total = classes.data?.reduce((sum, c) => sum + c.studentCount, 0) ?? 0;

  return (
    <>
      {classes.isPending && <TableSkeleton rows={3} cols={3} />}
      {classes.error && <ErrorAlert error={classes.error} />}
      {classes.data && (
        <SectionCard title="Daftar kelas" description={`${classes.data.length} kelas · ${total} siswa`} icon={School} padded={false} className="mb-6">
          {classes.data.length === 0 ? (
            <EmptyState icon={School} title="Belum ada kelas" description="Tambahkan kelas pertama dengan formulir di bawah." />
          ) : (
            <DataTable label="Daftar kelas">
              <thead>
                <tr>
                  <th>Kelas</th>
                  <th>Tingkat</th>
                  <th>Tahun ajaran</th>
                  <th className="w-72">Wali kelas</th>
                  <th className="text-right">Siswa</th>
                </tr>
              </thead>
              <tbody>
                {classes.data.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="bg-primary/10 text-primary rounded-field flex size-9 shrink-0 items-center justify-center text-sm font-semibold">
                          {c.name.replace(/^Kelas\s+/i, '')}
                        </span>
                        <span className="font-medium whitespace-nowrap">{c.name}</span>
                      </div>
                    </td>
                    <td>{c.gradeLevel}</td>
                    <td className="whitespace-nowrap">{c.academicYear}</td>
                    <td>
                      <HomeroomSelect classId={c.id} className={c.name} current={c.homeroomName} />
                    </td>
                    <td className="text-right font-semibold tabular-nums">{c.studentCount}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </SectionCard>
      )}
      <div className="grid items-start gap-6 md:grid-cols-2">
        <ClassForm onDone={show} />
        <SubjectForm onDone={show} />
      </div>
      {toast}
    </>
  );
}
