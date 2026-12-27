// Convierte los archivos de la exportación en un «dataset» compacto, sin guardar el texto de los mensajes.
import { AppError } from './errors.js';
import { CHATGPT_MAP, FIELD_MAP, mapConversation, mapMessage, pick } from './fieldMap.js';
import { EXTRAS, readExtras } from './extras.js';
import { streamJson } from './jsonStream.js';
import { topicMask } from './topics.js';
import { isZip, listZip, readZipEntry } from './zip.js';

const GB = 1024 ** 3;
export const MAX_FILE_BYTES = 4 * GB; // por archivo cargado: las imágenes adjuntas ocupan, pero no se leen
const MAX_NESTED_BYTES = GB; // ZIP comprimido dentro de otro: hay que extraerlo entero
export const MAX_JSON_BYTES = 4 * GB; // JSON ya descomprimido (también frena las «bombas ZIP»)
// Topes para todo lo que se elige de una vez. Una exportación real queda muy por debajo;
// un archivo hecho para agotar la memoria del navegador, no.
const MAX_TOTAL_BYTES = 8 * GB; // JSON descomprimido entre todos los archivos
const MAX_EMOJIS = 1_000_000; // emojis sueltos que se guardan para elegir el favorito
const MAX_NESTED = 20; // ZIP dentro de otro
// Mensajes y conversaciones de cualquier fecha, y archivos «conversations» entre todos los ZIP. Las pruebas los bajan.
export const LIMITS = { messages: 2_000_000, conversations: 500_000, entries: 2000 };
const MAX_NAME = 512; // un nombre de archivo más largo no es de una exportación
const TOO_MUCH = () => new AppError('Estos archivos traen más datos de los que el navegador puede leer.', 'Carga solo los ZIP de conversaciones de tu exportación, o escribe las cifras a mano.');

// Margen de ±1 día: la zona horaria se aplica después y puede cambiar.
const FROM = Date.UTC(2025, 11, 31);
const TO = Date.UTC(2027, 0, 2);

const baseName = (path) => path.split('/').pop();
// Los nombres de archivo vienen de fuera: se enseñan recortados y sin caracteres invisibles ni de dirección de escritura.
const label = (name, max = 60) => {
  const clean = String(name).replace(/[\p{Cc}\p{Cf}]/gu, '');
  return clean.length > max ? `${clean.slice(0, max - 16)}…${clean.slice(-14)}` : clean;
};
const WRONG_FILE = 'Carga el ZIP que descargaste de ChatGPT o Claude, o los archivos «conversations» que lleva dentro.';

// Claude no envía las conversaciones, sino un índice con un enlace por cada parte. Solo se aceptan enlaces de descarga de claude.ai:
// sin usuario ni contraseña, sin puerto y sin rodeos en la ruta («..», barras codificadas) que puedan llevar a otra página.
const EXPORT_PATH = /^\/export\/[\w.~-]+(\/[\w.~-]+)*\/?$/;
const MAX_LINKS = 50;
function conversationLinks(parts) {
  return (Array.isArray(parts) ? parts : []).slice(0, 1000).flatMap((part) => {
    if (part?.category !== 'conversations' || typeof part.export_url !== 'string') return [];
    try {
      const url = new URL(part.export_url.trim());
      const safe = url.protocol === 'https:' && url.host === 'claude.ai' && !url.username && !url.password
        && EXPORT_PATH.test(url.pathname) && !url.pathname.includes('..');
      const name = typeof part.filename === 'string' ? part.filename.slice(0, 80) : 'conversations.zip';
      return safe ? [{ name, url: `https://claude.ai${url.pathname}${url.search}` }] : [];
    } catch {
      return [];
    }
  }).slice(0, MAX_LINKS);
}

