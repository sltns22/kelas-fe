import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkSourceFile, fitWithin, MAX_SOURCE_BYTES, uploadErrorMessage } from './image-upload.ts';

describe('fitWithin', () => {
  test('foto lanskap besar diperkecil ke 1600 px di sisi terpanjang', () => {
    assert.deepEqual(fitWithin(4000, 3000), { width: 1600, height: 1200 });
  });
  test('foto potret', () => {
    assert.deepEqual(fitWithin(3024, 4032), { width: 1200, height: 1600 });
  });
  test('gambar kecil tidak diperbesar', () => {
    assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
  });
  test('sisi sangat tipis tetap minimal 1 px', () => {
    assert.deepEqual(fitWithin(10000, 2), { width: 1600, height: 1 });
  });
  test('ukuran tidak masuk akal menghasilkan nol', () => {
    assert.deepEqual(fitWithin(0, 100), { width: 0, height: 0 });
  });
});

describe('checkSourceFile', () => {
  const file = (name: string, type: string, size = 1000) => ({ name, type, size });
  test('JPEG, PNG, WebP diterima', () => {
    assert.equal(checkSourceFile(file('a.jpg', 'image/jpeg')), null);
    assert.equal(checkSourceFile(file('a.png', 'image/png')), null);
    assert.equal(checkSourceFile(file('a.webp', 'image/webp')), null);
  });
  test('tipe kosong tetapi berakhiran gambar diterima (sebagian HP Android)', () => {
    assert.equal(checkSourceFile(file('IMG_001.JPG', '')), null);
  });
  test('bukan gambar ditolak dengan nama berkas', () => {
    assert.match(checkSourceFile(file('rapor.pdf', 'application/pdf')) ?? '', /"rapor.pdf" bukan gambar/);
  });
  test('SVG dan GIF ditolak', () => {
    assert.match(checkSourceFile(file('logo.svg', 'image/svg+xml')) ?? '', /tidak didukung/);
    assert.match(checkSourceFile(file('a.gif', 'image/gif')) ?? '', /tidak didukung/);
  });
  test('terlalu besar atau kosong ditolak', () => {
    assert.match(checkSourceFile(file('besar.jpg', 'image/jpeg', MAX_SOURCE_BYTES + 1)) ?? '', /terlalu besar/);
    assert.match(checkSourceFile(file('kosong.jpg', 'image/jpeg', 0)) ?? '', /kosong/);
  });
});

describe('uploadErrorMessage', () => {
  test('jaringan putus', () => {
    assert.match(uploadErrorMessage(0, null), /Koneksi terputus/);
  });
  test('pesan server dipakai untuk galat 400', () => {
    assert.equal(uploadErrorMessage(400, { error: { code: 'INVALID_IMAGE', message: 'Berkas bukan gambar' } }), 'Berkas bukan gambar');
  });
  test('status khusus mendapat pesan sederhana', () => {
    assert.match(uploadErrorMessage(413, null), /terlalu besar/);
    assert.match(uploadErrorMessage(403, { error: { message: 'Forbidden' } }), /izin/);
    assert.match(uploadErrorMessage(502, 'gateway'), /Server sedang bermasalah/);
  });
});
