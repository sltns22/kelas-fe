/** Pemeriksaan isian website. Sama dengan aturan server, supaya galat terlihat sebelum menyimpan. */

export function urlError(value: string): string | null {
  const v = value.trim();
  if (v === '') return null;
  try {
    const u = new URL(v);
    if (u.protocol === 'http:' || u.protocol === 'https:') return null;
  } catch {
    // jatuh ke pesan di bawah
  }
  return 'Alamat harus lengkap, diawali https://';
}

export function emailError(value: string): string | null {
  const v = value.trim();
  if (v === '') return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'Alamat email belum benar. Contoh: sdn.demo@gmail.com';
}

export function phoneError(value: string): string | null {
  const v = value.trim();
  if (v === '') return null;
  if (!/^\+?[\d\s().-]+$/.test(v)) return 'Hanya angka, spasi, tanda +, -, atau kurung.';
  const digits = v.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? null : 'Nomor terlalu pendek atau terlalu panjang.';
}

export const MIN_FOUNDED_YEAR = 1800;

/** Isian tahun: hanya angka, paling banyak 4 digit. Kosong berarti tidak diisi. */
export function parseYear(value: string): number | null {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits === '' ? null : Number(digits);
}

/** Tahun berdiri boleh kosong. Bila diisi: 1800 sampai tahun ini (server menerima sampai 2100). */
export function yearError(year: number | null, currentYear: number): string | null {
  if (year === null) return null;
  return year >= MIN_FOUNDED_YEAR && year <= currentYear ? null : `Isi tahun antara ${MIN_FOUNDED_YEAR} dan ${currentYear}, atau kosongkan.`;
}

/** Teks sisa karakter untuk petunjuk isian. */
export const counter = (value: string, max: number) => `${value.length}/${max}`;
