/**
 * Format teks sederhana untuk isi website sekolah. Tanpa HTML, jadi aman ditampilkan.
 *
 *   ## Judul bagian     -> judul
 *   - butir             -> daftar (baris "- " yang berurutan menjadi satu daftar)
 *   teks biasa          -> paragraf (dipisah baris kosong; baris baru di dalam paragraf dipertahankan)
 *
 * Berkas ini sengaja tanpa dependensi: website publik (kelas-web) menyalinnya apa adanya.
 */

export type Block =
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'paragraph'; text: string };

// Tanda harus diikuti spasi (atau berdiri sendiri), jadi "#1" dan "-5" tetap teks biasa.
const HEADING = /^#{1,3}(?:[ \t]+(.*))?$/;
const LIST_ITEM = /^[-*•](?:[ \t]+(.*))?$/;

/** Mengubah teks menjadi blok. Baris "##" atau "-" tanpa isi diabaikan. */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    if (list.length > 0) blocks.push({ type: 'list', items: list });
    paragraph = [];
    list = [];
  };

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (line === '') {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const content = heading[1]?.trim() ?? '';
      if (content) blocks.push({ type: 'heading', text: content });
      continue;
    }
    const item = LIST_ITEM.exec(line);
    if (item) {
      if (paragraph.length > 0) flush();
      const content = item[1]?.trim() ?? '';
      if (content) list.push(content);
      continue;
    }
    if (list.length > 0) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** Teks polos tanpa tanda format, misalnya untuk ringkasan atau hitungan kata. */
export function plainText(text: string): string {
  return parseBlocks(text)
    .map((b) => (b.type === 'list' ? b.items.join(' ') : b.text.replace(/\n/g, ' ')))
    .join(' ');
}

export type LineFormat = 'heading' | 'list' | 'paragraph';

export interface Edit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

const stripMarker = (line: string) => line.replace(/^(\s*)(#{1,3}|[-*•])[ \t]+/, '$1');

/**
 * Format baris yang tersentuh pilihan teks (bilah alat penyunting).
 * Judul dan daftar bersifat bolak-balik: bila semua baris sudah berformat itu, tandanya dilepas.
 * Paragraf melepas semua tanda.
 */
export function formatLines(text: string, selectionStart: number, selectionEnd: number, format: LineFormat): Edit {
  const start = selectionStart === 0 ? 0 : text.lastIndexOf('\n', selectionStart - 1) + 1;
  const endBreak = text.indexOf('\n', Math.max(selectionEnd, start));
  // Pilihan yang berakhir tepat di awal baris tidak ikut memformat baris itu.
  const end = selectionEnd > selectionStart && text[selectionEnd - 1] === '\n' ? selectionEnd - 1 : endBreak === -1 ? text.length : endBreak;
  const lines = text.slice(start, end).split('\n');
  const filled = lines.filter((l) => l.trim() !== '');

  let next: string[];
  if (format === 'paragraph') {
    next = lines.map(stripMarker);
  } else {
    const marker = format === 'heading' ? '## ' : '- ';
    const test = format === 'heading' ? HEADING : LIST_ITEM;
    const all = filled.length > 0 && filled.every((l) => test.test(l.trim()));
    if (all) next = lines.map(stripMarker);
    else if (filled.length === 0) next = [marker];
    else next = lines.map((l) => (l.trim() === '' ? l : marker + stripMarker(l).trimStart()));
  }

  const replaced = next.join('\n');
  // Baris kosong yang baru diberi tanda: kursor langsung di belakang tanda agar bisa mengetik.
  const caretOnly = filled.length === 0;
  return {
    text: text.slice(0, start) + replaced + text.slice(end),
    selectionStart: caretOnly ? start + replaced.length : start,
    selectionEnd: start + replaced.length,
  };
}
