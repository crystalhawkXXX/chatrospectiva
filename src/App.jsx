import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createDemoDataset } from './data/demo.js';
import { buildModel } from './data/edits.js';
import { buildAnswerModel, emptyAnswer, parseAnswer } from './data/prompt.js';
import { computeStats, dayLabel } from './data/stats.js';
// «inline»: el hilo de lectura va dentro del programa principal y se crea desde un blob, así que hereda
// la política de seguridad de la página y tampoco puede conectarse a ningún sitio.
import ReaderWorker from './data/worker.js?worker&inline';
import AnswerEditor from './ui/AnswerEditor.jsx';
import Editor from './ui/Editor.jsx';
import Exporter from './ui/Exporter.jsx';
import HowItWorks from './ui/HowItWorks.jsx';
import Loader, { Report } from './ui/Loader.jsx';
import Preview from './ui/Preview.jsx';
import PromptCard from './ui/PromptCard.jsx';
import { savesToPhotos } from './ui/save.js';
import { detectFormats, exportVideo } from './video/exporter.js';
import { planScenes } from './video/plan.js';
import { Player } from './video/player.js';
import { loadFonts } from './video/text.js';

const LOCAL_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const ZONES = [...new Set([LOCAL_ZONE, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') ?? [])])];
const PRIVATE = ['longestTitle']; // Con tus datos, el título empieza oculto.
const NARROW = window.matchMedia('(max-width: 860px)'); // móvil: una sola columna

export default function App() {
  const [source, setSource] = useState('none'); // none | prompt | file | demo | manual
  const [mode, setMode] = useState('prompt'); // pestaña elegida: prompt | export
  const [assistant, setAssistant] = useState('ChatGPT');
  const [answer, setAnswer] = useState(null);
  const [answerError, setAnswerError] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [timeZone, setTimeZone] = useState(LOCAL_ZONE);
  const [edits, setEdits] = useState({});
  const [hidden, setHidden] = useState(() => new Set());
  const [loading, setLoading] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [formats, setFormats] = useState(null);
  const [formatId, setFormatId] = useState('');
  const [job, setJob] = useState(null);
  const [result, setResult] = useState(null);
  const [exportError, setExportError] = useState(null);
  const [playerState, setPlayerState] = useState({ time: 0, playing: false, preparing: false, muted: false, audioError: false, is3D: true });
  const [fontsReady, setFontsReady] = useState(false);
  const [creating, setCreating] = useState(false); // con un resumen hecho, «Crea tu resumen» se pliega
  const [reviewing, setReviewing] = useState(false); // «Revisar, corregir u ocultar» abierto
  const [credit, setCredit] = useState(true); // la dirección de la web al final del vídeo
  const canvas = useRef(null);
  const player = useRef(null);
  const worker = useRef(null);
  const abort = useRef(null);

  const service = assistant === 'Claude' ? 'Claude' : 'ChatGPT'; // solo estas dos tienen exportación compatible
  const stats = useMemo(() => (dataset ? computeStats(dataset, timeZone) : null), [dataset, timeZone]);
  const { model: statsModel, errors, topics, automaticProfile } = useMemo(() => buildModel({ stats, edits, hidden, isDemo: source === 'demo', assistant: dataset?.assistant ?? service }), [stats, edits, hidden, source, dataset, service]);
  const model = useMemo(() => ({ ...(source === 'prompt' ? buildAnswerModel(answer, assistant) : statsModel), credit }), [source, answer, assistant, statsModel, credit]);
  const plan = useMemo(() => planScenes(model), [model]);

  useEffect(() => {
    let alive = true;
    player.current = new Player(canvas.current, setPlayerState);
    player.current.emit();
    loadFonts().catch(() => {}).then(() => alive && setFontsReady(true));
    detectFormats().then((list) => {
      if (!alive) return;
      setFormats(list);
      setFormatId(list[0]?.id ?? '');
    });
    return () => {
      alive = false;
      abort.current?.abort();
      worker.current?.terminate();
      player.current.dispose();
    };
  }, []);

  useEffect(() => {
    if (!fontsReady) return;
    const p = player.current;
    p.setContent(model, plan);
    if (plan.scenes.length && p.time === 0) p.seek(2); // enseña la portada ya formada
  }, [model, plan, fontsReady]);

  // Un vídeo antiguo deja de valer en cuanto cambia el contenido.
  useEffect(() => {
    setResult(null);
    setExportError(null);
  }, [model]);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);

  const start = useCallback((nextSource, data, hide = [], byHand = false) => {
    setSource(nextSource);
    setDataset(data);
    setEdits({});
    setHidden(new Set(hide));
    setLoadError(null);
    setAnswerError(null);
    setCreating(false);
    // En el móvil la revisión empieza plegada, salvo que haya que rellenarla a mano: así el botón de descargar queda a la vista.
    setReviewing(byHand || !NARROW.matches);
    // En el móvil la vista previa aparece arriba al crear el resumen.
    requestAnimationFrame(() => document.querySelector('.preview').scrollIntoView({ block: NARROW.matches ? 'start' : 'nearest' }));
  }, []);
  const startOver = () => {
    setCreating(true);
    requestAnimationFrame(() => document.querySelector('.create').scrollIntoView({ block: 'start' }));
  };

  const stopWorker = () => {
    worker.current?.terminate();
    worker.current = null;
    setLoading(null);
  };

  const openFiles = (files) => {
    if (!files.length) return;
    stopWorker();
    setLoadError(null);
    let w;
    try {
      w = new ReaderWorker();
    } catch {
      setLoadError({ message: 'Este navegador no deja leer el archivo.', hint: 'Actualízalo o prueba con otro navegador. También puedes escribir las cifras a mano.' });
      return;
    }
    setLoading({ fraction: 0, conversations: 0 });
    worker.current = w;
    w.onmessage = ({ data }) => {
      if (data.type === 'progress') return setLoading(data.progress);
      stopWorker();
      if (data.type === 'done') start('file', data.dataset, PRIVATE);
      else {
        if (data.links) setAssistant('Claude'); // solo Claude envía un índice con enlaces
        setLoadError({ message: data.message, hint: data.hint, links: data.links });
      }
    };
    // También si el resultado no llega entero: la pantalla no puede quedarse en «Leyendo…».
    w.onerror = w.onmessageerror = () => {
      stopWorker();
      setLoadError({ message: 'El navegador se ha quedado sin recursos al leer el archivo.', hint: 'Cierra otras pestañas y prueba otra vez, o escribe las cifras a mano.' });
    };
    w.postMessage({ files });
  };

  const applyAnswer = (pasted) => {
    try {
      setAnswer(parseAnswer(pasted, assistant));
      start('prompt', null);
    } catch (error) {
      setAnswerError({ message: error.message, hint: error.hint });
    }
  };
  const fillByHand = () => {
    setAnswer(emptyAnswer());
    start('prompt', null, [], true);
  };

  const toggle = (key) => setHidden((old) => {
    const next = new Set(old);
    if (!next.delete(key)) next.add(key);
    return next;
  });

  const download = async () => {
    const controller = new AbortController();
    abort.current = controller;
    setResult(null);
    setExportError(null);
    setJob({ progress: 0 });
    try {
      const { blob, info, name } = await exportVideo({
        player: player.current, format: formats.find((f) => f.id === formatId), signal: controller.signal, onProgress: (progress) => setJob({ progress }),
      });
      const url = URL.createObjectURL(blob);
      const file = new File([blob], name, { type: blob.type });
      setResult({ url, name, info, file });
      // En iPhone y iPad no se descarga solo: iría a Archivos. Allí se ofrece «Guardar en Fotos o compartir».
      if (!savesToPhotos(file)) {
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
      }
    } catch (error) {
      if (error.name === 'AbortError') setExportError({ message: 'Exportación cancelada.', hint: 'No se ha descargado ningún archivo.' });
      else setExportError({ message: error.message, hint: error.hint ?? '' });
    } finally {
      setJob(null);
    }
  };

  const busy = Boolean(job);
  const hasErrors = Object.keys(errors).length > 0;
  const made = source !== 'none';
  const hasVideo = made && !(source === 'file' && !stats); // un archivo sin mensajes de 2026 no da vídeo: hay que elegir otro
  const showCreate = !hasVideo || creating;
  const MADE = { demo: 'Ejemplo con datos ficticios', file: `Tus datos de ${dataset?.assistant ?? service}`, prompt: `Textos de ${assistant}`, manual: 'Cifras escritas a mano' };

  // Con el vídeo ya creado, lo primero es descargarlo; revisar los datos y empezar otro quedan debajo, plegados.
  return (
    <>
      <header className={hasVideo ? 'compact' : ''}>
        <h1>Chatrospectiva</h1>
        <p>Tu 2026 con ChatGPT, Claude o Gemini, en un vídeo con música para tus historias. Gratis, sin registro y sin subir tus datos.</p>
      </header>
      <main className={hasVideo ? '' : 'empty'}>
        <div className="steps">
          {hasVideo && <Exporter formats={formats} formatId={formatId} onFormat={(id) => { setFormatId(id); setResult(null); }} job={job} result={result} error={exportError} ready={fontsReady && plan.scenes.length > 0 && !hasErrors && !loading} onExport={download} onCancel={() => abort.current?.abort()} />}
          {hasVideo && hasErrors && <p className="note">Corrige o restablece los campos marcados para poder descargar.</p>}
          {showCreate ? (
            <section className="card create">
              <h2>Crea tu resumen</h2>
              {hasVideo && <button type="button" className="link" disabled={busy} onClick={() => setCreating(false)}>Volver al vídeo que ya tengo</button>}
              <div className="tabs">
                <button type="button" aria-pressed={mode === 'prompt'} disabled={busy} onClick={() => setMode('prompt')}>Con un prompt<small>Fácil, desde el móvil</small></button>
                <button type="button" aria-pressed={mode === 'export'} disabled={busy} onClick={() => setMode('export')}>Con mis datos<small>Cifras exactas</small></button>
              </div>
              {mode === 'prompt'
                ? <PromptCard assistant={assistant} disabled={busy} error={answerError} onAssistant={setAssistant} onAnswer={applyAnswer} onManual={fillByHand} />
                : <Loader service={service} onService={setAssistant} source={source} dataset={dataset} stats={stats} loading={loading} error={loadError} disabled={busy} onFiles={openFiles} onCancel={stopWorker} onManual={() => start('manual', null, [], true)} />}
              <button type="button" className="link" disabled={busy} onClick={() => start('demo', createDemoDataset(service))}>Ver un ejemplo con datos ficticios</button>
            </section>
          ) : (
            <section className="card made">
              <p><strong>{MADE[source]}</strong></p>
              <button type="button" className="link" disabled={busy} onClick={startOver}>{source === 'demo' ? 'Crear el mío' : 'Empezar de nuevo'}</button>
              {source === 'file' && dataset && <Report report={dataset.report} />}
            </section>
          )}
          {hasVideo && (
            <details className="card" open={reviewing} onToggle={(e) => setReviewing(e.currentTarget.open)}>
              <summary><h2>{source === 'prompt' ? 'Revisar y corregir los textos' : 'Revisar, corregir u ocultar datos'}</h2></summary>
              {(source === 'file' || source === 'demo') && (
                <label className="stack">Zona horaria
                  <select value={timeZone} disabled={busy} onChange={(e) => setTimeZone(e.target.value)}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select>
                </label>
              )}
              <label className="show wrap"><input type="checkbox" checked={credit} disabled={busy} onChange={(e) => setCredit(e.target.checked)} /> Mostrar la dirección de esta web al final del vídeo</label>
              {source === 'prompt' ? <AnswerEditor answer={answer} disabled={busy} onChange={setAnswer} /> : <Editor stats={stats} automaticProfile={automaticProfile} topics={topics} edits={edits} assistant={statsModel.assistant} errors={errors} hidden={hidden} disabled={busy} onEdit={(key, value) => setEdits((old) => ({ ...old, [key]: value }))} onToggle={toggle} onReset={() => setEdits({})} />}
            </details>
          )}
          {hasVideo && source !== 'prompt' && <HowItWorks timeZone={timeZone} />}
        </div>
        <Preview canvasRef={canvas} player={player} state={playerState} plan={plan} locked={busy} />
      </main>
      <footer>Proyecto independiente y no oficial, sin relación con OpenAI, Anthropic, Google, Microsoft, Meta ni Spotify.</footer>
    </>
  );
}
