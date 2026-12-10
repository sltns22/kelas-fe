import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../../api/client';
import { ApiError, unwrap } from '../../api/http';
import { EmptyState, ErrorAlert, Loading, useToast } from '../../components/feedback';
import { useStudent } from '../academic/queries';
import { canWriteReportNote } from '../auth/roles';
import { useMe } from '../auth/useAuth';

const COMPONENT_LABELS = { harian: 'Harian', uts: 'UTS', uas: 'UAS' } as const;

export function ReportPage() {
  const { studentId = '' } = useParams();
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const student = useStudent(studentId);
  const reportKey = ['report', studentId, me.term];
  const [noteDraft, setNoteDraft] = useState<string | null>(null);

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

  if (report.isPending || student.isPending) return <Loading />;
  if (report.error instanceof ApiError && report.error.status === 404) {
    return <EmptyState>Rapor belum diterbitkan oleh sekolah.</EmptyState>;
  }
  if (report.error || student.error || !report.data || !student.data) {
    return <ErrorAlert error={report.error ?? student.error} />;
  }

  const data = report.data;
  const isAngka = data.template.style === 'angka';
  const canEditNote = canWriteReportNote(me.roles);
  const noteValue = noteDraft ?? data.homeroomNote ?? '';

  return (
    <article className="bg-base-100 rounded-box p-4 shadow-sm print:p-0 print:shadow-none sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <p className="text-base-content/60 text-sm">{me.schoolName}</p>
          <h1 className="text-2xl font-semibold">Laporan Hasil Belajar</h1>
          <p className="text-base-content/70 text-sm">
            Periode {data.term} · {data.template.name}
          </p>
        </div>
        <button className="btn btn-sm print:hidden" onClick={() => window.print()}>
          <Printer size={16} /> Cetak
        </button>
      </div>

      {data.status === 'draft' && (
        <div role="alert" className="alert alert-warning alert-soft mb-4 print:hidden">
          <span>Draf. Rapor ini belum diterbitkan dan belum terlihat oleh orang tua.</span>
        </div>
      )}
      {!data.complete && data.status === 'draft' && (
        <div role="alert" className="alert alert-info alert-soft mb-4 print:hidden">
          <span>Ada mata pelajaran yang nilainya belum lengkap.</span>
        </div>
      )}

      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-base-content/60">Nama</dt>
        <dd className="font-medium">{student.data.fullName}</dd>
        <dt className="text-base-content/60">NIS</dt>
        <dd>{student.data.nis}</dd>
        <dt className="text-base-content/60">Kelas</dt>
        <dd>{student.data.className ?? '-'}</dd>
      </dl>

      <div className="overflow-x-auto">
        <table className="table table-zebra">
          <thead>
            {isAngka ? (
              <tr>
                <th>Mata pelajaran</th>
                {Object.values(COMPONENT_LABELS).map((l) => (
                  <th key={l}>{l}</th>
                ))}
                <th>Akhir</th>
                <th>Predikat</th>
              </tr>
            ) : (
              <tr>
                <th>Mata pelajaran</th>
                <th>Capaian</th>
              </tr>
            )}
          </thead>
          <tbody>
            {data.subjects.map((s) =>
              isAngka ? (
                <tr key={s.subjectId}>
                  <td>{s.subjectName}</td>
                  <td>{s.scores.harian ?? '-'}</td>
                  <td>{s.scores.uts ?? '-'}</td>
                  <td>{s.scores.uas ?? '-'}</td>
                  <td className="font-semibold">{s.finalScore ?? '-'}</td>
                  <td>{s.label ?? '-'}</td>
                </tr>
              ) : (
                <tr key={s.subjectId}>
                  <td className="font-medium">{s.subjectName}</td>
                  <td>
                    {s.description ? (
                      <>
                        <span className="badge badge-sm badge-primary badge-soft mr-2">{s.label}</span>
                        {s.description}
                      </>
                    ) : (
                      <span className="text-base-content/50">Nilai belum lengkap</span>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mt-6 mb-2 font-semibold">Kehadiran</h2>
      <div className="grid grid-cols-4 gap-2 text-center">
        {(['hadir', 'izin', 'sakit', 'alpa'] as const).map((k) => (
          <div key={k} className="bg-base-200 rounded-box p-2">
            <p className="text-xl font-semibold">{data.attendance[k]}</p>
            <p className="text-base-content/70 text-xs capitalize">{k}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-6 mb-2 font-semibold">Catatan wali kelas</h2>
      {canEditNote ? (
        <div className="print:hidden">
          <textarea
            className="textarea w-full"
            rows={3}
            maxLength={1000}
            aria-label="Catatan wali kelas"
            value={noteValue}
            onChange={(e) => setNoteDraft(e.target.value)}
          />
          {saveNote.error && <ErrorAlert error={saveNote.error} />}
          <button
            className="btn btn-primary btn-sm mt-2"
            disabled={noteDraft === null || saveNote.isPending}
            onClick={() => saveNote.mutate(noteValue)}
          >
            Simpan catatan
          </button>
        </div>
      ) : null}
      <p className={canEditNote ? 'hidden print:block' : ''}>{data.homeroomNote ?? '-'}</p>

      {/* Kolom tanda tangan hanya muncul pada hasil cetak. */}
      <div className="mt-10 hidden grid-cols-3 gap-8 text-center print:grid">
        {['Orang tua/wali', 'Wali kelas', 'Kepala sekolah'].map((label) => (
          <div key={label}>
            <p>{label}</p>
            <div className="mt-20 border-b border-black" />
          </div>
        ))}
      </div>
      {toast}
    </article>
  );
}
