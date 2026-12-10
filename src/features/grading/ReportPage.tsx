import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileClock, Info, Printer, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api/client';
import { ApiError, unwrap } from '../../api/http';
import { ErrorAlert, Loading, useToast } from '../../components/feedback';
import { EmptyState, ScoreBadge, SectionCard, StatusBadge } from '../../components/ui';
import { useStudent } from '../academic/queries';
import { canWriteReportNote, isStaff } from '../auth/roles';
import { useMe } from '../auth/useAuth';

const COMPONENT_LABELS = { harian: 'Harian', uts: 'UTS', uas: 'UAS' } as const;
const ATTENDANCE = [
  { key: 'hadir', label: 'Hadir' },
  { key: 'izin', label: 'Izin' },
  { key: 'sakit', label: 'Sakit' },
  { key: 'alpa', label: 'Alpa' },
] as const;
const SIGNATURES = ['Orang tua/wali', 'Wali kelas', 'Kepala sekolah'] as const;

export function ReportPage() {
  const { studentId = '' } = useParams();
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const student = useStudent(studentId);
  const reportKey = ['report', studentId, me.term];
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const backTo = isStaff(me.roles) ? '/rapor' : `/anak/${studentId}`;

  useEffect(() => {
    if (student.data) document.title = `Rapor ${student.data.fullName} · KELAS`;
  }, [student.data]);

  const report = useQuery({
    queryKey: reportKey,
    queryFn: () =>
      unwrap(
        api.GET('/api/students/{id}/report', {
          params: { path: { id: studentId }, query: { term: me.term } },
        }),
      ),
    retry: false,
  });

  const saveNote = useMutation({
    mutationFn: (note: string) =>
      unwrap(
        api.PUT('/api/students/{id}/report-note', {
          params: { path: { id: studentId } },
          body: { term: me.term, note: note.trim() === '' ? null : note },
        }),
      ),
    onSuccess: () => {
      setNoteDraft(null);
      show('Catatan tersimpan');
      void queryClient.invalidateQueries({ queryKey: reportKey });
    },
  });

  const back = (
    <Link to={backTo} className="btn btn-ghost btn-sm text-base-content/70 -ml-3 print:hidden">
      <ArrowLeft size={16} aria-hidden="true" /> Kembali
    </Link>
  );

  if (report.isPending || student.isPending) return <Loading />;
  if (report.error instanceof ApiError && report.error.status === 404) {
    return (
      <>
        <div className="mb-3">{back}</div>
        <SectionCard className="mx-auto max-w-2xl">
          <EmptyState icon={FileClock} title="Rapor belum diterbitkan" description="Sekolah akan menerbitkan rapor setelah nilai dan catatan wali kelas selesai diperiksa." />
        </SectionCard>
      </>
    );
  }
  if (report.error || student.error || !report.data || !student.data) {
    return <ErrorAlert error={report.error ?? student.error} />;
  }

  const data = report.data;
  const isAngka = data.template.style === 'angka';
  const canEditNote = canWriteReportNote(me.roles);
  const noteValue = noteDraft ?? data.homeroomNote ?? '';

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {back}
        <div className="flex items-center gap-2">
          {data.status === 'draft' ? <StatusBadge tone="warning">Draf</StatusBadge> : <StatusBadge tone="success">Diterbitkan</StatusBadge>}
          <button className="btn bg-base-100 border-base-300 hover:bg-base-200" onClick={() => window.print()}>
            <Printer size={18} aria-hidden="true" /> Cetak
          </button>
        </div>
      </div>

      {data.status === 'draft' && (
        <div role="alert" className="alert alert-warning alert-soft mb-4 print:hidden">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>Draf. Rapor ini belum diterbitkan dan belum terlihat oleh orang tua.</span>
        </div>
      )}
      {!data.complete && data.status === 'draft' && (
        <div role="alert" className="alert alert-info alert-soft mb-4 print:hidden">
          <Info size={20} aria-hidden="true" />
          <span>Ada mata pelajaran yang nilainya belum lengkap.</span>
        </div>
      )}

      <article className="print-doc bg-base-100 border-base-300 rounded-box border p-6 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0">
        <header className="border-base-content/80 mb-6 border-b-2 pb-5 text-center">
          <p className="text-base-content/70 text-sm font-semibold tracking-widest uppercase">{me.schoolName}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Laporan Hasil Belajar</h1>
          <p className="text-base-content/70 mt-1">
            Periode {data.term} · {data.template.name}
          </p>
        </header>

        <dl className="mb-8 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {[
            ['Nama siswa', student.data.fullName],
            ['NIS', student.data.nis],
            ['Kelas', student.data.className ?? '-'],
            ['Periode', data.term],
          ].map(([label, value]) => (
            <div key={label} className="border-base-200 flex gap-4 border-b py-1.5">
              <dt className="text-base-content/70 w-28 shrink-0">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mb-3 text-lg font-semibold">Capaian belajar</h2>
        <div className="border-base-300 rounded-field mb-8 overflow-x-auto border">
          <table className="table text-base">
            <thead className="bg-base-200/70">
              {isAngka ? (
                <tr>
                  <th className="w-10">No</th>
                  <th>Mata pelajaran</th>
                  {Object.values(COMPONENT_LABELS).map((l) => (
                    <th key={l} className="text-center">
                      {l}
                    </th>
                  ))}
                  <th className="text-center">Akhir</th>
                  <th>Predikat</th>
                </tr>
              ) : (
                <tr>
                  <th className="w-10">No</th>
                  <th>Mata pelajaran</th>
                  <th>Capaian</th>
                </tr>
              )}
            </thead>
            <tbody>
              {data.subjects.map((s, i) =>
                isAngka ? (
                  <tr key={s.subjectId}>
                    <td className="tabular-nums">{i + 1}</td>
                    <td className="font-medium">{s.subjectName}</td>
                    <td className="text-center tabular-nums">{s.scores.harian ?? '-'}</td>
                    <td className="text-center tabular-nums">{s.scores.uts ?? '-'}</td>
                    <td className="text-center tabular-nums">{s.scores.uas ?? '-'}</td>
                    <td className="text-center">{s.finalScore === null ? '-' : <ScoreBadge score={s.finalScore} />}</td>
                    <td>{s.label ?? '-'}</td>
                  </tr>
                ) : (
                  <tr key={s.subjectId}>
                    <td className="tabular-nums">{i + 1}</td>
                    <td className="font-medium">{s.subjectName}</td>
                    <td>
                      {s.description ? (
                        <>
                          <span className="badge badge-primary badge-soft mr-2 font-medium">{s.label}</span>
                          {s.description}
                        </>
                      ) : (
                        <span className="text-base-content/60">Nilai belum lengkap</span>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>

        <h2 className="mb-3 text-lg font-semibold">Kehadiran</h2>
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ATTENDANCE.map(({ key, label }) => (
            <div key={key} className="border-base-300 rounded-field border px-4 py-3 text-center print:border-black">
              <p className="text-2xl font-semibold tabular-nums">{data.attendance[key]}</p>
              <p className="text-base-content/70 text-sm">{label} (hari)</p>
            </div>
          ))}
        </div>

        <h2 className="mb-3 text-lg font-semibold">Catatan wali kelas</h2>
        {canEditNote && (
          <div className="mb-2 print:hidden">
            <textarea
              className="textarea w-full"
              rows={3}
              maxLength={1000}
              aria-label="Catatan wali kelas"
              placeholder="Tulis catatan perkembangan siswa"
              value={noteValue}
              onChange={(e) => setNoteDraft(e.target.value)}
            />
            {saveNote.error && <ErrorAlert error={saveNote.error} />}
            <div className="mt-2 flex justify-end">
              <button className="btn btn-primary btn-sm" disabled={noteDraft === null || saveNote.isPending} onClick={() => saveNote.mutate(noteValue)}>
                {saveNote.isPending && <span className="loading loading-spinner loading-sm" />}
                Simpan catatan
              </button>
            </div>
          </div>
        )}
        <p className={`border-base-300 rounded-field min-h-16 border px-4 py-3 whitespace-pre-line print:border-black ${canEditNote ? 'hidden print:block' : ''}`}>
          {data.homeroomNote ?? '-'}
        </p>

        <div className="mt-12 grid grid-cols-3 gap-6 text-center sm:gap-10">
          {SIGNATURES.map((label) => (
            <div key={label}>
              <p className="text-sm sm:text-base">{label}</p>
              <div className="border-base-content/50 mt-20 border-b print:border-black" />
              <p className="text-base-content/60 mt-1 text-sm">Nama dan tanda tangan</p>
            </div>
          ))}
        </div>
      </article>
      {toast}
    </div>
  );
}
