// Lee la exportación en segundo plano para no bloquear la interfaz. No hace peticiones de red.
import { readExport } from './reader.js';

self.onmessage = async ({ data }) => {
  try {
    const dataset = await readExport(data.files, (progress) => self.postMessage({ type: 'progress', progress }));
    self.postMessage({ type: 'done', dataset });
  } catch (error) {
    const known = error?.name === 'AppError';
    self.postMessage({
      type: 'error',
      message: known ? error.message : 'No se ha podido procesar el archivo.',
      links: known ? error.links : null,
      hint: known ? error.hint : 'Cierra otras pestañas para liberar memoria y prueba otra vez. Si sigue fallando, usa la edición manual.',
    });
  }
};
