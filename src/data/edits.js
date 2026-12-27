// Une lo calculado con las ediciones manuales, valida y quita lo oculto antes de llegar al vídeo.
import { chooseProfile, PROFILES } from './profile.js';
import { EMPTY_MODEL } from './prompt.js';
import { DAYS_IN_YEAR, dayLabel, MAX_TOPICS, MONTHS, WEEKDAYS } from './stats.js';

const hourName = (h) => `${h}:00–${h}:59`;
const names = (list) => list.map((label, value) => ({ value, label }));

const BOTH = ['Claude', 'ChatGPT'];
const GPT = ['ChatGPT'];

// only: IA cuya exportación trae ese dato
export const FIELDS = [
  { key: 'conversations', label: 'Conversaciones con mensajes de 2026', type: 'int' },
  { key: 'myMessages', label: 'Mis mensajes', type: 'int' },
  { key: 'claudeMessages', label: 'Respuestas de la IA', type: 'int' },
  { key: 'activeDays', label: 'Días activos', type: 'int', max: DAYS_IN_YEAR },
  { key: 'longestStreak', label: 'Racha más larga (días)', type: 'int', max: DAYS_IN_YEAR },
  { key: 'favMonth', label: 'Mes favorito', type: 'choice', options: names(MONTHS) },
  { key: 'favWeekday', label: 'Día favorito', type: 'choice', options: names(WEEKDAYS) },
  { key: 'favHour', label: 'Hora favorita', type: 'choice', options: Array.from({ length: 24 }, (_, h) => ({ value: h, label: hourName(h) })) },
  { key: 'longestCount', label: 'Mensajes de la conversación más larga', type: 'int' },
  { key: 'longestTitle', label: 'Título de la conversación más larga', type: 'text' },
  { key: 'talkMinutes', label: 'Charla de más tiempo (minutos)', type: 'int', only: BOTH },
  { key: 'claudeWords', label: 'Palabras que me escribió', type: 'int', only: BOTH, max: 999999999 },
  { key: 'thinkMinutes', label: 'Tiempo que pasó pensando (minutos)', type: 'int', only: BOTH },
  { key: 'searches', label: 'Búsquedas en la web', type: 'int', only: ['Claude'] },
  { key: 'pages', label: 'Páginas web abiertas', type: 'int', only: ['Claude'] },
  { key: 'rightCount', label: 'Veces que me dio la razón', type: 'int', only: BOTH },
  { key: 'dashes', label: 'Rayas largas (—) que usó', type: 'int', only: BOTH },
  { key: 'thanks', label: 'Mensajes en los que le di las gracias', type: 'int', only: BOTH },
  { key: 'webAnswers', label: 'Respuestas con fuentes de internet', type: 'int', only: GPT },
  { key: 'images', label: 'Imágenes que me creó', type: 'int', only: GPT },
  { key: 'voice', label: 'Mensajes míos de voz', type: 'int', only: GPT },
  { key: 'emojis', label: 'Emojis que usó', type: 'int', only: GPT },
  { key: 'profile', label: 'Perfil', type: 'choice', options: PROFILES.map((p) => ({ value: p.id, label: p.name })) },
];

const MAX_INT = 9999999;
const has = (v) => v !== null && v !== undefined && v !== '';

function parseField(field, raw) {
  if (field.type === 'text') return { value: String(raw).trim().slice(0, 200) };
  if (field.type === 'choice') {
    const option = field.options.find((o) => String(o.value) === String(raw));
    return option ? { value: option.value } : { error: 'Elige una opción de la lista.' };
  }
  if (!/^\d+$/.test(String(raw).trim())) return { error: 'Escribe un número entero, sin signo ni decimales.' };
  const value = Number(raw);
  const max = field.max ?? MAX_INT;
  return value > max ? { error: `El máximo es ${max.toLocaleString('es-ES')}.` } : { value };
}

