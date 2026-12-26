// Texto de cada escena. Solo usa el modelo ya filtrado: lo oculto no llega hasta aquí.
import { cleanText, formatNumber } from './text.js';

const plural = (n, one, many) => (n === 1 ? one : many);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const kicker = (text) => ({ type: 'text', text, size: 60, weight: 500, maxLines: 2, leading: 1.12, gap: 18 });
const big = (text, size = 170, maxLines = 2) => ({ type: 'text', text, size, min: 64, weight: 800, maxLines, leading: 0.98, gap: 20 });
const number = (n, size = 330) => ({ ...big(formatNumber(n), size, 1), count: n, leading: 0.9 });
const body = (text, maxLines = 3) => ({ type: 'text', text, size: 56, weight: 500, maxLines, leading: 1.16, gap: 34 });
const small = (text) => ({ type: 'text', text, size: 36, min: 32, weight: 500, maxLines: 2, leading: 1.25, gap: 8 });
const row = (label, value, size = 58) => ({ type: 'row', label, value: String(value), size, gap: 6 });

const days = (n) => `${formatNumber(n)} ${plural(n, 'día', 'días')}`;
const hourText = (h) => `${h}:00–${h}:59`;

const BUILDERS = {
  intro: (m) => [
    kicker(`Mi año con ${m.assistant}`),
    big('Así fue mi 2026', 230, 2),
    body(m.isDemo ? 'Así quedaría tu vídeo. Estas cifras son inventadas.' : 'Preguntas, ideas y respuestas de todo un año.'),
  ],

  messages(m) {
    const items = [];
    const rows = [];
    if (m.myMessages) {
      items.push(kicker(`Este año le envié a ${m.assistant}`), number(m.myMessages), body(plural(m.myMessages, 'mensaje mío', 'mensajes míos'), 1));
      if (m.claudeMessages) rows.push(row(`Respuestas de ${m.assistant}`, formatNumber(m.claudeMessages)));
      if (m.conversations) rows.push(row('Conversaciones', formatNumber(m.conversations)));
    } else if (m.claudeMessages) {
      items.push(kicker(`Este año ${m.assistant} me dio`), number(m.claudeMessages), body(plural(m.claudeMessages, 'respuesta', 'respuestas'), 1));
      if (m.conversations) rows.push(row('Conversaciones', formatNumber(m.conversations)));
    } else {
      items.push(kicker('Este año tuve'), number(m.conversations), body(plural(m.conversations, `conversación con ${m.assistant}`, `conversaciones con ${m.assistant}`), 1));
    }
    return [...items, ...rows];
  },

  days(m) {
    if (!m.activeDays) return [kicker('Mi racha más larga'), number(m.longestStreak), body(plural(m.longestStreak, 'día', 'días seguidos'), 1)];
    const items = [kicker(`Hablé con ${m.assistant}`), number(m.activeDays), body(plural(m.activeDays, 'día de 2026', 'días distintos de 2026'), 1)];
    if (m.activeDays === 1) items.push(body('Uno basta para empezar.', 1));
    else if (m.longestStreak === 1) items.push(body('Siempre en días sueltos, sin repetir al siguiente.', 2));
    else if (m.longestStreak) items.push(row('Racha más larga', `${days(m.longestStreak)} seguidos`));
    return items;
  },

  moment(m) {
    // Con un solo día no hay «favoritos»: se cuenta cuándo fue.
    const single = m.activeDays === 1;
    const items = [];
    if (m.hour !== null) items.push(kicker(single ? 'Todo pasó sobre las' : 'Mi hora favorita'), big(`${m.hour}:00`, 330, 1));
    else items.push(kicker(single ? 'Todo pasó en' : 'Mi momento favorito'), big(capital(m.month ?? m.weekday), 230, 1));
    if (!single) items.push(body(m.hour !== null ? `Entre las ${hourText(m.hour).replace('–', ' y las ')} envié más mensajes que a ninguna otra hora.` : 'Cuando más mensajes envié.'));
    if (m.weekday && (m.hour !== null || m.month)) items.push(row(single ? 'Día' : 'Día favorito', capital(m.weekday)));
    if (m.month && m.hour !== null) items.push(row(single ? 'Mes' : 'Mes favorito', capital(m.month)));
    return items;
  },

  longest(m) {
    const items = [kicker('Mi conversación más larga')];
    if (cleanText(m.longestTitle)) items.push({ ...big(`«${cleanText(m.longestTitle)}»`, 96, 4), min: 60, leading: 1.06 });
    items.push(number(m.longestCount, 290), body(plural(m.longestCount, 'mensaje de 2026', `mensajes de 2026, entre los míos y los de ${m.assistant}`), 2));
    return items;
  },

  topics(m) {
    const max = Math.max(...m.topics.map((t) => t.count));
    return [
      kicker('De qué le hablé'),
      big(m.topics.length === 1 ? 'Mi gran tema' : 'Mis temas del año', 120, 1),
      ...m.topics.map((t, i) => (m.fromPrompt ? { ...row(t.name, `${i + 1}.º`, 66), gap: 22 } : { ...row(t.name, formatNumber(t.count), 60), share: t.count / max, gap: 12 })),
      small(m.fromPrompt ? `Por orden, según ${m.assistant}` : 'Mensajes míos que mencionan cada tema'),
    ];
  },

  profile(m) {
    const items = [kicker('Mi perfil de 2026'), big(m.profile.name, 190, 3), body(m.profile.tagline)];
    if (m.profile.reason) items.push(small(m.profile.reason));
    return items;
  },

  word: (m) => [kicker('Mi palabra del año'), big(capital(m.word.text), 250, 1), ...(m.word.reason ? [body(m.word.reason, 4)] : [])],

  highlight: (m) => [kicker('El momento del año'), big(m.highlight, 104, 7), small(`Elegido por ${m.assistant}`)],

  goal: (m) => [kicker('Mi reto para 2027'), big(m.goal, 118, 6), small(`Propuesto por ${m.assistant}`)],

  summary(m) {
    const rows = [];
    const add = (label, value) => value && rows.push(row(label, value, 48));
    add('Mis mensajes', m.myMessages && formatNumber(m.myMessages));
    add(`Respuestas de ${m.assistant}`, m.claudeMessages && formatNumber(m.claudeMessages));
    add('Conversaciones', m.conversations && formatNumber(m.conversations));
    add('Días activos', m.activeDays && formatNumber(m.activeDays));
    add('Racha más larga', m.longestStreak && days(m.longestStreak));
    add(m.activeDays === 1 ? 'Mes' : 'Mes favorito', m.month && capital(m.month));
    add(m.activeDays === 1 ? 'Hora' : 'Hora favorita', m.hour !== null && hourText(m.hour));
    if (m.fromPrompt) m.topics.forEach((t, i) => add(`Tema ${i + 1}`, t.name));
    else add('Tema principal', m.topics[0]?.name);
    add('Palabra del año', m.word && capital(m.word.text));
    add('Perfil', m.profile?.name);
    const origin = m.isDemo ? 'Datos ficticios de demostración.' : m.fromPrompt ? `Según lo que recuerda ${m.assistant}.` : m.dataUntil ? `Datos hasta el ${m.dataUntil}.` : '';
    return [big(`Mi 2026 con ${m.assistant}`, 104, 1), ...rows, small(`${origin} Resumen no oficial.`.trim())];
  },
};

export function sceneItems(kind, model) {
  const items = BUILDERS[kind](model);
  if (model.isDemo) items.unshift({ type: 'text', badge: true, text: 'DEMO · datos ficticios', size: 38, min: 38, weight: 800, maxLines: 1, leading: 1.6, gap: 20 });
  return items;
}
