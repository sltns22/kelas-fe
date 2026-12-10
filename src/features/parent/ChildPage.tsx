import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader } from '../../components/feedback';
import { Tabs } from '../../components/Tabs';
import { formatDateLong } from '../../lib/format';
import { useStudent } from '../academic/queries';
import { ChildAssignments } from '../learning/ChildAssignments';

const STATUS_BADGE = { hadir: 'badge-success', izin: 'badge-info', sakit: 'badge-warning', alpa: 'badge-error' } as const;

const TABS = [
  { id: 'tugas', label: 'Tugas dan PR' },
  { id: 'kehadiran', label: 'Kehadiran' },
] as const;
type TabId = (typeof TABS)[number]['id'];

function Attendance({ studentId }: { studentId: string }) {
  const attendance = useQuery({
    queryKey: ['student-attendance', studentId],
    queryFn: () => unwrap(api.GET('/api/students/{id}/attendance', { params: { path: { id: studentId } } })),
  });

  if (attendance.isPending) return <ListSkeleton rows={3} />;
  if (attendance.error) return <ErrorAlert error={attendance.error} />;
  const { summary, recent } = attendance.data;
  const total = summary.hadir + summary.izin + summary.sakit + summary.alpa;
  const percent = total === 0 ? null : Math.round((summary.hadir / total) * 100);

  return (
    <>
      <div className="grid grid-cols-4 gap-2 text-center">
        {(['hadir', 'izin', 'sakit', 'alpa'] as const).map((k) => (
          <div key={k} className="bg-base-100 rounded-box p-3 shadow-sm">
            <p className="text-2xl font-semibold">{summary[k]}</p>
            <p className="text-base-content/70 text-xs capitalize">{k}</p>
          </div>
        ))}
      </div>
      {percent !== null && <p className="text-base-content/70 mt-2 text-sm">Kehadiran {percent}% dari {total} hari tercatat.</p>}

      <h2 className="mt-6 mb-2 font-semibold">Riwayat terbaru</h2>
      {recent.length === 0 ? (
        <EmptyState>Belum ada catatan kehadiran.</EmptyState>
      ) : (
        <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
          {recent.map((r) => (
            <li key={r.date} className="flex items-center justify-between gap-2 p-3">
              <span>{formatDateLong(r.date)}</span>
              <span className="flex items-center gap-2">
                {r.note && <span className="text-base-content/60 hidden text-sm sm:inline">{r.note}</span>}
                <span className={`badge ${STATUS_BADGE[r.status]}`}>{r.status}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ChildPage() {
  const { id = '' } = useParams();
  const student = useStudent(id);
  const [tab, setTab] = useState<TabId>('tugas');

  if (student.isPending) return <ListSkeleton rows={2} />;
  if (student.error || !student.data) return <ErrorAlert error={student.error} />;

  return (
    <>
      <PageHeader title={student.data.fullName}>
        <div className="flex gap-2">
          <Link className="btn btn-sm" to="/jadwal">Jadwal</Link>
          <Link className="btn btn-primary btn-sm" to={`/rapor/${id}`}>Rapor</Link>
        </div>
      </PageHeader>
      <p className="text-base-content/70 mb-4">
        {student.data.className ?? 'Belum ada kelas'} · NIS {student.data.nis}
      </p>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'tugas' ? <ChildAssignments studentId={id} /> : <Attendance studentId={id} />}
    </>
  );
}
