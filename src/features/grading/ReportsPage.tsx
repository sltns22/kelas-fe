import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, Loading, PageHeader, useToast } from '../../components/feedback';
import { useClassStudents } from '../academic/queries';
import { canPublishReports } from '../auth/roles';
import { useMe } from '../auth/useAuth';

export function ReportsPage() {
  const me = useMe();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const students = useClassStudents(classId);

  const publish = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/classes/{id}/reports/publish', {
          params: { path: { id: classId } },
          body: { term: me.term },
        }),
      ),
    onSuccess: (result) => {
      setConfirming(false);
      show(`${result.published} rapor diterbitkan`);
    },
  });

  return (
    <>
      <PageHeader title="Rapor">
        <span className="badge badge-ghost">Periode {me.term}</span>
      </PageHeader>
      <div className="mb-4">
        <ClassSelect
          value={classId}
          onChange={(id) => {
            setClassId(id);
            setConfirming(false);
          }}
        />
      </div>

      {students.isPending && classId !== '' && <Loading />}
      {students.error && <ErrorAlert error={students.error} />}
      {publish.error && <ErrorAlert error={publish.error} />}
      {students.data?.length === 0 && <EmptyState>Belum ada siswa di kelas ini.</EmptyState>}

      {students.data && students.data.length > 0 && (
        <>
          <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
            {students.data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 p-3">
                <div>
                  <p className="font-medium">{s.fullName}</p>
                  <p className="text-base-content/60 text-xs">NIS {s.nis}</p>
                </div>
                <Link className="btn btn-sm" to={`/rapor/${s.id}`}>
                  Buka rapor
                </Link>
              </li>
            ))}
          </ul>

          {canPublishReports(me.roles) && (
            <div className="mt-4">
              {!confirming ? (
                <button className="btn btn-primary w-full sm:w-auto" onClick={() => setConfirming(true)}>
                  Terbitkan rapor kelas ini
                </button>
              ) : (
                <div role="alert" className="alert alert-warning">
                  <span>
                    Rapor semua siswa kelas ini akan terlihat oleh orang tua dan siswa. Periksa nilai dan catatan
                    dulu. Lanjutkan?
                  </span>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => setConfirming(false)}>
                      Batal
                    </button>
                    <button className="btn btn-sm btn-primary" disabled={publish.isPending} onClick={() => publish.mutate()}>
                      {publish.isPending && <span className="loading loading-spinner" />}
                      Ya, terbitkan
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
      {toast}
    </>
  );
}
