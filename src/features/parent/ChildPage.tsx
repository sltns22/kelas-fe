import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, CalendarCheck, CalendarDays, FileText } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, ListSkeleton } from '../../components/feedback';
import { Tabs } from '../../components/Tabs';
import { Avatar, EmptyState, PageHeader, SectionCard, StatusBadge } from '../../components/ui';
import { formatDateLong } from '../../lib/format';
import type { Tone } from '../../lib/tone';
import { useStudent } from '../academic/queries';
import { ChildAssignments } from '../learning/ChildAssignments';

const STATUS: Record<'hadir' | 'izin' | 'sakit' | 'alpa', { label: string; tone: Tone; box: string }> = {
  hadir: { label: 'Hadir', tone: 'success', box: 'bg-success/10 text-success' },
  izin: { label: 'Izin', tone: 'info', box: 'bg-info/10 text-info' },
  sakit: { label: 'Sakit', tone: 'warning', box: 'bg-warning/20 text-warning-content' },
  alpa: { label: 'Alpa', tone: 'error', box: 'bg-error/10 text-error' },
};

const TABS = [
  { id: 'tugas', label: 'Tugas dan PR', icon: BookOpen },
  { id: 'kehadiran', label: 'Kehadiran', icon: CalendarCheck },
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
    <div className="flex flex-col gap-6">
      <SectionCard>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div
              className="radial-progress text-success shrink-0 text-lg font-semibold"
              style={{ '--value': percent ?? 0, '--size': '5.5rem', '--thickness': '0.5rem' } as CSSProperties}
              role="progressbar"
              aria-valuenow={percent ?? 0}
              aria-label="Persentase kehadiran"
            >
              <span className="text-base-content">{percent === null ? '–' : `${percent}%`}</span>
            </div>
            <div>
              <p className="text-lg font-semibold">Kehadiran</p>
              <p className="text-base-content/70">{total === 0 ? 'Belum ada catatan.' : `Dari ${total} hari tercatat.`}</p>
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
            {(['hadir', 'izin', 'sakit', 'alpa'] as const).map((k) => (
              <div key={k} className={`rounded-field px-4 py-3 ${STATUS[k].box}`}>
                <p className="text-2xl font-semibold tabular-nums">{summary[k]}</p>
                <p className="text-sm font-medium">{STATUS[k].label}</p>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Riwayat terbaru" padded={false}>
        {recent.length === 0 ? (
          <EmptyState icon={CalendarCheck} title="Belum ada catatan kehadiran" />
        ) : (
          <ul className="divide-base-200 divide-y">
            {recent.map((r) => (
              <li key={r.date} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p>{formatDateLong(r.date)}</p>
                  {r.note && <p className="text-base-content/70 truncate text-sm">{r.note}</p>}
                </div>
                <StatusBadge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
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
      <Link to="/anak" className="btn btn-ghost btn-sm text-base-content/70 mb-3 -ml-3">
        <ArrowLeft size={16} aria-hidden="true" /> Anak saya
      </Link>
      <PageHeader
        title={student.data.fullName}
        description={`${student.data.className ?? 'Belum ada kelas'} · NIS ${student.data.nis}`}
        leading={<Avatar name={student.data.fullName} size="xl" />}
        actions={
          <>
            <Link className="btn bg-base-100 border-base-300 hover:bg-base-200" to="/jadwal">
              <CalendarDays size={18} aria-hidden="true" /> Jadwal
            </Link>
            <Link className="btn btn-primary" to={`/rapor/${id}`}>
              <FileText size={18} aria-hidden="true" /> Rapor
            </Link>
          </>
        }
      />
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'tugas' ? <ChildAssignments studentId={id} /> : <Attendance studentId={id} />}
    </>
  );
}
