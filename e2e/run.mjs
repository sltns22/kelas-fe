import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:5173';
// Prasyarat: API dan Vite jalan, database dev baru di-seed (npm run seed di kelas-backend).
// Pemakaian: npm run e2e. Memakai Microsoft Edge yang sudah ada di komputer (tanpa unduh browser).
// Skrip ini mengubah data demo (absensi, nilai, akun guru9). Jalankan `npm run seed` lagi sesudahnya.
const SHOTS = process.env.E2E_SHOTS ?? 'e2e-shots';
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
const consoleProblems = [];

function watch(page, label) {
  // Peringatan "tinggalkan halaman?" (perubahan belum disimpan) diterima agar langkah berikutnya tetap jalan.
  page.on('dialog', (dialog) => void dialog.accept());
  page.on('pageerror', (err) => consoleProblems.push(`[${label}] pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (text.includes('Failed to load resource')) return; // 4xx yang memang diharapkan diuji
    consoleProblems.push(`[${label}] console.error: ${text.slice(0, 300)}`);
  });
}

async function step(name, page, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (err) {
    results.push({ name, ok: false, error: String(err.message).split('\n')[0] });
    await page.screenshot({ path: `${SHOTS}/FAIL-${name.replace(/\W+/g, '_')}.png` }).catch(() => undefined);
  }
}

async function login(page, id, password = 'demo12345', expectSuccess = true) {
  await page.goto(`${BASE}/masuk`);
  await page.locator('input[autocomplete="username"]').fill(id);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  if (expectSuccess) await page.waitForURL((url) => !url.pathname.startsWith('/masuk'));
}

async function logout(page) {
  await page.getByRole('button', { name: 'Menu akun' }).click();
  await page.getByRole('button', { name: 'Keluar' }).click();
  await page.waitForURL('**/masuk');
}

const toast = (page, text) => page.getByRole('status').filter({ hasText: text }).first().waitFor({ timeout: 8000 });

// ---------- A. Guru (desktop) ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  watch(page, 'guru');

  await step('guru: login dan beranda', page, async () => {
    await login(page, 'guru1');
    await page.getByRole('heading', { name: /Halo, Bu Sari/ }).waitFor();
    await page.getByText('Kehadiran hari ini').waitFor();
    await page.getByText('Kelas 4A').first().waitFor();
    await page.screenshot({ path: `${SHOTS}/guru-beranda.png` });
  });

  await step('guru: absensi simpan dan muat ulang', page, async () => {
    await page.goto(`${BASE}/absensi`);
    await page.getByText('Bunga Citra').waitFor();
    await page.getByRole('group', { name: 'Status Bunga Citra' }).getByRole('button', { name: 'Sakit' }).click();
    await page.getByRole('button', { name: 'Simpan absensi' }).click();
    await toast(page, 'Absensi tersimpan');
    await page.reload();
    await page.getByText('Bunga Citra').waitFor();
    const pressed = await page.getByRole('group', { name: 'Status Bunga Citra' }).getByRole('button', { name: 'Sakit' }).getAttribute('aria-pressed');
    if (pressed !== 'true') throw new Error('status Sakit tidak tersimpan');
    await page.screenshot({ path: `${SHOTS}/guru-absensi.png` });
  });

  await step('guru: nilai dan nilai akhir', page, async () => {
    await page.goto(`${BASE}/nilai`);
    await page.getByText('Eko Prasetyo').waitFor();
    await page.getByLabel('Harian Eko Prasetyo').fill('80');
    await page.getByLabel('UTS Eko Prasetyo').fill('70');
    await page.getByLabel('UAS Eko Prasetyo').fill('90');
    await page.getByRole('button', { name: 'Simpan nilai' }).click();
    await toast(page, 'Nilai tersimpan');
    await page.reload();
    await page.getByText('Eko Prasetyo').waitFor();
    const row = page.getByRole('row', { name: /Eko Prasetyo/ });
    await row.getByText('80', { exact: true }).waitFor();
  });

  await step('guru: tugas, detail, nilai tugas', page, async () => {
    await page.goto(`${BASE}/tugas`);
    await page.getByText('PR Pecahan halaman 24').click();
    await page.getByRole('heading', { name: 'PR Pecahan halaman 24' }).waitFor();
    const card = page.getByRole('listitem').filter({ hasText: 'Bunga Citra' });
    await card.getByLabel('Nilai Bunga Citra').fill('85');
    await card.getByRole('button', { name: 'Simpan' }).click();
    await toast(page, 'Nilai tugas tersimpan');
    await page.screenshot({ path: `${SHOTS}/guru-tugas-detail.png` });
  });

  await step('guru: buat tugas baru', page, async () => {
    await page.goto(`${BASE}/tugas`);
    await page.getByRole('button', { name: /Buat tugas/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Judul tugas').fill('Latihan E2E');
    await dialog.getByRole('button', { name: 'Simpan tugas' }).click();
    await toast(page, 'Tugas dibuat');
    await page.getByText('Latihan E2E').waitFor();
  });

  await step('guru: setujui izin', page, async () => {
    await page.goto(`${BASE}/izin`);
    await page.getByText('Cahyo Pratama').waitFor();
    await page.getByRole('button', { name: 'Putuskan' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Setujui' }).click();
    await toast(page, 'Izin disetujui');
  });

  await step('guru: rapor siswa', page, async () => {
    await page.goto(`${BASE}/rapor`);
    await page.getByRole('link', { name: 'Buka rapor' }).first().click();
    await page.getByRole('heading', { name: 'Laporan Hasil Belajar' }).waitFor();
    await page.getByText('Catatan wali kelas').waitFor();
    await page.screenshot({ path: `${SHOTS}/guru-rapor.png`, fullPage: true });
  });

  await step('guru: jadwal', page, async () => {
    await page.goto(`${BASE}/jadwal`);
    await page.getByText('Senin').first().waitFor();
    await page.getByText('Matematika').first().waitFor();
  });

  await step('guru: dilarang membuka kelola', page, async () => {
    await page.goto(`${BASE}/kelola`);
    await page.getByRole('alert').filter({ hasText: 'Tidak ada akses' }).waitFor({ timeout: 8000 });
  });

  await step('guru: tanpa menu Situs web dan ditolak di /situs', page, async () => {
    await page.goto(`${BASE}/`);
    await page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'Beranda' }).waitFor();
    const links = await page.getByRole('link', { name: 'Situs web' }).count();
    if (links !== 0) throw new Error('menu Situs web terlihat oleh guru');
    await page.goto(`${BASE}/situs`);
    await page.getByRole('alert').filter({ hasText: 'Tidak ada akses' }).waitFor({ timeout: 8000 });
    const api = await page.request.get(`${BASE}/api/admin/site/settings`);
    if (api.status() !== 403) throw new Error(`API situs untuk guru membalas ${api.status()}, bukan 403`);
  });
  await ctx.close();
}

// ---------- B. Orang tua (HP) ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  watch(page, 'ortu');

  await step('ortu: login dan beranda HP', page, async () => {
    await login(page, 'ortu1');
    await page.getByRole('heading', { name: /Halo, Ibu Ani/ }).waitFor();
    await page.getByText('Adi Nugroho').waitFor();
    await page.locator('nav.dock').waitFor();
    await page.screenshot({ path: `${SHOTS}/ortu-beranda-hp.png` });
  });

  await step('ortu: tugas anak dan kehadiran', page, async () => {
    await page.goto(`${BASE}/anak`);
    await page.getByRole('link', { name: 'Kehadiran' }).first().click();
    await page.getByText('PR Pecahan halaman 24').waitFor();
    await page.screenshot({ path: `${SHOTS}/ortu-anak-tugas-hp.png` });
    await page.getByRole('tab', { name: 'Kehadiran' }).click();
    await page.getByText('Riwayat terbaru').waitFor();
  });

  await step('ortu: ajukan sakit', page, async () => {
    await page.goto(`${BASE}/izin`);
    await page.getByLabel('Alasan').fill('Demam sejak semalam, kata dokter istirahat.');
    await page.getByRole('button', { name: 'Kirim pengajuan' }).click();
    await toast(page, 'Pengajuan terkirim');
    await page.getByText('Demam sejak semalam').waitFor();
    await page.screenshot({ path: `${SHOTS}/ortu-izin-hp.png` });
  });

  await step('ortu: jadwal anak', page, async () => {
    await page.goto(`${BASE}/jadwal`);
    await page.getByText('Matematika').first().waitFor();
  });

  await step('ortu: rapor belum terbit', page, async () => {
    const studentsRes = await page.request.get(`${BASE}/api/me/students`);
    const students = await studentsRes.json();
    await page.goto(`${BASE}/rapor/${students[0].id}`);
    await page.getByText('Rapor belum diterbitkan').waitFor();
  });

  await step('ortu: menu Lainnya tidak perlu, 5 menu muat', page, async () => {
    await page.goto(`${BASE}/`);
    await page.locator('nav.dock').waitFor();
    const n = await page.locator('nav.dock > *').count();
    if (n !== 5) throw new Error(`dock berisi ${n} item`);
  });
  await ctx.close();
}

// ---------- C. Admin ----------
let newPassword = '';
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  watch(page, 'admin');

  await step('admin: kelola, tab pengguna, buat akun', page, async () => {
    await login(page, 'admin');
    await page.goto(`${BASE}/kelola`);
    await page.getByRole('tab', { name: 'Pengguna' }).click();
    await page.getByText('Bu Sari', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: /Buat akun/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('ID pengguna').fill('guru9');
    await dialog.getByLabel('Nama lengkap').fill('Guru Sembilan');
    await dialog.getByRole('button', { name: 'Buat akun' }).click();
    const text = await dialog.getByText(/Kata sandi: /).textContent();
    newPassword = text.replace('Kata sandi: ', '').trim();
    if (newPassword.length < 10) throw new Error('kata sandi sementara tidak tampil');
    await page.screenshot({ path: `${SHOTS}/admin-akun-dibuat.png` });
    await dialog.getByRole('button', { name: 'Selesai' }).click();
  });

  await step('admin: tab siswa dan wali', page, async () => {
    await page.getByRole('tab', { name: 'Siswa dan wali' }).click();
    await page.getByText('Adi Nugroho').waitFor();
    await page.getByRole('button', { name: 'Wali' }).first().click();
    await page.getByRole('dialog').getByText('Ibu Ani').waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Tutup', exact: true }).click();
  });

  await step('admin: impor CSV pratinjau dan terapkan', page, async () => {
    await page.getByRole('tab', { name: 'Impor siswa' }).click();
    const csv = 'nis,nama,kelas\n8001,Siswa E2E Satu,Kelas 4A\n8002,Salah Kelas,Kelas 9Z\n';
    await page.locator('input[type="file"]').setInputFiles({ name: 'siswa.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.getByRole('button', { name: 'Periksa dulu' }).click();
    await page.getByText('1 valid').waitFor();
    await page.getByText('Kelas "Kelas 9Z" belum ada').waitFor();
    await page.getByRole('button', { name: /Impor 1 siswa/ }).click();
    await toast(page, '1 siswa diimpor');
    await page.screenshot({ path: `${SHOTS}/admin-impor.png` });
  });

  await step('admin: tab penugasan guru', page, async () => {
    await page.getByRole('tab', { name: 'Guru mengajar' }).click();
    await page.getByText('Tugaskan guru mengajar').waitFor();
    await page.getByRole('listitem').filter({ hasText: 'Matematika' }).first().waitFor();
  });

  await step('admin: jadwal tambah dan bentrok ditolak', page, async () => {
    await page.goto(`${BASE}/jadwal`);
    await page.getByRole('button', { name: /Tambah jam/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Hari').selectOption('1');
    await dialog.getByLabel('Jam mulai').fill('08:00');
    await dialog.getByLabel('Jam selesai').fill('08:30');
    await dialog.getByRole('button', { name: 'Simpan' }).click();
    await dialog.getByRole('alert').waitFor();
  });

  const tagline = `Tagline uji ${Date.now()}`;
  await step('situs: buka menu Situs web dan ubah tagline', page, async () => {
    await page.goto(`${BASE}/`);
    await page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'Situs web' }).click();
    await page.getByText('Lengkapi website').waitFor();
    await page.getByRole('navigation', { name: 'Bagian situs web' }).getByRole('link', { name: 'Beranda dan kontak' }).click();
    await page.getByLabel('Tagline').fill(tagline);
    await page.getByText('1 perubahan').waitFor();
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await toast(page, 'Pengaturan website tersimpan');
    const pub = await (await page.request.get(`${BASE}/api/public/schools/sd-negeri-demo`)).json();
    if (pub.settings?.tagline !== tagline) throw new Error('tagline baru tidak muncul di API publik');
  });

  const postTitle = `Berita uji ${Date.now()}`;
  await step('situs: tulis berita, unggah sampul, terbitkan', page, async () => {
    await page.goto(`${BASE}/situs/berita`);
    await page.getByRole('link', { name: /Tulis berita/ }).first().click();
    await page.getByLabel('Judul', { exact: true }).fill(postTitle);
    await page.getByLabel('Ringkasan').fill('Ringkasan berita dari uji otomatis.');
    await page.getByLabel('Isi berita').fill('## Kegiatan\nParagraf pertama.\n\n- Butir satu\n- Butir dua');
    // Pratinjau langsung menampilkan judul bagian dan butir daftar.
    await page.getByRole('button', { name: 'Pratinjau' }).click();
    await page.getByRole('region', { name: 'Pratinjau' }).getByRole('heading', { name: 'Kegiatan' }).waitFor();
    await page.getByRole('region', { name: 'Pratinjau' }).getByText('Butir dua').waitFor();
    await page.getByRole('button', { name: 'Pilih gambar' }).click();
    const dialog = page.getByRole('dialog', { name: /Sampul/ });
    // PNG kecil dibuat di dalam skrip lewat kanvas, lalu dikirim sebagai berkas.
    const dataUrl = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#2e58bc';
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#8be3cb';
      ctx.fillRect(220, 90, 200, 180);
      return canvas.toDataURL('image/png');
    });
    const png = Buffer.from(dataUrl.split(',')[1], 'base64');
    await dialog.locator('input[type="file"]').setInputFiles({ name: 'sampul-uji.png', mimeType: 'image/png', buffer: png });
    await dialog.getByText('Selesai').waitFor({ timeout: 15000 });
    await dialog.getByRole('textbox', { name: 'Teks alternatif' }).fill('Kotak hijau di atas latar biru (gambar uji)');
    await dialog.getByRole('button', { name: 'Pakai gambar ini' }).click();
    await page.getByText('Teks alternatif: Kotak hijau').waitFor();
    await page.getByRole('button', { name: 'Terbitkan' }).click();
    await toast(page, 'Berita diterbitkan');
    await page.getByRole('heading', { name: 'Ubah berita' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/admin-situs-berita.png` });
  });

  await step('situs: berita dan sampulnya ada di API publik', page, async () => {
    const list = await (await page.request.get(`${BASE}/api/public/schools/sd-negeri-demo/posts`)).json();
    const post = list.items.find((p) => p.title === postTitle);
    if (!post) throw new Error('berita baru tidak ada di API publik');
    if (!post.cover?.id) throw new Error('berita baru tanpa sampul');
    if (post.cover.alt !== 'Kotak hijau di atas latar biru (gambar uji)') throw new Error(`teks alternatif salah: ${post.cover.alt}`);
    const image = await page.request.get(`${BASE}/api/public/media/${post.cover.id}`);
    if (image.status() !== 200) throw new Error(`gambar publik membalas ${image.status()}`);
    const type = image.headers()['content-type'] ?? '';
    if (!/^image\/(webp|jpeg)$/.test(type)) throw new Error(`gambar tidak diperkecil ke WebP/JPEG: ${type}`);
  });

  await step('admin: keluar', page, async () => {
    await page.goto(`${BASE}/`);
    await logout(page);
  });
  await ctx.close();
}

