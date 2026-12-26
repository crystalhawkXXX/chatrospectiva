import { useRef, useState } from 'react';

const plural = (n, one, many) => `${n.toLocaleString('es-ES')} ${n === 1 ? one : many}`;

function Report({ report }) {
  const notes = [
    [report.emptyConversations, 'conversación vacía', 'conversaciones vacías'],
    [report.duplicates, 'mensaje repetido', 'mensajes repetidos'],
    [report.invalidDates, 'mensaje sin fecha válida', 'mensajes sin fecha válida'],
    [report.emptyMessages, 'mensaje sin contenido', 'mensajes sin contenido'],
    [report.automatic, 'resultado automático de herramientas', 'resultados automáticos de herramientas'],
    [report.unknownSender, 'mensaje de remitente desconocido', 'mensajes de remitente desconocido'],
    [report.unrecognized, 'elemento que no es una conversación', 'elementos que no son conversaciones'],
  ].filter(([n]) => n > 0);
  return (
    <div className="note">
      <p>He leído {plural(report.conversations, 'conversación', 'conversaciones')} y {plural(report.messages, 'mensaje', 'mensajes')} de todas las fechas.</p>
      {notes.length > 0 && <p>No cuento: {notes.map(([n, one, many]) => plural(n, one, many)).join(', ')}.</p>}
      {report.withoutId > 0 && <p>{plural(report.withoutId, 'mensaje no tiene', 'mensajes no tienen')} identificador, así que no puedo comprobar si se {report.withoutId === 1 ? 'repite' : 'repiten'}.</p>}
    </div>
  );
}

export default function Loader({ source, dataset, stats, loading, error, disabled, onFiles, onCancel, onManual }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (!disabled && !loading) onFiles([...event.dataTransfer.files]);
  };

  return (
    <div>
      <p>Con tu exportación de claude.ai salen cifras exactas. Se pide desde el ordenador en Settings &gt; Privacy &gt; Export data y llega por correo. Se lee en este navegador: no se envía a ningún sitio.</p>
      <div className={over ? 'drop over' : 'drop'} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <button type="button" className="primary" disabled={disabled || Boolean(loading)} onClick={() => input.current.click()}>Elegir ZIP o JSON</button>
        <span>o arrástralo aquí. Si tienes varios ZIP de conversaciones, elígelos todos a la vez (2 GB por archivo como máximo).</span>
        <input ref={input} type="file" accept=".zip,.json,application/zip,application/json" multiple hidden onChange={(e) => { onFiles([...e.target.files]); e.target.value = ''; }} />
      </div>
      <div className="buttons">
        <button type="button" disabled={disabled || Boolean(loading)} onClick={onManual}>Escribir las cifras a mano</button>
      </div>
      {loading && (
        <div className="progress" role="status">
          <progress max="1" value={loading.fraction} />
          <span>Leyendo… {Math.round(loading.fraction * 100)} % · {plural(loading.conversations, 'conversación', 'conversaciones')}</span>
          <button type="button" onClick={onCancel}>Cancelar</button>
        </div>
      )}
      {error && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
      {source === 'file' && dataset && <Report report={dataset.report} />}
      {source === 'file' && !stats && !error && (
        <div className="error" role="alert"><strong>No hay mensajes de 2026 en estos archivos.</strong><p>No se genera ninguna cifra. Carga otra parte de la exportación, prueba la demo o escribe las cifras a mano.</p></div>
      )}
    </div>
  );
}
