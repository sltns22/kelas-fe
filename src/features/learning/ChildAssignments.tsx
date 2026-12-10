import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { dueLabel, formatDate, formatDateTime } from '../../lib/format';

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

function statusOf(item: Item): { text: string; badge: string } {
  if (item.score !== null) return { text: `Nilai ${item.score}`, badge: 'badge-success' };
  if (item.submittedAt) return { text: 'Sudah dikumpulkan', badge: 'badge-info' };
  return dueLabel(item.dueDate).late ? { text: 'Terlambat', badge: 'badge-error' } : { text: 'Belum dikumpulkan', badge: 'badge-warning' };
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
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            Tutup
          </button>
          {!graded && (
            <button className="btn btn-primary" disabled={submit.isPending || content.trim() === ''} onClick={() => submit.mutate()}>
              {submit.isPending && <span className="loading loading-spinner" />}
              Kumpulkan
            </button>
          )}
        </>
      }
    >
      {item && (
        <div className="flex flex-col gap-2">
          <p className="text-base-content/70 text-sm">
            {item.subjectName} · batas {formatDate(item.dueDate)}
          </p>
          {item.description && <p className="whitespace-pre-line">{item.description}</p>}
          {item.submittedAt && (
            <div className="bg-base-200 rounded-field p-2 text-sm">
              <p className="text-base-content/60 text-xs">Dikumpulkan {formatDateTime(item.submittedAt)}</p>
              <p className="whitespace-pre-line">{item.content}</p>
            </div>
          )}
          {item.feedback && <p className="text-sm">Umpan balik guru: {item.feedback}</p>}
          {graded ? (
            <p className="text-sm font-medium">Sudah dinilai, jawaban tidak bisa diubah lagi.</p>
          ) : (
            <textarea className="textarea w-full" rows={4} maxLength={4000} placeholder="Tulis jawaban atau keterangan pengerjaan" aria-label="Jawaban" value={content} onChange={(e) => setContent(e.target.value)} />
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
  if (list.data.length === 0) return <EmptyState>Belum ada tugas.</EmptyState>;

  return (
    <>
      <ul className="flex flex-col gap-2">
        {list.data.map((item) => {
          const status = statusOf(item);
          const due = dueLabel(item.dueDate);
          return (
            <li key={item.id}>
              <button className="bg-base-100 rounded-box w-full p-3 text-left shadow-sm" onClick={() => setOpen(item)}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-base-content/60 text-sm">
                      {item.subjectName} · batas {formatDate(item.dueDate)}{' '}
                      {!item.submittedAt && item.score === null && <span className={due.late ? 'text-error' : ''}>({due.text})</span>}
                    </p>
                  </div>
                  <span className={`badge ${status.badge}`}>{status.text}</span>
                </div>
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
