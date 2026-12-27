// Texto de cada escena. Solo usa el modelo ya filtrado: lo oculto no llega hasta aquí.
import { SITE_LABEL } from '../site.js';
import { compareTime, compareWords } from './props.js';
import { cleanText, formatNumber } from './text.js';

const plural = (n, one, many) => (n === 1 ? one : many);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const count = (n, one, many) => `${formatNumber(n)} ${plural(n, one, many)}`;
const timeText = (minutes) => [minutes >= 60 && `${formatNumber(Math.floor(minutes / 60))} h`, (minutes % 60 || minutes < 60) && `${minutes % 60} min`].filter(Boolean).join(' ');
const hourText = (h) => `${h}:00–${h}:59`;

const text = (value, size, extra = {}) => ({ type: 'text', text: value, size, weight: 800, maxLines: 2, leading: 1.06, gap: 26, ...extra });
const lead = (value, extra) => text(value, 74, extra);
const balloon = (value, size = 400, extra = {}) => text(value, size, { balloon: true, min: 44, maxLines: 1, leading: 0.94, gap: 22, ...extra });
const number = (n, size) => balloon(formatNumber(n), size, { count: n });
const body = (value, maxLines = 4) => text(value, 54, { weight: 500, maxLines, leading: 1.18, gap: 24 });
const small = (value) => text(value, 36, { min: 32, weight: 500, leading: 1.25, gap: 8 });

