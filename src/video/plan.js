// Decide qué escenas hay y cuánto duran.
// 7,5 s = 4 compases a 128 ppm: cada escena entra a compás y hay un cambio exacto cada 15 s.
export const FPS = 30;
export const BPM = 128;
export const SCENE_SECONDS = 7.5;
export const LAST_SECONDS = 7; // 8 escenas → 59,5 s, por debajo del máximo de 60 s
const BAR = 240 / BPM;
export const MAX_SCENES = 11;

// Con más de 8 escenas, cada bloque de 15 s (8 compases) se reparte entre 3: una breve y dos normales.
const QUICK = ['intro', 'days', 'tics', 'moment', 'images'];
function barsFor(kinds) {
  if (kinds.length <= 8) return kinds.map(() => 4);
  const bars = [];
  let left = kinds.length - 8; // bloques de tres
  for (let i = 0; i < kinds.length;) {
    if (left-- <= 0) { bars.push(4, 4); i += 2; continue; }
    const block = kinds.slice(i, i + 3);
    const quick = Math.max(0, block.findIndex((kind) => QUICK.includes(kind)));
    bars.push(...block.map((_, n) => (n === quick ? 2 : 3)));
    i += 3;
  }
  return bars;
}

// Orden de la edición con datos curiosos: se alternan cifras, comparaciones y guiños.
const ORDER = ['messages', 'longest', 'days', 'thinking', 'searches', 'images', 'moment', 'tics', 'topics', 'profile'];

export function planScenes(m) {
  const kinds = [];
  if (m.conversations || m.myMessages || m.claudeMessages) kinds.push('messages');
  if (m.activeDays || m.longestStreak) kinds.push('days');
  if (m.month || m.weekday || m.hour !== null) kinds.push('moment');
  if (m.longestCount || m.talkMinutes) kinds.push('longest');
  if (m.thinkMinutes) kinds.push('thinking');
  if (m.searches || m.webAnswers) kinds.push('searches');
  if (m.images) kinds.push('images');
  if (m.rightCount || m.dashes || m.emojis) kinds.push('tics');
  if (m.topics.length) kinds.push('topics');
  if (m.profile) kinds.push('profile');
  // Modo prompt: temas, palabra, momento, perfil y reto.
  if (m.word) kinds.splice(m.topics.length ? kinds.indexOf('topics') + 1 : 0, 0, 'word');
  if (m.highlight) kinds.splice(m.profile ? kinds.indexOf('profile') : kinds.length, 0, 'highlight');
  if (m.goal) kinds.push('goal');
  if (!kinds.length) return { scenes: [], duration: 0, frames: 0 };

  if (kinds.some((kind) => ['thinking', 'searches', 'images', 'tics'].includes(kind))) kinds.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  // Si no caben todas, sobra la hora favorita: ya sale en el resumen.
  const fits = kinds.length + 2 > MAX_SCENES ? kinds.filter((kind) => kind !== 'moment') : kinds;
  const all = ['intro', ...fits, 'summary'];
  const bars = barsFor(all);
  let start = 0;
  const scenes = all.map((kind, i) => {
    const scene = { kind, start, duration: bars[i] * BAR - (i === all.length - 1 ? SCENE_SECONDS - LAST_SECONDS : 0) };
    start += scene.duration;
    return scene;
  });
  const duration = scenes.reduce((n, s) => n + s.duration, 0);
  return { scenes, duration, frames: Math.round(duration * FPS) };
}

export const sceneAt = (plan, time) => {
  let index = 0;
  while (index < plan.scenes.length - 1 && time >= plan.scenes[index + 1].start) index++;
  return index;
};
