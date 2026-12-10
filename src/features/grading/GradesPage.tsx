import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChartColumn, CircleCheck, PenLine, TriangleAlert, Users } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { ErrorAlert, TableSkeleton, useToast } from '../../components/feedback';
import { DataTable, EmptyState, Field, FilterBar, PageHeader, PersonCell, SaveBar, ScoreBadge, SectionCard, StatCard } from '../../components/ui';
import { SCORE_BANDS } from '../../lib/tone';
import { useSubjects } from '../academic/queries';
import { useMe } from '../auth/useAuth';

const COMPONENTS = [
  { key: 'harian', label: 'Harian', weight: '40%' },
  { key: 'uts', label: 'UTS', weight: '30%' },
  { key: 'uas', label: 'UAS', weight: '30%' },
] as const;
type Component = (typeof COMPONENTS)[number]['key'];

/** Batas tuntas (KKM) untuk ringkasan. */
const PASSING = 70;

/** Perubahan yang belum disimpan, dengan kunci `${studentId}:${komponen}`. Teks kosong = hapus nilai. */
type Draft = Record<string, string>;

function parseScore(text: string): number | null | 'invalid' {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const score = Number(trimmed.replace(',', '.'));
  return Number.isNaN(score) || score < 0 || score > 100 ? 'invalid' : score;
}

const BAND_DOT = { success: 'bg-success', info: 'bg-info', warning: 'bg-warning', error: 'bg-error' } as const;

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
      const entries = Object.entries(draft).map(([key, text]) => {
        const [studentId, component] = key.split(':') as [string, Component];
        const score = parseScore(text);
        if (score === 'invalid') throw new Error('Nilai harus berupa angka 0 sampai 100.');
        return { studentId, component, score };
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

  const changes = Object.keys(draft).length;
  const invalid = Object.values(draft).filter((t) => parseScore(t) === 'invalid').length;
  const subjectName = subjects.data?.find((s) => s.id === effectiveSubject)?.name ?? '';

  function valueOf(studentId: string, component: Component, saved: number | undefined): string {
    return draft[`${studentId}:${component}`] ?? (saved === undefined ? '' : String(saved));
  }

  const finals = grades.data?.flatMap((r) => (r.finalScore === null ? [] : [r.finalScore])) ?? [];
  const average = finals.length > 0 ? Math.round((finals.reduce((a, b) => a + b, 0) / finals.length) * 10) / 10 : null;
  const below = finals.filter((f) => f < PASSING).length;

  return (
    <>
      <PageHeader title="Nilai" description="Isi nilai harian, UTS, dan UAS. Nilai akhir dihitung otomatis." icon={PenLine} />

      <FilterBar>
        <Field label="Kelas">
          <ClassSelect
            value={classId}
            onChange={(id) => {
              setClassId(id);
              setDraft({});
            }}
          />
        </Field>
        <Field label="Mata pelajaran">
          <select
            className="select w-full sm:w-60"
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
        </Field>
        <div className="sm:ml-auto sm:self-center">
          <span className="badge badge-ghost badge-lg font-medium">Periode {me.term}</span>
        </div>
      </FilterBar>

      {grades.isPending && classId !== '' && <TableSkeleton cols={5} />}
      {grades.error && <ErrorAlert error={grades.error} />}

      {grades.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={Users} title="Belum ada siswa di kelas ini" description="Tambahkan siswa lewat menu Kelola sekolah." />
        </SectionCard>
      )}

      {grades.data && grades.data.length > 0 && (
        <>
          <div className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
            <StatCard label="Rata-rata" icon={ChartColumn} value={average ?? '–'} />
            <StatCard label="Lengkap" icon={CircleCheck} tone="success" value={`${finals.length}/${grades.data.length}`} />
            <StatCard label={`Di bawah ${PASSING}`} icon={TriangleAlert} tone={below > 0 ? 'error' : 'neutral'} value={below} />
          </div>

          <SectionCard
            title={subjectName || 'Daftar nilai'}
            description="Nilai akhir = Harian 40% + UTS 30% + UAS 30%. Kolom kosong bukan nol."
            padded={false}
          >
            {/* Hanya kolom nama yang memakai <th>, sehingga hanya kolom itu yang menempel saat tabel digeser di HP. */}
            <DataTable label={`Nilai ${subjectName}`} pinCols>
              <thead>
                <tr>
                  <td className="hidden w-12 text-center sm:table-cell">No</td>
                  <th className="z-[2]">Siswa</th>
                  {COMPONENTS.map((c) => (
                    <td key={c.key} className="w-28 text-center">
                      {c.label} <span className="text-base-content/60 font-normal">{c.weight}</span>
                    </td>
                  ))}
                  <td className="w-28 text-center">Akhir</td>
                </tr>
              </thead>
              <tbody>
                {grades.data.map((row, index) => (
                  <tr key={row.studentId}>
                    <td className="text-base-content/60 hidden text-center tabular-nums sm:table-cell">{index + 1}</td>
                    <th scope="row" className="z-[1] min-w-44 text-left font-normal sm:min-w-52">
                      <PersonCell name={row.fullName} detail={`NIS ${row.nis}`} />
                    </th>
                    {COMPONENTS.map((c) => {
                      const key = `${row.studentId}:${c.key}`;
                      const value = valueOf(row.studentId, c.key, row.scores[c.key]);
                      const changed = key in draft;
                      const bad = changed && parseScore(value) === 'invalid';
                      return (
                        <td key={c.key} className="px-1.5 text-center sm:px-4">
                          <input
                            className={`input w-20 text-center text-lg font-medium tabular-nums ${bad ? 'input-error' : changed ? 'input-primary bg-primary/5' : ''}`}
                            inputMode="decimal"
                            autoComplete="off"
                            aria-label={`${c.label} ${row.fullName}`}
                            aria-invalid={bad || undefined}
                            placeholder="–"
                            value={value}
                            onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                          />
                        </td>
                      );
                    })}
                    <td className="text-center">
                      {row.finalScore === null ? (
                        <span className="text-base-content/60 text-sm whitespace-nowrap">Belum lengkap</span>
                      ) : (
                        <ScoreBadge score={row.finalScore} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <div className="border-base-200 flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-5 py-3 text-sm">
              <span className="text-base-content/70 font-medium">Capaian:</span>
              {SCORE_BANDS.map((b, i) => (
                <span key={b.label} className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${BAND_DOT[b.tone]}`} aria-hidden="true" />
                  {i === SCORE_BANDS.length - 1 ? `< ${SCORE_BANDS[i - 1]?.min ?? PASSING}` : `${b.min}+`} {b.label}
                </span>
              ))}
            </div>
          </SectionCard>

          {save.error && (
            <div className="mt-4">
              <ErrorAlert error={save.error} />
            </div>
          )}

          <SaveBar
            floating={changes > 0}
            status={
              invalid > 0 ? (
                <span className="text-error font-medium">{invalid} isian tidak valid. Isi angka 0 sampai 100.</span>
              ) : changes > 0 ? (
                <>
                  <span className="font-semibold">{changes} perubahan</span> belum disimpan
                </>
              ) : (
                <span className="text-base-content/70">Semua nilai sudah tersimpan.</span>
              )
            }
          >
            {changes > 0 && (
              <button className="btn btn-ghost hidden sm:inline-flex" disabled={save.isPending} onClick={() => setDraft({})}>
                Batalkan
              </button>
            )}
            <button className="btn btn-primary" disabled={changes === 0 || invalid > 0 || save.isPending} onClick={() => save.mutate()}>
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              Simpan nilai
            </button>
          </SaveBar>
        </>
      )}
      {toast}
    </>
  );
}
