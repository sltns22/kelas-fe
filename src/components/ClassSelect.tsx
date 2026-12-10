import { useEffect } from 'react';
import { useClasses } from '../features/academic/queries';
import { ErrorAlert, Loading } from './feedback';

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

  if (isPending) return <Loading />;
  if (error) return <ErrorAlert error={error} />;

  return (
    <select
      className="select w-full sm:w-56"
      aria-label="Kelas"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {data.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
