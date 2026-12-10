import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { addDays, dueLabel, formatDate, today } from '../../lib/format';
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
    <Modal open={open} title="Buat tugas atau PR" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <select className="select w-full" aria-label="Mata pelajaran" value={effectiveSubject} onChange={(e) => setSubjectId(e.target.value)}>
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input className="input w-full" placeholder="Judul tugas" aria-label="Judul tugas" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} required />
        <textarea className="textarea w-full" rows={3} placeholder="Petunjuk pengerjaan" aria-label="Petunjuk" maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        <fieldset className="fieldset">
          <legend className="fieldset-legend">Batas pengumpulan</legend>
          <input type="date" className="input w-full" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
        </fieldset>
        {create.error && <ErrorAlert error={create.error} />}
        <div className="modal-action">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={create.isPending || classId === ''}>
            {create.isPending && <span className="loading loading-spinner" />}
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
      <PageHeader title="Tugas dan PR">
        {writable && (
          <button className="btn btn-primary btn-sm" disabled={classId === ''} onClick={() => setCreating(true)}>
            <Plus size={16} /> Buat tugas
          </button>
        )}
      </PageHeader>
      <div className="mb-4">
        <ClassSelect value={classId} onChange={setClassId} />
      </div>

      {list.isPending && classId !== '' && <ListSkeleton />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && <EmptyState>Belum ada tugas untuk kelas ini.</EmptyState>}

      <ul className="flex flex-col gap-2">
        {list.data?.map((a) => {
          const due = dueLabel(a.dueDate);
          return (
            <li key={a.id}>
              <Link to={`/tugas/${a.id}`} className="bg-base-100 rounded-box block p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-base-content/60 text-sm">
                      {a.subjectName} · batas {formatDate(a.dueDate)}{' '}
                      <span className={due.late ? 'text-error' : ''}>({due.text})</span>
                    </p>
                  </div>
                  <span className="badge badge-ghost">
                    {a.submittedCount}/{a.studentCount} mengumpulkan
                  </span>
                </div>
                <progress className="progress progress-primary mt-2 w-full" value={a.submittedCount} max={Math.max(a.studentCount, 1)} aria-hidden="true" />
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
