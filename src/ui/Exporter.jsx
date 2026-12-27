import { useState } from 'react';
import { SITE } from '../site.js';
import { canShare, savesToPhotos } from './save.js';

const Conversion = () => (
  <details>
    <summary>Cómo convertir un WebM a MP4</summary>
    <p>Instagram espera MP4. Lo más fácil es abrir esta página en Chrome o Edge para Windows o Mac, que suelen generar el MP4 directamente. Si no puedes:</p>
    <ol>
      <li>Instala HandBrake (gratuito, handbrake.fr) y abre el archivo.</li>
      <li>Elige formato MP4, vídeo H.264 a 30 fps constantes, 1080 × 1920, y audio AAC a 128 kbps.</li>
      <li>Pulsa «Iniciar» y usa el MP4 resultante.</li>
    </ol>
  </details>
);

export default function Exporter({ formats, formatId, onFormat, job, result, error, ready, onExport, onCancel }) {
  const format = formats?.find((f) => f.id === formatId);
  const [failed, setFailed] = useState(null); // vídeo con el que no se pudo abrir el menú de compartir
  const share = async () => {
    setFailed(null);
    try {
      await navigator.share({ files: [result.file] });
    } catch (problem) {
      if (problem.name !== 'AbortError') setFailed(result.url); // cerrar el menú sin elegir nada no es un error
    }
  };
  const toPhotos = result && savesToPhotos(result.file);
  const [link, setLink] = useState(null); // null | ok | manual
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(SITE);
      setLink('ok');
    } catch {
      setLink('manual'); // sin permiso para el portapapeles: se enseña para copiarla a mano
    }
  };
  return (
    <section className="card" aria-label="Descargar historia">
      {formats === null && <p>Comprobando qué formatos admite tu navegador…</p>}
      {formats?.length === 0 && (
        <div className="error" role="alert"><strong>Este navegador no puede crear vídeos.</strong><p>La vista previa funciona. Para descargarla, abre esta misma dirección en Chrome, Edge o Safari actualizados. Si has llegado desde Instagram o TikTok, usa «Abrir en el navegador».</p></div>
      )}
      {/* Lo primero, el botón: el formato y las explicaciones van debajo. */}
      {formats?.length > 0 && !job && !result && (
        <>
          <button type="button" className="primary wide" disabled={!ready} onClick={onExport}>Descargar historia</button>
          {format?.engine === 'recorder'
            ? <p className="note">Este formato graba en tiempo real: no cambies de pestaña ni minimices la ventana, o la grabación se detendrá.</p>
            : <p className="hint">Se crea aquí, en tu dispositivo.</p>}
        </>
      )}
      {job && (
        <div className="progress" role="status">
          <progress max="1" value={job.progress} />
          <span>Creando el vídeo… {Math.round(job.progress * 100)} %</span>
          <button type="button" onClick={onCancel}>Cancelar</button>
          <p className="hint">Deja esta pestaña abierta hasta que termine.</p>
        </div>
      )}
      {error && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
      {result && (
        <div className="result">
          <p><strong>Vídeo listo y comprobado.</strong> {result.info.width} × {result.info.height}, {result.info.seconds.toLocaleString('es-ES', { maximumFractionDigits: 1 })} s, {result.info.videoCodec === 'avc' ? 'H.264' : result.info.videoCodec.toUpperCase()} + {result.info.audioCodec.toUpperCase()}, {result.info.megabytes.toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB.</p>
          {!result.info.instagramReady && <p className="note">No es H.264 con AAC: conviértelo antes de subirlo.</p>}
          {/* Los botones van antes del vídeo, a la vista. En iPhone y iPad no se ha descargado nada todavía. */}
          {toPhotos
            ? <button type="button" className="primary wide" onClick={share}>Guardar en Fotos o compartir</button>
            : canShare(result.file) && <button type="button" className="primary wide" onClick={share}>Compartir</button>}
          {toPhotos && <p className="hint">Se abre el menú de compartir: elige «Guardar vídeo» para tenerlo en Fotos, o Instagram para subirlo ya.</p>}
          <a className="button" href={result.url} download={result.name}>{toPhotos ? 'Descargar en Archivos' : 'Descargar otra vez'}</a>
          {failed === result.url && <p className="note" role="alert">No se ha podido abrir el menú de compartir. Usa el botón de descargar.</p>}
          <p className="hint">En Instagram, añade el sticker «Enlace» con la dirección de esta web y tus amigos podrán hacer el suyo.</p>
          <button type="button" className="link" onClick={copyLink}>Copiar la dirección de la web</button>
          <p className="hint" role="status">{link === 'ok' ? 'Dirección copiada.' : link === 'manual' ? `No se ha podido copiar sola. Es esta: ${SITE}` : ''}</p>
          <video src={result.url} controls playsInline />
        </div>
      )}
      {formats?.length > 0 && format?.extension === 'webm' && <Conversion />}
      <details>
        <summary>{formats?.length > 1 ? 'Formato y dudas' : 'Dudas'}</summary>
        {formats?.length > 1 && (
          <label className="stack">Formato
            <select value={formatId} disabled={Boolean(job)} onChange={(e) => onFormat(e.target.value)}>
              {formats.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
        )}
        <p><strong>¿Instagram lo cortará?</strong> No debería: el vídeo nunca llega a 60 segundos, que es el máximo que Meta documenta para un vídeo de historia. Si alguna versión de la app lo dividiera en trozos de 15 segundos, cada corte caería justo en un cambio de escena.</p>
      </details>
    </section>
  );
}
