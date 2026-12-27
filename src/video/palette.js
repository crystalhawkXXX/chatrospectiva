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
  messages: { wall: PINK, text: INK, letters: [DEEP], toys: [COBALT, TOMATO, LEMON, WHITE] },
  days: { wall: MINT, text: INK, letters: ['#4a12b8'], toys: ['#d8fff0', TOMATO] },
  day: { wall: SKY, text: INK, letters: [DEEP], toys: [LEMON, WHITE, TOMATO] },
  night: { wall: NIGHT, text: WHITE, letters: [LEMON], toys: ['#fff3b8', VIOLET, PINK] },
  longest: { wall: SKY, text: INK, letters: [DEEP], toys: [COBALT, WHITE] },
  thinking: { wall: NIGHT, text: WHITE, letters: [LEMON], toys: [PINK, WHITE] },
  searches: { wall: LEMON, text: INK, letters: [DEEP], toys: [TOMATO, WHITE] },
  images: { wall: '#ffbfa3', text: INK, letters: [DEEP], toys: [TOMATO, WHITE] },
  tics: { wall: PINK, text: INK, letters: [DEEP], toys: [TOMATO, INK] },
  topics: { wall: '#d9ccff', text: INK, letters: [DEEP], toys: [WHITE, COBALT, LEMON, PINK, TOMATO] },
  word: { wall: PINK, text: INK, letters: [DEEP], toys: [COBALT, TOMATO, LEMON, WHITE] },
  highlight: { wall: LEMON, text: INK, letters: [WHITE], toys: [WHITE, TOMATO, COBALT] },
  profile: { wall: VIOLET, text: WHITE, letters: [LEMON], toys: [PINK, INK] },
  goal: { wall: MINT, text: INK, letters: ['#4a12b8', DEEP, '#4a12b8', DEEP], toys: [TOMATO, LEMON] },
  summary: { wall: NIGHT, text: WHITE, letters: [LEMON], toys: [PINK, COBALT, TOMATO, MINT, LEMON] },
};

// Edición Claude: arcilla mate sobre papel, en tonos tierra. No usa logotipos ni figuras de Anthropic.
const [SOIL, CREAM, CLAY, RUST, OAT, OLIVE, BLUE, PLUM, SAND, SUN] = ['#2b2320', '#fdf6e8', '#c65f3c', '#8c3318', '#f1e8d8', '#7d8a55', '#5f86a6', '#8d6f9e', '#dcb57c', '#ecb23f'];
export const CLAUDE_SCENES = {
  intro: { wall: '#b3512f', text: '#fffaf0', letters: [CREAM, '#f7d9a0', CREAM, '#f7d9a0'], toys: [OAT] },
  messages: { wall: OAT, text: SOIL, letters: [RUST], toys: [CLAY, OLIVE, BLUE, SAND, PLUM] },
  days: { wall: '#c3cba9', text: SOIL, letters: [RUST], toys: ['#e6ead6', CLAY] },
  day: { wall: '#f0cfa4', text: SOIL, letters: [RUST], toys: [SUN, CREAM, CLAY] },
  night: { wall: '#2f3850', text: CREAM, letters: ['#f0c27a'], toys: ['#f3e6c8', '#6d7fa3', CLAY] },
  longest: { wall: '#b9d0d9', text: SOIL, letters: [RUST], toys: [CLAY, CREAM] },
  thinking: { wall: SOIL, text: CREAM, letters: ['#eda27f'], toys: [CLAY, CREAM] },
  searches: { wall: '#ebcf9a', text: SOIL, letters: [RUST], toys: [CLAY, CREAM] },
  images: { wall: '#ecc4ae', text: SOIL, letters: [RUST], toys: [CLAY, CREAM] },
  tics: { wall: '#d3c3de', text: SOIL, letters: ['#6d2b4d'], toys: [CLAY, SOIL] },
  topics: { wall: OAT, text: SOIL, letters: [RUST], toys: [CLAY, OLIVE, BLUE, SAND, PLUM] },
  word: { wall: '#ecc4ae', text: SOIL, letters: [RUST], toys: [CLAY, OLIVE, CREAM, BLUE] },
  highlight: { wall: '#ebcf9a', text: SOIL, letters: [RUST], toys: [CREAM, CLAY, OLIVE] },
  profile: { wall: '#b3512f', text: '#fffaf0', letters: [CREAM], toys: [OAT, SOIL] },
  goal: { wall: '#c3cba9', text: SOIL, letters: [RUST, '#5a3568', RUST, '#5a3568'], toys: [CLAY, SUN] },
  summary: { wall: SOIL, text: CREAM, letters: [SUN], toys: [CLAY, OLIVE, BLUE, SAND, PLUM] },
};

export const themeOf = (model) => (model?.assistant === 'Claude' ? 'clay' : 'balloon');

// La escena del momento favorito es de día o de noche según la hora real.
export const lookOf = (kind, model) => (themeOf(model) === 'clay' ? CLAUDE_SCENES : SCENES)[kind === 'moment' ? (model.hour !== null && (model.hour >= 20 || model.hour < 7) ? 'night' : 'day') : kind];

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
