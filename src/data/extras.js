// Datos curiosos de cada mensaje: solo números, nunca se guarda el texto.
import { parseDate } from './fieldMap.js';

const SEARCH_TOOLS = ['web_search', 'web_search_fast', 'websearch'];
const PAGE_TOOLS = ['web_fetch', 'webfetch'];
// Solo dibujos en color: ni ©, ni ™, ni cifras.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu;
const WORD = /[\p{L}\p{N}]+/gu;
export const MAX_EMOJIS_PER_MESSAGE = 500; // de un mensaje se guardan como mucho estos; el recuento sigue siendo exacto
const RIGHT = /\btienes (?:toda la |mucha |parte de )?raz[oó]n\b|\byou(?:'|’)?re (?:absolutely |totally )?right\b/i;
const NOT_RIGHT = /\b(?:no|si|if|whether) (?:tienes (?:toda la |mucha )?raz[oó]n|you(?:'|’)?re (?:absolutely )?right)\b/i;
const THANKS = /\b(?:gracias|thanks|thank you)\b/i;

export const EXTRAS = ['words', 'thinking', 'searches', 'pages', 'dashes', 'right', 'thanks', 'emojis', 'voice', 'web'];

// Cuentan sin crear una lista con cada coincidencia: un mensaje enorme no debe multiplicar la memoria.
function countMatches(pattern, text) {
  let n = 0;
  pattern.lastIndex = 0;
  while (pattern.test(text)) n++;
  return n;
}
function countPieces(text, piece) {
  let n = 0;
  for (let at = text.indexOf(piece); at !== -1; at = text.indexOf(piece, at + piece.length)) n++;
  return n;
}
// Devuelve cuántos emojis hay y los primeros, para elegir después el favorito.
export function readEmojis(text) {
  const list = [];
  let count = 0;
  EMOJI.lastIndex = 0;
  for (let found = EMOJI.exec(text); found; found = EMOJI.exec(text)) {
    if (count++ < MAX_EMOJIS_PER_MESSAGE) list.push(found[0]);
  }
  return { count, list };
}

export function readExtras({ who, text, blocks = [], voice = false, web = false }) {
  const mine = who === 0;
  // emojiList no es una cifra: quien llama la aparta antes de guardar el resto.
  const extras = { words: countMatches(WORD, text), thinking: 0, searches: 0, pages: 0, dashes: 0, right: 0, thanks: Number(mine && THANKS.test(text)), emojis: 0, voice: Number(mine && voice), web: Number(!mine && web), emojiList: null };
  if (mine) return extras;
  const emojis = readEmojis(text);
  extras.emojis = emojis.count;
  extras.emojiList = emojis.count ? emojis.list : null;
  extras.dashes = countPieces(text, '—');
  extras.right = Number(RIGHT.test(text) && !NOT_RIGHT.test(text));
  for (const block of blocks) {
    if (block.type === 'thinking') {
      const seconds = (parseDate(block.stop_timestamp) - parseDate(block.start_timestamp)) / 1000;
      if (seconds > 0 && seconds < 3600) extras.thinking += seconds; // más de una hora sería una marca de tiempo rota
    } else if (block.type === 'tool_use') {
      const tool = typeof block.name === 'string' ? block.name.toLowerCase() : '';
      if (SEARCH_TOOLS.includes(tool)) extras.searches++;
      if (PAGE_TOOLS.includes(tool)) extras.pages++;
    }
  }
  return extras;
}
