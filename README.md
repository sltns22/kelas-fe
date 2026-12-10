# kelas-frontend

Antarmuka KELAS. React, Vite, Tailwind CSS 4, daisyUI 5. PWA menyusul.

## Menjalankan

```
npm ci
npm run dev        # http://localhost:5173, /api diteruskan ke 127.0.0.1:3000
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run typecheck` / `lint` / `build` | Wajib hijau sebelum commit |
| `npm run api:types` | Buat tipe API dari `../kelas-backend/openapi.json` |

## Struktur

- `src/api/`: klien API bertipe. Jangan memakai `fetch` langsung.
- `src/features/<nama>/`: halaman, komponen, dan hook per fitur.
- `src/components/`: komponen kecil yang dipakai ulang.
- Tema: `src/index.css` (tema daisyUI `kelas`). Pakai warna semantik, bukan hex.
