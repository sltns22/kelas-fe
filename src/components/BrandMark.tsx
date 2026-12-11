/**
 * Tanda merek KELAS: huruf K yang lengan atasnya tumbuh menjadi daun.
 * Memakai berkas yang sama dengan favicon dan ikon PWA (public/logo-mark.svg, dibuat oleh scripts/render-icons.mjs).
 * Hiasan saja: nama "KELAS" selalu tertulis di sebelahnya, jadi alt dikosongkan.
 */
export function BrandMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return <img src="/logo-mark.svg" alt="" width={size} height={size} className={`shrink-0 ${className}`} style={{ width: size, height: size }} />;
}
