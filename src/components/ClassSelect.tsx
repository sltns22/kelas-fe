import { useEffect } from 'react';
import { useClasses } from '../features/academic/queries';
import { ErrorAlert } from './feedback';

interface Props {
  value: string;
  onChange: (classId: string) => void;
}

/** Pilih kelas. Otomatis memilih kelas pertama setelah daftar dimuat. */
export function ClassSelect({ value, onChange }: Props) {
  const { data, error, isPending } = useClasses();
  const firstId = data?.[0]?.id;

  useEffect(() => {
    if (!value && firstId) onChange(firstId);
  }, [value, firstId, onChange]);

  if (isPending) return <div className="skeleton h-[2.8125rem] w-full sm:w-60" role="status" aria-label="Memuat kelas" />;
  if (error) return <ErrorAlert error={error} />;

  return (
    <select className="select w-full sm:w-60" aria-label="Kelas" value={value} onChange={(e) => onChange(e.target.value)}>
      {data.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
