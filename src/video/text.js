// Composición de texto en canvas: ajusta tamaño, parte líneas y recorta sin salirse de la zona segura.
export const WIDTH = 1080;
export const HEIGHT = 1920;
// Márgenes de Meta para 9:16: 14 % arriba, 35 % abajo y 6 % a cada lado.
export const SAFE = { x: 65, y: 270, w: 950, h: 978 };

const FAMILIES = {
  balloon: '"Bricolage Grotesque Variable", "Segoe UI", system-ui, sans-serif',
  clay: '"Source Serif 4 Variable", Georgia, serif',
};
let family = FAMILIES.balloon;
export const useTheme = (theme) => { family = FAMILIES[theme]; }; // Stage lo fija antes de medir y de dibujar
export const font = (size, weight) => `${weight} ${size}px ${family}`;

export async function loadFonts() {
  const sample = 'áéíóúñ¿¡0123456789';
  await Promise.all(Object.values(FAMILIES).flatMap((name) => [500, 800].map((w) => document.fonts.load(`${w} 48px ${name}`, sample))));
}

// Quita saltos, caracteres de control y marcas invisibles que alteran la dirección del texto.
export const cleanText = (text) => String(text).replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim();

export const formatNumber = (n) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' });

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;
const letters = (text) => (segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text));

function ellipsize(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  const list = letters(text);
  while (list.length && ctx.measureText(`${list.join('').trimEnd()}…`).width > width) list.pop();
  return `${list.join('').trimEnd()}…`;
}

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  let broken = false;
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const letter of letters(word)) {
      if (line && ctx.measureText(line + letter).width > width) {
        lines.push(line);
        line = '';
        broken = true;
      }
      line += letter;
    }
  }
  if (line) lines.push(line);
  return { lines, broken };
}

// Reparte las palabras para que la última línea no se quede con una suelta.
function balance(ctx, text, width, lines) {
  if (lines.length < 2) return lines;
  let best = lines;
  for (let w = width * 0.97; w > width * 0.5; w -= width * 0.03) {
    const next = wrap(ctx, text, w);
    if (next.lines.length !== lines.length || next.broken) break;
    best = next.lines;
  }
  return best;
}

// Los globos se inflan hacia fuera: se les deja algo menos de ancho.
const widthOf = (item) => item.width ?? (item.balloon ? SAFE.w - 40 : SAFE.w);

function layoutText(ctx, item, scale) {
  const text = cleanText(item.text);
  const min = Math.min(item.size, item.min ?? 40);
  const width = widthOf(item);
  for (let size = item.size; ; size = Math.max(min, size * 0.94)) {
    ctx.font = font(size * scale, item.weight);
    const { lines, broken } = item.fixed ? { lines: item.fixed, broken: false } : wrap(ctx, text, width);
    const fits = lines.length <= item.maxLines && !broken;
    if (!fits && size > min) continue;
    const shown = (item.fixed || !fits ? lines : balance(ctx, text, width, lines)).slice(0, item.maxLines);
    if (lines.length > item.maxLines) shown[item.maxLines - 1] = ellipsize(ctx, `${shown[item.maxLines - 1]} ${lines[item.maxLines]}`, width);
    const px = size * scale;
    return { ...item, px, lines: shown, height: shown.length * px * item.leading };
  }
}

function layoutRow(ctx, item, scale) {
  const px = item.size * scale;
  const indent = px * 0.95;
  ctx.font = font(px * 0.62, 500);
  const value = cleanText(item.value);
  const valueWidth = ctx.measureText(value).width;
  // Un nombre largo encoge antes que cortarse.
  let labelPx = px;
  const width = SAFE.w - indent - valueWidth - 30;
  ctx.font = font(px, 800);
  labelPx = Math.max(px * 0.55, Math.min(px, (px * width) / ctx.measureText(cleanText(item.label)).width));
  ctx.font = font(labelPx, 800);
  return { ...item, px, labelPx, indent, value, label: ellipsize(ctx, cleanText(item.label), width), height: px * 1.16 };
}

function layoutPair(ctx, item, scale) {
  const px = item.size * scale;
  const half = item.cells.length === 1 ? SAFE.w : SAFE.w / 2 - 18;
  const cells = item.cells.map(({ label, value }) => {
    ctx.font = font(px, 800);
    const valuePx = Math.max(px * 0.5, Math.min(px, (px * half) / ctx.measureText(cleanText(value)).width));
    ctx.font = font(valuePx, 800);
    const shown = ellipsize(ctx, cleanText(value), half);
    ctx.font = font(px * 0.52, 500);
    return { label: ellipsize(ctx, label, half), value: shown, valuePx };
  });
  return { ...item, px, cells, height: px * 1.66 };
}

const LAYOUTS = { text: layoutText, row: layoutRow, pair: layoutPair };

