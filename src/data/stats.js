// Cálculos de 2026 a partir del dataset compacto. Todo es puro y reproducible.
import { TOPICS } from './topics.js';

export const YEAR = 2026;
export const MIN_TOPIC_MESSAGES = 3;
export const MIN_TOPICS = 2;
export const MAX_TOPICS = 5;

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const DAY = 86400000;
const QUARTER = 900000;
const FIRST_DAY = Date.UTC(YEAR, 0, 1) / DAY;
export const DAYS_IN_YEAR = 365;

// Diferencia con UTC en cada instante (incluye el cambio de hora). Se guarda por cuartos de hora.
export function createClock(timeZone) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  const cache = new Map();
  return (time) => {
    const key = Math.floor(time / QUARTER);
    let offset = cache.get(key);
    if (offset === undefined) {
      const at = key * QUARTER;
      const p = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, Number(value)]));
      offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
      cache.set(key, offset);
    }
    return time + offset;
  };
}

// Primer índice con el valor máximo: en caso de empate gana el que va antes.
const firstMax = (list) => list.indexOf(Math.max(...list));

export function dayLabel(dayIndex) {
  const date = new Date((FIRST_DAY + dayIndex) * DAY);
  return `${date.getUTCDate()} de ${MONTHS[date.getUTCMonth()]} de ${YEAR}`;
}

export function computeStats(dataset, timeZone) {
  const toLocal = createClock(timeZone);
  const daily = new Array(DAYS_IN_YEAR).fill(0);
  const hours = new Array(24).fill(0);
  const months = new Array(12).fill(0);
  const weekdays = new Array(7).fill(0);
  const topicCounts = new Array(TOPICS.length).fill(0);
  const perConversation = new Map();
  let myMessages = 0;
  let claudeMessages = 0;
  let withTopic = 0;
  let lastTime = -Infinity;

  for (let i = 0; i < dataset.times.length; i++) {
    const time = dataset.times[i];
    const local = toLocal(time);
    const day = Math.floor(local / DAY) - FIRST_DAY;
    if (day < 0 || day >= DAYS_IN_YEAR) continue;

    lastTime = Math.max(lastTime, local);
    const id = dataset.conv[i];
    const entry = perConversation.get(id) ?? { count: 0, first: Infinity };
    entry.count++;
    entry.first = Math.min(entry.first, time);
    perConversation.set(id, entry);

    if (dataset.who[i] === 1) {
      claudeMessages++;
      continue;
    }
    myMessages++;
    const date = new Date(local);
    daily[day]++;
    hours[date.getUTCHours()]++;
    months[date.getUTCMonth()]++;
    weekdays[(date.getUTCDay() + 6) % 7]++;
    const mask = dataset.topics[i];
    if (mask) withTopic++;
    for (let t = 0; t < TOPICS.length; t++) if (mask & (1 << t)) topicCounts[t]++;
  }

  if (myMessages + claudeMessages === 0) return null;

  let longestStreak = 0;
  let run = 0;
  for (const n of daily) {
    run = n > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  let longest = null;
  for (const [id, { count, first }] of perConversation) {
    const better = !longest || count > longest.count || (count === longest.count && (first < longest.first || (first === longest.first && id < longest.id)));
    if (better) longest = { id, count, first };
  }

  const topics = TOPICS.map((topic, i) => ({ ...topic, count: topicCounts[i], order: i }))
    .filter((topic) => topic.count >= MIN_TOPIC_MESSAGES)
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .map(({ id, name, count }) => ({ id, name, count }));

  const sum = (list, from, to) => list.slice(from, to).reduce((a, b) => a + b, 0);
  return {
    conversations: perConversation.size,
    myMessages,
    claudeMessages,
    activeDays: daily.filter(Boolean).length,
    longestStreak,
    favMonth: myMessages ? firstMax(months) : null,
    favWeekday: myMessages ? firstMax(weekdays) : null,
    favHour: myMessages ? firstMax(hours) : null,
    longestCount: longest.count,
    longestTitle: dataset.titles[longest.id] ?? '',
    topics: topics.length >= MIN_TOPICS ? topics : [],
    lastDay: Math.floor(lastTime / DAY) - FIRST_DAY,
    daily,
    hours,
    habits: {
      night: sum(hours, 22, 24) + sum(hours, 0, 5),
      morning: sum(hours, 5, 9),
      weekend: weekdays[5] + weekdays[6],
      topTopicShare: withTopic ? Math.max(...topicCounts) / withTopic : 0,
    },
  };
}
