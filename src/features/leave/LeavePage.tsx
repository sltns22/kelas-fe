import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { Tabs } from '../../components/Tabs';
import { addDays, formatDate, formatDateTime, today } from '../../lib/format';
import { useOwnStudents } from '../academic/queries';
import { canPublishReports, isStaff } from '../auth/roles';
import { useMe } from '../auth/useAuth';

type LeaveStatus = 'pending' | 'approved' | 'rejected';

const STATUS_LABEL: Record<LeaveStatus, { text: string; badge: string }> = {
  pending: { text: 'Menunggu', badge: 'badge-warning' },
  approved: { text: 'Disetujui', badge: 'badge-success' },
  rejected: { text: 'Ditolak', badge: 'badge-error' },
};

export const LEAVE_KEY = ['leave'] as const;

function useLeaveList(status?: LeaveStatus) {
  return useQuery({
    queryKey: [...LEAVE_KEY, status ?? 'all'],
    queryFn: () => unwrap(api.GET('/api/leave-requests', { params: { query: status ? { status } : {} } })),
  });
}

function RequestForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const students = useOwnStudents();
  const [studentId, setStudentId] = useState('');
  const [type, setType] = useState<'izin' | 'sakit'>('sakit');
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [reason, setReason] = useState('');
  const effectiveStudent = studentId || students.data?.[0]?.id || '';

  const create = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/leave-requests', { body: { studentId: effectiveStudent, type, dateFrom, dateTo, reason } })),
    onSuccess: () => {
      setReason('');
      onDone();
      void queryClient.invalidateQueries({ queryKey: LEAVE_KEY });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="card bg-base-100 mb-6 shadow-sm">
      <div className="card-body gap-2">
        <h2 className="card-title text-lg">Ajukan izin atau sakit</h2>
        {students.data && students.data.length > 1 && (
          <select className="select w-full" aria-label="Nama anak" value={effectiveStudent} onChange={(e) => setStudentId(e.target.value)}>
            {students.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>
        )}
        {students.data?.length === 1 && <p className="font-medium">{students.data[0]?.fullName}</p>}
        <div className="join w-full" role="group" aria-label="Jenis">
          <button type="button" className={`btn join-item flex-1 ${type === 'sakit' ? 'btn-warning' : ''}`} aria-pressed={type === 'sakit'} onClick={() => setType('sakit')}>
            Sakit
          </button>
          <button type="button" className={`btn join-item flex-1 ${type === 'izin' ? 'btn-info' : ''}`} aria-pressed={type === 'izin'} onClick={() => setType('izin')}>
            Izin
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Dari</legend>
            <input
              type="date"
              className="input w-full"
              value={dateFrom}
              min={addDays(today(), -30)}
              onChange={(e) => {
                setDateFrom(e.target.value);
                if (dateTo < e.target.value) setDateTo(e.target.value);
              }}
              required
            />
          </fieldset>
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Sampai</legend>
            <input type="date" className="input w-full" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} required />
          </fieldset>
        </div>
        <textarea className="textarea w-full" rows={2} placeholder="Alasan" aria-label="Alasan" minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required />
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending || effectiveStudent === ''}>
          {create.isPending && <span className="loading loading-spinner" />}
          Kirim pengajuan
        </button>
      </div>
    </form>
  );
}

type LeaveItem = NonNullable<ReturnType<typeof useLeaveList>['data']>[number];

function DecisionDialog({ leave, onClose, onDone }: { leave: LeaveItem | null; onClose: () => void; onDone: (text: string) => void }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');

  const decide = useMutation({
    mutationFn: (decision: 'approved' | 'rejected') =>
      unwrap(
        api.POST('/api/leave-requests/{id}/decision', {
          params: { path: { id: leave?.id ?? '' } },
          body: { decision, note: note.trim() === '' ? null : note },
        }),
      ),
    onSuccess: (result) => {
      setNote('');
      onDone(result.status === 'approved' ? 'Izin disetujui, absensi tercatat' : 'Izin ditolak');
      onClose();
      void queryClient.invalidateQueries({ queryKey: LEAVE_KEY });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
  });

  return (
    <Modal
      open={leave !== null}
      title="Putuskan pengajuan"
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-error btn-soft" disabled={decide.isPending} onClick={() => decide.mutate('rejected')}>
            Tolak
          </button>
          <button className="btn btn-success" disabled={decide.isPending} onClick={() => decide.mutate('approved')}>
            {decide.isPending && <span className="loading loading-spinner" />}
            Setujui
          </button>
        </>
      }
    >
      {leave && (
        <div className="flex flex-col gap-2">
          <p>
            <span className="font-semibold">{leave.studentName}</span> ({leave.className ?? '-'}) · {leave.type} ·{' '}
            {formatDate(leave.dateFrom)}
            {leave.dateTo !== leave.dateFrom ? ` sampai ${formatDate(leave.dateTo)}` : ''}
          </p>
          <p className="text-base-content/70">{leave.reason}</p>
          <textarea className="textarea w-full" rows={2} placeholder="Catatan (opsional)" aria-label="Catatan keputusan" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-base-content/60 text-xs">Bila disetujui, kehadiran siswa pada tanggal itu tercatat otomatis (hari Minggu dilewati).</p>
          {decide.error && <ErrorAlert error={decide.error} />}
        </div>
      )}
    </Modal>
  );
}

export function LeavePage() {
  const me = useMe();
  const { show, toast } = useToast();
  const reviewer = canPublishReports(me.roles);
  const staff = isStaff(me.roles);
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [deciding, setDeciding] = useState<LeaveItem | null>(null);
  const list = useLeaveList(reviewer && tab === 'pending' ? 'pending' : undefined);

  return (
    <>
      <PageHeader title="Izin dan sakit" />
      {!staff && <RequestForm onDone={() => show('Pengajuan terkirim')} />}

      {reviewer && (
        <Tabs
          tabs={[
            { id: 'pending', label: 'Menunggu' },
            { id: 'all', label: 'Semua' },
          ]}
          active={tab}
          onChange={setTab}
        />
      )}

      {list.isPending && <ListSkeleton />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && (
        <EmptyState>{reviewer && tab === 'pending' ? 'Tidak ada pengajuan yang menunggu.' : 'Belum ada pengajuan.'}</EmptyState>
      )}

      <ul className="flex flex-col gap-2">
        {list.data?.map((l) => (
          <li key={l.id} className="bg-base-100 rounded-box flex flex-wrap items-start justify-between gap-2 p-3 shadow-sm">
            <div>
              <p className="font-medium">
                {l.studentName} <span className="text-base-content/60 text-sm">{l.className}</span>
              </p>
              <p className="text-sm">
                <span className="capitalize">{l.type}</span> · {formatDate(l.dateFrom)}
                {l.dateTo !== l.dateFrom ? ` sampai ${formatDate(l.dateTo)}` : ''}
              </p>
              <p className="text-base-content/70 text-sm">{l.reason}</p>
              {l.decisionNote && <p className="text-base-content/60 text-sm">Catatan: {l.decisionNote}</p>}
              <p className="text-base-content/50 text-xs">
                Diajukan {formatDateTime(l.createdAt)}
                {l.requestedByName ? ` oleh ${l.requestedByName}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`badge ${STATUS_LABEL[l.status].badge}`}>{STATUS_LABEL[l.status].text}</span>
              {reviewer && l.status === 'pending' && (
                <button className="btn btn-sm btn-primary" onClick={() => setDeciding(l)}>
                  Putuskan
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <DecisionDialog leave={deciding} onClose={() => setDeciding(null)} onDone={show} />
      {toast}
    </>
  );
}
