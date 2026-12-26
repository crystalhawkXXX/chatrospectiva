// Colores por escena. Fondo y figuras mantienen 4,5:1 con el texto, también en sombra (lo comprueban las pruebas).
const INK = '#1d1210';
const CREAM = '#fff4e2';

export const SHADE = 0.82; // oscurecimiento máximo de las figuras 3D

export const SCENES = {
  intro: { text: INK, background: ['#ff7a4d', '#ff9a5c'], shapes: ['#fff0d6', '#ffd447', '#ffb3d1', '#ff9d7a'] },
  messages: { text: CREAM, background: ['#3b0f8f', '#4d17a8'], shapes: ['#7a28d9', '#b0194f', '#2440c4', '#5b21b6'] },
  days: { text: INK, background: ['#c9f24b', '#b4e83a'], shapes: ['#eaffb0', '#9be04a', '#ffe27a', '#ffffff'], accent: '#ff7038' },
  moment: { text: CREAM, background: ['#0c2a5e', '#12377a'], shapes: ['#1f4fb8', '#5a2bc0', '#0b6b7a', '#9c1f5c'], accent: '#ffb02e' },
  longest: { text: INK, background: ['#ff9dc6', '#ffb0d2'], shapes: ['#ffe0ee', '#ffd447', '#ff8f70', '#d9b8ff'] },
  topics: { text: CREAM, background: ['#07483a', '#0a5947'], shapes: ['#0d7258', '#8a3d00', '#17608f', '#5e6b00'] },
  profile: { text: INK, background: ['#ffc633', '#ffb21f'], shapes: ['#fff0c2', '#ff9466', '#ffa6cb', '#c9f24b'] },
  summary: { text: CREAM, background: ['#2a1016', '#3a141d'], shapes: ['#a83210', '#8c1750', '#4a22a8', '#0d6650'] },
};

// Escenas del modo prompt: reutilizan colores y figuras de escenas que en ese modo no aparecen.
SCENES.word = { ...SCENES.messages, hero: 'messages' };
SCENES.highlight = { ...SCENES.longest, hero: 'longest' };
SCENES.goal = { ...SCENES.moment, hero: 'intro' };

const luminance = (hex, shade = 1) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = (parseInt(hex.slice(i, i + 2), 16) / 255) * shade;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(text, color, shade = 1) {
  const [a, b] = [luminance(text), luminance(color, shade)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
