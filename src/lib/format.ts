const LOCALE = 'id-ID';
export const SCHOOL_TIMEZONE = 'Asia/Jakarta';

export const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

/** Tanggal hari ini menurut zona waktu sekolah, format YYYY-MM-DD. */
export function today(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: SCHOOL_TIMEZONE });
}

/** Hari dalam pekan: 1 = Senin ... 7 = Minggu. */
export function isoWeekday(isoDate: string): number {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysUntil(isoDate: string): number {
  return Math.round((Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86_400_000);
}

export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateLong(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: SCHOOL_TIMEZONE,
  });
}

/** Tanggal dari stempel waktu UTC, menurut zona sekolah: "10 Des 2026". */
export function formatInstantDate(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: SCHOOL_TIMEZONE });
}

/** "hari ini", "besok", "3 hari lagi", "terlambat 2 hari". */
export function dueLabel(isoDate: string): { text: string; late: boolean } {
  const diff = daysUntil(isoDate);
  if (diff < 0) return { text: `terlambat ${-diff} hari`, late: true };
  if (diff === 0) return { text: 'hari ini', late: false };
  if (diff === 1) return { text: 'besok', late: false };
  return { text: `${diff} hari lagi`, late: false };
}
