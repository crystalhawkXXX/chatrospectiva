// ÚNICO sitio que hay que tocar si OpenAI o Anthropic cambian el formato de la exportación.
// Ninguna documenta esta estructura: sale de análisis publicados por terceros.
// En cada lista se usa el primer nombre que exista en el objeto.
export const FIELD_MAP = {
  conversationFile: /^conversations[^/]*\.json$/i, // conversations.json, conversations-000.json…
  conversationListKeys: ['conversations'], // por si la lista viene dentro de un objeto
  manifestKeys: ['data_files'], // manifest.json: solo enlaces, sin conversaciones
  conversation: {
    id: ['uuid', 'id'],
    title: ['name', 'title'],
    messages: ['chat_messages', 'messages'],
  },
  message: {
    id: ['uuid', 'id'],
    sender: ['sender', 'role'],
    date: ['created_at', 'timestamp'],
    text: ['text'],
    blocks: ['content'],
    extras: ['attachments', 'files'],
  },
  mySenders: ['human', 'user'],
  claudeSenders: ['assistant', 'claude'],
  textBlockTypes: ['text'],
  toolResultTypes: ['tool_result'], // resultados automáticos: no los escribe la persona
};

// ChatGPT guarda cada conversación como un árbol de nodos en `mapping`.
export const CHATGPT_MAP = {
  conversationFile: /^conversations(-\d+)?\.json$/i,
  nestedZip: /conversations[^/]*\.zip$/i, // algunas exportaciones traen un ZIP dentro de otro
  nodes: 'mapping',
  id: ['conversation_id', 'id'],
  senders: { user: 0, assistant: 1 }, // system y tool son internos
  visibleTypes: ['text', 'multimodal_text'], // el resto es código, razonamiento o contexto
  // Datos curiosos. Los nombres salen del código de github.com/pionxzh/chatgpt-exporter.
  recapType: 'reasoning_recap', // «Ha pensado durante 12 s», con la duración en metadata
  thinkingSeconds: 'finished_duration_sec',
  imageType: 'image_asset_pointer',
  imageOrigins: ['dalle', 'generation'], // solo la llevan las imágenes creadas por la IA
  voiceType: 'audio_transcription',
  webReferences: ['grouped_webpages', 'webpage', 'webpage_extended'],
  visibleChannel: 'final', // si el mensaje trae canal, los demás son pasos intermedios
};

export function pick(object, names) {
  for (const name of names) {
    if (object[name] !== undefined && object[name] !== null) return object[name];
  }
  return undefined;
}

// Devuelve la conversación con nombres propios de la app, o null si no lo parece.
export function mapConversation(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const nodes = raw[CHATGPT_MAP.nodes];
  if (nodes && typeof nodes === 'object') {
    const id = pick(raw, CHATGPT_MAP.id);
    return {
      assistant: 'ChatGPT',
      id: id === undefined ? null : String(id),
      title: typeof raw.title === 'string' ? raw.title.trim() : '',
      // Se cuentan todas las ramas: editar un mensaje o pedir otra respuesta crea una versión nueva, igual que en Claude.
      messages: Object.values(nodes).map((node) => node?.message).filter(Boolean),
    };
  }
  const messages = pick(raw, FIELD_MAP.conversation.messages);
  if (!Array.isArray(messages)) return null;
  const id = pick(raw, FIELD_MAP.conversation.id);
  const title = pick(raw, FIELD_MAP.conversation.title);
  return {
    assistant: 'Claude',
    id: id === undefined ? null : String(id),
    title: typeof title === 'string' ? title.trim() : '',
    messages,
  };
}

// Mensajes internos que sí cuentan algo: cuánto pensó y qué imágenes creó.
function readHidden(role, type, parts, metadata) {
  const seconds = type === CHATGPT_MAP.recapType ? Number(metadata?.[CHATGPT_MAP.thinkingSeconds]) : 0;
  const thinking = seconds > 0 && seconds < 3600 ? seconds : 0;
  const created = (p) => p?.content_type === CHATGPT_MAP.imageType && CHATGPT_MAP.imageOrigins.some((key) => p.metadata?.[key]);
  const images = role === 'tool' || role === 'assistant' ? parts.filter(created).length : 0;
  return thinking || images ? { thinking, images } : null;
}

