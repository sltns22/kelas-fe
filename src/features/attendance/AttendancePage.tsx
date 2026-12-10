import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, ClipboardCheck, Info, Users } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { unwrap } from '../../api/http';
import { ClassSelect } from '../../components/ClassSelect';
import { ErrorAlert, ListSkeleton, useToast } from '../../components/feedback';
import { EmptyState, Field, FilterBar, PageHeader, PersonCell, SaveBar, SectionCard } from '../../components/ui';
import { formatDateLong, today } from '../../lib/format';
import { canTeach } from '../auth/roles';
import { useMe } from '../auth/useAuth';

type Status = 'hadir' | 'izin' | 'sakit' | 'alpa';

/** Kelas warna ditulis lengkap agar terbaca oleh Tailwind. */
const STATUSES: { value: Status; label: string; active: string; count: string }[] = [
  { value: 'hadir', label: 'Hadir', active: 'btn-success', count: 'bg-success/10 text-success' },
  { value: 'izin', label: 'Izin', active: 'btn-info', count: 'bg-info/10 text-info' },
  { value: 'sakit', label: 'Sakit', active: 'btn-warning', count: 'bg-warning/20 text-warning-content' },
  { value: 'alpa', label: 'Alpa', active: 'btn-error', count: 'bg-error/10 text-error' },
];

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
    queryFn: () => unwrap(api.GET('/api/attendance', { params: { query: { classId, date } } })),
    enabled: classId !== '',
  });

  const save = useMutation({
    mutationFn: (records: { studentId: string; status: Status }[]) =>
      unwrap(api.PUT('/api/attendance', { body: { classId, date, records } })),
    onSuccess: () => {
      setDraft({});
      show('Absensi tersimpan');
      void queryClient.invalidateQueries({ queryKey: ['attendance', classId, date] });
      void queryClient.invalidateQueries({ queryKey: ['attendance-summary'] });
    },
  });

  const statusOf = (studentId: string, saved: Status | null): Status => draft[studentId] ?? saved ?? 'hadir';

  function submit() {
    if (!lines.data) return;
    save.mutate(lines.data.map((l) => ({ studentId: l.studentId, status: statusOf(l.studentId, l.status) })));
  }

  function markAllPresent() {
    if (!lines.data) return;
    setDraft(Object.fromEntries(lines.data.map((l) => [l.studentId, 'hadir' as const])));
  }

  const recorded = lines.data?.filter((l) => l.status !== null).length ?? 0;
  const counts: Record<Status, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
  for (const line of lines.data ?? []) counts[statusOf(line.studentId, line.status)]++;
  const changes = lines.data?.filter((l) => draft[l.studentId] !== undefined && draft[l.studentId] !== (l.status ?? 'hadir')).length ?? 0;
  const total = lines.data?.length ?? 0;

  return (
    <>
      <PageHeader title="Absensi" description="Catat kehadiran siswa setiap hari sekolah." icon={ClipboardCheck} />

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
        <Field label="Tanggal">
          <input
            type="date"
            className="input w-full sm:w-52"
            aria-label="Tanggal"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setDraft({});
            }}
          />
        </Field>
        <p className="text-base-content/70 sm:ml-auto sm:self-center">{date && formatDateLong(date)}</p>
      </FilterBar>

      {lines.isPending && classId !== '' && <ListSkeleton rows={6} />}
      {lines.error && <ErrorAlert error={lines.error} />}

      {lines.data?.length === 0 && (
        <SectionCard>
          <EmptyState icon={Users} title="Belum ada siswa di kelas ini" description="Tambahkan siswa lewat menu Kelola sekolah." />
        </SectionCard>
      )}

      {lines.data && lines.data.length > 0 && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-live="polite">
            {STATUSES.map((s) => (
              <div key={s.value} className={`rounded-box flex items-center justify-between px-4 py-3 ${s.count}`}>
                <span className="font-medium">{s.label}</span>
                <span className="text-2xl font-semibold tabular-nums">{counts[s.value]}</span>
              </div>
            ))}
          </div>

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-base-content/80 flex items-start gap-2">
              <Info size={18} className="text-info mt-0.5 shrink-0" aria-hidden="true" />
              {recorded === 0
                ? 'Belum disimpan untuk tanggal ini. Semua siswa terisi Hadir. Ubah yang tidak hadir, lalu simpan.'
                : `${recorded} dari ${total} siswa sudah tercatat untuk tanggal ini.`}
            </p>
            {writable && (
              <button className="btn bg-base-100 border-base-300 hover:bg-base-200 shrink-0" onClick={markAllPresent}>
                <CheckCheck size={18} aria-hidden="true" /> Tandai semua hadir
              </button>
            )}
          </div>

          <ul className="grid gap-3 md:grid-cols-2">
            {lines.data.map((line) => {
              const current = statusOf(line.studentId, line.status);
              const changed = draft[line.studentId] !== undefined && draft[line.studentId] !== (line.status ?? 'hadir');
              return (
                <li
                  key={line.studentId}
                  className={`card bg-base-100 border shadow-sm transition-colors duration-150 ${changed ? 'border-primary/50' : 'border-base-300'}`}
                >
                  <div className="flex flex-col gap-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <PersonCell name={line.fullName} detail={`NIS ${line.nis}`} />
                      {changed && <span className="badge badge-primary badge-soft shrink-0">Diubah</span>}
                    </div>
                    <div className="bg-base-200 rounded-field grid grid-cols-4 gap-1 p-1" role="group" aria-label={`Status ${line.fullName}`}>
                      {STATUSES.map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          disabled={!writable}
                          aria-pressed={current === s.value}
                          className={`btn h-11 border-0 shadow-none ${current === s.value ? s.active : 'btn-ghost text-base-content/70 hover:bg-base-100'}`}
                          onClick={() => setDraft((d) => ({ ...d, [line.studentId]: s.value }))}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {save.error && (
            <div className="mt-4">
              <ErrorAlert error={save.error} />
            </div>
          )}

          {writable && (
            <SaveBar
              floating={changes > 0 || recorded === 0}
              status={
                changes > 0 ? (
                  <>
                    <span className="font-semibold">{changes} perubahan</span> belum disimpan
                  </>
                ) : recorded === 0 ? (
                  <span className="text-base-content/70">Belum disimpan untuk tanggal ini.</span>
                ) : (
                  <span className="text-base-content/70">Absensi tanggal ini sudah tersimpan.</span>
                )
              }
            >
              <button className="btn btn-primary" onClick={submit} disabled={save.isPending}>
                {save.isPending && <span className="loading loading-spinner loading-sm" />}
                Simpan absensi
              </button>
            </SaveBar>
          )}
        </>
      )}
      {toast}
    </>
  );
}
