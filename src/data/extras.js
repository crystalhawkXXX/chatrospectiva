// Datos curiosos de cada mensaje: solo números, nunca se guarda el texto.
import { parseDate } from './fieldMap.js';

const SEARCH_TOOLS = ['web_search', 'web_search_fast', 'websearch'];
const PAGE_TOOLS = ['web_fetch', 'webfetch'];
// Solo dibujos en color: ni ©, ni ™, ni cifras.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu;
const RIGHT = /\btienes (?:toda la |mucha |parte de )?raz[oó]n\b|\byou(?:'|’)?re (?:absolutely |totally )?right\b/i;
const NOT_RIGHT = /\b(?:no|si|if|whether) (?:tienes (?:toda la |mucha )?raz[oó]n|you(?:'|’)?re (?:absolutely )?right)\b/i;
const THANKS = /\b(?:gracias|thanks|thank you)\b/i;

export const EXTRAS = ['words', 'thinking', 'searches', 'pages', 'dashes', 'right', 'thanks', 'emojis', 'voice', 'web'];

export const readEmojis = (text) => text.match(EMOJI) ?? [];

export function readExtras({ who, text, blocks = [], voice = false, web = false }) {
  const mine = who === 0;
  const extras = { words: text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0, thinking: 0, searches: 0, pages: 0, dashes: 0, right: 0, thanks: Number(mine && THANKS.test(text)), emojis: 0, voice: Number(mine && voice), web: Number(!mine && web) };
  if (mine) return extras;
  extras.emojis = readEmojis(text).length;
  extras.dashes = text.split('—').length - 1;
  extras.right = Number(RIGHT.test(text) && !NOT_RIGHT.test(text));
  for (const block of blocks) {
    if (block.type === 'thinking') {
      const seconds = (parseDate(block.stop_timestamp) - parseDate(block.start_timestamp)) / 1000;
      if (seconds > 0 && seconds < 3600) extras.thinking += seconds; // más de una hora sería una marca de tiempo rota
    } else if (block.type === 'tool_use') {
      const tool = String(block.name).toLowerCase();
      if (SEARCH_TOOLS.includes(tool)) extras.searches++;
      if (PAGE_TOOLS.includes(tool)) extras.pages++;
    }
  }
  return extras;
}
