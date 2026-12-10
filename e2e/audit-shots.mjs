// Tangkapan layar semua halaman utama per peran untuk audit tampilan.
// Pemakaian: node e2e/audit-shots.mjs [folder-keluaran] [sesi,sesi]
//   sesi (opsional): masuk, guru, guru-hp, ortu, ortu-hp, admin, kepsek. Tanpa daftar = semua.
// API dan Vite harus jalan, database baru di-seed. Awalan nama berkas: w = 1570 px, d = 1280 px, m = 390 px.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:5173';
const OUT = process.argv[2] ?? 'e2e-shots/audit';
const ONLY = process.argv[3]?.split(',');
mkdirSync(OUT, { recursive: true });

const WIDE = { viewport: { width: 1570, height: 900 } };
const DESKTOP = { viewport: { width: 1280, height: 800 } };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const wanted = (name) => !ONLY || ONLY.includes(name);

async function session(label, id, opts, fn) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', (err) => console.log(`[${label}] pageerror: ${err.message}`));
  if (id) {
    await page.goto(`${BASE}/masuk`);
    await page.locator('input[autocomplete="username"]').fill(id);
    await page.locator('input[type="password"]').fill('demo12345');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/masuk'));
  }
  const shot = async (name, full = true) => {
    await page.waitForTimeout(600);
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

// Menampilkan nilai berwarna dan bilah simpan yang melayang. Perubahan tidak disimpan.
async function gradesWithChanges(page, shot) {
  await page.getByLabel('Mata pelajaran').selectOption({ label: 'Matematika' });
  await page.getByText('Adi Nugroho').first().waitFor();
  await shot('nilai-mtk');
  await page.getByLabel('UAS Bunga Citra').fill('75');
  await page.getByLabel('UTS Cahyo Pratama').fill('abc');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${page.__label}-nilai-ubah.png` });
}

async function attendanceWithChanges(page) {
  await page.getByRole('group', { name: 'Status Bunga Citra' }).getByRole('button', { name: 'Sakit' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${page.__label}-absensi-ubah.png` });
}

async function staffDesktop(page, shot) {
  await page.getByText('Kehadiran hari ini').first().waitFor();
  await shot('beranda');
  await go(page, '/absensi', 'Adi Nugroho'); await shot('absensi');
  await attendanceWithChanges(page);
  await go(page, '/nilai', 'Adi Nugroho'); await shot('nilai');
  await gradesWithChanges(page, shot);
  await go(page, '/tugas', 'PR Pecahan'); await shot('tugas');
  await page.getByText('PR Pecahan halaman 24').click();
  await page.getByRole('heading', { name: 'PR Pecahan halaman 24' }).waitFor(); await shot('tugas-detail');
  await go(page, '/izin', 'Cahyo'); await shot('izin');
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
  await go(page, '/rapor', 'Adi Nugroho'); await shot('rapor-daftar');
  await page.getByRole('link', { name: 'Buka rapor' }).first().click();
  await page.getByText('Laporan Hasil Belajar').waitFor(); await shot('rapor');
  await page.emulateMedia({ media: 'print' }); await shot('rapor-cetak'); await page.emulateMedia({ media: 'screen' });
  await go(page, '/pengumuman', 'Selamat datang'); await shot('pengumuman');
  await go(page, '/ganti-sandi', 'Kata sandi saat ini'); await shot('ganti-sandi');
}

if (wanted('masuk')) {
  for (const [prefix, opts] of [['w', WIDE], ['d', DESKTOP], ['m', MOBILE]]) {
    await session(`${prefix}-masuk`, null, opts, async (page, shot) => {
      await page.goto(`${BASE}/masuk`);
      await page.getByRole('button', { name: 'Masuk' }).waitFor();
      await shot('login');
    });
  }
}

