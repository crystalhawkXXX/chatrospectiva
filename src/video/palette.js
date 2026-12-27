// Seis colores de globo de feria, sin medias tintas. Cada escena es una pared lisa con dos o tres de ellos encima.
export const COBALT = '#2a2be8';
export const TOMATO = '#ff5a2b';
export const PINK = '#ff9ed8';
export const LEMON = '#ffd92e';
export const MINT = '#74ecbd';
export const SKY = '#8fd6ff';
export const VIOLET = '#5a1fd1';
export const NIGHT = '#1a0f4d';
export const DEEP = '#1f12b4'; // azul de las cifras sobre paredes claras: con el brillo del globo no baja de 3:1
export const INK = '#160a38';
export const WHITE = '#ffffff';

// text: letra plana · letters: globos con forma de letra · toys: el resto de figuras
export const SCENES = {
  intro: { wall: COBALT, text: WHITE, letters: [LEMON, PINK, WHITE, MINT], toys: [TOMATO] },
  messages: { wall: PINK, text: INK, letters: [DEEP], toys: [COBALT, WHITE, TOMATO, LEMON] },
  days: { wall: MINT, text: INK, letters: ['#4a12b8'], toys: ['#d8fff0', TOMATO] },
  day: { wall: SKY, text: INK, letters: [DEEP], toys: [LEMON, WHITE, TOMATO] },
  night: { wall: NIGHT, text: WHITE, letters: [LEMON], toys: ['#fff3b8', VIOLET, PINK] },
  longest: { wall: LEMON, text: INK, letters: [DEEP], toys: [COBALT, WHITE] },
  topics: { wall: TOMATO, text: INK, letters: [WHITE], toys: [WHITE, COBALT, LEMON, PINK, MINT] },
  word: { wall: PINK, text: INK, letters: [DEEP], toys: [COBALT, TOMATO, LEMON, WHITE] },
  highlight: { wall: LEMON, text: INK, letters: [WHITE], toys: [WHITE, TOMATO, COBALT] },
  profile: { wall: VIOLET, text: WHITE, letters: [LEMON], toys: [PINK, INK] },
  goal: { wall: MINT, text: INK, letters: ['#4a12b8', DEEP, '#4a12b8', DEEP], toys: [TOMATO, LEMON] },
  summary: { wall: NIGHT, text: WHITE, letters: [LEMON], toys: [PINK, COBALT, TOMATO, MINT, LEMON] },
};

// La escena del momento favorito es de día o de noche según la hora real.
export const lookOf = (kind, model) => SCENES[kind === 'moment' ? (model.hour !== null && (model.hour >= 20 || model.hour < 7) ? 'night' : 'day') : kind];

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(text, color) {
  const [a, b] = [luminance(text), luminance(color)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
