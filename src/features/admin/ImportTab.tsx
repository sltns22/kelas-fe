import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ErrorAlert, useToast } from '../../components/feedback';

const TEMPLATE = 'nis,nama,kelas\n1001,Contoh Siswa Satu,Kelas 1A\n1002,Contoh Siswa Dua,Kelas 1A\n';
const MAX_BYTES = 150_000;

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
    run.reset();
    setCsv(await file.text());
  }

  const report = run.data;
  const applied = report !== undefined && report.imported > 0;

  return (
    <>
      <div className="card bg-base-100 mb-4 shadow-sm">
        <div className="card-body gap-3">
          <h2 className="card-title text-lg">Impor siswa dari berkas CSV</h2>
          <ol className="text-base-content/70 list-decimal pl-5 text-sm">
            <li>Unduh contoh berkas, isi di Excel, lalu simpan sebagai CSV.</li>
            <li>Kolom wajib: nis, nama, kelas. Nama kelas harus sudah ada.</li>
            <li>Pilih berkas, periksa pratinjau, lalu impor. Baris bermasalah dilewati dan dilaporkan.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-sm" onClick={downloadTemplate}>
              <Download size={16} /> Unduh contoh
            </button>
            <label className="btn btn-sm btn-primary">
              <Upload size={16} /> Pilih berkas CSV
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void pickFile(e)} />
            </label>
          </div>
          {fileError && <div role="alert" className="alert alert-error alert-soft"><span>{fileError}</span></div>}
          {csv && (
            <>
              <textarea className="textarea h-32 w-full font-mono text-xs" aria-label="Isi berkas" value={csv} onChange={(e) => { setCsv(e.target.value); run.reset(); }} />
              <div className="flex flex-wrap gap-2">
                <button className="btn" disabled={run.isPending} onClick={() => run.mutate(false)}>Periksa dulu</button>
                <button className="btn btn-primary" disabled={run.isPending || !report || report.valid === 0 || applied} onClick={() => run.mutate(true)}>
                  {run.isPending && <span className="loading loading-spinner" />}
                  Impor {report && report.valid > 0 ? `${report.valid} siswa` : ''}
                </button>
              </div>
            </>
          )}
          {run.error && <ErrorAlert error={run.error} />}
        </div>
      </div>

      {report && (
        <div className="bg-base-100 rounded-box overflow-x-auto shadow-sm">
          <div className="flex flex-wrap gap-2 p-3">
            <span className="badge badge-ghost">{report.total} baris</span>
            <span className="badge badge-success badge-soft">{report.valid} valid</span>
            <span className={`badge ${report.invalid > 0 ? 'badge-error' : 'badge-ghost'} badge-soft`}>{report.invalid} bermasalah</span>
            {applied && <span className="badge badge-info">{report.imported} sudah diimpor</span>}
          </div>
          <table className="table table-sm">
            <thead>
              <tr><th>Baris</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Hasil</th></tr>
            </thead>
            <tbody>
              {report.lines.map((l) => (
                <tr key={l.line}>
                  <td>{l.line}</td>
                  <td>{l.nis}</td>
                  <td>{l.fullName}</td>
                  <td>{l.className}</td>
                  <td className={l.error ? 'text-error' : 'text-success'}>{l.error ?? 'OK'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {toast}
    </>
  );
}
