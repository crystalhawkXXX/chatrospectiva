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

const canShare = (result) => Boolean(navigator.canShare?.({ files: [result.file] }));
// Cerrar el menú de compartir sin elegir nada no es un error.
const share = (result) => navigator.share({ files: [result.file] }).catch(() => {});

export default function Exporter({ formats, formatId, onFormat, job, result, error, ready, onExport, onCancel }) {
  const format = formats?.find((f) => f.id === formatId);
  return (
    <section className="card">
      <h2>Descargar historia</h2>
      {formats === null && <p>Comprobando qué formatos admite tu navegador…</p>}
      {formats?.length === 0 && (
        <div className="error" role="alert"><strong>Este navegador no puede crear vídeos.</strong><p>La vista previa funciona. Para descargarla, abre esta misma dirección en Chrome, Edge o Safari actualizados. Si has llegado desde Instagram o TikTok, usa «Abrir en el navegador».</p></div>
      )}
      {formats?.length > 0 && (
        <>
          <label className="stack">Formato
            <select value={formatId} disabled={Boolean(job)} onChange={(e) => onFormat(e.target.value)}>
              {formats.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
          {format?.engine === 'recorder'
            ? <p className="note">Este formato graba en tiempo real: no cambies de pestaña ni minimices la ventana, o la grabación se detendrá.</p>
            : <p>Se crea fotograma a fotograma. Es mejor dejar la pestaña abierta: en segundo plano puede ir más lento.</p>}
          {format?.extension === 'webm' && <Conversion />}
          {!job && <button type="button" className="primary wide" disabled={!ready} onClick={onExport}>Descargar historia</button>}
        </>
      )}
      {job && (
        <div className="progress" role="status">
          <progress max="1" value={job.progress} />
          <span>Creando el vídeo… {Math.round(job.progress * 100)} %</span>
          <button type="button" onClick={onCancel}>Cancelar</button>
        </div>
      )}
      {error && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
      {result && (
        <div className="result">
          <p><strong>Vídeo listo y comprobado.</strong> {result.info.width} × {result.info.height}, {result.info.seconds.toLocaleString('es-ES', { maximumFractionDigits: 1 })} s, {result.info.videoCodec === 'avc' ? 'H.264' : result.info.videoCodec.toUpperCase()} + {result.info.audioCodec.toUpperCase()}, {result.info.megabytes.toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB.</p>
          {!result.info.instagramReady && <p className="note">No es H.264 con AAC: conviértelo antes de subirlo.</p>}
          <video src={result.url} controls playsInline />
          {canShare(result) && <button type="button" className="primary wide" onClick={() => share(result)}>Compartir</button>}
          <a className="button" href={result.url} download={result.name}>Descargar otra vez</a>
        </div>
      )}
      <details>
        <summary>¿Instagram lo cortará?</summary>
        <p>No debería: el vídeo nunca llega a 60 segundos, que es el máximo que Meta documenta para un vídeo de historia. Si alguna versión de la app lo dividiera en trozos de 15 segundos, cada corte caería justo en un cambio de escena.</p>
      </details>
    </section>
  );
}
