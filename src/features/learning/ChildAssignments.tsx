import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CalendarClock, ChevronRight, MessageSquareText } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { EmptyState, Field, SectionCard, StatusBadge } from '../../components/ui';
import { dueLabel, formatDate, formatDateTime } from '../../lib/format';
import { subjectTone, type Tone } from '../../lib/tone';

type Item = {
  id: string;
  subjectName: string;
  title: string;
  description: string;
  dueDate: string;
  content: string | null;
  submittedAt: string | null;
  score: number | null;
  feedback: string | null;
};

function statusOf(item: Item): { text: string; tone: Tone } {
  if (item.score !== null) return { text: `Nilai ${item.score}`, tone: 'success' };
  if (item.submittedAt) return { text: 'Sudah dikumpulkan', tone: 'info' };
  return dueLabel(item.dueDate).late ? { text: 'Terlambat', tone: 'error' } : { text: 'Belum dikumpulkan', tone: 'warning' };
}

function SubmitDialog({ studentId, item, onClose, onDone }: { studentId: string; item: Item | null; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');

  const submit = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/api/assignments/{id}/submission', {
          params: { path: { id: item?.id ?? '' } },
          body: { studentId, content },
        }),
      ),
    onSuccess: () => {
      setContent('');
      onDone();
      onClose();
      void queryClient.invalidateQueries({ queryKey: ['student-assignments', studentId] });
    },
  });

  const graded = item?.score !== null && item?.score !== undefined;

  return (
    <Modal
      open={item !== null}
      title={item?.title ?? ''}
      description={item ? `${item.subjectName} · batas ${formatDate(item.dueDate)}` : undefined}
      onClose={onClose}
      actions={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Tutup
          </button>
          {!graded && (
            <button className="btn btn-primary" disabled={submit.isPending || content.trim() === ''} onClick={() => submit.mutate()}>
              {submit.isPending && <span className="loading loading-spinner loading-sm" />}
              {item?.submittedAt ? 'Kumpulkan ulang' : 'Kumpulkan'}
            </button>
          )}
        </>
      }
    >
      {item && (
        <div className="flex flex-col gap-4">
          {item.description && <p className="whitespace-pre-line">{item.description}</p>}
          {item.submittedAt && (
            <div className="bg-base-200 rounded-field px-4 py-3">
              <p className="text-base-content/70 mb-1 text-sm">Dikumpulkan {formatDateTime(item.submittedAt)}</p>
              <p className="whitespace-pre-line">{item.content}</p>
            </div>
          )}
          {item.feedback && (
            <div className="bg-info/10 rounded-field flex gap-3 px-4 py-3">
              <MessageSquareText size={20} className="text-info mt-0.5 shrink-0" aria-hidden="true" />
              <p>
                <span className="font-semibold">Umpan balik guru:</span> {item.feedback}
              </p>
            </div>
          )}
          {graded ? (
            <p className="font-medium">Sudah dinilai, jawaban tidak bisa diubah lagi.</p>
          ) : (
            <Field label="Jawaban">
              <textarea className="textarea w-full" rows={4} maxLength={4000} placeholder="Tulis jawaban atau keterangan pengerjaan" aria-label="Jawaban" value={content} onChange={(e) => setContent(e.target.value)} />
            </Field>
          )}
          {submit.error && <ErrorAlert error={submit.error} />}
        </div>
      )}
    </Modal>
  );
}

export function ChildAssignments({ studentId }: { studentId: string }) {
  const { show, toast } = useToast();
  const [open, setOpen] = useState<Item | null>(null);
  const list = useQuery({
    queryKey: ['student-assignments', studentId],
    queryFn: () => unwrap(api.GET('/api/students/{id}/assignments', { params: { path: { id: studentId } } })),
  });

  if (list.isPending) return <ListSkeleton rows={3} />;
  if (list.error) return <ErrorAlert error={list.error} />;
  if (list.data.length === 0) {
    return (
      <SectionCard>
        <EmptyState icon={BookOpen} title="Belum ada tugas" description="Tugas dan PR dari guru akan muncul di sini." />
      </SectionCard>
    );
  }

  return (
    <>
      <ul className="card bg-base-100 border-base-300 divide-base-200 divide-y border shadow-sm">
        {list.data.map((item) => {
          const status = statusOf(item);
          const due = dueLabel(item.dueDate);
          const tone = subjectTone(item.subjectName);
          return (
            <li key={item.id}>
              <button className="hover:bg-base-200/60 flex w-full items-center gap-4 px-5 py-4 text-left transition-colors duration-150" onClick={() => setOpen(item)}>
                <span className={`hidden h-12 w-1.5 shrink-0 rounded-full sm:block ${tone.dot}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-base-content/70 text-sm font-medium">{item.subjectName}</p>
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-base-content/70 mt-0.5 flex items-center gap-1.5 text-sm">
                    <CalendarClock size={15} aria-hidden="true" />
                    Batas {formatDate(item.dueDate)}
                    {!item.submittedAt && item.score === null && <span className={due.late ? 'text-error font-medium' : ''}>({due.text})</span>}
                  </p>
                </div>
                <StatusBadge tone={status.tone}>{status.text}</StatusBadge>
                <ChevronRight size={18} className="text-base-content/40 hidden shrink-0 sm:block" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <SubmitDialog key={open?.id ?? 'none'} studentId={studentId} item={open} onClose={() => setOpen(null)} onDone={() => show('Tugas dikumpulkan')} />
      {toast}
    </>
  );
}
