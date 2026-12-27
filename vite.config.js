import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En la versión compilada, el propio navegador bloquea cualquier conexión hacia fuera (connect-src 'none').
// El hilo que lee las conversaciones se crea desde un blob (ver App.jsx): así hereda esta política.
// Comprobado en Chromium y Firefox: uno cargado desde su propio archivo no la hereda y sí podría conectarse.
// child-src repite worker-src para navegadores antiguos; data: en img-src es el icono de la pestaña.
const policy = "default-src 'none'; script-src 'self'; worker-src blob:; child-src blob:; frame-src 'none'; style-src 'self'; font-src 'self'; img-src 'self' data:; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";

// Dirección pública de la web. En GitHub Actions sale del propio repositorio, así que una copia no tiene que tocar nada.
const [owner, name] = (process.env.GITHUB_REPOSITORY ?? 'crystalhawkXXX/chatrospectiva').split('/');
const site = `https://${owner.toLowerCase()}.github.io/${name}/`;

// Vista previa al compartir el enlace en WhatsApp, Telegram o redes: quien la pide no ejecuta código, así que va escrita en la página.
// El título y la descripción son los de index.html. La imagen es public/og.jpg (1200 × 630).
function sharePreview(html) {
  const title = /<title>(.*?)<\/title>/.exec(html)[1];
  const description = /name="description" content="(.*?)"/.exec(html)[1];
  const og = {
    type: 'website', site_name: 'Chatrospectiva', locale: 'es_ES', url: site, title, description,
    image: `${site}og.jpg`, 'image:width': '1200', 'image:height': '630',
    'image:alt': 'Tres escenas del vídeo: el año 2026 en globos, un barco de arcilla y un montón de emojis',
  };
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' },
    ...Object.entries(og).map(([key, content]) => ({ tag: 'meta', attrs: { property: `og:${key}`, content }, injectTo: 'head' })),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
  ];
}

export default defineConfig({
  define: { __SITE__: JSON.stringify(site) }, // la lee src/site.js
  base: './',
  plugins: [
    react(),
    {
      name: 'politica-de-seguridad',
      apply: 'build',
      transformIndexHtml: (html) => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }, ...sharePreview(html)],
    },
  ],
  // Sin el apaño de precarga de módulos: no hace falta y era la única llamada de red del código compilado.
  build: { target: 'es2022', chunkSizeWarningLimit: 1600, modulePreload: { polyfill: false } },
});
