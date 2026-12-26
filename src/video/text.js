// Composición de texto en canvas: ajusta tamaño, parte líneas y recorta sin salirse de la zona segura.
export const WIDTH = 1080;
export const HEIGHT = 1920;
// Márgenes de Meta para 9:16: 14 % arriba, 35 % abajo y 6 % a cada lado.
export const SAFE = { x: 65, y: 270, w: 950, h: 978 };

const FAMILY = '"Bricolage Grotesque Variable", "Segoe UI", system-ui, sans-serif';
export const font = (size, weight) => `${weight} ${size}px ${FAMILY}`;

export async function loadFonts() {
  const sample = 'áéíóúñ¿¡0123456789';
  await Promise.all([500, 800].map((w) => document.fonts.load(font(48, w), sample)));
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

function layoutText(ctx, item, scale) {
  const text = cleanText(item.text);
  const min = Math.min(item.size, item.min ?? 40);
  for (let size = item.size; ; size = Math.max(min, size * 0.93)) {
    ctx.font = font(size * scale, item.weight);
    const { lines, broken } = wrap(ctx, text, SAFE.w);
    const fits = lines.length <= item.maxLines && !broken;
    if (!fits && size > min) continue;
    const shown = lines.slice(0, item.maxLines);
    if (lines.length > item.maxLines) shown[item.maxLines - 1] = ellipsize(ctx, `${shown[item.maxLines - 1]} ${lines[item.maxLines]}`, SAFE.w);
    const px = size * scale;
    return { ...item, px, lines: shown, height: shown.length * px * item.leading };
  }
}

function layoutRow(ctx, item, scale) {
  const px = item.size * scale;
  ctx.font = font(px, 800);
  const value = ellipsize(ctx, cleanText(item.value), SAFE.w * 0.6);
  const valueWidth = ctx.measureText(value).width;
  ctx.font = font(px, 500);
  const label = ellipsize(ctx, cleanText(item.label), SAFE.w - valueWidth - 36);
  return { ...item, px, value, label, height: px * (item.share === undefined ? 1.52 : 1.95) };
}

// Coloca los elementos de arriba abajo; si no caben, reduce todo a la vez.
export function layout(ctx, items) {
  for (let scale = 1; ; scale *= 0.95) {
    let y = SAFE.y;
    const placed = items.map((item) => {
      const box = item.type === 'row' ? layoutRow(ctx, item, scale) : layoutText(ctx, item, scale);
      box.y = y;
      y += box.height + item.gap * scale;
      return box;
    });
    const bottom = y - (items.at(-1)?.gap ?? 0) * scale;
    if (bottom <= SAFE.y + SAFE.h || scale < 0.4) return placed;
  }
}

const easeOut = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

export function drawItems(ctx, items, time, color, panel) {
  ctx.textBaseline = 'alphabetic';
  items.forEach((item, i) => {
    const local = time - 0.12 - i * 0.09;
    const p = easeOut(local / 0.6);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, (1 - p) * 70);
    ctx.fillStyle = color;
    if (item.type === 'row') {
      const base = item.y + item.px * 1.12;
      ctx.fillRect(SAFE.x, item.y, SAFE.w * p, 3);
      ctx.font = font(item.px, 500);
      ctx.fillText(item.label, SAFE.x, base);
      ctx.font = font(item.px, 800);
      ctx.textAlign = 'right';
      ctx.fillText(item.value, SAFE.x + SAFE.w, base);
      if (item.share !== undefined) ctx.fillRect(SAFE.x, item.y + item.px * 1.42, SAFE.w * item.share * easeOut((local - 0.2) / 0.9), 14);
    } else {
      ctx.font = font(item.px, item.weight);
      const lines = item.count === undefined ? item.lines : [formatNumber(item.count * easeOut(local / 1.3))];
      lines.forEach((line, n) => {
        const base = item.y + item.px * (item.leading * n + item.leading * 0.5 + 0.34);
        if (item.badge) {
          const w = ctx.measureText(line).width + 44;
          ctx.beginPath();
          ctx.roundRect(SAFE.x, item.y, w, item.height, 14);
          ctx.fill();
          ctx.fillStyle = panel;
          ctx.fillText(line, SAFE.x + 22, base);
        } else ctx.fillText(line, SAFE.x, base);
      });
    }
    ctx.restore();
  });
}
