// Datos FICTICIOS para el modo demo. Pasan por los mismos cálculos que los reales.
import { EXTRAS } from './extras.js';
import { TOPICS } from './topics.js';

export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDemoDataset(assistant = 'ChatGPT') {
  const random = seededRandom(2026);
  const data = { assistant, times: [], who: [], conv: [], topics: [], titles: [], extras: Object.fromEntries(EXTRAS.map((key) => [key, []])), emojis: [], hidden: { times: [], thinking: [], images: [] }, report: null };
  const gpt = assistant === 'ChatGPT';
  const facts = seededRandom(7); // aparte, para no alterar el resto de la demo
  const bit = (id) => 1 << TOPICS.findIndex((t) => t.id === id);
  const favorites = ['food', 'food', 'code', 'code', 'code', 'travel', 'writing', 'games', 'study'].map(bit);

  const talk = (day, hour, turns, title, topic) => {
    const id = data.titles.push(title) - 1;
    let time = Date.UTC(2026, 0, 1 + day, hour, Math.floor(random() * 30));
    for (let i = 0; i < turns * 2; i++) {
      data.times.push(time);
      data.who.push(i % 2);
      data.conv.push(id);
      data.topics.push(i % 2 === 0 && random() < 0.6 ? topic : 0);
      const [mine, luck] = [i % 2 === 0, facts()];
      const extras = { words: mine ? 12 + luck * 40 : 150 + luck * 260, thinking: mine || gpt ? 0 : luck * 14, searches: Number(!mine && !gpt && luck > 0.8), pages: Number(!mine && !gpt && luck > 0.92), dashes: mine ? 0 : luck * 3, right: Number(!mine && luck < 0.02), thanks: Number(mine && luck < 0.03), emojis: mine ? 0 : luck * 4, voice: Number(mine && gpt && luck > 0.94), web: Number(!mine && gpt && luck > 0.82) };
      for (const key of EXTRAS) data.extras[key].push(Math.round(extras[key]));
      data.emojis.push(mine ? null : Array.from({ length: Math.round(extras.emojis) }, (_, k) => ['🚀', '✅', '🚀', '✨'][(i + k) % 4]));
      if (gpt && !mine) {
        data.hidden.times.push(time);
        data.hidden.thinking.push(Math.round(luck * 12));
        data.hidden.images.push(Number(luck > 0.95));
      }
      time += 20000 + Math.floor(random() * 60000);
    }
  };

  for (let day = 0; day < 359; day++) {
    const inStreak = day >= 268 && day < 291;
    if (!inStreak && random() > 0.52) continue;
    const talks = 1 + Math.floor(random() * 3);
    for (let i = 0; i < talks; i++) {
      const hour = Math.min(21, Math.max(7, Math.round(10 + (random() + random()) * 5.5)));
      talk(day, hour, 1 + Math.floor(random() * 7), 'Conversación ficticia', favorites[Math.floor(random() * favorites.length)]);
    }
  }
  talk(282, 15, 74, 'La tortilla perfecta: el gran debate de la cebolla', bit('food'));
  return data;
}
