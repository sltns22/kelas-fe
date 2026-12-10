import { FileText, School, Users } from 'lucide-react';
import { Link } from 'react-router';
import { CardGridSkeleton, ErrorAlert } from '../../components/feedback';
import { Avatar, EmptyState, PageHeader, SectionCard } from '../../components/ui';
import { useOwnStudents } from '../academic/queries';

export function ChildrenPage() {
  const students = useOwnStudents();

  return (
    <>
      <PageHeader title="Anak saya" description="Pantau tugas, kehadiran, dan rapor setiap anak." icon={Users} />
      {students.isPending && <CardGridSkeleton count={2} className="md:grid-cols-2" />}
      {students.error && <ErrorAlert error={students.error} />}
      {students.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={School} title="Belum ada anak yang terhubung" description="Hubungi admin sekolah agar akun ini dihubungkan dengan data siswa." />
        </SectionCard>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {students.data?.map((s) => (
          <li key={s.id} className="card bg-base-100 border-base-300 border shadow-sm">
            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <Avatar name={s.fullName} size="lg" />
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold tracking-tight">{s.fullName}</h2>
                  <p className="text-base-content/70">
                    {s.className ?? 'Belum ada kelas'} · NIS {s.nis}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link className="btn btn-primary btn-soft flex-1" to={`/anak/${s.id}`}>
                  Tugas dan kehadiran
                </Link>
                <Link className="btn flex-1" to={`/rapor/${s.id}`}>
                  <FileText size={18} aria-hidden="true" /> Rapor
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