const total = (v) => (has(v.myMessages) && has(v.claudeMessages) ? v.myMessages + v.claudeMessages : null);

// Relaciones que deben cumplirse: [campos implicados, comprobación, explicación]
const RULES = [
  [['longestStreak', 'activeDays'], (v) => v.longestStreak <= v.activeDays, 'La racha no puede superar los días activos.'],
  [['activeDays', 'longestStreak'], (v) => v.activeDays === 0 || v.longestStreak > 0, 'Con días activos, la racha es de 1 como mínimo.'],
  [['activeDays', 'myMessages'], (v) => v.activeDays <= v.myMessages, 'No puede haber más días activos que mensajes míos.'],
  [['myMessages', 'activeDays'], (v) => v.myMessages === 0 || v.activeDays > 0, 'Con mensajes míos, hay al menos 1 día activo.'],
  [['conversations', 'myMessages', 'claudeMessages'], (v) => v.conversations <= total(v), 'No puede haber más conversaciones que mensajes.'],
  [['conversations', 'myMessages', 'claudeMessages'], (v) => total(v) === 0 || v.conversations > 0, 'Con mensajes, hay al menos 1 conversación.'],
  [['longestCount', 'myMessages', 'claudeMessages'], (v) => v.longestCount <= total(v), 'La conversación más larga no puede superar el total de mensajes.'],
  [['rightCount', 'claudeMessages'], (v) => v.rightCount <= v.claudeMessages, 'No puede darte la razón más veces que respuestas hay.'],
  [['webAnswers', 'claudeMessages'], (v) => v.webAnswers <= v.claudeMessages, 'No puede haber más respuestas con fuentes que respuestas.'],
  [['voice', 'myMessages'], (v) => v.voice <= v.myMessages, 'No puede haber más mensajes de voz que mensajes míos.'],
  [['thanks', 'myMessages'], (v) => v.thanks <= v.myMessages, 'No puede haber más agradecimientos que mensajes míos.'],
];

// Devuelve los valores finales y los errores. Una edición con error no se aplica.
export function applyEdits(stats, edits) {
  const errors = {};
  const accepted = {};
  for (const field of FIELDS) {
    if (!has(edits[field.key])) continue;
    const { value, error } = parseField(field, edits[field.key]);
    if (error) errors[field.key] = error;
    else accepted[field.key] = value;
  }

  let topics = stats?.topics ?? [];
  if (edits.topics) {
    const seen = new Set();
    const rows = [];
    edits.topics.forEach((row, i) => {
      const name = row.name.trim();
      const count = String(row.count).trim();
      if (!name && !count) return;
      if (!name) errors.topics = `Falta el nombre del tema ${i + 1}.`;
      else if (!/^\d+$/.test(count) || Number(count) < 1 || Number(count) > MAX_INT) errors.topics = `Escribe cuántos mensajes tiene el tema ${i + 1} (un entero mayor que 0).`;
      else if (seen.has(name.toLowerCase())) errors.topics = `El tema ${i + 1} está repetido.`;
      seen.add(name.toLowerCase());
      rows.push({ id: `manual-${i}`, name: name.slice(0, 60), count: Number(count) });
    });
    if (!errors.topics) topics = rows.sort((a, b) => b.count - a.count);
  }

  // Descarta las ediciones que se contradicen, hasta que todo encaja.
  let values;
  for (let changed = true; changed;) {
    changed = false;
    values = Object.fromEntries(FIELDS.map(({ key }) => [key, accepted[key] ?? stats?.[key] ?? null]));
    for (const [keys, isValid, message] of RULES) {
      if (!keys.every((k) => has(values[k])) || isValid(values)) continue;
      for (const key of keys.filter((k) => k in accepted)) {
        errors[key] = message;
        delete accepted[key];
        changed = true;
      }
      if (changed) break;
    }
  }

  if (edits.topics && !errors.topics && has(values.myMessages) && topics.some((t) => t.count > values.myMessages)) {
    errors.topics = 'Un tema no puede tener más mensajes que el total de mensajes míos.';
    topics = stats?.topics ?? [];
  }
  return { values, topics, errors, edited: new Set(Object.keys(accepted)) };
}

