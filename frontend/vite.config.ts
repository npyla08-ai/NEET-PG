import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The browser contacts Vite at /api; Vite forwards requests to the local Python API.
// On Vercel (`VERCEL=1`), build assets under `/NEET-PG/` (override with `VITE_BASE_PATH`).
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '');
  const base = env.VITE_BASE_PATH || (command === 'build' && env.VERCEL ? '/NEET-PG/' : '/');
  return {
    base,
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: { '/api': { target: 'http://127.0.0.1:8765', changeOrigin: false } },
    },
  };
});
