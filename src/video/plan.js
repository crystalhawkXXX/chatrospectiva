// Decide qué escenas hay y cuánto duran.
// 7,5 s = 4 compases a 128 ppm: cada escena entra a compás y hay un cambio exacto cada 15 s.
export const FPS = 30;
export const BPM = 128;
export const SCENE_SECONDS = 7.5;
export const LAST_SECONDS = 7; // 8 escenas → 59,5 s, por debajo del máximo de 60 s

export function planScenes(m) {
  const kinds = [];
  if (m.conversations || m.myMessages || m.claudeMessages) kinds.push('messages');
  if (m.activeDays || m.longestStreak) kinds.push('days');
  if (m.month || m.weekday || m.hour !== null) kinds.push('moment');
  if (m.longestCount) kinds.push('longest');
  if (m.topics.length) kinds.push('topics');
  if (m.profile) kinds.push('profile');
  // Modo prompt: temas, palabra, momento, perfil y reto.
  if (m.word) kinds.splice(m.topics.length ? kinds.indexOf('topics') + 1 : 0, 0, 'word');
  if (m.highlight) kinds.splice(m.profile ? kinds.indexOf('profile') : kinds.length, 0, 'highlight');
  if (m.goal) kinds.push('goal');
  if (!kinds.length) return { scenes: [], duration: 0, frames: 0 };

  const scenes = ['intro', ...kinds, 'summary'].map((kind, i, all) => ({
    kind,
    start: i * SCENE_SECONDS,
    duration: i === all.length - 1 ? LAST_SECONDS : SCENE_SECONDS,
  }));
  const duration = scenes.reduce((n, s) => n + s.duration, 0);
  return { scenes, duration, frames: Math.round(duration * FPS) };
}

export const sceneAt = (plan, time) => {
  let index = 0;
  while (index < plan.scenes.length - 1 && time >= plan.scenes[index + 1].start) index++;
  return index;
};
