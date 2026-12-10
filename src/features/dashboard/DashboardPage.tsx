import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, ListSkeleton, PageHeader } from '../../components/feedback';
import { dueLabel, formatDateLong, today } from '../../lib/format';
import { useOwnStudents } from '../academic/queries';
import { useAnnouncements } from '../announcement/AnnouncementsPage';
import { canPublishReports, canTeach, isStaff, ROLE_LABEL } from '../auth/roles';
import { useMe } from '../auth/useAuth';

const LATEST_COUNT = 3;

function AttendanceToday() {
  const date = today();
  const summary = useQuery({
    queryKey: ['attendance-summary', date],
    queryFn: () => unwrap(api.GET('/api/attendance/summary', { params: { query: { date } } })),
  });

  if (summary.isPending) return <ListSkeleton rows={2} />;
  if (summary.error) return <ErrorAlert error={summary.error} />;
  if (summary.data.length === 0) return <EmptyState>Belum ada kelas.</EmptyState>;

  return (
    <ul className="flex flex-col gap-2">
      {summary.data.map((c) => {
        const recorded = c.total - c.belumDicatat;
        const percent = c.total === 0 ? 0 : Math.round((c.hadir / c.total) * 100);
        return (
          <li key={c.classId} className="bg-base-100 rounded-box p-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{c.className}</p>
              {c.belumDicatat === c.total && c.total > 0 ? (
                <span className="badge badge-warning badge-soft">Belum diabsen</span>
              ) : (
                <span className="text-sm">
                  Hadir {c.hadir}/{c.total}
                  {c.izin + c.sakit > 0 && ` · izin/sakit ${c.izin + c.sakit}`}
                  {c.alpa > 0 && <span className="text-error"> · alpa {c.alpa}</span>}
                </span>
              )}
            </div>
            {recorded > 0 && (
              <progress className="progress progress-success mt-2 w-full" value={percent} max={100} aria-label={`Kehadiran ${c.className} ${percent} persen`} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PendingLeave() {
  const pending = useQuery({
    queryKey: ['leave', 'pending'],
    queryFn: () => unwrap(api.GET('/api/leave-requests', { params: { query: { status: 'pending' } } })),
  });
  if (!pending.data || pending.data.length === 0) return null;
  return (
    <Link to="/izin" className="alert alert-warning alert-soft mb-4">
      <span>
        <span className="font-semibold">{pending.data.length} pengajuan izin</span> menunggu keputusan Anda.
      </span>
    </Link>
  );
}

function StaffSummary() {
  const me = useMe();
  return (
    <>
      {canPublishReports(me.roles) && <PendingLeave />}
      <div className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Link className="btn btn-primary col-span-2 sm:col-span-1" to="/absensi">Isi absensi hari ini</Link>
        {canTeach(me.roles) && <Link className="btn" to="/nilai">Isi nilai</Link>}
        {canTeach(me.roles) && <Link className="btn" to="/tugas">Tugas dan PR</Link>}
      </div>
      <h2 className="mb-2 font-semibold">Kehadiran hari ini</h2>
      <p className="text-base-content/60 mb-2 text-sm">{formatDateLong(today())}</p>
      <div className="mb-6">
        <AttendanceToday />
      </div>
    </>
  );
}

function ChildCard({ student }: { student: { id: string; fullName: string; className: string | null } }) {
  const tasks = useQuery({
    queryKey: ['student-assignments', student.id],
    queryFn: () => unwrap(api.GET('/api/students/{id}/assignments', { params: { path: { id: student.id } } })),
  });
  const open = tasks.data?.filter((t) => !t.submittedAt && t.score === null) ?? [];
  const next = open.toSorted((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const due = next ? dueLabel(next.dueDate) : null;

  return (
    <Link to={`/anak/${student.id}`} className="card bg-base-100 shadow-sm">
      <div className="card-body gap-1">
        <h2 className="card-title">{student.fullName}</h2>
        <p className="text-base-content/70">{student.className ?? 'Belum ada kelas'}</p>
        {tasks.data && (
          <p className="text-sm">
            {open.length === 0 ? (
              'Semua tugas sudah dikumpulkan.'
            ) : (
              <>
                <span className="font-semibold">{open.length} tugas</span> belum dikumpulkan
                {next && due && (
                  <span className={due.late ? 'text-error' : ''}> · terdekat: {next.title} ({due.text})</span>
                )}
              </>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}

function ParentSummary() {
  const students = useOwnStudents();
  if (students.isPending) return <ListSkeleton rows={2} />;
  if (students.error) return <ErrorAlert error={students.error} />;
  if (students.data.length === 0) return <EmptyState>Belum ada siswa yang terhubung dengan akun ini. Hubungi admin sekolah.</EmptyState>;
  return (
    <div className="mb-6 grid gap-3 sm:grid-cols-2">
      {students.data.map((s) => (
        <ChildCard key={s.id} student={s} />
      ))}
    </div>
  );
}

export function DashboardPage() {
  const me = useMe();
  const announcements = useAnnouncements();

  return (
    <>
      <PageHeader title={`Halo, ${me.fullName}`} />
      <p className="text-base-content/70 mb-4">
        {me.roles.map((r) => ROLE_LABEL[r]).join(', ')} · {me.schoolName}
      </p>

      {isStaff(me.roles) ? <StaffSummary /> : <ParentSummary />}

      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">Pengumuman terbaru</h2>
        <Link className="link" to="/pengumuman">Lihat semua</Link>
      </div>
      {announcements.isPending && <ListSkeleton rows={2} />}
      {announcements.error && <ErrorAlert error={announcements.error} />}
      {announcements.data?.length === 0 && <EmptyState>Belum ada pengumuman.</EmptyState>}
      <div className="flex flex-col gap-2">
        {announcements.data?.slice(0, LATEST_COUNT).map((a) => (
          <div key={a.id} className="bg-base-100 rounded-box p-3 shadow-sm">
            <p className="font-medium">{a.title}</p>
            <p className="text-base-content/70 line-clamp-2 text-sm">{a.body}</p>
          </div>
        ))}
      </div>
    </>
  );
}
