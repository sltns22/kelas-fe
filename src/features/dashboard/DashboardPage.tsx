import { Link } from 'react-router';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../components/feedback';
import { useAnnouncements } from '../announcement/AnnouncementsPage';
import { canTeach, isStaff, ROLE_LABEL } from '../auth/roles';
import { useMe } from '../auth/useAuth';
import { useClasses, useOwnStudents } from '../academic/queries';

const LATEST_COUNT = 3;

function StaffSummary() {
  const classes = useClasses();
  const me = useMe();
  if (classes.isPending) return <Loading />;
  if (classes.error) return <ErrorAlert error={classes.error} />;
  const total = classes.data.reduce((sum, c) => sum + c.studentCount, 0);

  return (
    <>
      <div className="stats stats-vertical sm:stats-horizontal bg-base-100 mb-4 w-full shadow-sm">
        <div className="stat">
          <div className="stat-title">Kelas</div>
          <div className="stat-value">{classes.data.length}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Siswa aktif</div>
          <div className="stat-value">{total}</div>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link className="btn btn-primary" to="/absensi">
          Isi absensi hari ini
        </Link>
        {canTeach(me.roles) && (
          <Link className="btn" to="/nilai">
            Isi nilai
          </Link>
        )}
        <Link className="btn" to="/rapor">
          Rapor
        </Link>
      </div>
    </>
  );
}

function ParentSummary() {
  const students = useOwnStudents();
  if (students.isPending) return <Loading />;
  if (students.error) return <ErrorAlert error={students.error} />;
  if (students.data.length === 0) return <EmptyState>Belum ada siswa yang terhubung dengan akun ini.</EmptyState>;

  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      {students.data.map((s) => (
        <Link key={s.id} to={`/anak/${s.id}`} className="card bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title">{s.fullName}</h2>
            <p className="text-base-content/70">{s.className ?? 'Belum ada kelas'}</p>
          </div>
        </Link>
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
        <Link className="link" to="/pengumuman">
          Lihat semua
        </Link>
      </div>
      {announcements.isPending && <Loading />}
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