const SCENES = {
  intro: (m) => [lead(`Así fue mi año con ${m.assistant}`, { size: 92 }), balloon('2026', 540, { fixed: ['20', '26'], maxLines: 2, leading: 0.76 })],

  messages(m) {
    if (m.claudeWords && m.myMessages) {
      const like = compareWords(m.claudeWords);
      return [lead(`Este año le escribí a ${m.assistant}`), number(m.myMessages), lead(plural(m.myMessages, 'mensaje', 'mensajes')), body(`Me contestó con ${formatNumber(m.claudeWords)} palabras${like ? `: ${like.text}` : ''}.`), ...(m.voice ? [small(`${count(m.voice, 'mensaje mío fue', 'mensajes míos fueron')} de voz`)] : [])];
    }
    const replies = m.claudeMessages && `Me respondió ${count(m.claudeMessages, 'vez', 'veces')}`;
    const talks = m.conversations && `en ${count(m.conversations, 'conversación', 'conversaciones')}`;
    if (m.myMessages) {
      const extra = replies ? `${replies}${talks ? ` ${talks}` : ''}.` : talks ? `Todo ${talks}.` : '';
      return [lead(`Este año le envié a ${m.assistant}`), number(m.myMessages), lead(plural(m.myMessages, 'mensaje', 'mensajes')), ...(extra ? [body(extra)] : [])];
    }
    if (m.claudeMessages) return [lead(`${m.assistant} me dio`), number(m.claudeMessages), lead(plural(m.claudeMessages, 'respuesta', 'respuestas')), ...(talks ? [body(`Todo ${talks}.`)] : [])];
    return [lead('Este año tuve'), number(m.conversations), lead(plural(m.conversations, `conversación con ${m.assistant}`, `conversaciones con ${m.assistant}`))];
  },

  days(m) {
    if (!m.activeDays) return [lead('Mi racha más larga'), number(m.longestStreak, 520), lead(plural(m.longestStreak, 'día', 'días seguidos'))];
    const items = [lead(`Hablé con ${m.assistant}`), number(m.activeDays, 520), lead(plural(m.activeDays, 'día de 2026', 'días distintos de 2026'))];
    if (m.activeDays === 1) items.push(body('Uno basta para empezar.'));
    else if (m.longestStreak === 1) items.push(body('Siempre en días sueltos, sin repetir al siguiente.'));
    else if (m.longestStreak) items.push(body(`Mi racha más larga: ${count(m.longestStreak, 'día', 'días')} sin fallar.`));
    return items;
  },

  moment(m) {
    // Con un solo día no hay «favoritos»: se cuenta cuándo fue.
    const single = m.activeDays === 1;
    const when = [m.weekday && `los ${m.weekday}${/s$/.test(m.weekday) ? '' : 's'}`, m.month && `en ${m.month}`].filter(Boolean).join(' y ');
    const was = [m.weekday && `un ${m.weekday}`, m.month && `${m.weekday ? 'de' : 'en'} ${m.month}`].filter(Boolean).join(' ');
    if (m.hour === null) return [lead(single ? 'Todo pasó en' : 'Mi momento favorito'), balloon(capital(m.month ?? m.weekday), 300), ...(m.month && m.weekday ? [body(single ? `Fue ${was}.` : `Y sobre todo, los ${m.weekday}${/s$/.test(m.weekday) ? '' : 's'}.`)] : [])];
    return [
      lead(single ? 'Todo pasó sobre las' : 'Mi hora favorita'), balloon(`${m.hour}:00`, 420),
      ...(single ? [] : [body(`Entre las ${hourText(m.hour).replace('–', ' y las ')} envié más mensajes que a ninguna otra hora.`)]),
      ...(when ? [body(single ? `Fue ${was}.` : `Más que nunca, ${when}.`, 2)] : []),
    ];
  },

  longest(m) {
    const title = cleanText(m.longestTitle);
    if (m.talkMinutes) {
      const like = compareTime(m.talkMinutes);
      const d = m.talkDetail;
      return [
        lead('Nuestra charla más larga'), balloon(timeText(m.talkMinutes), 300), ...(like ? [body(`Me daba tiempo a ${like.text}.`)] : []),
        small(d ? `${count(d.count, 'mensaje', 'mensajes')}${d.days > 1 ? ` repartidos en ${d.days} días` : ''}, sin contar las pausas` : 'Sin contar las pausas'),
      ];
    }
    return [
      lead('Mi conversación más larga'), ...(title ? [text(`«${title}»`, 84, { min: 54, maxLines: 4, weight: 500 })] : []),
      number(m.longestCount, title ? 360 : 480), body(plural(m.longestCount, 'mensaje de 2026', 'mensajes de 2026, entre los dos'), 2),
    ];
  },

  thinking: (m) => [
    lead(`${m.assistant} se pasó pensando`), balloon(timeText(m.thinkMinutes), 300), lead('antes de contestarme'),
    { ...body('Dándole vueltas…', 1), cycle: m.assistant === 'Claude' ? ['Cavilando…', 'Rumiando…', 'Atando cabos…', 'Dándole vueltas…', 'Consultándolo…'] : ['Pensando…', 'Analizando…', 'Razonando…', 'Pensando más…', 'Casi lo tengo…'] },
  ],

  searches: (m) => (m.webAnswers ? [lead(`${m.assistant} consultó internet para darme`), number(m.webAnswers), lead(plural(m.webAnswers, 'respuesta', 'respuestas'))] : [lead('Por mí, Claude buscó en internet'), number(m.searches), lead(plural(m.searches, 'vez', 'veces')), ...(m.pages ? [body(`Y abrió ${count(m.pages, 'página', 'páginas')} para contestarme.`)] : [])]),

  images: (m) => [lead(`Le pedí arte a ${m.assistant} y me creó`), number(m.images), lead(plural(m.images, 'imagen', 'imágenes'))],

  tics(m) {
    const thanks = m.thanks ? [small(`Yo le di las gracias en ${count(m.thanks, 'mensaje', 'mensajes')}`)] : [];
    if (m.emojis) {
      const right = m.rightCount && `me dio la razón ${count(m.rightCount, 'vez', 'veces')}`;
      const dashes = m.dashes && `usó ${count(m.dashes, 'raya larga', 'rayas largas')} (—)`;
      const rest = [right, dashes].filter(Boolean).join(' y ');
      return [lead(`${m.assistant} me soltó`), number(m.emojis), lead(plural(m.emojis, 'emoji', 'emojis')), ...(m.emojiTop ? [body(`Su favorito: ${m.emojiTop}`)] : []), ...(rest ? [body(`${capital(rest)}.`)] : []), ...thanks];
    }
    if (!m.rightCount) return [lead(`A ${m.assistant} se le escaparon`), number(m.dashes), lead(plural(m.dashes, 'raya larga', 'rayas largas')), ...thanks];
    return [lead(`${m.assistant} me dio la razón`), number(m.rightCount), lead(plural(m.rightCount, 'vez', 'veces')), ...(m.dashes ? [body(`Y usó ${count(m.dashes, 'raya larga', 'rayas largas')} —no lo puede evitar—.`)] : []), ...thanks];
  },

  topics: (m) => [
    lead(m.topics.length === 1 ? 'Mi gran tema' : 'De lo que más hablamos', { gap: 44, maxLines: 1 }),
    ...m.topics.map((t, i) => ({ type: 'row', label: t.name, value: m.fromPrompt ? '' : formatNumber(t.count), size: [112, 98, 86, 76, 68][i], gap: 20 })),
    { ...small(m.fromPrompt ? `Por orden, según ${m.assistant}` : 'Mensajes míos que mencionan cada tema'), size: 38 },
  ],

  profile: (m) => [lead('Mi perfil de 2026'), balloon(m.profile.name, 230, { maxLines: 3, min: 70, leading: 0.92 }), body(m.profile.tagline), ...(m.profile.reason ? [small(m.profile.reason)] : [])],

  word: (m) => [lead('Mi año en una palabra'), balloon(capital(m.word.text), 340), ...(m.word.reason ? [body(m.word.reason)] : [])],

  highlight: (m) => [text('El momento del año', 50, { gap: 30 }), text(m.highlight, 112, { min: 50, maxLines: 8, leading: 1.02, gap: 34 }), small(`Elegido por ${m.assistant}`)],

  goal: (m) => [lead('Mi reto para 2027', { size: 62, weight: 500 }), text(m.goal, 132, { min: 56, maxLines: 6, leading: 1 }), small(`Propuesto por ${m.assistant}`)],

  summary(m) {
    const cells = [];
    const add = (label, value, wide = false) => value && cells.push({ label, value: String(value), wide });
    add('Mis mensajes', m.myMessages && formatNumber(m.myMessages));
    if (!m.claudeWords) add('Sus respuestas', m.claudeMessages && formatNumber(m.claudeMessages));
    add('Sus palabras', m.claudeWords && formatNumber(m.claudeWords));
    add('Conversaciones', m.conversations && formatNumber(m.conversations));
    add('Días activos', m.activeDays && formatNumber(m.activeDays));
    add('Racha más larga', m.longestStreak && count(m.longestStreak, 'día', 'días'));
    add('Charla más larga', m.talkMinutes && timeText(m.talkMinutes));
    add('Pensando', m.thinkMinutes && timeText(m.thinkMinutes));
    add('Imágenes creadas', m.images && formatNumber(m.images));
    if (!m.thinkMinutes) add(m.activeDays === 1 ? 'Mes' : 'Mes favorito', m.month && capital(m.month));
    add(m.activeDays === 1 ? 'Hora' : 'Hora favorita', m.hour !== null && `${m.hour}:00`);
    if (m.fromPrompt) m.topics.slice(0, 4).forEach((t, i) => add(`Tema ${i + 1}`, t.name));
    else add('Tema principal', m.topics[0]?.name);
    add('Palabra del año', m.word && capital(m.word.text));
    add('Perfil', m.profile?.name, true);
    const pairs = [];
    for (const cell of cells) {
      const last = pairs.at(-1);
      if (!cell.wide && last?.cells.length === 1) last.cells.push(cell);
      else pairs.push({ type: 'pair', cells: [cell], size: 76, gap: 26 });
    }
    const origin = m.isDemo ? 'Datos ficticios de demostración.' : m.fromPrompt ? `Según lo que recuerda ${m.assistant}.` : m.dataUntil ? `Datos hasta el ${m.dataUntil}.` : '';
    // La última línea dice dónde hacerse uno: es lo que ve quien mira la historia de otra persona.
    const credit = m.credit ? [text(`Haz el tuyo: ${SITE_LABEL}`, 38, { min: 28, maxLines: 1, leading: 1.25, gap: 8 })] : [];
    return [lead(`Mi 2026 con ${m.assistant}`, { size: 96, maxLines: 1, gap: 40 }), ...pairs, small(`${origin} Resumen no oficial.`.trim()), ...credit];
  },
};

const OPTIONS = {
  topics: { align: 'left' },
  goal: { align: 'left' },
  summary: { align: 'left' },
  highlight: { align: 'center', boxed: true },
};

export const sceneOptions = (kind) => OPTIONS[kind] ?? {};

export function sceneItems(kind, model) {
  const items = SCENES[kind](model);
  if (model.isDemo) items.unshift({ type: 'text', badge: true, text: 'DEMO con datos ficticios', size: 40, min: 40, weight: 800, maxLines: 1, leading: 1.6, gap: 26 });
  return items;
}
