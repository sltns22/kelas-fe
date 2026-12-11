import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseYear, yearError } from './validate.ts';

describe('tahun berdiri', () => {
  test('isian kosong berarti tidak diisi', () => {
    assert.equal(parseYear(''), null);
    assert.equal(parseYear('  '), null);
    assert.equal(yearError(null, 2026), null);
  });

  test('hanya angka, paling banyak empat digit', () => {
    assert.equal(parseYear('1982'), 1982);
    assert.equal(parseYear('19a8-2'), 1982);
    assert.equal(parseYear('198245'), 1982);
  });

  test('batas 1800 sampai tahun ini', () => {
    assert.equal(yearError(1800, 2026), null);
    assert.equal(yearError(2026, 2026), null);
    assert.match(yearError(1799, 2026) ?? '', /1800 dan 2026/);
    assert.match(yearError(2027, 2026) ?? '', /1800 dan 2026/);
    assert.ok(yearError(19, 2026), 'tahun yang belum selesai diketik ditandai');
  });
});
