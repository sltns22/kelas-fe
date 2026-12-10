import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, CalendarClock, CircleCheck, Inbox, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { EmptyState, PageHeader, PersonCell, ScoreBadge, SectionCard, StatCard, StatusBadge } from '../../components/ui';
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
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PersonCell name={line.fullName} detail={`NIS ${line.nis}`} />
        <div className="flex items-center gap-2">
          {submitted ? (
            <StatusBadge tone="success" icon={CircleCheck}>
              Mengumpulkan {formatDateTime(line.submittedAt ?? '')}
            </StatusBadge>
          ) : line.score !== null ? (
            <StatusBadge tone="info">Dinilai langsung</StatusBadge>
          ) : (
            <StatusBadge tone="neutral">Belum mengumpulkan</StatusBadge>
          )}
          {!writable && line.score !== null && <ScoreBadge score={line.score} />}
        </div>
      </div>
      {line.content && (
        <blockquote className="bg-base-200 rounded-field border-base-300 border-l-4 px-4 py-3 whitespace-pre-line">{line.content}</blockquote>
      )}
      {writable && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            className="input w-full text-center text-lg font-medium tabular-nums sm:w-24"
            inputMode="decimal"
            placeholder="Nilai"
            aria-label={`Nilai ${line.fullName}`}
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
          <input className="input w-full flex-1" placeholder="Umpan balik untuk siswa (opsional)" aria-label={`Umpan balik ${line.fullName}`} maxLength={500} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
          <button className={`btn ${dirty ? 'btn-primary' : ''}`} disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            {save.isPending && <span className="loading loading-spinner loading-sm" />}
            Simpan
          </button>
        </div>
      )}
      {localError && <p className="text-error text-sm">{localError}</p>}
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
      <Link to="/tugas" className="btn btn-ghost btn-sm text-base-content/70 mb-3 -ml-3 print:hidden">
        <ArrowLeft size={16} aria-hidden="true" /> Semua tugas
      </Link>
      <PageHeader
        title={detail.data?.title ?? 'Memuat tugas'}
        description={detail.data ? `${detail.data.subjectName} · ${detail.data.className}` : undefined}
        icon={BookOpen}
      />
      {detail.error && <ErrorAlert error={detail.error} />}

      {detail.data && due && (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Mengumpulkan" icon={Inbox} value={`${detail.data.submittedCount}/${detail.data.studentCount}`} hint="siswa" />
            <StatCard label="Sudah dinilai" icon={CircleCheck} tone="success" value={`${graded}/${detail.data.studentCount}`} hint="siswa" />
            <StatCard
              label="Batas pengumpulan"
              icon={CalendarClock}
              tone={due.late ? 'error' : 'info'}
              value={<span className="text-2xl">{formatDate(detail.data.dueDate)}</span>}
              hint={due.text}
            />
          </div>
          {detail.data.description && (
            <SectionCard title="Petunjuk" className="mb-6">
              <p className="text-base-content/80 whitespace-pre-line">{detail.data.description}</p>
            </SectionCard>
          )}
        </>
      )}

      <SectionCard title="Pengumpulan siswa" description={writable ? 'Isi nilai 0 sampai 100 dan umpan balik, lalu simpan per siswa.' : undefined} icon={Users} padded={false}>
        {submissions.isPending && (
          <div className="p-4">
            <ListSkeleton rows={4} />
          </div>
        )}
        {submissions.error && (
          <div className="p-4">
            <ErrorAlert error={submissions.error} />
          </div>
        )}
        {submissions.data?.length === 0 && <EmptyState icon={Users} title="Belum ada siswa di kelas ini" />}
        <ul className="divide-base-200 divide-y">
          {submissions.data?.map((line) => (
            <GradeRow key={`${line.studentId}-${line.score ?? ''}-${line.feedback ?? ''}`} assignmentId={id} line={line} writable={writable} onSaved={() => show('Nilai tugas tersimpan')} />
          ))}
        </ul>
      </SectionCard>
      {toast}
    </>
  );
}