// Lo único que recibe el vídeo. Lo oculto se elimina aquí, así que no puede dibujarse.
export function buildModel({ stats, edits, hidden, isDemo, assistant = 'Claude' }) {
  const { values, topics, errors, edited } = applyEdits(stats, edits);
  const show = (key) => !hidden.has(key);
  const positive = (key) => (show(key) && values[key] > 0 ? values[key] : null);
  const choice = (key) => (show(key) && has(values[key]) ? values[key] : null);

  const visibleTopics = show('topics') ? topics.filter((t) => show(`topic:${t.id}`)).slice(0, MAX_TOPICS) : [];
  // El perfil automático se decide solo con lo que está a la vista: un dato oculto tampoco puede asomar
  // a través del mote ni de su motivo (una racha oculta no puede dar «Maratón imparable»).
  const seen = (key) => (show(key) ? values[key] : null);
  const h = stats?.habits;
  const topTopicShown = visibleTopics.length > 0 && visibleTopics[0] === topics[0];
  const profileInput = { ...values, longestStreak: seen('longestStreak'), longestCount: seen('longestCount'), topics: visibleTopics.length };
  const habits = h && {
    night: show('favHour') ? h.night : 0,
    morning: show('favHour') ? h.morning : 0,
    weekend: show('favWeekday') ? h.weekend : 0,
    topTopicShare: topTopicShown ? h.topTopicShare : 0,
  };
  const automatic = chooseProfile(profileInput, habits ?? null);
  const manual = PROFILES.find((p) => p.id === values.profile);
  const profile = manual ?? automatic;
  // Con «mis mensajes» editado, los porcentajes de hábitos dejarían de cuadrar: se omite el motivo.
  const withReason = profile && !manual && !edited.has('myMessages');
  const hour = choice('favHour');
  const daysIntact = ['activeDays', 'longestStreak'].every((k) => show(k) && !edited.has(k));

  const model = {
    ...EMPTY_MODEL,
    assistant,
    isDemo: Boolean(isDemo),
    conversations: positive('conversations'),
    myMessages: positive('myMessages'),
    claudeMessages: positive('claudeMessages'),
    activeDays: positive('activeDays'),
    longestStreak: positive('longestStreak'),
    month: choice('favMonth') === null ? null : MONTHS[values.favMonth],
    weekday: choice('favWeekday') === null ? null : WEEKDAYS[values.favWeekday],
    hour,
    longestCount: positive('longestCount'),
    longestTitle: show('longestTitle') && positive('longestCount') ? values.longestTitle || '' : '',
    ...Object.fromEntries(FIELDS.filter((f) => f.only?.includes(assistant)).map(({ key }) => [key, positive(key)])),
    emojiTop: assistant === 'ChatGPT' && positive('emojis') && !edited.has('emojis') ? stats?.emojiTop ?? null : null,
    talkDetail: stats && BOTH.includes(assistant) && positive('talkMinutes') && show('longestCount') && !edited.has('talkMinutes') ? { count: stats.talkCount, days: stats.talkDays } : null,
    topics: visibleTopics.map(({ name, count }) => ({ name, count })),
    profile: profile && show('profile') ? { name: profile.name, tagline: profile.tagline, reason: withReason ? profile.reason(profileInput, habits) : '' } : null,
    dataUntil: stats && show('dataUntil') ? dayLabel(stats.lastDay) : null,
    // Las figuras 3D solo usan datos reales si la cifra a la que acompañan es visible y no está editada.
    daily: stats && daysIntact ? stats.daily : null,
    hours: stats && hour !== null && !edited.has('favHour') ? stats.hours : null,
  };
  return { model, errors, values, topics, automaticProfile: automatic?.id ?? null };
}
