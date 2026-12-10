import { useMutation } from '@tanstack/react-query';
import { ArrowRight, FileText, Send, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { ConfirmDialog } from '../../components/Modal';
import { EmptyState, Field, FilterBar, PageHeader, PersonCell, SectionCard } from '../../components/ui';
import { useClasses, useClassStudents } from '../academic/queries';
import { canPublishReports } from '../auth/roles';
import { useMe } from '../auth/useAuth';

export function ReportsPage() {
  const me = useMe();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const students = useClassStudents(classId);
  const className = useClasses().data?.find((c) => c.id === classId)?.name ?? '';
  const publisher = canPublishReports(me.roles);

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
      <PageHeader
        title="Rapor"
        description="Periksa rapor tiap siswa, lalu terbitkan agar terlihat oleh orang tua."
        icon={FileText}
        actions={
          publisher &&
          students.data &&
          students.data.length > 0 && (
            <button className="btn btn-primary" onClick={() => setConfirming(true)}>
              <Send size={18} aria-hidden="true" /> Terbitkan rapor kelas ini
            </button>
          )
        }
      />
      <FilterBar>
        <Field label="Kelas">
          <ClassSelect
            value={classId}
            onChange={(id) => {
              setClassId(id);
              setConfirming(false);
            }}
          />
        </Field>
        <div className="sm:ml-auto sm:self-center">
          <span className="badge badge-ghost badge-lg font-medium">Periode {me.term}</span>
        </div>
      </FilterBar>

      {students.isPending && classId !== '' && <ListSkeleton rows={6} />}
      {students.error && <ErrorAlert error={students.error} />}
      {publish.error && (
        <div className="mb-4">
          <ErrorAlert error={publish.error} />
        </div>
      )}
      {students.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={Users} title="Belum ada siswa di kelas ini" />
        </SectionCard>
      )}

      {students.data && students.data.length > 0 && (
        <SectionCard title={className} description={`${students.data.length} siswa`} icon={Users} padded={false}>
          <ul className="divide-base-200 divide-y">
            {students.data.map((s, i) => (
              <li key={s.id} className="flex items-center gap-4 px-5 py-3">
                <span className="text-base-content/50 hidden w-6 text-right tabular-nums sm:block">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <PersonCell name={s.fullName} detail={`NIS ${s.nis}`} />
                </div>
                <Link className="btn btn-sm btn-ghost" to={`/rapor/${s.id}`}>
                  Buka rapor <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <ConfirmDialog
        open={confirming}
        title={`Terbitkan rapor ${className}?`}
        message="Rapor semua siswa kelas ini akan terlihat oleh orang tua dan siswa. Periksa nilai dan catatan wali kelas lebih dulu."
        confirmLabel="Ya, terbitkan"
        busy={publish.isPending}
        onConfirm={() => publish.mutate()}
        onCancel={() => setConfirming(false)}
      />
      {toast}
    </>
  );
}
