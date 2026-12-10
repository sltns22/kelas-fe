import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, Loading, PageHeader, useToast } from '../../components/feedback';
import { useSubjects } from '../academic/queries';
import { useMe } from '../auth/useAuth';

const COMPONENTS = [
  { key: 'harian', label: 'Harian' },
  { key: 'uts', label: 'UTS' },
  { key: 'uas', label: 'UAS' },
] as const;
type Component = (typeof COMPONENTS)[number]['key'];

/** Perubahan yang belum disimpan, dengan kunci `${studentId}:${komponen}`. Teks kosong = hapus nilai. */
type Draft = Record<string, string>;

export function GradesPage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const subjects = useSubjects();
  const effectiveSubject = subjectId || subjects.data?.[0]?.id || '';
  const queryKey = ['grades', classId, effectiveSubject, me.term];

  const grades = useQuery({
    queryKey,
    queryFn: () =>
      unwrap(
        api.GET('/api/grades', {
          params: { query: { classId, subjectId: effectiveSubject, term: me.term } },
        }),
      ),
    enabled: classId !== '' && effectiveSubject !== '',
  });

  const save = useMutation({
    mutationFn: () => {
      const entries = Object.entries(draft).flatMap(([key, text]) => {
        const [studentId, component] = key.split(':') as [string, Component];
        const trimmed = text.trim();
        const score = trimmed === '' ? null : Number(trimmed.replace(',', '.'));
        if (score !== null && (Number.isNaN(score) || score < 0 || score > 100)) {
          throw new Error('Nilai harus berupa angka 0 sampai 100.');
        }
        return [{ studentId, component, score }];
      });
      return unwrap(
        api.PUT('/api/grades', {
          body: { classId, subjectId: effectiveSubject, term: me.term, entries },
        }),
      );
    },
    onSuccess: () => {
      setDraft({});
      show('Nilai tersimpan');
      void queryClient.invalidateQueries({ queryKey: ['grades'] });
    },
  });

  const dirty = Object.keys(draft).length > 0;

  function valueOf(studentId: string, component: Component, saved: number | undefined): string {
    return draft[`${studentId}:${component}`] ?? (saved === undefined ? '' : String(saved));
  }

  return (
    <>
      <PageHeader title="Nilai" />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <ClassSelect
          value={classId}
          onChange={(id) => {
            setClassId(id);
            setDraft({});
          }}
        />
        <select
          className="select w-full sm:w-56"
          aria-label="Mata pelajaran"
          value={effectiveSubject}
          onChange={(e) => {
            setSubjectId(e.target.value);
            setDraft({});
          }}
        >
          {subjects.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <span className="badge badge-ghost self-center">Periode {me.term}</span>
      </div>

      {grades.isPending && classId !== '' && <Loading />}
      {grades.error && <ErrorAlert error={grades.error} />}
      {save.error && <ErrorAlert error={save.error} />}
      {grades.data?.length === 0 && <EmptyState>Belum ada siswa di kelas ini.</EmptyState>}

      {grades.data && grades.data.length > 0 && (
        <>
          <div className="bg-base-100 rounded-box overflow-x-auto shadow-sm">
            <table className="table">
              <thead>
                <tr>
                  <th>Nama</th>
                  {COMPONENTS.map((c) => (
                    <th key={c.key} className="w-24">
                      {c.label}
                    </th>
                  ))}
                  <th className="w-24">Akhir</th>
                </tr>
              </thead>
              <tbody>
                {grades.data.map((row) => (
                  <tr key={row.studentId}>
                    <td>{row.fullName}</td>
                    {COMPONENTS.map((c) => (
                      <td key={c.key}>
                        <input
                          className="input input-sm w-20"
                          inputMode="decimal"
                          aria-label={`${c.label} ${row.fullName}`}
                          value={valueOf(row.studentId, c.key, row.scores[c.key])}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, [`${row.studentId}:${c.key}`]: e.target.value }))
                          }
                        />
                      </td>
                    ))}
                    <td>
                      {row.finalScore === null ? (
                        <span className="text-base-content/50 text-xs whitespace-nowrap">belum lengkap</span>
                      ) : (
                        <span className="font-semibold">{row.finalScore}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-base-content/60 mt-2 text-sm">
            Nilai akhir = Harian 40% + UTS 30% + UAS 30%. Kolom yang dikosongkan bukan nol.
          </p>
          <div className="sticky bottom-20 z-[5] mt-4 lg:static">
            <button className="btn btn-primary w-full shadow-lg sm:w-auto" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
              {save.isPending && <span className="loading loading-spinner" />}
              {dirty ? 'Simpan nilai' : 'Belum ada perubahan'}
            </button>
          </div>
        </>
      )}
      {toast}
    </>
  );
}
