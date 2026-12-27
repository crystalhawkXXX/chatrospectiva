// Modo sin archivos: la persona copia este prompt en su IA y pega aquí la respuesta.
// No pide cifras a propósito: una IA recuerda detalles de los chats, pero no puede contarlos y se las inventaría.
import { AppError } from './errors.js';

export const ASSISTANTS = ['ChatGPT', 'Claude', 'Gemini', 'Copilot'];
// Usan PROMPT.md y entregan el vídeo en el propio chat. ChatGPT no está: en una prueba real con cuenta gratis
// agotó el límite de análisis de datos antes de terminar, así que solo escribe los textos.
export const MAKES_VIDEO = ['Claude'];

// PROMPT.md es la única copia del prompt que crea el vídeo: se lee igual en GitHub y en la web.
export const extractPrompt = (markdown) => markdown.replace(/\r\n/g, '\n').match(/^~~~text\n([\s\S]*?)\n~~~$/m)[1];

export const PROMPT = `Quiero hacer un vídeo resumen de mi año 2026 contigo para publicarlo en mis redes. Usa lo que recuerdes de mí y de nuestros chats anteriores (memoria, historial e instrucciones personalizadas).

Reglas:
1. No inventes nada. Si de algo no tienes información real, déjalo como "" o [].
2. No des cifras ni digas cuántos chats o mensajes hemos tenido: no puedes contarlos.
3. Lo va a ver todo el mundo. No incluyas nombres de personas, empresas, lugares concretos, salud, dinero, política, religión, relaciones ni nada íntimo. Si dudas, déjalo fuera.
4. Sé concreto, con humor amable y en español. Nada de halagos genéricos que valdrían para cualquiera.
5. Si no puedes ver nada de nuestros chats anteriores, pon "sin_memoria": true y deja lo demás vacío.

Qué va en cada campo:
- temas: de 3 a 5 temas de los que más hemos hablado, del más al menos frecuente. Máximo 3 palabras cada uno.
- palabra: la palabra que mejor resume mi año contigo. Una sola palabra.
- palabra_motivo: por qué. Máximo 90 caracteres.
- momento: la petición o el proyecto más curioso o memorable que hicimos. Máximo 110 caracteres.
- perfil: un mote divertido para mi forma de usarte. De 2 a 4 palabras.
- perfil_frase: una frase que lo explique con algo real de nuestros chats. Máximo 110 caracteres.
- reto_2027: un reto divertido para mí en 2027, basado en lo que hablamos. Máximo 90 caracteres.

Responde SOLO con un bloque de código que contenga este JSON relleno, sin nada antes ni después:

{
  "sin_memoria": false,
  "temas": ["", "", ""],
  "palabra": "",
  "palabra_motivo": "",
  "momento": "",
  "perfil": "",
  "perfil_frase": "",
  "reto_2027": ""
}`;

export const ANSWER_FIELDS = [
  { key: 'word', source: 'palabra', label: 'Palabra del año', max: 24 },
  { key: 'wordReason', source: 'palabra_motivo', label: 'Por qué esa palabra', max: 140 },
  { key: 'highlight', source: 'momento', label: 'Momento del año', max: 160 },
  { key: 'profileName', source: 'perfil', label: 'Perfil', max: 48 },
  { key: 'profileTagline', source: 'perfil_frase', label: 'Frase del perfil', max: 160 },
  { key: 'goal', source: 'reto_2027', label: 'Reto para 2027', max: 140 },
];
export const MAX_ANSWER_TOPICS = 5;
export const MAX_TOPIC_LENGTH = 40;
const MAX_PASTE = 20000;

const RETRY = 'Vuelve a tu IA y escríbele: «Devuélveme solo el bloque de código con el JSON». Después copia la respuesta entera.';

// Modelo sin datos: cada modo rellena lo suyo y lo que falta se omite.
export const EMPTY_MODEL = {
  assistant: 'Claude', fromPrompt: false, isDemo: false, conversations: null, myMessages: null, claudeMessages: null, activeDays: null, longestStreak: null,
  month: null, weekday: null, hour: null, longestCount: null, longestTitle: '', topics: [], profile: null, dataUntil: null, daily: null, hours: null,
  word: null, highlight: null, goal: null,
  talkMinutes: null, talkDetail: null, claudeWords: null, thinkMinutes: null, searches: null, pages: null, rightCount: null, dashes: null, thanks: null,
  webAnswers: null, images: null, voice: null, emojis: null, emojiTop: null,
  credit: false, // la dirección de la web al final del vídeo; la activa la casilla de la página
};

