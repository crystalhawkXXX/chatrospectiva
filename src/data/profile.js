// Perfiles con reglas fijas. Se recorren en orden y gana la primera que se cumple.
// `m` son las cifras visibles (con tus ediciones); `h`, los hábitos calculados, o null si no hay archivo.
export const MIN_PROFILE_MESSAGES = 20;

const share = (part, m) => part / m.myMessages;
const percent = (part, m) => `${Math.round(100 * share(part, m))} %`;

export const PROFILES = [
  {
    id: 'owl', name: 'Búho creativo', tagline: 'Las mejores ideas llegan cuando todo el mundo duerme.',
    rule: 'Al menos el 35 % de mis mensajes entre las 22:00 y las 4:59.',
    test: (m, h) => h && share(h.night, m) >= 0.35,
    reason: (m, h) => `${percent(h.night, m)} de mis mensajes, entre las 22:00 y las 5:00`,
  },
  {
    id: 'early', name: 'Mente madrugadora', tagline: 'Primero la pregunta; el café, después.',
    rule: 'Al menos el 35 % de mis mensajes entre las 5:00 y las 8:59.',
    test: (m, h) => h && share(h.morning, m) >= 0.35,
    reason: (m, h) => `${percent(h.morning, m)} de mis mensajes, entre las 5:00 y las 9:00`,
  },
  {
    id: 'weekend', name: 'Alma de finde', tagline: 'Entre semana se cumple; el finde se crea.',
    rule: 'Al menos el 40 % de mis mensajes en sábado o domingo.',
    test: (m, h) => h && share(h.weekend, m) >= 0.4,
    reason: (m, h) => `${percent(h.weekend, m)} de mis mensajes, en fin de semana`,
  },
  {
    id: 'marathon', name: 'Maratón imparable', tagline: 'Un día más, una pregunta más. Y otra.',
    rule: 'Una racha de 14 días seguidos o más.',
    test: (m) => m.longestStreak >= 14,
    reason: (m) => `${m.longestStreak} días seguidos de conversación`,
  },
  {
    id: 'deep', name: 'Buceo profundo', tagline: 'Una buena conversación nunca se queda en la superficie.',
    rule: 'Una conversación con 100 mensajes o más.',
    test: (m) => m.longestCount >= 100,
    reason: (m) => `${m.longestCount} mensajes en una sola conversación`,
  },
  {
    id: 'focus', name: 'Especialista de corazón', tagline: 'Cuando algo te gusta, vas hasta el final.',
    rule: 'Un tema aparece en al menos el 60 % de los mensajes con tema reconocido.',
    test: (m, h) => h && m.topics > 0 && h.topTopicShare >= 0.6,
    reason: () => 'Un mismo tema domina mis conversaciones',
  },
  {
    id: 'explorer', name: 'Curiosidad sin fronteras', tagline: 'Un poco de todo, y de todo un poco más.',
    rule: 'Cuatro temas reconocidos o más.',
    test: (m) => m.topics >= 4,
    reason: () => 'Muchos temas distintos en un solo año',
  },
  {
    id: 'curious', name: 'Mente curiosa', tagline: 'Toda gran idea empieza con una pregunta.',
    rule: 'Perfil general: ninguna otra regla se cumple, o hay menos de 20 mensajes míos.',
    test: () => true,
    reason: () => '',
  },
];

export function chooseProfile(metrics, habits) {
  const generic = PROFILES[PROFILES.length - 1];
  if (!metrics.myMessages) return null;
  if (metrics.myMessages < MIN_PROFILE_MESSAGES) return generic;
  return PROFILES.find((p) => p.test(metrics, habits)) ?? generic;
}