function usedWeb(metadata) {
  const list = (value) => (Array.isArray(value) ? value : []);
  return list(metadata?.content_references).some((r) => CHATGPT_MAP.webReferences.includes(r?.type))
    || list(metadata?.citations).some((c) => c?.metadata?.type === 'webpage')
    || list(metadata?.search_result_groups).length > 0;
}

function mapChatGptMessage(raw) {
  if (typeof raw !== 'object') return null;
  const role = raw.author?.role;
  const type = raw.content?.content_type;
  const parts = Array.isArray(raw.content?.parts) ? raw.content.parts : [];
  // Las partes pueden ser texto, transcripciones de voz (con `text`) o imágenes y audio (sin él).
  const text = parts.map((p) => (typeof p === 'string' ? p : typeof p?.text === 'string' ? p.text : '')).filter(Boolean).join('\n');
  const hasMedia = parts.some((p) => p && typeof p === 'object') || Boolean(raw.metadata?.attachments?.length);
  return {
    id: typeof raw.id === 'string' ? raw.id : null,
    who: CHATGPT_MAP.senders[role] ?? -1,
    time: parseDate(raw.create_time),
    text,
    voice: parts.some((p) => p?.content_type === CHATGPT_MAP.voiceType),
    web: usedWeb(raw.metadata),
    hidden: readHidden(role, type, parts, raw.metadata),
    empty: !text.trim() && !hasMedia,
    automatic: ['system', 'tool'].includes(role)
      || raw.metadata?.is_visually_hidden_from_conversation === true
      || (type !== undefined && !CHATGPT_MAP.visibleTypes.includes(type))
      || (role === 'assistant' && typeof raw.recipient === 'string' && raw.recipient !== 'all')
      || (role === 'assistant' && typeof raw.channel === 'string' && raw.channel !== CHATGPT_MAP.visibleChannel),
  };
}

export function mapMessage(raw, assistant = 'Claude') {
  if (!raw || typeof raw !== 'object') return null;
  if (assistant === 'ChatGPT') return mapChatGptMessage(raw);
  const map = FIELD_MAP.message;
  const sender = String(pick(raw, map.sender) ?? '').toLowerCase();
  const id = pick(raw, map.id);
  const blocks = pick(raw, map.blocks);
  const list = Array.isArray(blocks) ? blocks.filter((b) => b && typeof b === 'object') : [];
  const plain = pick(raw, map.text);

  // `content` es la fuente fiable; `text` puede venir vacío o con un aviso de relleno.
  let text = list
    .filter((b) => FIELD_MAP.textBlockTypes.includes(b.type) && typeof b.text === 'string')
    .map((b) => b.text)
    .join('\n');
  if (!text && typeof blocks === 'string') text = blocks;
  if (!text && !list.length && typeof plain === 'string') text = plain;

  const hasExtras = map.extras.some((key) => Array.isArray(raw[key]) && raw[key].length > 0);
  const onlyToolResults =
    list.length > 0 && !hasExtras && list.every((b) => FIELD_MAP.toolResultTypes.includes(b.type));

  const who = FIELD_MAP.mySenders.includes(sender) ? 0 : FIELD_MAP.claudeSenders.includes(sender) ? 1 : -1;
  return {
    id: id === undefined ? null : String(id),
    who,
    time: parseDate(pick(raw, map.date)),
    text,
    blocks: list,
    empty: !text.trim() && !list.length && !hasExtras,
    automatic: who === 0 && onlyToolResults,
  };
}

// Milisegundos UTC o NaN. Sin zona horaria explícita se interpreta como UTC (supuesto).
export function parseDate(value) {
  if (typeof value === 'number' && value > 0) return value < 1e11 ? value * 1000 : value;
  if (typeof value !== 'string') return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ]\d{2}:\d{2}/.exec(value);
  if (!m) return NaN;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return NaN;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return Date.parse(value.replace(' ', 'T') + (hasZone ? '' : 'Z'));
}
