import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, Clock, Inbox, MailCheck, Send, Stethoscope } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { Modal } from '../../components/Modal';
import { Tabs } from '../../components/Tabs';
import { EmptyState, Field, PageHeader, PersonCell, SectionCard, StatusBadge } from '../../components/ui';
import { addDays, formatDate, formatDateTime, today } from '../../lib/format';
import type { Tone } from '../../lib/tone';
import { useOwnStudents } from '../academic/queries';
import { canPublishReports, isStaff } from '../auth/roles';
import { useMe } from '../auth/useAuth';

type LeaveStatus = 'pending' | 'approved' | 'rejected';

const STATUS_LABEL: Record<LeaveStatus, { text: string; tone: Tone }> = {
  pending: { text: 'Menunggu', tone: 'warning' },
  approved: { text: 'Disetujui', tone: 'success' },
  rejected: { text: 'Ditolak', tone: 'error' },
};

const TYPE_LABEL = { sakit: { text: 'Sakit', tone: 'warning' }, izin: { text: 'Izin', tone: 'info' } } as const satisfies Record<string, { text: string; tone: Tone }>;

export const LEAVE_KEY = ['leave'] as const;

function useLeaveList(status?: LeaveStatus, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...LEAVE_KEY, status ?? 'all'],
    queryFn: () => unwrap(api.GET('/api/leave-requests', { params: { query: status ? { status } : {} } })),
  });
}

const dateRange = (from: string, to: string) => (from === to ? formatDate(from) : `${formatDate(from)} sampai ${formatDate(to)}`);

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
    mutationFn: () => unwrap(api.POST('/api/leave-requests', { body: { studentId: effectiveStudent, type, dateFrom, dateTo, reason } })),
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

  const only = students.data?.length === 1 ? students.data[0] : undefined;

  return (
    <SectionCard as="form" onSubmit={submit} title="Ajukan izin atau sakit" description="Wali kelas akan memeriksa dan memutuskan." icon={Send}>
      <div className="flex flex-col gap-4">
        {students.data && students.data.length > 1 && (
          <Field label="Nama anak">
            <select className="select w-full" aria-label="Nama anak" value={effectiveStudent} onChange={(e) => setStudentId(e.target.value)}>
              {students.data.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </select>
          </Field>
        )}
        {only && (
          <div className="bg-base-200 rounded-field px-4 py-3">
            <PersonCell name={only.fullName} detail={only.className ?? undefined} />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-base-content/80 text-sm font-medium" id="jenis-izin">
            Jenis
          </span>
          <div className="bg-base-200 rounded-field grid grid-cols-2 gap-1 p-1" role="group" aria-labelledby="jenis-izin">
            <button type="button" className={`btn h-11 border-0 shadow-none ${type === 'sakit' ? 'btn-warning' : 'btn-ghost'}`} aria-pressed={type === 'sakit'} onClick={() => setType('sakit')}>
              <Stethoscope size={18} aria-hidden="true" /> Sakit
            </button>
            <button type="button" className={`btn h-11 border-0 shadow-none ${type === 'izin' ? 'btn-info' : 'btn-ghost'}`} aria-pressed={type === 'izin'} onClick={() => setType('izin')}>
              <MailCheck size={18} aria-hidden="true" /> Izin
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dari">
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
          </Field>
          <Field label="Sampai">
            <input type="date" className="input w-full" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} required />
          </Field>
        </div>
        <Field label="Alasan">
          <textarea className="textarea w-full" rows={3} placeholder="Contoh: demam sejak semalam" minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} required />
        </Field>
        {create.error && <ErrorAlert error={create.error} />}
        <button className="btn btn-primary" disabled={create.isPending || effectiveStudent === ''}>
          {create.isPending && <span className="loading loading-spinner loading-sm" />}
          Kirim pengajuan
        </button>
      </div>
    </SectionCard>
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
      void queryClient.invalidateQueries({ queryKey: ['attendance-summary'] });
    },
  });

  return (
    <Modal
      open={leave !== null}
      title="Putuskan pengajuan"
      onClose={onClose}
      actions={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-error btn-soft" disabled={decide.isPending} onClick={() => decide.mutate('rejected')}>
            Tolak
          </button>
          <button className="btn btn-success" disabled={decide.isPending} onClick={() => decide.mutate('approved')}>
            {decide.isPending && <span className="loading loading-spinner loading-sm" />}
            Setujui
          </button>
        </>
      }
    >
      {leave && (
        <div className="flex flex-col gap-4">
          <div className="bg-base-200 rounded-field flex flex-col gap-3 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <PersonCell name={leave.studentName} detail={leave.className ?? '-'} />
              <StatusBadge tone={TYPE_LABEL[leave.type].tone}>{TYPE_LABEL[leave.type].text}</StatusBadge>
            </div>
            <p className="flex items-center gap-2 text-sm">
              <CalendarRange size={16} aria-hidden="true" /> {dateRange(leave.dateFrom, leave.dateTo)}
            </p>
            <p className="text-base-content/80">{leave.reason}</p>
          </div>
          <Field label="Catatan (opsional)">
            <textarea className="textarea w-full" rows={2} aria-label="Catatan keputusan" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="text-base-content/70 text-sm">Bila disetujui, kehadiran siswa pada tanggal itu tercatat otomatis (hari Minggu dilewati).</p>
          {decide.error && <ErrorAlert error={decide.error} />}
        </div>
      )}
    </Modal>
  );
}

