// ÚNICO sitio que hay que tocar si Anthropic cambia el formato de la exportación.
// Anthropic no documenta esta estructura: sale de análisis publicados por terceros (ver apartado 0).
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

export function pick(object, names) {
  for (const name of names) {
    if (object[name] !== undefined && object[name] !== null) return object[name];
  }
  return undefined;
}

// Devuelve la conversación con nombres propios de la app, o null si no lo parece.
export function mapConversation(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const messages = pick(raw, FIELD_MAP.conversation.messages);
  if (!Array.isArray(messages)) return null;
  const id = pick(raw, FIELD_MAP.conversation.id);
  const title = pick(raw, FIELD_MAP.conversation.title);
  return {
    id: id === undefined ? null : String(id),
    title: typeof title === 'string' ? title.trim() : '',
    messages,
  };
}

export function mapMessage(raw) {
  if (!raw || typeof raw !== 'object') return null;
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

  return {
    id: id === undefined ? null : String(id),
    who: FIELD_MAP.mySenders.includes(sender) ? 0 : FIELD_MAP.claudeSenders.includes(sender) ? 1 : -1,
    time: parseDate(pick(raw, map.date)),
    text,
    empty: !text.trim() && !list.length && !hasExtras,
    onlyToolResults,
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
