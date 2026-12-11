// Sumber tunggal tanda merek KELAS: menulis SVG di public/ lalu merendernya menjadi PNG.
// Pemakaian: node scripts/render-icons.mjs [--preview <folder>]
//   --preview menulis lembar pratinjau (16, 32, 64 px, maskable, kop) ke folder itu, bukan ke repo.
// Memakai Microsoft Edge yang sudah terpasang lewat playwright-core (tanpa unduh browser).
//
// Konsep: huruf K yang lengan atasnya tumbuh menjadi daun (tunas). Sekolah dasar = tempat anak tumbuh.
// Warna: biru nila tema (primary) dengan daun hijau mint (turunan warna secondary), batang dan kaki putih.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const INDIGO_TOP = '#3A68D0';
const INDIGO_BOTTOM = '#2549A6';
const LEAF = '#8BE3CB';
const INK = '#1D2537';

/** Isi tanda di kisi 64 x 64: batang, kaki, dan daun. */
const GLYPH = `
  <rect x="16.5" y="13" width="9" height="38" rx="4.5" fill="#fff"/>
  <path d="M29.5 33.5 L44.5 48.5" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path d="M25 35.5 C25.5 21.5 33.5 13.5 48.5 12 C47.5 27 39 35 25 35.5 Z" fill="${LEAF}"/>`;

const gradient = (id) => `
  <defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${INDIGO_TOP}"/>
      <stop offset="1" stop-color="${INDIGO_BOTTOM}"/>
    </linearGradient>
  </defs>`;

/** Tanda persegi dengan sudut membulat (ikon biasa, favicon, kop). */
const markSvg = (label = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"${label ? ' role="img" aria-label="KELAS"' : ''}>${gradient('kelas-bg')}
  <rect width="64" height="64" rx="15" fill="url(#kelas-bg)"/>${GLYPH}
</svg>
`;

/** Latar penuh tanpa sudut; isi diperkecil agar muat di zona aman 80% (lingkaran) ikon maskable. */
const fullBleedSvg = (scale) => {
  const offset = (32 * (1 - scale)).toFixed(3);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${gradient('kelas-bg')}
  <rect width="64" height="64" fill="url(#kelas-bg)"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">${GLYPH}
  </g>
</svg>
`;
};

/**
 * Tulisan KELAS sebagai garis (bukan huruf dari font) agar tampil sama di semua perangkat.
 * Kisi: tinggi huruf 28 (garis tengah), tebal garis 6, ujung membulat agar terasa ramah.
 */
const WORDMARK = `
  <g fill="none" stroke="currentColor" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 0 V28 M19 0 L4 15.5 M9.6 9.6 L20 28"/>
    <path d="M45 0 H32 V28 H45 M32 14 H43"/>
    <path d="M54 0 V28 H66"/>
    <path d="M71.5 28 L80.5 0 L89.5 28 M74.6 19 H86.4"/>
    <path d="M111 4.6 C109.4 1.6 107 0 103.6 0 C99.3 0 96.3 2.5 96.3 6.9 C96.3 11 99.4 12.6 103.4 13.7 C107.7 14.8 111.4 16.3 111.4 21 C111.4 25.4 108 28 103.6 28 C100 28 97.2 26.4 95.6 23.4"/>
  </g>`;
const WORDMARK_WIDTH = 115;

const logoSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${64 + 18 + WORDMARK_WIDTH} 64" role="img" aria-label="KELAS">${gradient('kelas-bg')}
  <rect width="64" height="64" rx="15" fill="url(#kelas-bg)"/>${GLYPH}
  <g transform="translate(82 18)" color="${INK}">${WORDMARK}
  </g>
</svg>
`;

const ogSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="og-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F7F9FD"/>
      <stop offset="1" stop-color="#E9EEF8"/>
    </linearGradient>
    <linearGradient id="kelas-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${INDIGO_TOP}"/>
      <stop offset="1" stop-color="${INDIGO_BOTTOM}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#og-bg)"/>
  <circle cx="1090" cy="80" r="260" fill="${INDIGO_TOP}" opacity="0.06"/>
  <circle cx="1170" cy="660" r="190" fill="${LEAF}" opacity="0.25"/>
  <g transform="translate(120 195) scale(3.75)">
    <rect width="64" height="64" rx="15" fill="url(#kelas-bg)"/>${GLYPH}
  </g>
  <g transform="translate(418 226) scale(3)" color="${INK}">${WORDMARK}
  </g>
  <text x="410" y="382" font-family="Segoe UI, system-ui, sans-serif" font-size="40" font-weight="600" fill="#2E3A55">Kelola Layanan dan Akademik Sekolah</text>
  <text x="410" y="432" font-family="Segoe UI, system-ui, sans-serif" font-size="24" fill="#5B6680">Absensi, nilai, rapor, tugas, dan website sekolah dalam satu tempat</text>
</svg>
`;

