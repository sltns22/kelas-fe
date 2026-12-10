import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Satu asal (origin) dengan API, sama seperti di server sekolah (Caddy).
    // changeOrigin false: header Host tetap localhost:5173, sama dengan Origin dari browser.
    // Pemeriksaan asal di API membandingkan keduanya.
    proxy: { '/api': { target: 'http://127.0.0.1:3000', changeOrigin: false } },
  },
});