// Al copiar, a veces cambian las comillas rectas por tipográficas o quedan comas de más.
function parseLoose(text) {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to < from) return null;
  const raw = text.slice(from, to + 1).replace(/\u00a0/g, ' ');
  const noCommas = (s) => s.replace(/,(\s*[}\]])/g, '$1');
  for (const attempt of [raw, noCommas(raw), noCommas(raw.replace(/[\u201c-\u201f]/g, '"'))]) {
    try {
      const value = JSON.parse(attempt);
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch { /* se prueba la siguiente corrección */ }
  }
  return null;
}

// Sin JSON: líneas del tipo «* Palabra: Construir.», que es como contesta ChatGPT cuando no puede hacer el vídeo.
const LABELS = [
  [/^temas?\b/, 'temas'], [/^(palabra[ _]motivo|motivo)\b/, 'palabra_motivo'], [/^palabra\b/, 'palabra'], [/^momento\b/, 'momento'],
  [/^(perfil[ _]frase|frase)\b/, 'perfil_frase'], [/^perfil\b/, 'perfil'], [/^reto\b/, 'reto_2027'],
];
function parseList(text) {
  const found = {};
  for (const line of text.split(/\r?\n/)) {
    const [, label, value] = line.replace(/[*_`]{2,}/g, '').match(/^[\s*•–-]*([^:]{3,30}):\s*(\S.*)$/) ?? [];
    const key = label && LABELS.find(([pattern]) => pattern.test(label.trim().toLowerCase()))?.[1];
    if (key) found[key] = key === 'temas' ? value.split(/[,;]/) : value;
  }
  return Object.keys(found).length >= 2 ? found : null;
}

const noDot = (text) => text.replace(/(?<!\.)\.$/, '');
const tidy = (value, max) => (typeof value === 'string' ? Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, max).join('') : '');
const hasContent = (a) => a.topics.some((t) => t.trim()) || Boolean(a.word || a.highlight || a.profileName || a.goal);

export const emptyAnswer = () => ({ topics: [], ...Object.fromEntries(ANSWER_FIELDS.map(({ key }) => [key, ''])) });

export function parseAnswer(pasted, assistant) {
  if (!pasted.trim()) throw new AppError('Falta pegar la respuesta.', `Copia la respuesta de ${assistant} y pégala en el recuadro.`);
  if (pasted.length > MAX_PASTE) throw new AppError('El texto pegado es demasiado largo.', 'Pega solo la última respuesta, no toda la conversación.');
  if ((pasted.includes('Responde SOLO con un bloque') || pasted.includes('# FIN DE DATOS'))) throw new AppError('Has pegado el prompt, no la respuesta.', `Pega el prompt en ${assistant} y trae aquí lo que te conteste.`);
  const raw = parseLoose(pasted) ?? parseList(pasted);
  if (!raw) throw new AppError('No encuentro el resumen en lo que has pegado.', RETRY);
  if (raw.sin_memoria === true) {
    throw new AppError(`${assistant} dice que no puede ver tus chats anteriores.`, 'Activa la memoria o el historial de chats en sus ajustes y usa un chat normal, no uno temporal. También puedes rellenar los campos a mano.');
  }
  const answer = emptyAnswer();
  answer.topics = (Array.isArray(raw.temas) ? raw.temas : []).map((t) => noDot(tidy(t, MAX_TOPIC_LENGTH))).filter(Boolean).slice(0, MAX_ANSWER_TOPICS);
  for (const { key, source, max } of ANSWER_FIELDS) answer[key] = tidy(raw[source], max);
  for (const key of ['word', 'profileName']) answer[key] = noDot(answer[key]);
  if (!hasContent(answer)) throw new AppError('El resumen está vacío.', `${assistant} no ha encontrado nada que contar. Pídele que lo intente otra vez o rellena los campos a mano.`);
  return answer;
}

export function buildAnswerModel(answer, assistant) {
  const get = (key) => answer[key].trim();
  return {
    ...EMPTY_MODEL,
    assistant,
    fromPrompt: true,
    topics: answer.topics.map((t) => t.trim()).filter(Boolean).map((name) => ({ name, count: null })),
    word: get('word') ? { text: get('word'), reason: get('wordReason') } : null,
    highlight: get('highlight') || null,
    goal: get('goal') || null,
    profile: get('profileName') ? { name: get('profileName'), tagline: get('profileTagline'), reason: '' } : null,
  };
}
