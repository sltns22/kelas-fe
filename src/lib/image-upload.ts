/**
 * Unggah gambar untuk website sekolah.
 * Gambar diperkecil di peramban (sisi terpanjang 1600 px, WebP; JPEG bila WebP tidak didukung) lalu dikirim
 * sebagai badan mentah. Menyandikan ulang juga membuang data EXIF, termasuk lokasi GPS dari foto HP.
 * Bagian murni (ukuran, pemeriksaan berkas, pesan galat) tidak menyentuh DOM agar bisa diuji di Node.
 */

export const MAX_EDGE = 1600;
/** Batas server untuk satu gambar. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Batas berkas asli sebelum diperkecil. Foto HP biasanya 2 sampai 12 MB. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
export const WEBP_QUALITY = 0.82;
export const JPEG_QUALITY = 0.85;
export const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif';

export interface UploadedMedia {
  id: string;
  alt: string;
  width: number;
  height: number;
}

// Tanpa "parameter property" TypeScript, agar berkas bisa dijalankan langsung oleh Node saat diuji.
export class UploadError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

/** Ukuran baru yang muat di dalam max x max tanpa memperbesar dan tanpa mengubah perbandingan. */
export function fitWithin(width: number, height: number, max = MAX_EDGE): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Pesan galat untuk berkas yang jelas tidak bisa dipakai, atau null bila boleh dicoba. */
export function checkSourceFile(file: { name: string; type: string; size: number }): string | null {
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
  if (!isImage) return `"${file.name}" bukan gambar. Pilih foto JPG, PNG, atau WebP.`;
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return `"${file.name}" tidak didukung. Pilih foto JPG, PNG, atau WebP.`;
  if (file.size > MAX_SOURCE_BYTES) return `"${file.name}" terlalu besar (${formatBytes(file.size)}). Paling besar ${formatBytes(MAX_SOURCE_BYTES)}.`;
  if (file.size === 0) return `"${file.name}" kosong atau rusak.`;
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

/** Pesan galat unggah dalam bahasa sederhana, dari status HTTP dan isi balasan server. */
export function uploadErrorMessage(status: number, body: unknown): string {
  const serverMessage =
    typeof body === 'object' && body !== null && 'error' in body
      ? (body as { error?: { message?: unknown } }).error?.message
      : undefined;
  if (status === 0) return 'Koneksi terputus saat mengunggah. Periksa internet lalu coba lagi.';
  if (status === 401) return 'Sesi Anda habis. Masuk lagi, lalu ulangi unggahan.';
  if (status === 403) return 'Anda tidak punya izin mengelola website.';
  if (status === 413) return 'Gambar masih terlalu besar setelah diperkecil. Coba foto lain.';
  if (status === 429) return 'Terlalu banyak unggahan sekaligus. Tunggu sebentar lalu coba lagi.';
  if (typeof serverMessage === 'string' && serverMessage) return serverMessage;
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi beberapa saat lagi.';
  return 'Gambar gagal diunggah. Coba lagi.';
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Memperkecil dan menyandikan ulang gambar. Orientasi EXIF dari HP ikut diterapkan. */
export async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new UploadError(`"${file.name}" tidak bisa dibaca sebagai gambar. Bila foto dari iPhone (HEIC), ubah dulu ke JPG.`);
  }
  try {
    const size = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new UploadError('Peramban ini tidak bisa memproses gambar. Coba peramban lain.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);

    // Peramban yang tidak mendukung WebP diam-diam menghasilkan PNG; saat itu pakai JPEG.
    let blob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY);
    if (!blob || blob.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY);
    if (blob && blob.size > MAX_UPLOAD_BYTES) blob = await canvasToBlob(canvas, blob.type, 0.65);
    if (!blob) throw new UploadError(`"${file.name}" gagal diproses. Coba foto lain.`);
    if (blob.size > MAX_UPLOAD_BYTES) throw new UploadError(`"${file.name}" masih lebih dari 4 MB setelah diperkecil. Coba foto lain.`);
    return { blob, ...size };
  } finally {
    bitmap.close();
  }
}

/** Mengirim gambar sebagai badan mentah. XHR dipakai karena fetch belum bisa melaporkan progres unggah. */
export function sendImage(blob: Blob, alt: string, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<UploadedMedia> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin/site/media?alt=${encodeURIComponent(alt)}`);
    xhr.setRequestHeader('Content-Type', blob.type);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status === 201 && xhr.response) resolve(xhr.response as UploadedMedia);
      else reject(new UploadError(uploadErrorMessage(xhr.status, xhr.response), xhr.status));
    };
    xhr.onerror = () => reject(new UploadError(uploadErrorMessage(0, null)));
    xhr.onabort = () => reject(new UploadError('Unggahan dibatalkan.'));
    signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(blob);
  });
}

/** Satu langkah lengkap: periksa, perkecil, kirim. */
export async function uploadImage(file: File, alt = '', onProgress?: (fraction: number) => void): Promise<UploadedMedia> {
  const problem = checkSourceFile(file);
  if (problem) throw new UploadError(problem);
  const { blob } = await prepareImage(file);
  return sendImage(blob, alt, onProgress);
}
