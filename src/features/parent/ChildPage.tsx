import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../components/feedback';
import { useStudent } from '../academic/queries';

const STATUS_BADGE = {
  hadir: 'badge-success',
  izin: 'badge-info',
  sakit: 'badge-warning',
  alpa: 'badge-error',
} as const;

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });

export function ChildPage() {
  const { id = '' } = useParams();
  const student = useStudent(id);
  const attendance = useQuery({
    queryKey: ['student-attendance', id],
    queryFn: () => unwrap(api.GET('/api/students/{id}/attendance', { params: { path: { id } } })),
  });

  if (student.isPending || attendance.isPending) return <Loading />;
  if (student.error || attendance.error || !student.data || !attendance.data) {
    return <ErrorAlert error={student.error ?? attendance.error} />;
  }

  const { summary, recent } = attendance.data;

  return (
    <>
      <PageHeader title={student.data.fullName}>
        <Link className="btn btn-primary btn-sm" to={`/rapor/${id}`}>
          Lihat rapor
        </Link>
      </PageHeader>
      <p className="text-base-content/70 mb-4">
        {student.data.className ?? 'Belum ada kelas'} · NIS {student.data.nis}
      </p>

      <div className="grid grid-cols-4 gap-2 text-center">
        {(['hadir', 'izin', 'sakit', 'alpa'] as const).map((k) => (
          <div key={k} className="bg-base-100 rounded-box p-3 shadow-sm">
            <p className="text-2xl font-semibold">{summary[k]}</p>
            <p className="text-base-content/70 text-xs capitalize">{k}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-6 mb-2 font-semibold">Riwayat terbaru</h2>
      {recent.length === 0 ? (
        <EmptyState>Belum ada catatan kehadiran.</EmptyState>
      ) : (
        <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
          {recent.map((r) => (
            <li key={r.date} className="flex items-center justify-between p-3">
              <span>{formatDate(r.date)}</span>
              <span className="flex items-center gap-2">
                {r.note && <span className="text-base-content/60 text-sm">{r.note}</span>}
                <span className={`badge ${STATUS_BADGE[r.status]}`}>{r.status}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
