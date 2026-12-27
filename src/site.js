// Dirección pública de la web. Al compilar la pone vite.config.js: sale del propio repositorio, así que una copia no tiene que tocar nada.
// Las pruebas no pasan por Vite y usan la de este proyecto.
/* global __SITE__ */
export const SITE = typeof __SITE__ === 'string' ? __SITE__ : 'https://crystalhawkxxx.github.io/chatrospectiva/';

// La misma, tal como se escribe al final del vídeo: sin «https://» ni la barra del final.
export const SITE_LABEL = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');
