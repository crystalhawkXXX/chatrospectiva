// Convierte los archivos de la exportación en un «dataset» compacto, sin guardar el texto de los mensajes.
import { AppError } from './errors.js';
import { CHATGPT_MAP, FIELD_MAP, mapConversation, mapMessage, pick } from './fieldMap.js';
import { EXTRAS, readEmojis, readExtras } from './extras.js';
import { streamJson } from './jsonStream.js';
import { topicMask } from './topics.js';
import { isZip, listZip, readZipEntry } from './zip.js';

const GB = 1024 ** 3;
export const MAX_FILE_BYTES = 4 * GB; // por archivo cargado: las imágenes adjuntas ocupan, pero no se leen
const MAX_NESTED_BYTES = GB; // ZIP comprimido dentro de otro: hay que extraerlo entero
export const MAX_JSON_BYTES = 4 * GB; // JSON ya descomprimido (también frena las «bombas ZIP»)

// Margen de ±1 día: la zona horaria se aplica después y puede cambiar.
const FROM = Date.UTC(2025, 11, 31);
const TO = Date.UTC(2027, 0, 2);

const baseName = (path) => path.split('/').pop();
const WRONG_FILE = 'Carga el ZIP que descargaste de ChatGPT o Claude, o los archivos «conversations» que lleva dentro.';

// Claude no envía las conversaciones, sino un índice con un enlace por cada parte. Solo se aceptan enlaces de descarga de claude.ai.
function conversationLinks(parts) {
  return (Array.isArray(parts) ? parts : []).flatMap((part) => {
    if (part?.category !== 'conversations') return [];
    try {
      const url = new URL(part.export_url);
      const safe = url.protocol === 'https:' && url.host === 'claude.ai' && url.pathname.startsWith('/export/') && !url.username;
      return safe ? [{ name: String(part.filename ?? 'conversations.zip').slice(0, 80), url: url.href }] : [];
    } catch {
      return [];
    }
  });
}

async function* streamFile(file) {
  const reader = file.stream().getReader();
  for (;;) {
    let step;
    try {
      step = await reader.read();
    } catch {
      throw new AppError(`No se ha podido leer «${file.name}».`, 'Comprueba que no lo has movido ni borrado y vuelve a cargarlo.');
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

function createCollector() {
  const data = createDataset();
  const conversations = new Map();
  const messageIds = new Set();
  const hiddenIds = new Set();
  const { report } = data;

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
      index = data.titles.push(conversation.title) - 1;
      if (conversation.id !== null) conversations.set(conversation.id, index);
      report.conversations++;
      if (!conversation.messages.length) report.emptyConversations++;
    } else if (!data.titles[index]) data.titles[index] = conversation.title;

    for (const rawMessage of conversation.messages) {
      const message = mapMessage(rawMessage, conversation.assistant);
      report.messages++;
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
      const extras = readExtras(message);
      for (const key of EXTRAS) data.extras[key].push(extras[key]);
      data.emojis.push(extras.emojis ? readEmojis(message.text) : null);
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
function countMissing(files) {
  const numbers = new Set(files.map(({ name }) => /conversations-(\d+)\.json$/i.exec(name)?.[1]).filter(Boolean).map(Number));
  return numbers.size ? Math.max(...numbers) + (numbers.has(0) || !numbers.has(1) ? 1 : 0) - numbers.size : 0;
}

// Busca las conversaciones de un ZIP, también si están en otro ZIP interior.
async function findConversations(file) {
  const entries = await listZip(file);
  const isChat = (e) => FIELD_MAP.conversationFile.test(baseName(e.name)) || CHATGPT_MAP.conversationFile.test(baseName(e.name));
  const chosen = entries.filter(isChat).map((entry) => ({ zip: file, entry, path: entry.name }));
  if (!chosen.length) {
    for (const inner of entries.filter((e) => CHATGPT_MAP.nestedZip.test(baseName(e.name)))) {
      if (inner.size > MAX_NESTED_BYTES) throw new AppError(`«${inner.name}» es demasiado grande para abrirlo dentro de otro ZIP.`, 'Descomprime el ZIP en un ordenador y carga los ZIP de conversaciones que contiene.');
      const parts = [];
      for await (const chunk of readZipEntry(file, inner)) parts.push(chunk);
      const zip = new File(parts, baseName(inner.name));
      chosen.push(...(await listZip(zip)).filter(isChat).map((entry) => ({ zip, entry, path: `${inner.name} › ${entry.name}` })));
    }
  }
  return { entries, chosen };
}

export async function readExport(files, onProgress = () => {}) {
  if (!files.length) throw new AppError('No has elegido ningún archivo.', WRONG_FILE);
  const collector = createCollector();
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  let before = 0;
  let last = 0;

  async function* track(chunks, span, size) {
    let read = 0;
    for await (const chunk of chunks) {
      read += chunk.length;
      if (read > MAX_JSON_BYTES) throw new AppError('El JSON supera el límite de 4 GB.', 'Carga las partes de la exportación por separado o usa la edición manual.');
      const now = Date.now();
      if (now - last > 80) {
        last = now;
        onProgress({ fraction: Math.min(1, (before + span[0] + (span[1] * read) / (size || 1)) / total), conversations: collector.data.report.conversations });
      }
      yield chunk;
    }
  }

  for (const file of files) {
    if (file.size === 0) throw new AppError(`«${file.name}» está vacío.`, 'Vuelve a descargar la exportación.');
    if (file.size > MAX_FILE_BYTES) throw new AppError(`«${file.name}» supera el límite de 4 GB.`, 'Descomprímelo y carga solo los archivos «conversations», o usa la edición manual.');

    if (await isZip(file)) {
      const { entries, chosen } = await findConversations(file);
      if (!chosen.length) {
        const names = entries.slice(0, 6).map((e) => baseName(e.name)).join(', ') || 'ningún archivo';
        const manifest = entries.find((e) => /^manifest.*\.json$/i.test(baseName(e.name)));
        if (manifest) {
          await readJson(readZipEntry(file, manifest), collector);
          before += file.size;
          continue;
        }
        throw new AppError(`«${file.name}» no contiene conversations.json. Contiene: ${names}.`, 'La exportación puede venir en varios ZIP. Busca el de conversaciones y carga solo ese (o todos los de conversaciones a la vez).');
      }
      const packed = chosen.reduce((n, { entry }) => n + entry.packed, 0) || 1;
      let done = 0;
      for (const { zip, entry, path } of chosen) {
        if (entry.size > MAX_JSON_BYTES) throw new AppError('El JSON del ZIP supera el límite de 4 GB.', 'Usa la edición manual para escribir tus cifras.');
        const share = (n) => (file.size * n) / packed;
        const found = await readJson(track(readZipEntry(zip, entry), [share(done), share(entry.packed)], entry.size), collector);
        collector.data.report.files.push({ name: `${file.name} › ${path}`, conversations: found });
        done += entry.packed;
      }
    } else {
      if (/\.zip$/i.test(file.name)) throw new AppError(`«${file.name}» no es un ZIP válido: está dañado o incompleto.`, 'Vuelve a descargarlo desde el enlace que recibiste.');
      const found = await readJson(track(streamFile(file), [0, file.size], file.size), collector);
      collector.data.report.files.push({ name: file.name, conversations: found });
    }
    before += file.size;
  }

  const { data } = collector;
  data.report.missingParts = countMissing(data.report.files);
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
