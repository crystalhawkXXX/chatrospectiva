import { MAX_TOPICS, MIN_TOPIC_MESSAGES, MIN_TOPICS, PAUSE_MINUTES } from '../data/stats.js';
import { PROFILES } from '../data/profile.js';
import { TOPICS } from '../data/topics.js';

export default function HowItWorks({ timeZone }) {
  return (
    <section className="card">
      <details>
        <summary><h2>Cómo se calcula</h2></summary>
        <dl>
          <dt>Periodo</dt>
          <dd>Del 1 de enero a las 00:00 al 31 de diciembre de 2026 a las 23:59, en la zona {timeZone}. Decide la fecha de cada mensaje, no la de la conversación. Una fecha sin zona horaria se interpreta como UTC.</dd>
          <dt>Mensajes</dt>
          <dd>Los míos y las respuestas de la IA se cuentan por separado. Un identificador repetido cuenta una vez. Si edité un mensaje o pedí otra respuesta, cada versión tiene su identificador y cuenta. No cuentan los mensajes sin contenido ni los mensajes internos: resultados de herramientas, razonamientos y pasos intermedios. En ChatGPT, una imagen creada no cuenta como respuesta si no lleva texto.</dd>
          <dt>Conversaciones</dt>
          <dd>Las que tienen al menos un mensaje de 2026, mío o de la IA.</dd>
          <dt>Días activos y racha</dt>
          <dd>Un día activo es un día natural con al menos un mensaje mío. La racha es el máximo de días activos consecutivos dentro de 2026.</dd>
          <dt>Mes, día y hora favoritos</dt>
          <dd>Los que acumulan más mensajes míos. En caso de empate gana el que va antes: de enero a diciembre, de lunes a domingo y de 0:00 a 23:00.</dd>
          <dt>Conversación más larga</dt>
          <dd>La que tiene más mensajes de 2026, sumando los míos y los de la IA. En caso de empate gana la que empezó antes en 2026.</dd>
          <dt>Con la exportación: charla de más tiempo</dt>
          <dd>Sumo los minutos entre mensajes seguidos de una misma conversación. Si pasan {PAUSE_MINUTES} minutos o más, es una pausa y no cuenta. Puede ser otra conversación distinta de la que tiene más mensajes. Las comparaciones usan duraciones redondeadas.</dd>
          <dt>Con la exportación: tiempo pensando</dt>
          <dd>Es la suma de lo que duró cada razonamiento, según las horas o los segundos que guarda la exportación. Descarto los que marcan más de una hora.</dd>
          <dt>Solo con Claude: búsquedas y páginas</dt>
          <dd>Son las veces que usó esas herramientas.</dd>
          <dt>Solo con ChatGPT: internet, imágenes, voz y emojis</dt>
          <dd>De internet cuento las respuestas que citan alguna página. Las imágenes son las que creó ChatGPT, no las que subí yo, incluidas las variantes. De voz son mis mensajes transcritos. Los emojis se cuentan uno a uno en sus respuestas; no entran símbolos como © ni los números en recuadro.</dd>
          <dt>Con la exportación: palabras, «tienes razón», rayas y gracias</dt>
          <dd>Cuento todas las palabras, también las del código. El Quijote se calcula con unas 380.000 palabras y El principito con 15.000. «Tienes razón» cuenta una vez por respuesta, y «gracias», una vez por mensaje mío. Son textos literales: no distingo el tono.</dd>
          <dt>Temas</dt>
          <dd>Cuento cuántos mensajes míos contienen alguna palabra clave de cada tema, en español o inglés. Ignoro mayúsculas, tildes, palabras vacías, enlaces y bloques de código. Solo miro los primeros 20.000 caracteres de cada mensaje. Un tema necesita {MIN_TOPIC_MESSAGES} mensajes y la tarjeta, {MIN_TOPICS} temas; se muestran {MAX_TOPICS} como máximo. Los empates siguen el orden de esta lista: {TOPICS.map((t) => t.name).join(', ')}.</dd>
          <dt>Perfil</dt>
          <dd>
            Gana la primera regla que se cumple, en este orden:
            <ol>{PROFILES.map((p) => <li key={p.id}><strong>{p.name}.</strong> {p.rule}</li>)}</ol>
          </dd>
          <dt>Ediciones</dt>
          <dd>Lo que escribo a mano sustituye a lo calculado si es coherente con el resto. Los datos que faltan no se inventan: se omite su tarjeta.</dd>
        </dl>
      </details>
    </section>
  );
}
