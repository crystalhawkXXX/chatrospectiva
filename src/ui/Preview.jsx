import { useState } from 'react';
import { sceneAt } from '../video/plan.js';
import { HEIGHT, SAFE, WIDTH } from '../video/text.js';

const NAMES = { intro: 'Intro', messages: 'Mensajes', days: 'Días y racha', moment: 'Momento favorito', longest: 'Conversación más larga', topics: 'Temas', thinking: 'Tiempo pensando', searches: 'Búsquedas', images: 'Imágenes creadas', tics: 'Manías de la IA', profile: 'Perfil', word: 'Palabra del año', highlight: 'Momento del año', goal: 'Reto para 2027', summary: 'Resumen' };
const pct = (value, total) => `${(100 * value) / total}%`;
const clock = (s) => `0:${String(Math.floor(s)).padStart(2, '0')}`;

export default function Preview({ canvasRef, player, state, plan, locked }) {
  const [guides, setGuides] = useState(false);
  const empty = !plan.scenes.length;
  const index = empty ? 0 : sceneAt(plan, state.time);
  const go = (i) => player.current.seek(plan.scenes[Math.min(plan.scenes.length - 1, Math.max(0, i))].start + (state.playing ? 0 : 2));
  const disabled = empty || locked;

  return (
    <section className="preview" aria-label="Vista previa">
      <div className="phone">
        <canvas ref={canvasRef} role="img" aria-label={empty ? 'Sin vista previa' : `Escena ${index + 1} de ${plan.scenes.length}: ${NAMES[plan.scenes[index].kind]}`} />
        {empty && <p className="phone-empty">Aquí verás tu historia.<br />Copia el prompt o prueba la demo.</p>}
        {guides && !empty && <div className="safe" style={{ left: pct(SAFE.x, WIDTH), top: pct(SAFE.y, HEIGHT), width: pct(SAFE.w, WIDTH), height: pct(SAFE.h, HEIGHT) }} />}
      </div>
      {!empty && (
        <>
          <div className="segments">
            {plan.scenes.map((scene, i) => (
              <button key={scene.kind} type="button" disabled={locked} aria-label={`Ir a ${NAMES[scene.kind]}`} title={NAMES[scene.kind]} aria-current={i === index} onClick={() => go(i)}>
                <i style={{ transform: `scaleX(${Math.min(1, Math.max(0, (state.time - scene.start) / scene.duration))})` }} />
              </button>
            ))}
          </div>
          <p className="now"><strong>{NAMES[plan.scenes[index].kind]}</strong><span>{clock(state.time)} / {clock(plan.duration)}</span></p>
        </>
      )}
      <div className="controls">
        <button type="button" disabled={disabled || index === 0} onClick={() => go(index - 1)}>Anterior</button>
        <button type="button" className="primary" disabled={disabled || state.preparing} onClick={() => (state.playing ? player.current.pause() : player.current.play())}>
          {state.preparing ? 'Preparando…' : state.playing ? 'Pausar' : 'Reproducir'}
        </button>
        <button type="button" disabled={disabled || index === plan.scenes.length - 1} onClick={() => go(index + 1)}>Siguiente</button>
      </div>
      <div className="options">
        <label><input type="checkbox" checked={!state.muted} onChange={(e) => player.current.setMuted(!e.target.checked)} /> Música</label>
        <label><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Ver zona segura</label>
      </div>
      {state.audioError && <p className="note">La música no ha podido sonar. Comprueba el audio del equipo y pulsa Reproducir otra vez.</p>}
      {!state.is3D && <p className="note">Tu navegador no permite gráficos 3D (WebGL). Se usa un fondo animado en 2D.</p>}
    </section>
  );
}