if (wanted('guru')) {
  await session('w-guru', 'guru1', WIDE, async (page, shot) => {
    page.__label = 'w-guru';
    await staffDesktop(page, shot);
  });
  await session('d-guru', 'guru1', DESKTOP, async (page, shot) => {
    page.__label = 'd-guru';
    await staffDesktop(page, shot);
  });
}

if (wanted('guru-hp')) {
  await session('m-guru', 'guru1', MOBILE, async (page, shot) => {
    await page.getByText('Kehadiran hari ini').first().waitFor();
    await shot('beranda');
    page.__label = 'm-guru';
    await go(page, '/absensi', 'Adi Nugroho'); await shot('absensi');
    await page.screenshot({ path: `${OUT}/m-guru-absensi-layar.png` });
    await attendanceWithChanges(page);
    await go(page, '/nilai', 'Adi Nugroho'); await shot('nilai');
    await gradesWithChanges(page, shot);
    await go(page, '/tugas', 'PR Pecahan'); await shot('tugas');
    await go(page, '/izin', 'Cahyo'); await shot('izin');
    await go(page, '/jadwal', 'Senin'); await shot('jadwal');
    await go(page, '/rapor', 'Adi Nugroho'); await shot('rapor-daftar');
    await page.getByRole('link', { name: 'Buka rapor' }).first().click();
    await page.getByText('Laporan Hasil Belajar').waitFor(); await shot('rapor');
    await page.locator('nav.dock').getByRole('button', { name: 'Lainnya' }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/m-guru-lainnya.png` });
  });
}

async function parentFlow(page, shot) {
  await page.getByText('Adi Nugroho').first().waitFor();
  await shot('beranda');
  await go(page, '/anak', 'Adi Nugroho'); await shot('anak');
  await page.getByRole('link', { name: 'Kehadiran' }).first().click();
  await page.getByText('PR Pecahan halaman 24').waitFor(); await shot('anak-tugas');
  await page.getByText('PR Pecahan halaman 24').click(); await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${page.__label}-tugas-dialog.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Kehadiran' }).click();
  await page.getByText('Riwayat terbaru').waitFor(); await shot('anak-kehadiran');
  await go(page, '/izin', 'Ajukan izin'); await shot('izin');
  await go(page, '/jadwal', 'Senin'); await shot('jadwal');
  await go(page, '/pengumuman', 'Selamat datang'); await shot('pengumuman');
  const students = await (await page.request.get(`${BASE}/api/me/students`)).json();
  await go(page, `/rapor/${students[0].id}`, 'Rapor belum diterbitkan'); await shot('rapor-belum');
}

if (wanted('ortu-hp')) {
  await session('m-ortu', 'ortu1', MOBILE, async (page, shot) => {
    page.__label = 'm-ortu';
    await parentFlow(page, shot);
  });
}

if (wanted('ortu')) {
  await session('d-ortu', 'ortu1', DESKTOP, async (page, shot) => {
    page.__label = 'd-ortu';
    await parentFlow(page, shot);
  });
}

if (wanted('admin')) {
  for (const [prefix, opts] of [['w', WIDE], ['d', DESKTOP]]) {
    await session(`${prefix}-admin`, 'admin', opts, async (page, shot) => {
      await shot('beranda');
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
      await page.getByRole('button', { name: /Tambah jam/ }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/${prefix}-admin-jadwal-dialog.png` });
    });
  }
  await session('m-admin', 'admin', MOBILE, async (page, shot) => {
    await go(page, '/kelola', 'Wali kelas'); await shot('kelola-kelas');
    await page.getByRole('tab', { name: 'Pengguna' }).click();
    await page.getByText('Bu Sari').first().waitFor(); await shot('kelola-pengguna');
  });
}

if (wanted('kepsek')) {
  await session('d-kepsek', 'kepsek', DESKTOP, async (page, shot) => {
    await page.getByText('Kehadiran hari ini').first().waitFor();
    await shot('beranda');
    await go(page, '/izin', 'Cahyo'); await shot('izin');
  });
}

await browser.close();
console.log('selesai ->', OUT);
