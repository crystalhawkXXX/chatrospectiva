import { useRef, useState } from 'react';
import { ASSISTANTS, PROMPT } from '../data/prompt.js';

export default function PromptCard({ assistant, disabled, error, onAssistant, onAnswer, onManual }) {
  const [answer, setAnswer] = useState('');
  const [copied, setCopied] = useState(null); // null | ok | manual
  const prompt = useRef(null);
  const details = useRef(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROMPT);
      setCopied('ok');
    } catch {
      // Navegadores internos de otras apps: se prueba el método antiguo y, si falla, queda seleccionado.
      details.current.open = true;
      prompt.current.focus();
      prompt.current.select();
      setCopied(document.execCommand('copy') ? 'ok' : 'manual');
    }
  };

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
        <button type="button" className="primary wide" onClick={copy}>Copiar prompt</button>
        <p role="status">{copied === 'ok' ? `Copiado. Ahora pégalo en un chat nuevo de ${assistant}.` : copied === 'manual' ? 'No se ha podido copiar solo. Está seleccionado: cópialo a mano.' : ''}</p>
        <details ref={details}>
          <summary>Ver el prompt</summary>
          <textarea ref={prompt} readOnly value={PROMPT} rows={10} aria-label="Prompt" />
        </details>
      </div>
      <div className="step">
        <h3>2. Pégalo en {assistant}</h3>
        <p>Usa un chat normal, no uno temporal, y ten la memoria activada. Cuando conteste, copia toda la respuesta.</p>
      </div>
      <div className="step">
        <h3>3. Trae aquí la respuesta</h3>
        <textarea value={answer} disabled={disabled} onChange={(e) => setAnswer(e.target.value)} rows={5} placeholder="Pega aquí la respuesta" aria-label={`Respuesta de ${assistant}`} />
        {error && <div className="error" role="alert"><strong>{error.message}</strong><p>{error.hint}</p></div>}
        <button type="button" className="primary wide" disabled={disabled} onClick={() => onAnswer(answer)}>Crear mi vídeo</button>
        <button type="button" className="link" disabled={disabled} onClick={onManual}>Prefiero rellenarlo a mano</button>
      </div>
      <p className="hint">{assistant} cuenta lo que recuerda y puede equivocarse: revísalo antes de publicar. Por eso este modo no muestra cifras.</p>
    </div>
  );
}
