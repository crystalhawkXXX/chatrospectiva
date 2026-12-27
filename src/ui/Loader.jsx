import { useRef, useState } from 'react';

const plural = (n, one, many) => `${n.toLocaleString('es-ES')} ${n === 1 ? one : many}`;

export function Report({ report }) {
  const notes = [
    [report.emptyConversations, 'conversación vacía', 'conversaciones vacías'],
    [report.duplicates, 'mensaje repetido', 'mensajes repetidos'],
    [report.invalidDates, 'mensaje sin fecha válida', 'mensajes sin fecha válida'],
    [report.emptyMessages, 'mensaje sin contenido', 'mensajes sin contenido'],
    [report.automatic, 'mensaje interno o automático', 'mensajes internos o automáticos'],
    [report.unknownSender, 'mensaje de remitente desconocido', 'mensajes de remitente desconocido'],
    [report.unrecognized, 'elemento que no es una conversación', 'elementos que no son conversaciones'],
  ].filter(([n]) => n > 0);
  return (
    <div className="note">
      <p>He leído {plural(report.conversations, 'conversación', 'conversaciones')} y {plural(report.messages, 'mensaje', 'mensajes')} de todas las fechas.</p>
      {notes.length > 0 && <p>No cuento: {notes.map(([n, one, many]) => plural(n, one, many)).join(', ')}.</p>}
      {report.missingParts > 0 && <p><strong>{report.missingParts === 1 ? 'Falta 1 parte' : `Faltan ${report.missingParts} partes`} de tus conversaciones, así que las cifras se quedan cortas.</strong> Carga el ZIP completo o todos los archivos «conversations» a la vez.</p>}
      {report.withoutId > 0 && <p>{plural(report.withoutId, 'mensaje no tiene', 'mensajes no tienen')} identificador, así que no puedo comprobar si se {report.withoutId === 1 ? 'repite' : 'repiten'}.</p>}
    </div>
  );
}

// Pantalla exacta donde se pide la exportación. Si no hay sesión, primero piden entrar y luego llevan a ella.
const EXPORT_PAGES = {
  ChatGPT: 'https://chatgpt.com/settings/data-controls',
  Claude: 'https://claude.ai/settings/data-privacy-controls',
};

const STEPS = {
  ChatGPT: [
    'Pulsa el botón de arriba, elige «Exportar datos» y confirma. Si no te lleva allí, entra en ChatGPT > Ajustes > Controles de datos.',
    'Espera el correo o el SMS. Puede tardar hasta 7 días.',
    'Abre el enlace y descarga el ZIP. Caduca a las 24 horas.',
    'Vuelve aquí y elige ese ZIP, sin descomprimir.',
  ],
  Claude: [
    'Pulsa el botón de arriba y elige «Exportar datos». Si no te lleva allí, entra en claude.ai > Ajustes > Privacidad. La app del móvil no deja exportar: usa el navegador, mejor en un ordenador.',
    'Espera el correo y abre su enlace. Se descarga un archivo pequeño que empieza por «manifest».',
    'Elige aquí ese archivo y pulsa el botón que aparece para descargar tus conversaciones.',
    'Elige aquí el ZIP de conversaciones que has descargado.',
  ],
};

export default function Loader({ service, onService, source, dataset, stats, loading, error, disabled, onFiles, onCancel, onManual }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (!disabled && !loading) onFiles([...event.dataTransfer.files]);
  };

  return (
    <div>
      <fieldset className="chips" disabled={disabled || Boolean(loading)}>
        <legend>¿De qué IA son tus datos?</legend>
        {Object.keys(STEPS).map((name) => (
          <label key={name}><input type="radio" name="service" checked={service === name} onChange={() => onService(name)} /><span>{name}</span></label>
        ))}
      </fieldset>
      <a className="button primary wide export-link" href={EXPORT_PAGES[service]} target="_blank" rel="noopener noreferrer">Pedir mis datos en {service}</a>
      <ol>{STEPS[service].map((step) => <li key={step}>{step}</li>)}</ol>
      <p>Funciona con la cuenta gratis. El archivo se lee en este dispositivo y no se envía a ningún sitio.</p>
      <div className={over ? 'drop over' : 'drop'} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <button type="button" className="primary" disabled={disabled || Boolean(loading)} onClick={() => input.current.click()}>Elegir ZIP o JSON</button>
        <span>o arrástralo aquí. Si tienes varios ZIP de conversaciones, elígelos todos a la vez (4 GB por archivo como máximo). Si ocupa mucho, mejor desde un ordenador.</span>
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
      {error?.links && (
        <div className="note" role="status">
          <strong>{error.message}</strong>
          <p>{error.hint}</p>
          {error.links.map(({ name, url }, i) => (
            <a key={url} className="button primary wide export-link" href={url} title={name} target="_blank" rel="noopener noreferrer">{error.links.length === 1 ? 'Descargar mis conversaciones' : `Descargar parte ${i + 1} de ${error.links.length}`}</a>
          ))}
          {error.links.length > 1 && <p>Descarga todas las partes y elígelas aquí a la vez.</p>}
        </div>
      )}
      {error && !error.links && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
      {source === 'file' && dataset && <Report report={dataset.report} />}
      {source === 'file' && !stats && !error && (
        <div className="error" role="alert"><strong>No hay mensajes de 2026 en estos archivos.</strong><p>No se genera ninguna cifra. Carga otra parte de la exportación, prueba la demo o escribe las cifras a mano.</p></div>
      )}
    </div>
  );
}
