import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Satu asal (origin) dengan API, sama seperti di server sekolah (Caddy).
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
