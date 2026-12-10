import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CalendarClock, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { CardGridSkeleton, ErrorAlert, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { EmptyState, Field, FilterBar, PageHeader, SectionCard, StatusBadge } from '../../components/ui';
import { addDays, dueLabel, formatDate, today } from '../../lib/format';
import { subjectTone } from '../../lib/tone';
import { useSubjects } from '../academic/queries';
import { canTeach } from '../auth/roles';
import { useMe } from '../auth/useAuth';

function CreateDialog({ open, classId, onClose, onDone }: { open: boolean; classId: string; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient();
  const subjects = useSubjects();
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(addDays(today(), 3));
  const effectiveSubject = subjectId || subjects.data?.[0]?.id || '';

  const create = useMutation({
    mutationFn: () => unwrap(api.POST('/api/assignments', { body: { classId, subjectId: effectiveSubject, title, description, dueDate } })),
    onSuccess: () => {
      setTitle('');
      setDescription('');
      onDone();
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Modal open={open} title="Buat tugas atau PR" description="Siswa dan orang tua langsung melihat tugas ini." onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Mata pelajaran">
          <select className="select w-full" aria-label="Mata pelajaran" value={effectiveSubject} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Judul">
          <input className="input w-full" placeholder="Contoh: PR Pecahan halaman 24" aria-label="Judul tugas" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Field label="Petunjuk pengerjaan">
          <textarea className="textarea w-full" rows={3} aria-label="Petunjuk" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Batas pengumpulan">
          <input type="date" className="input w-full" aria-label="Batas pengumpulan" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
        </Field>
        {create.error && <ErrorAlert error={create.error} />}
        <div className="modal-action mt-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={create.isPending || classId === ''}>
            {create.isPending && <span className="loading loading-spinner loading-sm" />}
            Simpan tugas
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AssignmentsPage() {
  const me = useMe();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const [creating, setCreating] = useState(false);
  const writable = canTeach(me.roles);

  const list = useQuery({
    queryKey: ['assignments', classId],
    queryFn: () => unwrap(api.GET('/api/assignments', { params: { query: { classId } } })),
    enabled: classId !== '',
  });

  return (
    <>
      <PageHeader
        title="Tugas dan PR"
        description="Beri tugas, pantau pengumpulan, dan beri nilai."
        icon={BookOpen}
        actions={
          writable && (
            <button className="btn btn-primary" disabled={classId === ''} onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> Buat tugas
            </button>
          )
        }
      />
      <FilterBar>
        <Field label="Kelas">
          <ClassSelect value={classId} onChange={setClassId} />
        </Field>
        {list.data && list.data.length > 0 && (
          <p className="text-base-content/70 sm:ml-auto sm:self-center">{list.data.length} tugas</p>
        )}
      </FilterBar>

      {list.isPending && classId !== '' && <CardGridSkeleton />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={BookOpen} title="Belum ada tugas untuk kelas ini" description={writable ? 'Tekan tombol di kanan atas untuk memberi tugas atau PR pertama.' : undefined} />
        </SectionCard>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.data?.map((a) => {
          const due = dueLabel(a.dueDate);
          const tone = subjectTone(a.subjectName);
          const percent = Math.round((a.submittedCount / Math.max(a.studentCount, 1)) * 100);
          const daysLeft = due.late ? -1 : due.text === 'hari ini' ? 0 : 1;
          return (
            <li key={a.id}>
              <Link
                to={`/tugas/${a.id}`}
                className="card bg-base-100 border-base-300 hover:border-primary/40 h-full border shadow-sm transition-colors duration-150 hover:shadow-md"
              >
                <div className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`badge border-0 font-medium ${tone.soft}`}>{a.subjectName}</span>
                    {daysLeft < 0 ? (
                      <StatusBadge tone="error">Lewat batas</StatusBadge>
                    ) : daysLeft === 0 ? (
                      <StatusBadge tone="warning">Hari ini</StatusBadge>
                    ) : null}
                  </div>
                  <p className="text-lg leading-snug font-semibold">{a.title}</p>
                  <p className="text-base-content/70 flex items-center gap-2 text-sm">
                    <CalendarClock size={16} aria-hidden="true" />
                    Batas {formatDate(a.dueDate)} <span className={due.late ? 'text-error font-medium' : ''}>({due.text})</span>
                  </p>
                  <div className="mt-auto pt-2">
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="text-base-content/70">Mengumpulkan</span>
                      <span className="font-semibold tabular-nums">
                        {a.submittedCount}/{a.studentCount}
                      </span>
                    </div>
                    <progress className="progress progress-primary h-2 w-full" value={percent} max={100} aria-label={`${percent} persen mengumpulkan`} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <CreateDialog open={creating} classId={classId} onClose={() => setCreating(false)} onDone={() => show('Tugas dibuat')} />
      {toast}
    </>
  );
}