// ---------- D. Akun baru wajib ganti kata sandi ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const page = await ctx.newPage();
  watch(page, 'baru');

  await step('akun baru: dipaksa ganti kata sandi', page, async () => {
    await login(page, 'guru9', newPassword);
    await page.getByRole('heading', { name: 'Ganti kata sandi' }).waitFor();
    await page.getByText('Akun Anda baru dibuat').waitFor();
    await page.goto(`${BASE}/absensi`);
    await page.getByRole('heading', { name: 'Ganti kata sandi' }).waitFor();
    await page.screenshot({ path: `${SHOTS}/baru-ganti-sandi-hp.png` });
    await page.locator('input[autocomplete="current-password"]').fill(newPassword);
    await page.locator('input[autocomplete="new-password"]').nth(0).fill('rahasia-baru-99');
    await page.locator('input[autocomplete="new-password"]').nth(1).fill('rahasia-baru-99');
    await page.getByRole('button', { name: 'Simpan kata sandi' }).click();
    await page.getByRole('heading', { name: /Halo, Guru Sembilan/ }).waitFor();
  });
  await ctx.close();
}

// ---------- E. Sesi habis dan login salah ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  watch(page, 'sesi');

  await step('login salah menampilkan pesan', page, async () => {
    await login(page, 'guru1', 'salah-salah', false);
    await page.getByRole('alert').filter({ hasText: 'ID atau kata sandi salah' }).waitFor();
  });

  await step('tanpa login diarahkan ke masuk', page, async () => {
    await page.goto(`${BASE}/absensi`);
    await page.waitForURL('**/masuk');
  });

  await step('halaman tidak ada', page, async () => {
    await login(page, 'guru1');
    await page.getByRole('heading', { name: /Halo/ }).waitFor();
    await page.goto(`${BASE}/tidak-ada`);
    await page.getByText('Halaman tidak ditemukan').waitFor();
  });
  await ctx.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '  -> ' + r.error}`);
console.log(`\n${results.length - failed.length}/${results.length} langkah lulus`);
console.log(consoleProblems.length === 0 ? 'Tidak ada galat konsol browser.' : `Masalah konsol:\n${[...new Set(consoleProblems)].join('\n')}`);
process.exit(failed.length === 0 ? 0 : 1);
