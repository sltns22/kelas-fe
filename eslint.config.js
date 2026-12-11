import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const readonly = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/api/schema.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    // Service worker berjalan di lingkup worker, bukan window.
    files: ['public/sw.js'],
    languageOptions: { globals: readonly(['self', 'caches', 'fetch', 'URL']) },
  },
  {
    // Skrip Node sekali jalan.
    files: ['scripts/**/*.mjs', 'e2e/**/*.mjs'],
    languageOptions: { globals: readonly(['Buffer', 'console', 'process', 'setTimeout']) },
  },
  {
    // Fungsi di dalam page.evaluate() berjalan di browser.
    files: ['e2e/**/*.mjs'],
    languageOptions: { globals: readonly(['document', 'window']) },
  },
);
