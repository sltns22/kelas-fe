import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { DAY_NAMES, isoWeekday, today } from '../../lib/format';
import { useOwnStudents, useSubjects } from '../academic/queries';
import { isAdmin, isStaff } from '../auth/roles';
import { useMe } from '../auth/useAuth';

const DAYS = [1, 2, 3, 4, 5, 6] as const;

type Entry = { id: string; dayOfWeek: number; startTime: string; endTime: string; subjectName: string; teacherName: string | null };

function ChildClassSelect({ value, onChange }: { value: string; onChange: (classId: string) => void }) {
  const students = useOwnStudents();
  const options = [...new Map((students.data ?? []).filter((s) => s.classId).map((s) => [s.classId ?? '', s])).values()];
  const first = options[0]?.classId ?? '';

  useEffect(() => {
    if (!value && first) onChange(first);
  }, [value, first, onChange]);

  if (students.isPending) return <ListSkeleton rows={1} />;
  if (options.length === 0) return <EmptyState>Belum ada siswa yang terhubung dengan akun ini.</EmptyState>;
  return (
    <select className="select w-full sm:w-72" aria-label="Kelas" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((s) => (
        <option key={s.classId} value={s.classId ?? ''}>
          {s.className} ({s.fullName})
        </option>
      ))}
    </select>
  );
}

function AddDialog({ open, classId, onClose, onDone }: { open: boolean; classId: string; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient();
  const subjects = useSubjects();
  const users = useQuery({ queryKey: ['admin-users'], queryFn: () => unwrap(api.GET('/api/admin/users')), enabled: open });
  const teachers = users.data?.filter((u) => u.isActive && u.roles.some((r) => r === 'teacher' || r === 'homeroom_teacher')) ?? [];
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [day, setDay] = useState(1);
  const [start, setStart] = useState('07:30');
  const [end, setEnd] = useState('09:00');
  const effectiveSubject = subjectId || subjects.data?.[0]?.id || '';

  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/schedule', {
          body: { classId, subjectId: effectiveSubject, teacherUserId: teacherId || null, dayOfWeek: day, startTime: start, endTime: end },
        }),
      ),
    onSuccess: () => {
      onDone();
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['schedule', classId] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <Modal open={open} title="Tambah jam pelajaran" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <select className="select w-full" aria-label="Hari" value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {DAY_NAMES[d]}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input type="time" className="input w-full" aria-label="Jam mulai" value={start} onChange={(e) => setStart(e.target.value)} required />
          <input type="time" className="input w-full" aria-label="Jam selesai" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </div>
        <select className="select w-full" aria-label="Mata pelajaran" value={effectiveSubject} onChange={(e) => setSubjectId(e.target.value)}>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select className="select w-full" aria-label="Guru" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
          <option value="">Guru belum ditentukan</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName}
            </option>
          ))}
        </select>
        {add.error && <ErrorAlert error={add.error} />}
        <div className="modal-action">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={add.isPending}>
            Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function SchedulePage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const staff = isStaff(me.roles);
  const admin = isAdmin(me.roles);
  const [classId, setClassId] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Entry | null>(null);

  const schedule = useQuery({
    queryKey: ['schedule', classId],
    queryFn: () => unwrap(api.GET('/api/schedule', { params: { query: { classId } } })),
    enabled: classId !== '',
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.DELETE('/api/schedule/{id}', { params: { path: { id } } }),
    onSuccess: () => {
      setRemoving(null);
      show('Jam pelajaran dihapus');
      void queryClient.invalidateQueries({ queryKey: ['schedule', classId] });
    },
  });

  const byDay = (day: number): Entry[] => schedule.data?.filter((e) => e.dayOfWeek === day) ?? [];
  const todayDay = isoWeekday(today());

  return (
    <>
      <PageHeader title="Jadwal pelajaran">
        {admin && (
          <button className="btn btn-primary btn-sm" disabled={classId === ''} onClick={() => setAdding(true)}>
            <Plus size={16} /> Tambah jam
          </button>
        )}
      </PageHeader>
      <div className="mb-4">{staff ? <ClassSelect value={classId} onChange={setClassId} /> : <ChildClassSelect value={classId} onChange={setClassId} />}</div>

      {schedule.isPending && classId !== '' && <ListSkeleton />}
      {schedule.error && <ErrorAlert error={schedule.error} />}
      {schedule.data?.length === 0 && <EmptyState>Jadwal kelas ini belum diisi.</EmptyState>}

      {schedule.data && schedule.data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const entries = byDay(day);
            if (entries.length === 0) return null;
            return (
              <section key={day} className={`card bg-base-100 shadow-sm ${day === todayDay ? 'ring-primary ring-2' : ''}`} aria-current={day === todayDay ? 'date' : undefined}>
                <div className="card-body gap-2 p-4">
                  <h2 className="flex items-center justify-between font-semibold">
                    {DAY_NAMES[day]}
                    {day === todayDay && <span className="badge badge-primary badge-sm">Hari ini</span>}
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {entries.map((e) => (
                      <li key={e.id} className="bg-base-200 rounded-field flex items-start justify-between gap-2 p-2">
                        <div>
                          <p className="text-base-content/60 text-xs">
                            {e.startTime} - {e.endTime}
                          </p>
                          <p className="font-medium">{e.subjectName}</p>
                          {e.teacherName && <p className="text-base-content/60 text-xs">{e.teacherName}</p>}
                        </div>
                        {admin && (
                          <button className="btn btn-ghost btn-xs" aria-label={`Hapus ${e.subjectName} ${DAY_NAMES[day]} ${e.startTime}`} onClick={() => setRemoving(e)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {admin && <AddDialog open={adding} classId={classId} onClose={() => setAdding(false)} onDone={() => show('Jam pelajaran ditambahkan')} />}
      <ConfirmDialog
        open={removing !== null}
        title="Hapus jam pelajaran?"
        message={removing ? `${removing.subjectName}, ${DAY_NAMES[removing.dayOfWeek]} ${removing.startTime} - ${removing.endTime}.` : ''}
        confirmLabel="Hapus"
        danger
        busy={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
      {toast}
    </>
  );
}
