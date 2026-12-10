/** Angka stabil dari teks, supaya nama yang sama selalu mendapat warna yang sama. */
function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Kelas ditulis lengkap agar terbaca oleh Tailwind saat membangun CSS. */
const AVATAR_TONES = [
  'bg-primary/12 text-primary',
  'bg-secondary/15 text-secondary',
  'bg-accent/12 text-accent',
  'bg-info/12 text-info',
  'bg-neutral/10 text-neutral',
] as const;

const SUBJECT_TONES = [
  { bar: 'border-primary', dot: 'bg-primary', soft: 'bg-primary/10 text-primary' },
  { bar: 'border-secondary', dot: 'bg-secondary', soft: 'bg-secondary/12 text-secondary' },
  { bar: 'border-accent', dot: 'bg-accent', soft: 'bg-accent/10 text-accent' },
  { bar: 'border-info', dot: 'bg-info', soft: 'bg-info/10 text-info' },
  { bar: 'border-success', dot: 'bg-success', soft: 'bg-success/10 text-success' },
  { bar: 'border-neutral', dot: 'bg-neutral', soft: 'bg-neutral/10 text-neutral' },
] as const;

export const avatarTone = (name: string) => AVATAR_TONES[hash(name) % AVATAR_TONES.length] ?? AVATAR_TONES[0];
export const subjectTone = (name: string) => SUBJECT_TONES[hash(name) % SUBJECT_TONES.length] ?? SUBJECT_TONES[0];

const HONORIFICS = new Set(['bu', 'ibu', 'pak', 'bapak']);

/** "Bu Sari" -> "S", "Adi Nugroho" -> "AN". Sapaan dilewati bila masih ada kata lain. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const meaningful = words.filter((w) => !HONORIFICS.has(w.toLowerCase()));
  const picked = (meaningful.length > 0 ? meaningful : words).slice(0, 2);
  return picked.map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
}

export type Tone = 'success' | 'info' | 'warning' | 'error' | 'neutral' | 'primary';

/** Capaian nilai. Batas 70 mengikuti KKM yang lazim di SD. */
export const SCORE_BANDS = [
  { min: 90, tone: 'success', label: 'Sangat baik' },
  { min: 80, tone: 'info', label: 'Baik' },
  { min: 70, tone: 'warning', label: 'Cukup' },
  { min: 0, tone: 'error', label: 'Perlu bimbingan' },
] as const satisfies readonly { min: number; tone: Tone; label: string }[];

export function scoreBand(score: number) {
  return SCORE_BANDS.find((b) => score >= b.min) ?? SCORE_BANDS[3];
}
