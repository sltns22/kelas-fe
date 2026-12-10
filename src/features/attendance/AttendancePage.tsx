import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { EmptyState, ErrorAlert, Loading, PageHeader, useToast } from '../../components/feedback';
import { canTeach } from '../auth/roles';
import { useMe } from '../auth/useAuth';

type Status = 'hadir' | 'izin' | 'sakit' | 'alpa';

const STATUSES: { value: Status; label: string; active: string }[] = [
  { value: 'hadir', label: 'Hadir', active: 'btn-success' },
  { value: 'izin', label: 'Izin', active: 'btn-info' },
  { value: 'sakit', label: 'Sakit', active: 'btn-warning' },
  { value: 'alpa', label: 'Alpa', active: 'btn-error' },
];

const today = () => new Date().toLocaleDateString('sv-SE');

export function AttendancePage() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { show, toast } = useToast();
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(today());
  // Perubahan yang belum disimpan. Siswa tanpa perubahan memakai data server, atau "hadir".
  const [draft, setDraft] = useState<Record<string, Status>>({});
  const writable = canTeach(me.roles);

  const lines = useQuery({
    queryKey: ['attendance', classId, date],
    queryFn: () =>
      unwrap(api.GET('/api/attendance', { params: { query: { classId, date } } })),
    enabled: classId !== '',
  });

  const save = useMutation({
    mutationFn: (records: { studentId: string; status: Status }[]) =>
      unwrap(api.PUT('/api/attendance', { body: { classId, date, records } })),
    onSuccess: () => {
      setDraft({});
      show('Absensi tersimpan');
      void queryClient.invalidateQueries({ queryKey: ['attendance', classId, date] });
    },
  });

  const statusOf = (studentId: string, saved: Status | null): Status =>
    draft[studentId] ?? saved ?? 'hadir';

  function submit() {
    if (!lines.data) return;
    save.mutate(lines.data.map((l) => ({ studentId: l.studentId, status: statusOf(l.studentId, l.status) })));
  }

  function changeClass(id: string) {
    setClassId(id);
    setDraft({});
  }

  const recorded = lines.data?.filter((l) => l.status !== null).length ?? 0;
  const counts: Record<Status, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
  for (const line of lines.data ?? []) counts[statusOf(line.studentId, line.status)]++;

  return (
    <>
      <PageHeader title="Absensi" />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <ClassSelect value={classId} onChange={changeClass} />
        <input
          type="date"
          className="input w-full sm:w-48"
          aria-label="Tanggal"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setDraft({});
          }}
        />
      </div>

      {lines.isPending && classId !== '' && <Loading />}
      {lines.error && <ErrorAlert error={lines.error} />}
      {save.error && <ErrorAlert error={save.error} />}

      {lines.data && lines.data.length === 0 && <EmptyState>Belum ada siswa di kelas ini.</EmptyState>}

      {lines.data && lines.data.length > 0 && (
        <>
          <p className="text-base-content/70 mb-2 text-sm">
            {recorded === 0
              ? 'Belum disimpan untuk tanggal ini. Semua siswa diisi Hadir. Ubah yang tidak hadir, lalu simpan.'
              : `${recorded} dari ${lines.data.length} siswa sudah tercatat.`}
          </p>
          <div className="mb-3 flex flex-wrap gap-2" aria-live="polite">
            {STATUSES.map((s) => (
              <span key={s.value} className={`badge ${counts[s.value] > 0 ? s.active.replace('btn-', 'badge-') : 'badge-ghost'}`}>
                {s.label} {counts[s.value]}
              </span>
            ))}
          </div>
          <ul className="bg-base-100 rounded-box divide-base-200 divide-y shadow-sm">
            {lines.data.map((line) => {
              const current = statusOf(line.studentId, line.status);
              return (
                <li key={line.studentId} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div>
                    <p className="font-medium">{line.fullName}</p>
                    <p className="text-base-content/60 text-xs">NIS {line.nis}</p>
                  </div>
                  <div className="join" role="group" aria-label={`Status ${line.fullName}`}>
                    {STATUSES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        disabled={!writable}
                        aria-pressed={current === s.value}
                        className={`btn btn-sm join-item ${current === s.value ? s.active : ''}`}
                        onClick={() => setDraft((d) => ({ ...d, [line.studentId]: s.value }))}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          {writable && (
            <div className="sticky bottom-20 z-[5] mt-4 lg:static">
              <button className="btn btn-primary w-full shadow-lg sm:w-auto" onClick={submit} disabled={save.isPending}>
                {save.isPending && <span className="loading loading-spinner" />}
                Simpan absensi
              </button>
            </div>
          )}
        </>
      )}
      {toast}
    </>
  );
}
