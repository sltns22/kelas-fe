import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader, useToast } from '../../components/feedback';
import { dueLabel, formatDate, formatDateTime } from '../../lib/format';
import { canTeach } from '../auth/roles';
import { useMe } from '../auth/useAuth';

type Line = {
  studentId: string;
  nis: string;
  fullName: string;
  content: string | null;
  submittedAt: string | null;
  score: number | null;
  feedback: string | null;
};

function GradeRow({ assignmentId, line, writable, onSaved }: { assignmentId: string; line: Line; writable: boolean; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [score, setScore] = useState(line.score === null ? '' : String(line.score));
  const [feedback, setFeedback] = useState(line.feedback ?? '');
  const [localError, setLocalError] = useState<string | null>(null);
  const dirty = score !== (line.score === null ? '' : String(line.score)) || feedback !== (line.feedback ?? '');

  const save = useMutation({
    mutationFn: () => {
      const trimmed = score.trim();
      const value = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
      if (value !== null && (Number.isNaN(value) || value < 0 || value > 100)) {
        throw new Error('Nilai harus berupa angka 0 sampai 100.');
      }
      return unwrap(
        api.PUT('/api/assignments/{id}/grade', {
          params: { path: { id: assignmentId } },
          body: { studentId: line.studentId, score: value, feedback: feedback.trim() === '' ? null : feedback },
        }),
      );
    },
    onSuccess: () => {
      setLocalError(null);
      onSaved();
      void queryClient.invalidateQueries({ queryKey: ['submissions', assignmentId] });
      void queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
    onError: (err) => setLocalError(err.message),
  });

  const submitted = line.submittedAt !== null;

  return (
    <li className="bg-base-100 rounded-box p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{line.fullName}</p>
          <p className="text-base-content/60 text-xs">NIS {line.nis}</p>
        </div>
        {submitted ? (
          <span className="badge badge-success badge-soft">Mengumpulkan {formatDateTime(line.submittedAt ?? '')}</span>
        ) : line.score !== null ? (
          <span className="badge badge-info badge-soft">Dinilai langsung</span>
        ) : (
          <span className="badge badge-ghost">Belum mengumpulkan</span>
        )}
      </div>
      {line.content && <p className="bg-base-200 rounded-field mt-2 p-2 text-sm whitespace-pre-line">{line.content}</p>}
      {writable && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input className="input input-sm w-20" inputMode="decimal" placeholder="Nilai" aria-label={`Nilai ${line.fullName}`} value={score} onChange={(e) => setScore(e.target.value)} />
          <input className="input input-sm min-w-40 flex-1" placeholder="Umpan balik" aria-label={`Umpan balik ${line.fullName}`} maxLength={500} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          <button className="btn btn-sm btn-primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            Simpan
          </button>
        </div>
      )}
      {!writable && line.score !== null && <p className="mt-2 text-sm">Nilai: {line.score}</p>}
      {localError && <p className="text-error mt-1 text-sm">{localError}</p>}
    </li>
  );
}

export function AssignmentDetailPage() {
  const { id = '' } = useParams();
  const me = useMe();
  const { show, toast } = useToast();
  const writable = canTeach(me.roles);

  const submissions = useQuery({
    queryKey: ['submissions', id],
    queryFn: () => unwrap(api.GET('/api/assignments/{id}/submissions', { params: { path: { id } } })),
  });
  const detail = useQuery({
    queryKey: ['assignment', id],
    queryFn: () => unwrap(api.GET('/api/assignments/{id}', { params: { path: { id } } })),
  });
  const due = detail.data ? dueLabel(detail.data.dueDate) : null;
  const graded = submissions.data?.filter((s) => s.score !== null).length ?? 0;

  return (
    <>
      <PageHeader title={detail.data?.title ?? 'Pengumpulan tugas'}>
        <Link className="btn btn-sm" to="/tugas">
          Kembali
        </Link>
      </PageHeader>
      {detail.data && due && (
        <div className="bg-base-100 rounded-box mb-4 p-4 shadow-sm">
          <p className="text-base-content/70 text-sm">
            {detail.data.subjectName} · {detail.data.className} · batas {formatDate(detail.data.dueDate)}{' '}
            <span className={due.late ? 'text-error' : ''}>({due.text})</span>
          </p>
          {detail.data.description && <p className="mt-2 whitespace-pre-line">{detail.data.description}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="badge badge-ghost">
              {detail.data.submittedCount}/{detail.data.studentCount} mengumpulkan
            </span>
            <span className="badge badge-ghost">
              {graded}/{detail.data.studentCount} dinilai
            </span>
          </div>
        </div>
      )}
      {detail.error && <ErrorAlert error={detail.error} />}
      {submissions.isPending && <ListSkeleton />}
      {submissions.error && <ErrorAlert error={submissions.error} />}
      {submissions.data?.length === 0 && <EmptyState>Belum ada siswa di kelas ini.</EmptyState>}
      <ul className="flex flex-col gap-2">
        {submissions.data?.map((line) => (
          <GradeRow key={`${line.studentId}-${line.score ?? ''}-${line.feedback ?? ''}`} assignmentId={id} line={line} writable={writable} onSaved={() => show('Nilai tugas tersimpan')} />
        ))}
      </ul>
      {toast}
    </>
  );
}
