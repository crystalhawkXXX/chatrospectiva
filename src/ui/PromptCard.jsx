import { useRef, useState } from 'react';
import promptFile from '../../PROMPT.md?raw';
import { ASSISTANTS, extractPrompt, MAKES_VIDEO, PROMPT } from '../data/prompt.js';

const VIDEO_PROMPT = extractPrompt(promptFile);

function CopyPrompt({ text, label, assistant }) {
  const [copied, setCopied] = useState(null); // null | ok | manual
  const area = useRef(null);
  const details = useRef(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      // Navegadores internos de otras apps: se prueba el método antiguo y, si falla, queda seleccionado.
      details.current.open = true;
      area.current.focus();
      area.current.select();
      setCopied(document.execCommand('copy') ? 'ok' : 'manual');
    }
  };

  return (
    <>
      <button type="button" className="primary wide" onClick={copy}>{label}</button>
      <p role="status">{copied === 'ok' ? `Copiado. Ahora pégalo en un chat nuevo de ${assistant}.` : copied === 'manual' ? 'No se ha podido copiar solo. Está seleccionado: cópialo a mano.' : ''}</p>
      <details ref={details}>
        <summary>Ver el prompt</summary>
        <textarea ref={area} readOnly value={text} rows={10} aria-label="Prompt" />
      </details>
    </>
  );
}

export default function PromptCard({ assistant, disabled, error, onAssistant, onAnswer, onManual }) {
  const [answer, setAnswer] = useState('');
  const direct = MAKES_VIDEO.includes(assistant);

  const answerForm = (
    <>
      <textarea value={answer} disabled={disabled} onChange={(e) => setAnswer(e.target.value)} rows={3} placeholder="Pega aquí la respuesta" aria-label={`Respuesta de ${assistant}`} />
      {error && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
      <button type="button" className="primary wide" disabled={disabled} onClick={() => onAnswer(answer)}>Crear mi vídeo</button>
      <button type="button" className="link" disabled={disabled} onClick={onManual}>Prefiero rellenarlo a mano</button>
    </>
  );

  return (
    <div className="prompt-steps">
      <fieldset className="chips" disabled={disabled}>
        <legend>¿Qué IA usas?</legend>
        {ASSISTANTS.map((name) => (
          <label key={name}><input type="radio" name="assistant" checked={assistant === name} onChange={() => onAssistant(name)} /><span>{name}</span></label>
        ))}
      </fieldset>
      <div className="step">
        <h3>1. Copia el prompt</h3>
        <CopyPrompt key={direct ? 'video' : 'texto'} text={direct ? VIDEO_PROMPT : PROMPT} label="Copiar prompt" assistant={assistant} />
      </div>
      {direct ? (
        <>
          <div className="step">
            <h3>2. Pégalo en {assistant}</h3>
            <p>Usa un chat nuevo y normal, no uno temporal, con la memoria activada. Gasta más límite que una pregunta normal.</p>
          </div>
          <div className="step">
            <h3>3. Descarga tu vídeo</h3>
            <p>{assistant} lo crea y te lo da en el chat. Puede tardar unos minutos. Si quieres cambiar un texto, pídeselo.</p>
          </div>
          <details className="plan-b">
            <summary>¿No te ha dado el vídeo?</summary>
            <p>Puede que hayas llegado al límite. Escríbele «Dame solo los datos en JSON», pega aquí su respuesta y el vídeo se crea en tu móvil, con más animación.</p>
            {answerForm}
          </details>
        </>
      ) : (
        <>
          <div className="step">
            <h3>2. Pégalo en {assistant}</h3>
            <p>Usa un chat normal, no uno temporal, y ten la memoria activada. Solo escribe texto, así que no gasta el límite de análisis de datos. Cuando conteste, copia toda la respuesta.</p>
          </div>
          <div className="step">
            <h3>3. Trae aquí la respuesta</h3>
            {answerForm}
          </div>
        </>
      )}
      <p className="hint">{assistant} cuenta lo que recuerda y puede equivocarse: revísalo antes de publicar. Por eso este modo no muestra cifras.</p>
    </div>
  );
}
