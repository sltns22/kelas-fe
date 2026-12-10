import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, Download, FileSpreadsheet, ListChecks, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useToast } from '../../components/feedback';
import { DataTable, SectionCard, StatusBadge } from '../../components/ui';

const TEMPLATE = 'nis,nama,kelas\n1001,Contoh Siswa Satu,Kelas 1A\n1002,Contoh Siswa Dua,Kelas 1A\n';
const MAX_BYTES = 150_000;

const STEPS = [
  'Unduh contoh berkas, isi di Excel, lalu simpan sebagai CSV.',
  'Kolom wajib: nis, nama, kelas. Nama kelas harus sudah ada.',
  'Pilih berkas, periksa pratinjau, lalu impor. Baris bermasalah dilewati dan dilaporkan.',
] as const;

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + TEMPLATE], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'contoh-impor-siswa.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportTab() {
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  const run = useMutation({
    mutationFn: (apply: boolean) => unwrap(api.POST('/api/admin/students/import', { body: { csv, apply } })),
    onSuccess: (report) => {
      if (report.imported > 0) {
        show(`${report.imported} siswa diimpor`);
        void queryClient.invalidateQueries({ queryKey: ['classes'] });
        void queryClient.invalidateQueries({ queryKey: ['class-students'] });
      }
    },
  });

  async function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BYTES) return setFileError('Berkas terlalu besar. Paling banyak 500 baris.');
    setFileError(null);
    setFileName(file.name);
    run.reset();
    setCsv(await file.text());
  }

  const report = run.data;
  const applied = report !== undefined && report.imported > 0;

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Impor siswa dari berkas CSV" description="Tambah banyak siswa sekaligus." icon={FileSpreadsheet}>
        <div className="grid gap-6 lg:grid-cols-2">
          <ol className="flex flex-col gap-3">
            {STEPS.map((text, i) => (
              <li key={text} className="flex gap-3">
                <span className="bg-primary/10 text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">{i + 1}</span>
                <span className="text-base-content/80">{text}</span>
              </li>
            ))}
          </ol>
          <div className="border-base-300 bg-base-200/50 rounded-box flex flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center">
            <Upload size={28} className="text-base-content/50" aria-hidden="true" />
            <p className="font-medium">{fileName || 'Belum ada berkas dipilih'}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <label className="btn btn-primary has-[:focus-visible]:outline-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
                <Upload size={18} aria-hidden="true" /> Pilih berkas CSV
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void pickFile(e)} />
              </label>
              <button className="btn" onClick={downloadTemplate}>
                <Download size={18} aria-hidden="true" /> Unduh contoh
              </button>
            </div>
          </div>
        </div>
        {fileError && (
          <div role="alert" className="alert alert-error alert-soft mt-4">
            <CircleAlert size={20} aria-hidden="true" />
            <span>{fileError}</span>
          </div>
        )}
        {csv && (
          <div className="mt-6 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-base-content/80 text-sm font-medium">Isi berkas (boleh diperbaiki di sini)</span>
              <textarea
                className="textarea h-36 w-full font-mono text-sm"
                aria-label="Isi berkas"
                value={csv}
                onChange={(e) => {
                  setCsv(e.target.value);
                  run.reset();
                }}
              />
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn" disabled={run.isPending} onClick={() => run.mutate(false)}>
                <ListChecks size={18} aria-hidden="true" /> Periksa dulu
              </button>
              <button className="btn btn-primary" disabled={run.isPending || !report || report.valid === 0 || applied} onClick={() => run.mutate(true)}>
                {run.isPending && <span className="loading loading-spinner loading-sm" />}
                Impor {report && report.valid > 0 ? `${report.valid} siswa` : ''}
              </button>
            </div>
          </div>
        )}
        {run.error && (
          <div className="mt-4">
            <ErrorAlert error={run.error} />
          </div>
        )}
      </SectionCard>

      {report && (
        <SectionCard
          title="Hasil pemeriksaan"
          icon={ListChecks}
          padded={false}
          actions={
            <div className="flex flex-wrap gap-2">
              <span className="badge badge-ghost font-medium">{report.total} baris</span>
              <StatusBadge tone="success">{report.valid} valid</StatusBadge>
              <StatusBadge tone={report.invalid > 0 ? 'error' : 'neutral'}>{report.invalid} bermasalah</StatusBadge>
              {applied && <StatusBadge tone="info">{report.imported} sudah diimpor</StatusBadge>}
            </div>
          }
        >
          <DataTable label="Hasil pemeriksaan impor">
            <thead>
              <tr>
                <th className="w-20">Baris</th>
                <th>NIS</th>
                <th>Nama</th>
                <th>Kelas</th>
                <th>Hasil</th>
              </tr>
            </thead>
            <tbody>
              {report.lines.map((l) => (
                <tr key={l.line}>
                  <td className="tabular-nums">{l.line}</td>
                  <td className="tabular-nums">{l.nis}</td>
                  <td>{l.fullName}</td>
                  <td>{l.className}</td>
                  <td>
                    {l.error ? (
                      <span className="text-error flex items-center gap-1.5">
                        <CircleAlert size={16} aria-hidden="true" /> {l.error}
                      </span>
                    ) : (
                      <span className="text-success flex items-center gap-1.5 font-medium">
                        <CircleCheck size={16} aria-hidden="true" /> OK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </SectionCard>
      )}
      {toast}
    </div>
  );
}
