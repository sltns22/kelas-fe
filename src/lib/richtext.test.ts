import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { formatLines, parseBlocks, plainText } from './richtext.ts';

describe('parseBlocks', () => {
  test('teks kosong atau spasi saja menghasilkan nol blok', () => {
    assert.deepEqual(parseBlocks(''), []);
    assert.deepEqual(parseBlocks('  \n\n \t\n'), []);
  });

  test('judul, daftar, dan paragraf', () => {
    const text = '## Sejarah\nSD berdiri tahun 1978.\nGedung baru 2005.\n\n- Perpustakaan\n- Kebun sekolah\n\nPenutup.';
    assert.deepEqual(parseBlocks(text), [
      { type: 'heading', text: 'Sejarah' },
      { type: 'paragraph', text: 'SD berdiri tahun 1978.\nGedung baru 2005.' },
      { type: 'list', items: ['Perpustakaan', 'Kebun sekolah'] },
      { type: 'paragraph', text: 'Penutup.' },
    ]);
  });

  test('akhir baris Windows dan spasi di tepi dirapikan', () => {
    assert.deepEqual(parseBlocks('  ## Visi  \r\n  Unggul.  \r\n'), [
      { type: 'heading', text: 'Visi' },
      { type: 'paragraph', text: 'Unggul.' },
    ]);
  });

  test('judul memutus paragraf tanpa perlu baris kosong', () => {
    assert.deepEqual(parseBlocks('Satu\n## Dua\nTiga'), [
      { type: 'paragraph', text: 'Satu' },
      { type: 'heading', text: 'Dua' },
      { type: 'paragraph', text: 'Tiga' },
    ]);
  });

  test('daftar langsung setelah paragraf dan paragraf setelah daftar menjadi blok terpisah', () => {
    assert.deepEqual(parseBlocks('Syarat:\n- Akta lahir\n- KK\nDibawa saat daftar.'), [
      { type: 'paragraph', text: 'Syarat:' },
      { type: 'list', items: ['Akta lahir', 'KK'] },
      { type: 'paragraph', text: 'Dibawa saat daftar.' },
    ]);
  });

  test('tanda bintang dan titik bulat juga dibaca sebagai butir', () => {
    assert.deepEqual(parseBlocks('* satu\n• dua'), [{ type: 'list', items: ['satu', 'dua'] }]);
  });

  test('tanda tanpa isi diabaikan', () => {
    assert.deepEqual(parseBlocks('##\n- \nIsi'), [{ type: 'paragraph', text: 'Isi' }]);
    assert.deepEqual(parseBlocks('## '), []);
  });

  test('tanda tanpa spasi bukan format', () => {
    assert.deepEqual(parseBlocks('#1 di kecamatan\n-5 derajat'), [{ type: 'paragraph', text: '#1 di kecamatan\n-5 derajat' }]);
  });

  test('HTML tetap teks biasa', () => {
    assert.deepEqual(parseBlocks('<script>alert(1)</script>'), [{ type: 'paragraph', text: '<script>alert(1)</script>' }]);
  });

  test('judul bertanda satu atau tiga pagar juga diterima', () => {
    assert.deepEqual(parseBlocks('# A\n### B'), [
      { type: 'heading', text: 'A' },
      { type: 'heading', text: 'B' },
    ]);
  });
});

describe('plainText', () => {
  test('membuang tanda format', () => {
    assert.equal(plainText('## Judul\n- a\n- b\n\nTeks\nbaris'), 'Judul a b Teks baris');
  });
});

describe('formatLines', () => {
  test('menjadikan baris di kursor sebagai judul, lalu bolak-balik', () => {
    const text = 'Satu\nDua\nTiga';
    const once = formatLines(text, 6, 6, 'heading');
    assert.equal(once.text, 'Satu\n## Dua\nTiga');
    assert.equal(formatLines(once.text, 7, 7, 'heading').text, 'Satu\nDua\nTiga');
  });

  test('daftar untuk beberapa baris terpilih, baris kosong dilewati', () => {
    const text = 'a\n\nb\nc';
    const out = formatLines(text, 0, text.length, 'list');
    assert.equal(out.text, '- a\n\n- b\n- c');
    assert.equal(out.selectionStart, 0);
    assert.equal(out.selectionEnd, out.text.length);
  });

  test('daftar campuran dijadikan daftar semua, daftar penuh dilepas', () => {
    assert.equal(formatLines('- a\nb', 0, 5, 'list').text, '- a\n- b');
    assert.equal(formatLines('- a\n- b', 0, 7, 'list').text, 'a\nb');
  });

  test('judul mengganti tanda butir, paragraf melepas semua tanda', () => {
    assert.equal(formatLines('- a', 1, 1, 'heading').text, '## a');
    assert.equal(formatLines('## a\n- b', 0, 8, 'paragraph').text, 'a\nb');
  });

  test('baris kosong diberi tanda dan kursor di belakangnya', () => {
    const out = formatLines('a\n\nb', 2, 2, 'heading');
    assert.equal(out.text, 'a\n## \nb');
    assert.equal(out.selectionStart, 5);
    assert.equal(out.selectionEnd, 5);
  });

  test('kursor di awal teks yang diawali baris kosong', () => {
    assert.equal(formatLines('\nb', 0, 0, 'list').text, '- \nb');
  });

  test('pilihan yang berakhir di awal baris berikutnya tidak memformat baris itu', () => {
    assert.equal(formatLines('a\nb', 0, 2, 'list').text, '- a\nb');
  });
});
