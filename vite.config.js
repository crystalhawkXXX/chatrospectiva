import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En la versión compilada, el propio navegador bloquea cualquier conexión hacia fuera.
const policy = "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'politica-de-seguridad',
      apply: 'build',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
    },
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
});
