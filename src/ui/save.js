// Cómo llega el vídeo al dispositivo. En iPhone y iPad una descarga va a la app Archivos, no a Fotos:
// a Fotos se llega desde el menú de compartir del sistema, con «Guardar vídeo».

export const canShare = (file, nav = navigator) => Boolean(nav.canShare?.({ files: [file] }));

// Un iPad puede presentarse como un Mac; se distingue porque tiene pantalla táctil.
const isApple = (nav) => /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

// Fotos solo admite MP4: un WebM se queda en Archivos.
export const savesToPhotos = (file, nav = navigator) => isApple(nav) && file.type.startsWith('video/mp4') && canShare(file, nav);