async function* streamFile(file) {
  const reader = file.stream().getReader();
  for (;;) {
    let step;
    try {
      step = await reader.read();
    } catch {
      throw new AppError(`No se ha podido leer «${label(file.name)}».`, 'Comprueba que no lo has movido ni borrado y vuelve a cargarlo.');
    }
    if (step.done) return;
    yield step.value;
  }
}

function createDataset() {
  return {
    assistant: null, // ChatGPT o Claude, según el formato
    times: [],
    who: [], // 0 = yo, 1 = la IA
    conv: [],
    topics: [],
    titles: [],
    extras: Object.fromEntries(EXTRAS.map((key) => [key, []])),
    emojis: [], // por mensaje: [emoji, emoji…] o null
    hidden: { times: [], thinking: [], images: [] }, // pasos internos de ChatGPT: cuánto pensó y qué imágenes creó
    report: {
      files: [], conversations: 0, emptyConversations: 0, messages: 0, duplicates: 0, invalidDates: 0,
      emptyMessages: 0, automatic: 0, unknownSender: 0, withoutId: 0, unrecognized: 0, missingParts: 0,
    },
  };
}

function createCollector(limits) {
  const data = createDataset();
  const conversations = new Map();
  const withRows = new Set(); // conversaciones con algún mensaje dentro de las fechas: solo de esas se guarda el título
  const messageIds = new Set();
  const hiddenIds = new Set();
  const { report } = data;
  let emojiCount = 0;

  function add(raw) {
    const conversation = mapConversation(raw);
    if (!conversation) {
      report.unrecognized++;
      return false;
    }
    data.assistant ??= conversation.assistant;
    if (data.assistant !== conversation.assistant) {
      throw new AppError('Has elegido a la vez archivos de ChatGPT y de Claude.', 'Carga solo los de una de las dos: cada vídeo resume una IA.');
    }
    // La misma conversación puede venir en dos ZIP: se une por identificador.
    let index = conversation.id === null ? undefined : conversations.get(conversation.id);
    if (index === undefined) {
      index = data.titles.push('') - 1;
      if (conversation.id !== null) conversations.set(conversation.id, index);
      if (++report.conversations > limits.conversations) throw TOO_MUCH();
      if (!conversation.messages.length) report.emptyConversations++;
    } else if (withRows.has(index) && !data.titles[index]) data.titles[index] = conversation.title;

    for (const rawMessage of conversation.messages) {
      const message = mapMessage(rawMessage, conversation.assistant);
      if (++report.messages > limits.messages) throw TOO_MUCH();
      if (message?.hidden && message.time >= FROM && message.time < TO && !hiddenIds.has(message.id)) {
        if (message.id !== null) hiddenIds.add(message.id);
        data.hidden.times.push(message.time);
        data.hidden.thinking.push(message.hidden.thinking);
        data.hidden.images.push(message.hidden.images);
      }
      if (message?.automatic) { report.automatic++; continue; }
      if (!message || message.who === -1) { report.unknownSender++; continue; }
      if (message.id !== null && messageIds.has(message.id)) { report.duplicates++; continue; }
      if (message.id !== null) messageIds.add(message.id);
      else report.withoutId++;
      if (message.empty) { report.emptyMessages++; continue; }
      if (!Number.isFinite(message.time)) { report.invalidDates++; continue; }
      if (message.time < FROM || message.time >= TO) continue;
      data.times.push(message.time);
      data.who.push(message.who);
      data.conv.push(index);
      data.topics.push(message.who === 0 ? topicMask(message.text) : 0);
      const { emojiList, ...extras } = readExtras(message);
      for (const key of EXTRAS) data.extras[key].push(extras[key]);
      // Los emojis sueltos solo sirven para saber cuál es el favorito: se guardan hasta un tope.
      const keep = emojiList && emojiCount + emojiList.length <= MAX_EMOJIS;
      if (keep) emojiCount += emojiList.length;
      data.emojis.push(keep ? emojiList : null);
      if (!withRows.has(index)) {
        withRows.add(index);
        data.titles[index] ||= conversation.title;
      }
    }
    return true;
  }
  return { data, add, links: null };
}

