import { parseBlocks } from '../../lib/richtext';

/**
 * Menampilkan teks berformat sederhana (lihat lib/richtext.ts). Isi selalu diloloskan React sebagai teks,
 * jadi tanda HTML dari pengguna tidak pernah dijalankan.
 */
export function RichText({ text, empty, headingLevel = 2 }: { text: string; empty?: string; headingLevel?: 2 | 3 }) {
  const blocks = parseBlocks(text);
  if (blocks.length === 0) return empty ? <p className="text-base-content/60 italic">{empty}</p> : null;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="flex flex-col gap-3 text-base leading-relaxed wrap-anywhere">
      {blocks.map((block, i) => {
        if (block.type === 'heading') {
          return (
            <Heading key={i} className="mt-3 text-lg leading-snug font-semibold tracking-tight first:mt-0">
              {block.text}
            </Heading>
          );
        }
        if (block.type === 'list') {
          return (
            <ul key={i} className="marker:text-primary list-disc space-y-1 pl-5">
              {block.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {block.text}
          </p>
        );
      })}
    </div>
  );
}
