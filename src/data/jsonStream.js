// Lee una lista JSON enorme elemento a elemento, sin cargarla entera en memoria.
// (Un navegador no puede guardar textos de más de ~500 MB, y hay exportaciones de ese tamaño.)
import { AppError } from './errors.js';

// Al interpretar un JSON, la memoria puede multiplicarse por diez: el tope deja mucho margen a una conversación real
// (las más largas rondan los 10 MB) y frena un archivo hecho para agotar la memoria.
export const MAX_ITEM_BYTES = 128 * 1024 * 1024;
const MAX_OBJECT_BYTES = 128 * 1024 * 1024;

export const malformed = (detail) =>
  new AppError(`El JSON está mal formado o incompleto (${detail}).`, 'No lo edites a mano. Vuelve a descomprimir el ZIP original o descarga otra vez la exportación.');

const isSpace = (c) => c === 32 || c === 10 || c === 13 || c === 9;

function parse(parts, where) {
  const text = new TextDecoder().decode(parts.length === 1 ? parts[0] : concat(parts));
  try {
    return JSON.parse(text);
  } catch {
    throw malformed(where); // El mensaje nativo puede incluir texto privado: no se muestra.
  }
}

function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// Emite { item } por cada elemento de la lista raíz, o { root } si la raíz es un objeto.
export async function* streamJson(chunks) {
  let mode = 'start';
  let seen = 0;
  let count = 0;
  let depth = 0;
  let inString = false;
  let escaped = false;
  let needComma = false;
  let parts = [];
  let size = 0;

  for await (let chunk of chunks) {
    if (seen === 0 && chunk[0] === 0xef && chunk[1] === 0xbb && chunk[2] === 0xbf) chunk = chunk.subarray(3);
    seen += chunk.length;
    let i = 0;
    let from = 0;

    if (mode === 'start') {
      while (i < chunk.length && isSpace(chunk[i])) i++;
      if (i === chunk.length) continue;
      if (chunk[i] === 91) mode = 'list';
      else if (chunk[i] === 123) mode = 'object';
      else throw malformed('no empieza como un JSON de exportación');
      if (mode === 'list') i++;
    }
    if (mode === 'object') {
      size += chunk.length;
      if (size > MAX_OBJECT_BYTES) throw new AppError('El JSON tiene una estructura distinta y es demasiado grande para leerlo entero.', 'Carga el ZIP original o el archivo conversations.json sin modificar.');
      parts.push(chunk.slice());
      continue;
    }

    for (; i < chunk.length; i++) {
      const c = chunk[i];
      if (depth > 0) {
        if (inString) {
          if (escaped) escaped = false;
          else if (c === 92) escaped = true;
          else if (c === 34) inString = false;
        } else if (c === 34) inString = true;
        else if (c === 123 || c === 91) depth++;
        else if (c === 125 || c === 93) {
          depth--;
          if (depth === 0) {
            parts.push(chunk.subarray(from, i + 1));
            count++;
            const item = parse(parts, `elemento ${count}`);
            parts = [];
            size = 0;
            needComma = true;
            yield { item };
          }
        }
      } else if (isSpace(c)) continue;
      else if (mode === 'end') throw malformed('hay texto sobrante al final');
      else if (c === 93) mode = 'end';
      else if (c === 44) {
        if (!needComma) throw malformed('hay una coma de más');
        needComma = false;
      } else {
        if (needComma) throw malformed(`falta una coma tras el elemento ${count}`);
        if (c !== 123 && c !== 91) throw new AppError('El JSON es una lista, pero no de conversaciones.', 'Carga el archivo conversations.json de la exportación.');
        depth = 1;
        from = i;
      }
    }
    if (depth > 0) {
      parts.push(chunk.slice(from));
      size += chunk.length - from;
      if (size > MAX_ITEM_BYTES) throw new AppError('Una conversación supera los 128 MB y no se puede procesar.', 'Prueba con otra parte de la exportación o usa la edición manual.');
    }
  }

  if (mode === 'object') yield { root: parse(parts, 'revisa que el archivo esté completo') };
  else if (mode === 'start') throw malformed('el archivo está vacío');
  else if (mode !== 'end') throw malformed('el archivo termina antes de tiempo');
}
