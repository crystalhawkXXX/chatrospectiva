// Datos FICTICIOS para el modo demo. Pasan por los mismos cálculos que los reales.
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

export function createDemoDataset() {
  const random = seededRandom(2026);
  const data = { times: [], who: [], conv: [], topics: [], titles: [], report: null };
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
