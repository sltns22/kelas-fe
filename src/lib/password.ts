// Tanpa huruf yang mirip (0/O, 1/l/I) supaya mudah dibacakan atau ditulis tangan.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_LENGTH = 12;

/** Kata sandi acak untuk akun baru. Memakai pembangkit acak aman milik browser. */
export function generatePassword(length: number = DEFAULT_LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length * 2));
    for (const b of bytes) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}
