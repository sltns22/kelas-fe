import { Link } from 'react-router';
import { EmptyState, ErrorAlert, Loading, PageHeader } from '../../components/feedback';
import { useOwnStudents } from '../academic/queries';

export function ChildrenPage() {
  const students = useOwnStudents();

  return (
    <>
      <PageHeader title="Anak saya" />
      {students.isPending && <Loading />}
      {students.error && <ErrorAlert error={students.error} />}
      {students.data?.length === 0 && <EmptyState>Belum ada siswa yang terhubung dengan akun ini.</EmptyState>}
      <div className="grid gap-3 sm:grid-cols-2">
        {students.data?.map((s) => (
          <div key={s.id} className="card bg-base-100 shadow-sm">
            <div className="card-body">
              <h2 className="card-title">{s.fullName}</h2>
              <p className="text-base-content/70">
                {s.className ?? 'Belum ada kelas'} · NIS {s.nis}
              </p>
              <div className="card-actions justify-end">
                <Link className="btn btn-sm" to={`/anak/${s.id}`}>
                  Kehadiran
                </Link>
                <Link className="btn btn-sm btn-primary" to={`/rapor/${s.id}`}>
                  Rapor
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
