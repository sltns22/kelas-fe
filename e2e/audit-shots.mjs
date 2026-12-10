// Tangkapan layar semua halaman utama per peran untuk audit tampilan.
// Pemakaian: node e2e/audit-shots.mjs [folder-keluaran]. API dan Vite harus jalan, database baru di-seed.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:5173';
const OUT = process.argv[2] ?? 'e2e-shots/audit';
mkdirSync(OUT, { recursive: true });

const DESKTOP = { viewport: { width: 1280, height: 800 } };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function session(label, id, opts, fn) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  if (id) {
    await page.goto(`${BASE}/masuk`);
    await page.locator('input[autocomplete="username"]').fill(id);
    await page.locator('input[type="password"]').fill('demo12345');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/masuk'));
  }
  const shot = async (name, full = true) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${label}-${name}.png`, fullPage: full });
  };
  try {
    await fn(page, shot);
  } catch (err) {
    console.log(`GAGAL ${label}: ${String(err.message).split('\n')[0]}`);
  }
  await ctx.close();
}

const go = async (page, path, waitText) => {
  await page.goto(`${BASE}${path}`);
  if (waitText) await page.getByText(waitText).first().waitFor({ timeout: 8000 });
};

await session('d-masuk', null, DESKTOP, async (page, shot) => {
  await page.goto(`${BASE}/masuk`);
  await shot('login');
});

await session('d-guru', 'guru1', DESKTOP, async (page, shot) => {
  await shot('beranda');
  await go(page, '/absensi', 'Adi Nugroho'); await shot('absensi');
  await go(page, '/nilai', 'Adi Nugroho'); await shot('nilai');
  await go(page, '/tugas', 'PR Pecahan'); await shot('tugas');
  await page.getByText('PR Pecahan halaman 24').click();
  await page.getByText('Pengumpulan tugas').first().waitFor(); await shot('tugas-detail');
  await go(page, '/izin', 'Cahyo'); await shot('izin');
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
  await go(page, '/rapor', 'Adi Nugroho'); await shot('rapor-daftar');
  await page.getByRole('link', { name: 'Buka rapor' }).first().click();
  await page.getByText('Laporan Hasil Belajar').waitFor(); await shot('rapor');
  await go(page, '/pengumuman', 'Selamat datang'); await shot('pengumuman');
});

await session('m-guru', 'guru1', MOBILE, async (page, shot) => {
  await shot('beranda');
  await go(page, '/absensi', 'Adi Nugroho'); await shot('absensi');
  await go(page, '/nilai', 'Adi Nugroho'); await shot('nilai');
  await go(page, '/tugas', 'PR Pecahan'); await shot('tugas');
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
  await page.locator('nav.dock').getByRole('button', { name: 'Lainnya' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/m-guru-lainnya.png` });
});

await session('m-ortu', 'ortu1', MOBILE, async (page, shot) => {
  await shot('beranda');
  await go(page, '/anak', 'Adi Nugroho'); await shot('anak');
  await page.getByRole('link', { name: 'Kehadiran' }).first().click();
  await page.getByText('PR Pecahan halaman 24').waitFor(); await shot('anak-tugas');
  await page.getByText('PR Pecahan halaman 24').click(); await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/m-ortu-tugas-dialog.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Kehadiran' }).click(); await shot('anak-kehadiran');
  await go(page, '/izin', 'Ajukan izin'); await shot('izin');
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
  await go(page, '/pengumuman', 'Selamat datang'); await shot('pengumuman');
});

await session('d-admin', 'admin', DESKTOP, async (page, shot) => {
  await go(page, '/kelola', 'Wali kelas'); await shot('kelola-kelas');
  for (const [tab, wait, name] of [
    ['Siswa dan wali', 'Adi Nugroho', 'siswa'],
    ['Pengguna', 'Bu Sari', 'pengguna'],
    ['Guru mengajar', 'Tugaskan guru mengajar', 'penugasan'],
    ['Impor siswa', 'Impor siswa dari berkas CSV', 'impor'],
  ]) {
    await page.getByRole('tab', { name: tab }).click();
    await page.getByText(wait).first().waitFor();
    await shot(`kelola-${name}`);
  }
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
});

await session('d-kepsek', 'kepsek', DESKTOP, async (page, shot) => {
  await shot('beranda');
});

await browser.close();
console.log('selesai ->', OUT);