// Devuelve el número de conversaciones reconocidas en un JSON.
async function readJson(chunks, collector) {
  let recognized = 0;
  for await (const { item, root } of streamJson(chunks)) {
    if (item !== undefined) {
      if (collector.add(item)) recognized++;
      continue;
    }
    const parts = pick(root, FIELD_MAP.manifestKeys);
    if (parts !== undefined) {
      collector.links = conversationLinks(parts);
      continue;
    }
    const list = pick(root, FIELD_MAP.conversationListKeys);
    for (const one of Array.isArray(list) ? list : [root]) if (collector.add(one)) recognized++;
  }
  return recognized;
}

// Las exportaciones grandes de ChatGPT vienen en partes numeradas: avisa si falta alguna.
function countMissing(names) {
  const numbers = new Set();
  let highest = -1;
  for (const name of names) {
    const found = /conversations-(\d{1,4})\.json$/i.exec(name);
    if (!found) continue;
    numbers.add(Number(found[1]));
    highest = Math.max(highest, Number(found[1]));
  }
  return numbers.size ? highest + (numbers.has(0) || !numbers.has(1) ? 1 : 0) - numbers.size : 0;
}

const isChat = (e) => e.name.length <= MAX_NAME && (FIELD_MAP.conversationFile.test(baseName(e.name)) || CHATGPT_MAP.conversationFile.test(baseName(e.name)));

// Entrega las conversaciones de un ZIP por grupos: las suyas o, si no trae ninguna, las de cada ZIP interior.
// Los ZIP interiores se abren de uno en uno, para no tener más de uno en memoria.
async function* conversationGroups(file, entries) {
  const own = entries.filter(isChat);
  if (own.length) {
    yield { zip: file, list: own, prefix: '', weight: 1 };
    return;
  }
  const inner = entries.filter((e) => e.name.length <= MAX_NAME && CHATGPT_MAP.nestedZip.test(baseName(e.name)));
  if (inner.length > MAX_NESTED) throw new AppError(`«${label(file.name)}» lleva dentro demasiados ZIP.`, 'Descomprímelo en un ordenador y carga los ZIP de conversaciones que contiene.');
  const packed = inner.reduce((n, e) => n + e.packed, 0) || 1;
  const offsets = new Set();
  for (const one of inner) {
    if (offsets.has(one.offset)) continue; // el mismo ZIP interior apuntado dos veces
    offsets.add(one.offset);
    if (one.size > MAX_NESTED_BYTES) throw new AppError(`«${label(one.name)}» es demasiado grande para abrirlo dentro de otro ZIP.`, 'Descomprime el ZIP en un ordenador y carga los ZIP de conversaciones que contiene.');
    const parts = [];
    for await (const chunk of readZipEntry(file, one)) parts.push(chunk);
    const zip = new File(parts, 'interior.zip');
    yield { zip, list: (await listZip(zip)).filter(isChat), prefix: `${label(baseName(one.name))} › `, weight: one.packed / packed };
  }
}

