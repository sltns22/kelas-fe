// Membuat ikon PNG tanpa dependensi: node scripts/make-icons.mjs
// Hasil: public/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [66, 86, 208];
const FG = [255, 255, 255];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Jarak titik ke ruas garis, untuk menggambar huruf K dengan ujung membulat. */
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** `safe` = bagian sisi yang dipakai huruf (ikon maskable butuh ruang aman di tepi). */
function render(size, { rounded, safe }) {
  const pad = (1 - safe) / 2;
  const x0 = size * (pad + safe * 0.3);
  const x1 = size * (pad + safe * 0.74);
  const y0 = size * (pad + safe * 0.2);
  const y1 = size * (pad + safe * 0.8);
  const ym = (y0 + y1) / 2;
  const stroke = size * safe * 0.075;
  const radius = size * 0.22;

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let alpha = 255;
      if (rounded) {
        const cx = Math.min(Math.max(px, radius), size - radius);
        const cy = Math.min(Math.max(py, radius), size - radius);
        const d = Math.hypot(px - cx, py - cy);
        alpha = Math.round(255 * Math.max(0, Math.min(1, radius - d + 0.5)));
      }
      const d = Math.min(
        distToSegment(px, py, x0, y0, x0, y1),
        distToSegment(px, py, x1, y0, x0, ym),
        distToSegment(px, py, x0, ym, x1, y1),
      );
      const cover = Math.max(0, Math.min(1, stroke - d + 0.5));
      const i = y * (size * 4 + 1) + 1 + x * 4;
      for (let c = 0; c < 3; c++) raw[i + c] = Math.round(BG[c] + (FG[c] - BG[c]) * cover);
      raw[i + 3] = alpha;
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
const files = [
  ['icon-192.png', 192, { rounded: true, safe: 1 }],
  ['icon-512.png', 512, { rounded: true, safe: 1 }],
  ['icon-maskable-512.png', 512, { rounded: false, safe: 0.7 }],
  ['apple-touch-icon.png', 180, { rounded: false, safe: 0.9 }],
];
for (const [name, size, options] of files) {
  writeFileSync(`public/${name}`, render(size, options));
  console.log('ditulis', `public/${name}`);
}
