import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Plus, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { CardGridSkeleton, ErrorAlert, useToast } from '../../components/feedback';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { EmptyState, Field, FilterBar, PageHeader, SectionCard } from '../../components/ui';
import { DAY_NAMES, isoWeekday, today } from '../../lib/format';
import { subjectTone } from '../../lib/tone';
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

  if (students.isPending) return <div className="skeleton h-[2.8125rem] w-full sm:w-72" role="status" aria-label="Memuat" />;
  if (options.length === 0) return <p className="text-base-content/70">Belum ada siswa yang terhubung dengan akun ini.</p>;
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
    <Modal open={open} title="Tambah jam pelajaran" description="Jam yang bentrok dengan jadwal lain akan ditolak." onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Hari">
          <select className="select w-full" aria-label="Hari" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {DAY_NAMES[d]}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mulai">
            <input type="time" className="input w-full" aria-label="Jam mulai" value={start} onChange={(e) => setStart(e.target.value)} required />
          </Field>
          <Field label="Selesai">
            <input type="time" className="input w-full" aria-label="Jam selesai" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </Field>
        </div>
        <Field label="Mata pelajaran">
          <select className="select w-full" aria-label="Mata pelajaran" value={effectiveSubject} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Guru">
          <select className="select w-full" aria-label="Guru" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
            <option value="">Guru belum ditentukan</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
        </Field>
        {add.error && <ErrorAlert error={add.error} />}
        <div className="modal-action mt-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={add.isPending}>
            {add.isPending && <span className="loading loading-spinner loading-sm" />}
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
      <PageHeader
        title="Jadwal pelajaran"
        description="Jadwal mingguan per kelas. Hari ini ditandai."
        icon={CalendarDays}
        actions={
          admin && (
            <button className="btn btn-primary" disabled={classId === ''} onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" /> Tambah jam
            </button>
          )
        }
      />
      <FilterBar>
        <Field label={staff ? 'Kelas' : 'Kelas anak'}>{staff ? <ClassSelect value={classId} onChange={setClassId} /> : <ChildClassSelect value={classId} onChange={setClassId} />}</Field>
      </FilterBar>

      {schedule.isPending && classId !== '' && <CardGridSkeleton count={6} />}
      {schedule.error && <ErrorAlert error={schedule.error} />}
      {schedule.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={CalendarDays} title="Jadwal kelas ini belum diisi" description={admin ? 'Tekan Tambah jam untuk mengisi jadwal.' : 'Admin sekolah belum mengisi jadwal.'} />
        </SectionCard>
      )}

      {schedule.data && schedule.data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {DAYS.map((day) => {
            const entries = byDay(day);
            const isToday = day === todayDay;
            return (
              <section
                key={day}
                className={`card bg-base-100 border shadow-sm ${isToday ? 'border-primary ring-primary/20 ring-4' : 'border-base-300'}`}
                aria-current={isToday ? 'date' : undefined}
                aria-labelledby={`hari-${day}`}
              >
                <div className="border-base-200 flex items-center justify-between gap-2 border-b px-5 py-3">
                  <h2 id={`hari-${day}`} className="text-lg font-semibold">
                    {DAY_NAMES[day]}
                  </h2>
                  {isToday ? (
                    <span className="badge badge-primary">Hari ini</span>
                  ) : (
                    <span className="text-base-content/60 text-sm">{entries.length > 0 ? `${entries.length} jam` : 'Kosong'}</span>
                  )}
                </div>
                {entries.length === 0 ? (
                  <p className="text-base-content/60 px-5 py-6 text-sm">Tidak ada jam pelajaran.</p>
                ) : (
                  <ul className="flex flex-col gap-2 p-3">
                    {entries.map((e) => (
                      <li key={e.id} className={`bg-base-200/60 rounded-field flex items-start gap-3 border-l-4 px-3 py-2.5 ${subjectTone(e.subjectName).bar}`}>
                        <div className="w-14 shrink-0 text-sm leading-tight tabular-nums">
                          <p className="font-semibold">{e.startTime}</p>
                          <p className="text-base-content/60">{e.endTime}</p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="leading-snug font-semibold">{e.subjectName}</p>
                          {e.teacherName && (
                            <p className="text-base-content/70 mt-0.5 flex items-center gap-1 text-sm">
                              <UserRound size={14} aria-hidden="true" /> {e.teacherName}
                            </p>
                          )}
                        </div>
                        {admin && (
                          <button className="btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-error" aria-label={`Hapus ${e.subjectName} ${DAY_NAMES[day]} ${e.startTime}`} onClick={() => setRemoving(e)}>
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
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