// Coloca los elementos centrados en la zona segura; si no caben, reduce todo a la vez.
export function layout(ctx, items, { align = 'center', boxed = false } = {}) {
  const pad = boxed ? 64 : 0;
  for (let scale = 1; ; scale *= 0.95) {
    let y = 0;
    const placed = items.map((item) => {
      const box = LAYOUTS[item.type](ctx, boxed ? { ...item, width: SAFE.w - pad * 2 - 20 } : item, scale);
      box.y = y;
      y += box.height + item.gap * scale;
      return box;
    });
    const height = y - (items.at(-1)?.gap ?? 0) * scale;
    const room = SAFE.h - pad * 2 - (boxed ? 70 : 0); // el pico del bocadillo también cuenta
    if (height > room && scale >= 0.35) continue;
    const top = SAFE.y + pad + Math.max(0, (room - height) / 2);
    for (const box of placed) box.y += top;
    return { items: placed, align, box: boxed ? { x: SAFE.x + 5, y: top - pad, w: SAFE.w - 10, h: height + pad * 2 } : null };
  }
}

const clamp = (t) => Math.min(1, Math.max(0, t));
const easeOut = (t) => 1 - (1 - clamp(t)) ** 4;
const settle = (t) => (t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(8 * t)); // llega, se pasa un poco y se asienta
const delayOf = (i) => 0.1 + i * 0.13;
const baseline = (item, n) => item.y + item.px * (item.leading * (n + 0.5) + 0.34);
// `cycle`: frases que se turnan en la misma línea.
const CYCLE = 0.9375;
const linesOf = (item, local) => (item.cycle ? [item.cycle[Math.floor(Math.max(0, local) / CYCLE) % item.cycle.length]] : item.count === undefined ? item.lines : [formatNumber(item.count * easeOut(local / 1.4))]);
const startX = (width, align) => (align === 'center' ? WIDTH / 2 - width / 2 : SAFE.x);

// Letras que el mundo 3D dibuja como globos: posición del centro de cada una en píxeles.
export function balloonsAt(ctx, { items, align }, time) {
  const out = [];
  items.forEach((item, i) => {
    if (!item.balloon) return;
    ctx.font = font(item.px, 800);
    linesOf(item, time - delayOf(i)).forEach((line, n) => {
      const x = startX(ctx.measureText(line).width, align) + (align === 'center' ? 0 : 14);
      let before = '';
      for (const char of letters(line)) {
        const left = ctx.measureText(before).width;
        before += char;
        // Se recorre también el espacio para conservar el turno de entrada de cada letra.
        out.push({ char, x: x + (left + ctx.measureText(before).width) / 2, y: baseline(item, n) - item.px * 0.35, px: item.px, delay: delayOf(i) - 0.1 });
      }
    });
  });
  return out;
}

export const dotsAt = ({ items }) => items.map((item, i) => ({ item, i })).filter(({ item }) => item.type === 'row')
  .map(({ item, i }) => ({ x: SAFE.x + item.px * 0.36, y: item.y + item.px * 0.6, r: item.px * 0.33, delay: delayOf(i) }));

// Cada palabra sube desde detrás de su línea, como si alguien la empujara.
function drawLine(ctx, line, x, base, px, weight, local) {
  ctx.font = font(px, weight);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, base - px * 1.02, WIDTH, px * 1.36);
  ctx.clip();
  let before = '';
  line.split(' ').forEach((word, w) => {
    const left = x + ctx.measureText(before).width;
    before += `${word} `;
    const p = settle((local - w * 0.045) * 1.25);
    if (p <= 0) return;
    ctx.save();
    ctx.translate(left, base + (1 - p) * px * 1.25);
    ctx.rotate((1 - p) * 0.12);
    ctx.fillText(word, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

export function drawItems(ctx, { items, align }, time, color, { wall, flatBalloons = null }) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  items.forEach((item, i) => {
    const local = time - delayOf(i);
    if (local <= 0 || (item.balloon && !flatBalloons)) return;
    ctx.fillStyle = item.balloon ? flatBalloons : color;
    if (item.type === 'row') {
      drawLine(ctx, item.label, SAFE.x + item.indent, item.y + item.px * 0.94, item.labelPx, 800, local);
      ctx.font = font(item.px * 0.62, 500);
      drawLine(ctx, item.value, SAFE.x + SAFE.w - ctx.measureText(item.value).width, item.y + item.px * 0.94, item.px * 0.62, 500, local - 0.12);
      return;
    }
    if (item.type === 'pair') {
      item.cells.forEach((cell, n) => {
        const x = SAFE.x + n * (SAFE.w / 2 + 18);
        drawLine(ctx, cell.label, x, item.y + item.px * 0.5, item.px * 0.52, 500, local - n * 0.08);
        drawLine(ctx, cell.value, x, item.y + item.px * 1.36, cell.valuePx, 800, local - 0.06 - n * 0.08);
      });
      return;
    }
    ctx.font = font(item.px, item.weight);
    linesOf(item, local).forEach((line, n) => {
      const base = baseline(item, n);
      ctx.font = font(item.px, item.weight);
      const width = ctx.measureText(line).width;
      if (item.badge) {
        ctx.beginPath();
        ctx.roundRect(startX(width + 52, align), item.y, width + 52, item.height, item.height / 2);
        ctx.fill();
        ctx.fillStyle = wall;
        ctx.fillText(line, startX(width + 52, align) + 26, base);
      } else drawLine(ctx, line, align === 'center' && item.width ? SAFE.x + 74 : startX(width, align), base, item.px, item.weight, (item.cycle ? local % CYCLE : local) - n * 0.07);
    });
  });
}
