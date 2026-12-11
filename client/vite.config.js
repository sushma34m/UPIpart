import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API_TARGET = process.env.API_TARGET || 'http://localhost:4000';
const PORT = Number(process.env.VITE_PORT || 5173);
// Extra hostnames that may open the dev server (preview / tunnel URLs).
const ALLOWED_HOSTS = (
  process.env.VITE_ALLOWED_HOSTS ||
  process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ||
  ''
)
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: PORT,
    strictPort: false,
    allowedHosts: ALLOWED_HOSTS,
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/socket.io': { target: API_TARGET, changeOrigin: true, ws: true },
    },
  },
  preview: {
    host: true,
    port: PORT,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