const previewArg = process.argv.indexOf('--preview');
const previewDir = previewArg > -1 ? process.argv[previewArg + 1] : undefined;

mkdirSync('public', { recursive: true });
const write = (name, text) => {
  writeFileSync(join('public', name), text);
  console.log('ditulis', `public/${name}`);
};
write('logo-mark.svg', markSvg());
write('favicon.svg', markSvg(false));
write('logo.svg', logoSvg());

const PNGS = [
  ['icon-192.png', 192, markSvg(false)],
  ['icon-512.png', 512, markSvg(false)],
  // Zona aman maskable: lingkaran berjari-jari 40% sisi. Titik terjauh tanda (ujung daun) ~0,41 sisi dari pusat,
  // jadi diperkecil 0,82 menjadi ~0,33 sisi: aman dengan sisa ruang di semua bentuk topeng.
  ['icon-maskable-512.png', 512, fullBleedSvg(0.82)],
  // iOS membulatkan sudut sendiri dan tidak mendukung transparansi.
  ['apple-touch-icon.png', 180, fullBleedSvg(0.86)],
];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const render = async (svg, width, height, path) => {
    await page.setViewportSize({ width, height });
    const sized = svg.replace('<svg ', `<svg width="${width}" height="${height}" `);
    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${sized}</body></html>`);
    await page.locator('svg').first().screenshot({ path, omitBackground: true });
    console.log('ditulis', path);
  };
  for (const [name, size, svg] of PNGS) await render(svg, size, size, join('public', name));
  await render(ogSvg().replace(' width="1200" height="630"', ''), 1200, 630, join('public', 'og-image.png'));

  if (previewDir) {
    mkdirSync(previewDir, { recursive: true });
    const img = (src, size, extra = '') => `<img src="data:image/svg+xml;base64,${Buffer.from(src).toString('base64')}" width="${size}" height="${size}" style="${extra}">`;
    const mark = markSvg(false);
    const row = (bg, fg) => `<div style="background:${bg};color:${fg};padding:16px 20px;display:flex;align-items:center;gap:20px;font:14px Segoe UI">
      ${img(mark, 16)} ${img(mark, 32)} ${img(mark, 64)} <span>16 / 32 / 64 px</span></div>`;
    const tab = `<div style="background:#dfe3ea;padding:8px 10px;display:flex;gap:8px;align-items:center;font:12px Segoe UI;width:260px;border-radius:8px 8px 0 0">${img(mark, 16)}<span>Absensi · KELAS</span></div>`;
    const masked = (r) => img(fullBleedSvg(0.82), 96, `border-radius:${r}`);
    const html = `<!doctype html><html><body style="margin:0;padding:20px;background:#fff;display:flex;flex-direction:column;gap:12px;width:560px">
      ${row('#ffffff', '#1d2537')}${row('#f1f3f8', '#1d2537')}${row('#1d2537', '#fff')}
      ${tab}
      <div style="display:flex;gap:16px;align-items:center">${masked('50%')}${masked('22%')}${masked('30% 30% 30% 30% / 50% 50% 30% 30%')}${img(fullBleedSvg(0.86), 96, 'border-radius:22%')}</div>
      <div style="padding:8px 0">${logoSvg().replace('<svg ', '<svg height="48" ')}</div>
    </body></html>`;
    await page.setViewportSize({ width: 600, height: 600 });
    await page.setContent(html);
    await page.screenshot({ path: join(previewDir, 'ikon-pratinjau.png'), fullPage: true });
    // Skala piksel asli tanpa penghalusan layar ganda: perbesar 8x agar mata bisa menilai piksel 16 px.
    const zoom = await browser.newPage({ deviceScaleFactor: 1 });
    await zoom.setViewportSize({ width: 16, height: 16 });
    await zoom.setContent(`<body style="margin:0">${img(mark, 16)}</body>`);
    const tiny = await zoom.screenshot({ omitBackground: true });
    await zoom.setViewportSize({ width: 32, height: 32 });
    await zoom.setContent(`<body style="margin:0">${img(mark, 32)}</body>`);
    const small = await zoom.screenshot({ omitBackground: true });
    await zoom.setViewportSize({ width: 420, height: 300 });
    await zoom.setContent(`<body style="margin:0;padding:10px;display:flex;gap:20px;background:#fff">
      <img src="data:image/png;base64,${tiny.toString('base64')}" style="width:128px;height:128px;image-rendering:pixelated">
      <img src="data:image/png;base64,${small.toString('base64')}" style="width:256px;height:256px;image-rendering:pixelated"></body>`);
    await zoom.screenshot({ path: join(previewDir, 'ikon-piksel-16-32.png') });
    console.log('pratinjau ->', previewDir);
  }
} finally {
  await browser.close();
}