function LeaveList({ items, reviewer, onDecide }: { items: LeaveItem[]; reviewer: boolean; onDecide: (l: LeaveItem) => void }) {
  return (
    <ul className="card bg-base-100 border-base-300 divide-base-200 divide-y border shadow-sm">
      {items.map((l) => (
        <li key={l.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <PersonCell name={l.studentName} detail={l.className ?? undefined} />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge tone={TYPE_LABEL[l.type].tone}>{TYPE_LABEL[l.type].text}</StatusBadge>
              <span className="flex items-center gap-1.5">
                <CalendarRange size={16} className="text-base-content/60" aria-hidden="true" />
                {dateRange(l.dateFrom, l.dateTo)}
              </span>
            </div>
            <p className="text-base-content/80 mt-2">{l.reason}</p>
            {l.decisionNote && <p className="text-base-content/70 mt-1 text-sm">Catatan: {l.decisionNote}</p>}
            <p className="text-base-content/60 mt-2 flex items-center gap-1.5 text-sm">
              <Clock size={14} aria-hidden="true" />
              Diajukan {formatDateTime(l.createdAt)}
              {l.requestedByName ? ` oleh ${l.requestedByName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:flex-col sm:items-end">
            <StatusBadge tone={STATUS_LABEL[l.status].tone}>{STATUS_LABEL[l.status].text}</StatusBadge>
            {reviewer && l.status === 'pending' && (
              <button className="btn btn-primary btn-sm ml-auto sm:ml-0" onClick={() => onDecide(l)}>
                Putuskan
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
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
  const pendingCount = useLeaveList('pending', reviewer).data?.length;

  const content = (
    <>
      {list.isPending && <ListSkeleton rows={3} />}
      {list.error && <ErrorAlert error={list.error} />}
      {list.data?.length === 0 && (
        <SectionCard>
          <EmptyState
            icon={Inbox}
            title={reviewer && tab === 'pending' ? 'Tidak ada pengajuan yang menunggu' : 'Belum ada pengajuan'}
            description={staff ? 'Pengajuan dari orang tua akan muncul di sini.' : 'Riwayat pengajuan Anda akan muncul di sini.'}
          />
        </SectionCard>
      )}
      {list.data && list.data.length > 0 && <LeaveList items={list.data} reviewer={reviewer} onDecide={setDeciding} />}
    </>
  );

  return (
    <>
      <PageHeader
        title="Izin dan sakit"
        description={staff ? 'Periksa pengajuan dari orang tua. Yang disetujui langsung tercatat di absensi.' : 'Kabari sekolah bila anak tidak bisa masuk.'}
        icon={MailCheck}
      />
      {staff ? (
        <>
          {reviewer && (
            <Tabs
              tabs={[
                { id: 'pending', label: 'Menunggu', count: pendingCount },
                { id: 'all', label: 'Semua' },
              ]}
              active={tab}
              onChange={setTab}
            />
          )}
          {content}
        </>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-24">
            <RequestForm onDone={() => show('Pengajuan terkirim')} />
          </div>
          <section aria-labelledby="riwayat-izin">
            <h2 id="riwayat-izin" className="mb-3 text-lg font-semibold">
              Riwayat pengajuan
            </h2>
            {content}
          </section>
        </div>
      )}

      <DecisionDialog leave={deciding} onClose={() => setDeciding(null)} onDone={show} />
      {toast}
    </>
  );
}