export async function readExport(files, onProgress = () => {}, limits = LIMITS) {
  if (!files.length) throw new AppError('No has elegido ningún archivo.', WRONG_FILE);
  const collector = createCollector(limits);
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  const partNames = [];
  let before = 0;
  let last = 0;
  let allBytes = 0;
  let allEntries = 0;

  async function* track(chunks, span, size) {
    let read = 0;
    for await (const chunk of chunks) {
      read += chunk.length;
      allBytes += chunk.length;
      if (read > MAX_JSON_BYTES) throw new AppError('El JSON supera el límite de 4 GB.', 'Carga las partes de la exportación por separado o usa la edición manual.');
      if (allBytes > MAX_TOTAL_BYTES) throw TOO_MUCH();
      const now = Date.now();
      if (now - last > 80) {
        last = now;
        onProgress({ fraction: Math.min(1, (before + span[0] + (span[1] * read) / (size || 1)) / total), conversations: collector.data.report.conversations });
      }
      yield chunk;
    }
  }

  for (const file of files) {
    const shown = label(file.name);
    if (file.size === 0) throw new AppError(`«${shown}» está vacío.`, 'Vuelve a descargar la exportación.');
    if (file.size > MAX_FILE_BYTES) throw new AppError(`«${shown}» supera el límite de 4 GB.`, 'Descomprímelo y carga solo los archivos «conversations», o usa la edición manual.');

    if (await isZip(file)) {
      const entries = await listZip(file);
      let chosen = 0;
      let at = 0;
      for await (const { zip, list, prefix, weight } of conversationGroups(file, entries)) {
        const packed = list.reduce((n, e) => n + e.packed, 0) || 1;
        const offsets = new Set();
        let done = 0;
        for (const entry of list) {
          chosen++;
          // Un ZIP manipulado puede apuntar muchas veces al mismo archivo: se lee una sola vez.
          if (offsets.has(entry.offset)) continue;
          offsets.add(entry.offset);
          if (++allEntries > limits.entries) throw TOO_MUCH();
          if (entry.size > MAX_JSON_BYTES) throw new AppError('El JSON del ZIP supera el límite de 4 GB.', 'Usa la edición manual para escribir tus cifras.');
          const share = (n) => (file.size * weight * n) / packed;
          const found = await readJson(track(readZipEntry(zip, entry), [file.size * at + share(done), share(entry.packed)], entry.size), collector);
          collector.data.report.files.push({ name: `${shown} › ${prefix}${label(entry.name)}`, conversations: found });
          partNames.push(baseName(entry.name));
          done += entry.packed;
        }
        at += weight;
      }
      if (!chosen) {
        const manifest = entries.find((e) => e.name.length <= MAX_NAME && /^manifest.*\.json$/i.test(baseName(e.name)));
        if (!manifest) {
          const names = entries.slice(0, 6).map((e) => label(baseName(e.name), 32)).join(', ') || 'ningún archivo';
          throw new AppError(`«${shown}» no contiene conversations.json. Contiene: ${names}.`, 'La exportación puede venir en varios ZIP. Busca el de conversaciones y carga solo ese (o todos los de conversaciones a la vez).');
        }
        await readJson(track(readZipEntry(file, manifest), [0, file.size], manifest.size), collector);
      }
    } else {
      if (/\.zip$/i.test(file.name)) throw new AppError(`«${shown}» no es un ZIP válido: está dañado o incompleto.`, 'Vuelve a descargarlo desde el enlace que recibiste.');
      const found = await readJson(track(streamFile(file), [0, file.size], file.size), collector);
      collector.data.report.files.push({ name: shown, conversations: found });
      partNames.push(file.name);
    }
    before += file.size;
  }

  const { data } = collector;
  data.report.missingParts = countMissing(partNames);
  if (data.report.conversations === 0 && collector.links) {
    if (!collector.links.length) throw new AppError('Este índice no trae ningún enlace a tus conversaciones.', 'Vuelve a pedir la exportación en Claude y carga el archivo nuevo.');
    throw new AppError('Vas bien: falta descargar tus conversaciones.', 'Claude te ha dado un índice. Con tu sesión iniciada en este navegador, descarga el ZIP y elígelo aquí después. El enlace caduca a las 24 horas y puede servir una sola vez.', collector.links);
  }
  if (data.report.conversations === 0 && data.report.unrecognized > 0) {
    throw new AppError('El JSON se lee bien, pero no reconozco conversaciones dentro: puede ser otro archivo o un formato nuevo.', `${WRONG_FILE} Si ya es ese, los nombres de los campos se ajustan en src/data/fieldMap.js.`);
  }
  onProgress({ fraction: 1, conversations: data.report.conversations });
  return data;
}
