import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  FileText,
  MailCheck,
  Megaphone,
  PenLine,
  School,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { CardGridSkeleton, ErrorAlert, ListSkeleton } from '../../components/feedback';
import { Avatar, EmptyState, PageHeader, SectionCard, StatCard, StatusBadge } from '../../components/ui';
import { daysUntil, dueLabel, formatDate, formatDateLong, formatInstantDate, today } from '../../lib/format';
import { useClasses, useOwnStudents } from '../academic/queries';
import { useAnnouncements } from '../announcement/queries';
import { canAnnounce, canPublishReports, canTeach, isStaff, ROLE_LABEL } from '../auth/roles';
import { useMe } from '../auth/useAuth';

const LATEST_COUNT = 3;
const DUE_SOON_DAYS = 7;

const loadingValue = <span className="skeleton inline-block h-8 w-14 align-middle" aria-label="Memuat" />;

function useAttendanceSummary() {
  const date = today();
  return useQuery({
    queryKey: ['attendance-summary', date],
    queryFn: () => unwrap(api.GET('/api/attendance/summary', { params: { query: { date } } })),
  });
}

const shortClass = (name: string) => name.replace(/^Kelas\s+/i, '');

function AttendanceToday() {
  const summary = useAttendanceSummary();

  if (summary.isPending) return <ListSkeleton rows={2} />;
  if (summary.error) return <ErrorAlert error={summary.error} />;
  if (summary.data.length === 0) return <EmptyState icon={School} title="Belum ada kelas" description="Admin sekolah perlu membuat kelas lebih dulu." />;

  return (
    <ul className="divide-base-200 divide-y">
      {summary.data.map((c) => {
        const recorded = c.total - c.belumDicatat;
        const percent = c.total === 0 ? 0 : Math.round((c.hadir / c.total) * 100);
        const notStarted = recorded === 0 && c.total > 0;
        return (
          <li key={c.classId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
            <div className="flex items-center gap-3 sm:w-48">
              <span className="bg-primary/10 text-primary rounded-field flex size-10 shrink-0 items-center justify-center font-semibold">{shortClass(c.className)}</span>
              <div className="leading-tight">
                <p className="font-medium">{c.className}</p>
                <p className="text-base-content/70 text-sm">{c.total} siswa</p>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {notStarted ? (
                <p className="text-base-content/70 text-sm">Absensi hari ini belum diisi.</p>
              ) : (
                <>
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span>
                      <span className="font-semibold tabular-nums">
                        {c.hadir}/{c.total}
                      </span>{' '}
                      hadir
                    </span>
                    <span className="text-base-content/70 tabular-nums">{percent}%</span>
                  </div>
                  <progress className="progress progress-success h-2 w-full" value={percent} max={100} aria-label={`Kehadiran ${c.className} ${percent} persen`} />
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 sm:w-52 sm:justify-end">
              {notStarted ? (
                <StatusBadge tone="warning">Belum diabsen</StatusBadge>
              ) : (
                <>
                  {c.izin + c.sakit > 0 && <StatusBadge tone="info">Izin/sakit {c.izin + c.sakit}</StatusBadge>}
                  {c.alpa > 0 && <StatusBadge tone="error">Alpa {c.alpa}</StatusBadge>}
                  {c.belumDicatat > 0 && <StatusBadge tone="warning">{c.belumDicatat} belum dicatat</StatusBadge>}
                  {c.izin + c.sakit + c.alpa + c.belumDicatat === 0 && <StatusBadge tone="success">Semua hadir</StatusBadge>}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function StaffStats() {
  const me = useMe();
  const classes = useClasses();
  const summary = useAttendanceSummary();
  const pending = useQuery({
    queryKey: ['leave', 'pending'],
    queryFn: () => unwrap(api.GET('/api/leave-requests', { params: { query: { status: 'pending' } } })),
  });
  const assignments = useQueries({
    queries: (classes.data ?? []).map((c) => ({
      queryKey: ['assignments', c.id],
      queryFn: () => unwrap(api.GET('/api/assignments', { params: { query: { classId: c.id } } })),
    })),
  });

  const students = classes.data?.reduce((sum, c) => sum + c.studentCount, 0) ?? 0;
  const hadir = summary.data?.reduce((sum, c) => sum + c.hadir, 0) ?? 0;
  const total = summary.data?.reduce((sum, c) => sum + c.total, 0) ?? 0;
  const recorded = summary.data?.reduce((sum, c) => sum + c.total - c.belumDicatat, 0) ?? 0;
  const pendingCount = pending.data?.length ?? 0;
  const assignmentsLoading = classes.isPending || assignments.some((q) => q.isPending);
  const dueSoon = assignments
    .flatMap((q) => q.data ?? [])
    .filter((a) => {
      const d = daysUntil(a.dueDate);
      return d >= 0 && d <= DUE_SOON_DAYS;
    }).length;

  return (
    <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <StatCard
        label="Kelas"
        icon={School}
        value={classes.isPending ? loadingValue : (classes.data?.length ?? '–')}
        hint={classes.data ? `${students} siswa aktif` : undefined}
      />
      <StatCard
        label="Hadir hari ini"
        icon={UserCheck}
        tone="success"
        to="/absensi"
        value={summary.isPending ? loadingValue : summary.data ? `${hadir}/${total}` : '–'}
        hint={summary.data ? (recorded === 0 ? 'Belum ada kelas yang diabsen' : `${Math.round((hadir / Math.max(total, 1)) * 100)}% dari seluruh siswa`) : undefined}
      />
      <StatCard
        label="Izin menunggu"
        icon={MailCheck}
        tone={pendingCount > 0 ? 'warning' : 'neutral'}
        to="/izin"
        value={pending.isPending ? loadingValue : pending.data ? pendingCount : '–'}
        hint={pending.data ? (pendingCount > 0 ? (canPublishReports(me.roles) ? 'Perlu keputusan Anda' : 'Menunggu wali kelas') : 'Tidak ada yang menunggu') : undefined}
      />
      <StatCard
        label="Tugas jatuh tempo"
        icon={BookOpen}
        tone="info"
        to="/tugas"
        value={assignmentsLoading ? loadingValue : dueSoon}
        hint={`Dalam ${DUE_SOON_DAYS} hari ke depan`}
      />
    </div>
  );
}

interface QuickAction {
  to: string;
  label: string;
  text: string;
  icon: LucideIcon;
}

function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <section aria-labelledby="aksi-cepat" className="mb-8">
      <h2 id="aksi-cepat" className="mb-3 text-lg font-semibold">
        Aksi cepat
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {actions.map(({ to, label, text, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className="card bg-base-100 border-base-300 group hover:border-primary/40 h-full border shadow-sm transition-colors duration-150 hover:shadow-md"
            >
              {/* HP: ubin ringkas. Tablet: baris. Desktop lebar: ubin dengan keterangan. */}
              <div className="flex h-full flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 xl:flex-col xl:items-start">
                <span className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-content rounded-box flex size-12 shrink-0 items-center justify-center transition-colors duration-150">
                  <Icon size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="leading-snug font-semibold">{label}</p>
                  <p className="text-base-content/70 mt-0.5 hidden text-sm sm:block">{text}</p>
                </div>
                <ArrowRight size={18} className="text-base-content/40 group-hover:text-primary hidden shrink-0 transition-colors duration-150 sm:block xl:hidden" aria-hidden="true" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function staffActions(roles: Parameters<typeof canTeach>[0]): QuickAction[] {
  const all: (QuickAction & { show: boolean })[] = [
    { to: '/absensi', label: 'Isi absensi hari ini', text: 'Catat kehadiran per kelas', icon: ClipboardCheck, show: true },
    { to: '/nilai', label: 'Isi nilai', text: 'Harian, UTS, dan UAS', icon: PenLine, show: canTeach(roles) },
    { to: '/tugas', label: 'Tugas dan PR', text: 'Buat dan periksa tugas', icon: BookOpen, show: canTeach(roles) },
    { to: '/pengumuman', label: 'Buat pengumuman', text: 'Kabari guru dan orang tua', icon: Megaphone, show: canAnnounce(roles) },
    { to: '/rapor', label: 'Rapor', text: 'Periksa dan terbitkan', icon: FileText, show: canPublishReports(roles) },
    { to: '/jadwal', label: 'Jadwal pelajaran', text: 'Lihat jadwal kelas', icon: CalendarCheck, show: true },
  ];
  return all.filter((a) => a.show).slice(0, 4);
}

function StaffSummary() {
  const me = useMe();
  return (
    <>
      <StaffStats />
      <QuickActions actions={staffActions(me.roles)} />
    </>
  );
}

function MiniStat({ label, value, tone = 'neutral' }: { label: string; value: ReactNode; tone?: 'neutral' | 'warning' | 'success' }) {
  const color = tone === 'warning' ? 'text-warning-content bg-warning/20' : tone === 'success' ? 'text-success bg-success/10' : 'bg-base-200';
  return (
    <div className={`rounded-field px-4 py-3 ${color}`}>
      <p className="text-sm opacity-80">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function ChildCard({ student }: { student: { id: string; nis: string; fullName: string; className: string | null } }) {
  const tasks = useQuery({
    queryKey: ['student-assignments', student.id],
    queryFn: () => unwrap(api.GET('/api/students/{id}/assignments', { params: { path: { id: student.id } } })),
  });
  const attendance = useQuery({
    queryKey: ['student-attendance', student.id],
    queryFn: () => unwrap(api.GET('/api/students/{id}/attendance', { params: { path: { id: student.id } } })),
  });
  const open = tasks.data?.filter((t) => !t.submittedAt && t.score === null) ?? [];
  const next = open.toSorted((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const due = next ? dueLabel(next.dueDate) : null;
  const s = attendance.data?.summary;
  const days = s ? s.hadir + s.izin + s.sakit + s.alpa : 0;
  const percent = s && days > 0 ? Math.round((s.hadir / days) * 100) : null;

  return (
    <article className="card bg-base-100 border-base-300 border shadow-sm">
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Avatar name={student.fullName} size="lg" />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-tight">{student.fullName}</h2>
            <p className="text-base-content/70">
              {student.className ?? 'Belum ada kelas'} · NIS {student.nis}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <MiniStat label="Tugas belum dikumpulkan" value={tasks.isPending ? loadingValue : open.length} tone={open.length > 0 ? 'warning' : 'success'} />
          <MiniStat label="Kehadiran" value={attendance.isPending ? loadingValue : percent === null ? '–' : `${percent}%`} />
        </div>
        {next && due && (
          <p className="bg-base-200 rounded-field flex items-start gap-2 px-4 py-3 text-sm">
            <BookOpen size={18} className="text-base-content/60 mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Tugas terdekat: <span className="font-semibold">{next.title}</span>, batas {formatDate(next.dueDate)}{' '}
              <span className={due.late ? 'text-error font-medium' : ''}>({due.text})</span>
            </span>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link className="btn btn-primary btn-soft flex-1 sm:flex-none" to={`/anak/${student.id}`}>
            Lihat tugas dan kehadiran
          </Link>
          <Link className="btn btn-ghost flex-1 sm:flex-none" to={`/rapor/${student.id}`}>
            <FileText size={18} aria-hidden="true" /> Rapor
          </Link>
        </div>
      </div>
    </article>
  );
}

function ParentSummary() {
  const students = useOwnStudents();
  if (students.isPending) return <CardGridSkeleton count={2} className="mb-8 md:grid-cols-2" />;
  if (students.error) return <ErrorAlert error={students.error} />;
  if (students.data.length === 0) {
    return (
      <SectionCard className="mb-8">
        <EmptyState icon={School} title="Belum ada anak yang terhubung" description="Hubungi admin sekolah agar akun ini dihubungkan dengan data siswa." />
      </SectionCard>
    );
  }
  return (
    <div className="mb-8 grid gap-4 md:grid-cols-2">
      {students.data.map((s) => (
        <ChildCard key={s.id} student={s} />
      ))}
    </div>
  );
}

function LatestAnnouncements() {
  const announcements = useAnnouncements();
  return (
    <SectionCard
      title="Pengumuman terbaru"
      icon={Bell}
      padded={false}
      actions={
        <Link className="btn btn-ghost btn-sm" to="/pengumuman">
          Lihat semua <ArrowRight size={16} aria-hidden="true" />
        </Link>
      }
    >
      {announcements.isPending && <div className="p-4"><div className="skeleton h-16 w-full" /></div>}
      {announcements.error && <div className="p-4"><ErrorAlert error={announcements.error} /></div>}
      {announcements.data?.length === 0 && <EmptyState icon={Megaphone} title="Belum ada pengumuman" />}
      <ul className="divide-base-200 divide-y">
        {announcements.data?.slice(0, LATEST_COUNT).map((a) => (
          <li key={a.id} className="px-5 py-4">
            <p className="text-base-content/70 mb-1 text-sm">
              {formatInstantDate(a.createdAt)} · {a.className ?? 'Seluruh sekolah'}
            </p>
            <p className="font-semibold">{a.title}</p>
            <p className="text-base-content/70 mt-0.5 line-clamp-2">{a.body}</p>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export function DashboardPage() {
  const me = useMe();
  const staff = isStaff(me.roles);
  const roleText = me.roles.map((r) => ROLE_LABEL[r]).join(', ');

  return (
    <>
      <PageHeader
        title={`Halo, ${me.fullName}`}
        description={`${formatDateLong(today())} · ${roleText}`}
        actions={
          !staff && (
            <Link className="btn bg-base-100 border-base-300 hover:bg-base-200 w-full sm:w-auto" to="/izin">
              <MailCheck size={18} aria-hidden="true" /> Ajukan izin atau sakit
            </Link>
          )
        }
      />

      {staff ? (
        <>
          <StaffSummary />
          <div className="grid gap-6 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Kehadiran hari ini"
              description="Rekap per kelas"
              icon={ClipboardCheck}
              padded={false}
              actions={
                <Link className="btn btn-ghost btn-sm" to="/absensi">
                  Buka absensi <ArrowRight size={16} aria-hidden="true" />
                </Link>
              }
            >
              <AttendanceToday />
            </SectionCard>
            <LatestAnnouncements />
          </div>
        </>
      ) : (
        <>
          <ParentSummary />
          <LatestAnnouncements />
        </>
      )}
    </>
  );
}
