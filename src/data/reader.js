// Convierte los archivos de la exportación en un «dataset» compacto, sin guardar el texto de los mensajes.
import { AppError } from './errors.js';
import { FIELD_MAP, mapConversation, mapMessage, pick } from './fieldMap.js';
import { streamJson } from './jsonStream.js';
import { topicMask } from './topics.js';
import { isZip, listZip, readZipEntry } from './zip.js';

const GB = 1024 ** 3;
export const MAX_FILE_BYTES = 2 * GB; // por archivo cargado
export const MAX_JSON_BYTES = 4 * GB; // JSON ya descomprimido (también frena las «bombas ZIP»)

// Margen de ±1 día: la zona horaria se aplica después y puede cambiar.
const FROM = Date.UTC(2025, 11, 31);
const TO = Date.UTC(2027, 0, 2);

const baseName = (path) => path.split('/').pop();
const WRONG_FILE = 'Carga el ZIP que descargaste desde el correo de Anthropic o el archivo conversations.json que lleva dentro.';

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
    times: [],
    who: [], // 0 = yo, 1 = Claude
    conv: [],
    topics: [],
    titles: [],
    report: {
      files: [], conversations: 0, emptyConversations: 0, messages: 0, duplicates: 0, invalidDates: 0,
      emptyMessages: 0, automatic: 0, unknownSender: 0, withoutId: 0, unrecognized: 0,
    },
  };
}

function createCollector() {
  const data = createDataset();
  const conversations = new Map();
  const messageIds = new Set();
  const { report } = data;

  function add(raw) {
    const conversation = mapConversation(raw);
    if (!conversation) {
      report.unrecognized++;
      return false;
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
      const message = mapMessage(rawMessage);
      report.messages++;
      if (!message || message.who === -1) { report.unknownSender++; continue; }
      if (message.id !== null && messageIds.has(message.id)) { report.duplicates++; continue; }
      if (message.id !== null) messageIds.add(message.id);
      else report.withoutId++;
      if (message.empty) { report.emptyMessages++; continue; }
      if (message.who === 0 && message.onlyToolResults) { report.automatic++; continue; }
      if (!Number.isFinite(message.time)) { report.invalidDates++; continue; }
      if (message.time < FROM || message.time >= TO) continue;
      data.times.push(message.time);
      data.who.push(message.who);
      data.conv.push(index);
      data.topics.push(message.who === 0 ? topicMask(message.text) : 0);
    }
    return true;
  }
  return { data, add };
}

// Devuelve el número de conversaciones reconocidas en un JSON.
async function readJson(chunks, collector) {
  let recognized = 0;
  for await (const { item, root } of streamJson(chunks)) {
    if (item !== undefined) {
      if (collector.add(item)) recognized++;
      continue;
    }
    if (pick(root, FIELD_MAP.manifestKeys) !== undefined) {
      throw new AppError('Este archivo es solo un índice con enlaces (manifest.json), no tus conversaciones.', 'Ábrelo con un editor de texto y, con la sesión de Claude iniciada, abre sus enlaces de uno en uno. Después carga aquí los ZIP de conversaciones.');
    }
    const list = pick(root, FIELD_MAP.conversationListKeys);
    for (const one of Array.isArray(list) ? list : [root]) if (collector.add(one)) recognized++;
  }
  return recognized;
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
    if (file.size > MAX_FILE_BYTES) throw new AppError(`«${file.name}» supera el límite de 2 GB.`, 'Descomprímelo y carga solo el archivo conversations.json, o usa la edición manual.');

    if (await isZip(file)) {
      const entries = await listZip(file);
      const chosen = entries.filter((e) => FIELD_MAP.conversationFile.test(baseName(e.name)));
      if (!chosen.length) {
        const names = entries.slice(0, 6).map((e) => baseName(e.name)).join(', ') || 'ningún archivo';
        const manifest = entries.some((e) => /^manifest\.json$/i.test(baseName(e.name)));
        throw new AppError(`«${file.name}» no contiene conversations.json. Contiene: ${names}.`, manifest ? 'Es un índice: abre los enlaces de manifest.json y carga los ZIP de conversaciones.' : 'La exportación puede venir en varios ZIP. Busca el de conversaciones y carga solo ese (o todos los de conversaciones a la vez).');
      }
      const packed = chosen.reduce((n, e) => n + e.packed, 0) || 1;
      let done = 0;
      for (const entry of chosen) {
        if (entry.size > MAX_JSON_BYTES) throw new AppError('El JSON del ZIP supera el límite de 4 GB.', 'Usa la edición manual para escribir tus cifras.');
        const share = (n) => (file.size * n) / packed;
        const found = await readJson(track(readZipEntry(file, entry), [share(done), share(entry.packed)], entry.size), collector);
        collector.data.report.files.push({ name: `${file.name} › ${entry.name}`, conversations: found });
        done += entry.packed;
      }
    } else {
      if (/\.zip$/i.test(file.name)) throw new AppError(`«${file.name}» no es un ZIP válido: está dañado o incompleto.`, 'Vuelve a descargarlo desde el correo de Anthropic.');
      const found = await readJson(track(streamFile(file), [0, file.size], file.size), collector);
      collector.data.report.files.push({ name: file.name, conversations: found });
    }
    before += file.size;
  }

  const { data } = collector;
  if (data.report.conversations === 0 && data.report.unrecognized > 0) {
    throw new AppError('El JSON se lee bien, pero no reconozco conversaciones dentro: puede ser otro archivo o un formato nuevo.', `${WRONG_FILE} Si ya es ese, los nombres de los campos se ajustan en src/data/fieldMap.js.`);
  }
  onProgress({ fraction: 1, conversations: data.report.conversations });
  return data;
}
