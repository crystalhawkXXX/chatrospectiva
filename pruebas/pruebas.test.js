import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { createDemoDataset } from '../src/data/demo.js';
import { buildModel } from '../src/data/edits.js';
import { buildAnswerModel, emptyAnswer, extractPrompt, parseAnswer, PROMPT } from '../src/data/prompt.js';
import { LIMITS, readExport } from '../src/data/reader.js';
import { computeStats, MONTHS, WEEKDAYS } from '../src/data/stats.js';
import { canShare, savesToPhotos } from '../src/ui/save.js';
import { topicMask } from '../src/data/topics.js';
import { CLAUDE_SCENES, contrast, SCENES } from '../src/video/palette.js';
import { planScenes } from '../src/video/plan.js';
import { compareTime, compareWords, PROPS } from '../src/video/props.js';
import { sceneItems } from '../src/video/scenes.js';
import { SITE, SITE_LABEL } from '../src/site.js';

const read = (name) => readFileSync(new URL(name, import.meta.url));
const fixture = read('./conversations-prueba.json');
const expected = JSON.parse(read('./resultados-esperados.json'));
const file = (data, name = 'conversations.json') => new File([data], name);
const load = (data, name) => readExport([file(data, name)]);
const model = (stats, edits = {}, hidden = []) => buildModel({ stats, edits, hidden: new Set(hidden), isDemo: false });

function zip(entries) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const raw = Buffer.from(content);
    const packed = deflateRawSync(raw);
    const label = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(label.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc32(raw), 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(label.length, 28);
    central.writeUInt32LE(offset, 42);
    parts.push(local, label, packed);
    directory.push(central, label);
    offset += 30 + label.length + packed.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, index, end]);
}

for (const zone of ['Europe/Madrid', 'UTC']) {
  test(`las cifras del archivo de prueba coinciden (${zone})`, async () => {
    const stats = computeStats(await load(fixture), zone);
    const { model: m } = model(stats);
    const want = expected[zone];
    for (const key of ['conversations', 'myMessages', 'claudeMessages', 'activeDays', 'longestStreak', 'favHour', 'longestCount', 'longestTitle']) assert.equal(stats[key], want[key], key);
    assert.equal(MONTHS[stats.favMonth], want.favMonth);
    assert.equal(WEEKDAYS[stats.favWeekday], want.favWeekday);
    assert.deepEqual(m.topics, want.topics);
    assert.equal(m.profile.name, want.profile);
    assert.equal(m.dataUntil, want.dataUntil);
  });
}

test('los avisos del archivo de prueba coinciden', async () => {
  const { report } = await load(fixture);
  for (const [key, value] of Object.entries(expected.avisos)) assert.equal(report[key], value, key);
});

test('un ZIP, varios ZIP repetidos y el JSON suelto dan lo mismo', async () => {
  const data = zip([['users.json', '[]'], ['datos/conversations.json', fixture]]);
  const one = computeStats(await load(data, 'a.zip'), 'UTC');
  const two = computeStats(await readExport([file(data, 'a.zip'), file(data, 'b.zip')]), 'UTC');
  assert.deepEqual(one, computeStats(await load(fixture), 'UTC'));
  assert.deepEqual(two, one);
});

test('el lector por trozos funciona con cualquier corte, incluso dentro de una tilde', async () => {
  const { streamJson } = await import('../src/data/jsonStream.js');
  const items = [];
  async function* bytes() { for (const b of fixture) yield Uint8Array.of(b); }
  for await (const { item } of streamJson(bytes())) items.push(item);
  assert.deepEqual(items, JSON.parse(fixture));
});

test('los archivos incorrectos dan un mensaje claro con una salida', async () => {
  const good = zip([['conversations.json', fixture]]);
  const damaged = Buffer.from(good);
  damaged[60] ^= 0xff;
  const cases = [
    [fixture.subarray(0, 900), 'c.json', /termina antes de tiempo/],
    ['[{"uuid": tal cual}]', 'c.json', /mal formado/],
    ['[{} {}]', 'c.json', /falta una coma/],
    ['hola', 'c.json', /mal formado/],
    ['', 'c.json', /vacío/],
    ['   ', 'c.json', /vacío/],
    ['[{"email_address":"x"}]', 'users.json', /no reconozco conversaciones/],
    ['{"data_files":[]}', 'manifest.json', /ningún enlace a tus conversaciones/],
    [good.subarray(0, 300), 'a.zip', /dañado/],
    [damaged, 'a.zip', /dañado|mal formado/],
    ['no soy un zip', 'a.zip', /no es un ZIP válido/],
    [zip([['users.json', '[]']]), 'a.zip', /no contiene conversations\.json/],
  ];
  for (const [data, name, pattern] of cases) {
    await assert.rejects(load(data, name), (e) => {
      assert.equal(e.name, 'AppError', String(e));
      assert.match(e.message, pattern);
      assert.ok(e.hint.length > 10);
      return true;
    });
  }
});

test('el índice de Claude ofrece solo los enlaces de conversaciones de claude.ai', async () => {
  const part = (category, export_url) => ({ category, export_url, filename: `${category}-000.zip` });
  const good = 'https://claude.ai/export/ejemplo/download/abc';
  const index = JSON.stringify({ data_files: [
    part('projects', 'https://claude.ai/export/ejemplo/download/otro'), part('conversations', good),
    part('conversations', 'https://claude.ai.malo.example/export/x'), part('conversations', 'javascript:alert(1)'),
    part('conversations', 'http://claude.ai/export/x'), part('conversations', 'https://claude.ai/logout'), null,
    // Direcciones que parecen de claude.ai y no lo son, o que intentan salir de la carpeta de descargas.
    ...['https://claude.ai@malo.example/export/x', 'https://:clave@claude.ai/export/x', 'https://claude.ai:8443/export/x', 'https://claude.ai./export/x',
      'https://claude.ai\\@malo.example/export/x', 'https://claude.ai/export/../logout', 'https://claude.ai/export/..%2f..%2flogout', 'https://claude.ai/export/a%5cb',
      'data:text/html,hola', '//malo.example/export/x', '/export/x', ''].map((url) => part('conversations', url)),
    { category: 'conversations', export_url: { toString: 'x' } }, { category: 'conversations', export_url: 7 }, 7, 'texto',
  ] });
  for (const [data, name] of [[index, 'manifest-1.json'], [zip([['manifest.json', index]]), 'a.zip']]) {
    await assert.rejects(load(data, name), (e) => {
      assert.deepEqual(e.links, [{ name: 'conversations-000.zip', url: good }]);
      return true;
    });
  }
  // Si se eligen a la vez el índice y las conversaciones, se leen las conversaciones.
  const data = await readExport([file(index, 'manifest.json'), file(fixture)]);
  assert.ok(data.report.conversations > 0);
});

test('sin mensajes de 2026 no hay cifras ni escenas', async () => {
  const old = '[{"uuid":"x","chat_messages":[{"uuid":"1","sender":"human","created_at":"2024-01-01T00:00:00Z","text":"hola"}]}]';
  for (const data of ['[]', old]) {
    const stats = computeStats(await load(data), 'UTC');
    assert.equal(stats, null);
    assert.equal(planScenes(model(stats).model).scenes.length, 0);
  }
});

test('los temas ignoran mayúsculas, tildes, plurales y código', () => {
  assert.equal(topicMask('FUNCIÓN'), topicMask('funciones'));
  assert.notEqual(topicMask('Recetas'), 0);
  assert.equal(topicMask('de la que y the ```python bug``` `react`'), 0);
});

test('las ediciones mandan, se validan y lo oculto no llega al modelo', async () => {
  const stats = computeStats(await load(fixture), 'Europe/Madrid');
  assert.equal(model(stats, { myMessages: '50' }).model.myMessages, 50);
  for (const edits of [{ myMessages: '-3' }, { myMessages: '2.5' }, { longestStreak: '6' }, { activeDays: '7' }, { activeDays: '400' }, { conversations: '99' }, { longestCount: '12' }]) {
    const result = model(stats, edits);
    assert.equal(Object.keys(result.errors).length, 1, JSON.stringify(edits));
    assert.deepEqual(result.model, model(stats).model);
  }
  const hidden = model(stats, {}, ['longestTitle', 'topic:code']).model;
  assert.ok(!JSON.stringify(hidden).includes('Python'));
  assert.ok(!JSON.stringify(hidden).includes('Programación'));
  assert.equal(model(null, { myMessages: '10', activeDays: '4' }).model.activeDays, 4);
});

test('el vídeo dura menos de 60 s y siempre hay un cambio de escena cada 15 s', () => {
  for (const [assistant, scenes] of [['ChatGPT', 11], ['Claude', 11]]) {
    const { model: m } = buildModel({ stats: computeStats(createDemoDataset(assistant), 'UTC'), edits: {}, hidden: new Set(), isDemo: true, assistant });
    for (let n = 0; n <= 6; n++) {
      // Se van quitando datos: el reparto tiene que cuadrar con cualquier número de escenas.
      const keys = ['dashes', 'searches', 'thinkMinutes', 'month', 'longestStreak', 'activeDays'].slice(0, n);
      const plan = planScenes({ ...m, ...Object.fromEntries(keys.map((key) => [key, null])), ...(n ? { rightCount: null } : {}) });
      if (!n) assert.equal(plan.scenes.length, scenes);
      assert.ok(plan.duration <= 60);
      plan.scenes.forEach((s, i) => assert.equal(s.start + s.duration, plan.scenes[i + 1]?.start ?? plan.duration));
      assert.ok(plan.scenes.every((s) => s.duration >= 3.75));
      for (let cut = 15; cut < plan.duration; cut += 15) assert.ok(plan.scenes.some((s) => s.start === cut), `${assistant} ${n} ${cut}`);
    }
  }
  const small = planScenes(model(null, { myMessages: '3' }).model);
  assert.deepEqual(small.scenes.map((s) => s.kind), ['intro', 'messages', 'profile', 'summary']);
});

test('datos curiosos de Claude: tiempo, pensando, búsquedas, razón y rayas', async () => {
  const at = (clock) => `2026-05-04T${clock}:00Z`;
  const text = (value) => ({ type: 'text', text: value });
  const message = (uuid, sender, clock, ...content) => ({ uuid, sender, created_at: at(clock), text: '', content });
  const chat = [{ uuid: 'c', name: 'x', created_at: at('10:00'), chat_messages: [
    message('1', 'human', '10:00', text('Hola, gracias')),
    message('2', 'assistant', '10:20', { type: 'thinking', thinking: 'mmm', start_timestamp: at('10:10'), stop_timestamp: at('10:15') }, { type: 'tool_use', name: 'web_search', input: {} }, { type: 'tool_use', name: 'web_fetch', input: {} }, text('Tienes toda la razón — perdona')),
    message('3', 'human', '12:00', text('Sigue')), // más de media hora después: pausa
    message('4', 'assistant', '12:29', { type: 'thinking', thinking: 'mmm', start_timestamp: at('12:20'), stop_timestamp: at('12:10') }, text('No tienes razón')),
  ] }];
  const dataset = await load(JSON.stringify(chat));
  assert.ok(!JSON.stringify(dataset).includes('perdona')); // no se guarda el texto
  const stats = computeStats(dataset, 'UTC');
  const want = { talkMinutes: 49, talkCount: 4, talkDays: 1, thinkMinutes: 5, searches: 1, pages: 1, rightCount: 1, dashes: 1, thanks: 1, claudeWords: 8 };
  for (const [key, value] of Object.entries(want)) assert.equal(stats[key], value, key);

  const claude = (hidden, edits = {}) => buildModel({ stats, edits, hidden: new Set(hidden), isDemo: false, assistant: 'Claude' }).model;
  assert.ok(planScenes(claude([])).scenes.some((s) => s.kind === 'thinking'));
  const none = claude(['talkMinutes', 'thinkMinutes', 'searches', 'rightCount', 'dashes']);
  assert.deepEqual([none.talkMinutes, none.talkDetail, none.thinkMinutes, none.searches], [null, null, null, null]);
  assert.ok(planScenes(none).scenes.every((s) => !['thinking', 'searches', 'tics'].includes(s.kind)));
  assert.equal(claude([], { talkMinutes: '90' }).talkDetail, null); // el detalle calculado no acompaña a un dato editado
  const other = buildModel({ stats, edits: {}, hidden: new Set(), isDemo: false, assistant: 'ChatGPT' }).model;
  assert.deepEqual([other.thinkMinutes, other.searches], [5, null]); // «searches» solo existe en Claude
  assert.equal(buildModel({ stats, edits: {}, hidden: new Set(), isDemo: false, assistant: 'Gemini' }).model.thinkMinutes, null);
});

test('las comparaciones no exageran y tienen su figura', () => {
  assert.equal(compareTime(9), null);
  assert.equal(compareTime(194).text, 'ir de Madrid a Barcelona en AVE');
  assert.equal(compareTime(400).text, 'ver Titanic dos veces');
  for (let minutes = 10; minutes < 2000; minutes += 5) assert.ok(PROPS[compareTime(minutes).prop]);
  assert.equal(compareWords(1000), null);
  assert.equal(compareWords(1100000).text, 'casi 3 veces el Quijote');
  assert.equal(compareWords(400000).text, 'más que el Quijote entero');
});

test('contraste: 4,5:1 en el texto y 3:1 en las letras de globo', () => {
  for (const [name, s] of [...Object.entries(SCENES), ...Object.entries(CLAUDE_SCENES)]) {
    const behind = name === 'highlight' ? s.toys[0] : s.wall; // aquí el texto va sobre el bocadillo
    assert.ok(contrast(s.text, behind) >= 4.5, `${name} ${contrast(s.text, behind).toFixed(2)}`);
    if (name === 'topics' || name === 'highlight') continue; // no llevan letras de globo
    for (const color of s.letters) assert.ok(contrast(color, s.wall) >= 3, `${name} ${color} ${contrast(color, s.wall).toFixed(2)}`);
  }
});

test('la respuesta de la IA se entiende aunque venga con adornos, y no arrastra campos extra', () => {
  const json = '{"sin_memoria": false, "temas": ["Recetas", "Inglés", "Excel"], "palabra": "constancia", "palabra_motivo": "Porque sí", "momento": "Un menú", "perfil": "Chef de hojas", "perfil_frase": "Todo cabe", "reto_2027": "Cocinar", "mensajes": 999}';
  const variants = [json, '```json\n' + json + '\n```', `¡Claro! Aquí tienes:\n${json}\n¿Algo más?`, json.replaceAll('"', '\u201d'), json.replace('}', ',}')];
  for (const variant of variants) {
    const m = buildAnswerModel(parseAnswer(variant, 'ChatGPT'), 'ChatGPT');
    assert.deepEqual(m.topics.map((t) => t.name), ['Recetas', 'Inglés', 'Excel']);
    assert.ok(!JSON.stringify(m).includes('999'));
    assert.deepEqual(planScenes(m).scenes.map((s) => s.kind), ['intro', 'topics', 'word', 'highlight', 'profile', 'goal', 'summary']);
  }
});

test('las respuestas que no sirven explican qué hacer', () => {
  for (const [value, pattern] of [['', /Falta pegar/], [PROMPT, /pegado el prompt/], ['Hola, no puedo', /No encuentro/], ['{"sin_memoria": true}', /no puede ver/], ['{"temas": [], "palabra": 5}', /vacío/], ['x'.repeat(30000), /demasiado largo/]]) {
    assert.throws(() => parseAnswer(value, 'ChatGPT'), (e) => e.name === 'AppError' && pattern.test(e.message) && e.hint.length > 10);
  }
});

test('PROMPT.md: prompt completo, con sus datos vacíos y sin instalar nada en la web', () => {
  const prompt = extractPrompt(read('../PROMPT.md').toString('utf8'));
  for (const part of ['PASO 1', 'PASO 2', 'PASO 3', '# FIN DE DATOS', 'print("LISTO:"']) assert.ok(prompt.includes(part), part);
  for (const name of ['PALABRA', 'PALABRA_MOTIVO', 'MOMENTO', 'PERFIL', 'PERFIL_FRASE', 'RETO']) assert.match(prompt, new RegExp(`^${name} = ""$`, 'm'));
  for (const key of ['temas', 'palabra', 'palabra_motivo', 'momento', 'perfil', 'perfil_frase', 'reto_2027']) assert.ok(prompt.includes(key), key);
  assert.throws(() => parseAnswer(prompt, 'ChatGPT'), /pegado el prompt/);
});

test('modo prompt: acepta la lista de textos que da ChatGPT cuando llega al límite', () => {
  const answer = parseAnswer(`No tengo todavía un MP4 terminado.
Los textos ya están preparados:

* Temas: Jardinería, Cocina, Viajes en tren.
* Palabra: Paciencia.
* **Motivo:** Cada planta tardó lo suyo.
* Momento: Escribir la despedida de un cactus.
* Perfil: Rescatador de macetas.
* Frase: Riega tarde: pero riega.
* Reto 2027: Regar antes de preguntar.

El vídeo está planteado en vertical: 1080 × 1920.`, 'ChatGPT');
  assert.deepEqual(answer, {
    topics: ['Jardinería', 'Cocina', 'Viajes en tren'], word: 'Paciencia', wordReason: 'Cada planta tardó lo suyo.', highlight: 'Escribir la despedida de un cactus.',
    profileName: 'Rescatador de macetas', profileTagline: 'Riega tarde: pero riega.', goal: 'Regar antes de preguntar.',
  });
});

test('un archivo manipulado se lee sin romper nada ni colar valores raros', async () => {
  const at = Date.UTC(2026, 2, 10, 10) / 1000;
  const message = (id, role, parts = ['hola']) => `"${id}":{"id":"${id}","__proto__":{"colado":1},"message":{"id":"${id}","author":{"role":"${role}"},"create_time":${at},"content":{"content_type":"text","parts":${JSON.stringify(parts)}}}}`;
  const chat = (id, title, ...messages) => `{"conversation_id":${id},"title":${title},"__proto__":{"colado":1},"constructor":{"prototype":{"colado":1}},"mapping":{"__proto__":{"colado":1}${messages.map((m) => `,${m}`).join('')}}}`;
  const data = await load(`[${[
    chat('"a"', JSON.stringify('T'.repeat(300000)), message('a1', 'user'), message('a2', 'assistant', ['vale 🙂'])),
    chat('{"x":1}', '{"toString":"x"}', message('b1', 'constructor'), message('b2', '__proto__'), message('b3', 'toString'), message('b4', 'user')),
    chat('{"y":2}', '["a"]', message('c1', 'user')),
    chat('"__proto__"', '"__proto__"', message('__proto__', 'user', ['constructor __proto__ hasOwnProperty'])),
    '{"conversation_id":"d","title":"mapa de texto","mapping":"no soy un objeto"}', '[]', '{}',
  ].join(',')}]`);
  assert.equal({}.colado, undefined, 'no se ha tocado Object.prototype');
  assert.deepEqual([...new Set(data.who)].sort(), [0, 1], 'solo hay remitentes conocidos');
  assert.equal(data.report.unknownSender, 3);
  assert.equal(data.report.conversations, 4, 'dos conversaciones con identificador raro no se mezclan');
  assert.ok(data.titles.every((t) => typeof t === 'string' && t.length <= 200));
  assert.doesNotThrow(() => structuredClone(data), 'el resultado se puede pasar del hilo de lectura a la página');
  const stats = computeStats(data, 'Europe/Madrid');
  assert.equal(stats.myMessages, 4);
  assert.ok(stats.longestTitle.length <= 200);
});

test('un ZIP trucado no repite cifras, no agota la memoria y no enseña nombres engañosos', async () => {
  const at = '2026-03-10T10:00:00Z';
  const chats = (text) => JSON.stringify([{ uuid: 'c', name: 'Charla', chat_messages: [
    { uuid: 'm1', sender: 'human', created_at: at, content: [{ type: 'text', text: 'hola' }] },
    { uuid: 'm2', sender: 'assistant', created_at: at, content: [{ type: 'text', text }] },
  ] }]);

  // El índice del ZIP apunta dos veces al mismo archivo, con mensajes sin identificador: se cuenta una vez.
  const noIds = JSON.stringify([{ uuid: 'c', name: 'Charla', chat_messages: [{ sender: 'human', created_at: at, content: [{ type: 'text', text: 'hola' }] }] }]);
  const one = zip([['conversations-000.json', noIds]]);
  const end = one.length - 22;
  const start = one.readUInt32LE(end + 16);
  const record = Buffer.from(one.subarray(start, end));
  record.write('1', 46 + 'conversations-00'.length); // el duplicado se llama conversations-001.json
  const twice = Buffer.concat([one.subarray(0, end), record, one.subarray(end)]);
  twice.writeUInt16LE(2, twice.length - 22 + 8);
  twice.writeUInt16LE(2, twice.length - 22 + 10);
  twice.writeUInt32LE(record.length * 2, twice.length - 22 + 12);
  const data = await load(twice, 'a.zip');
  assert.equal(computeStats(data, 'UTC').myMessages, 1);
  assert.equal(data.report.files.length, 1);

  // Un mensaje hecho solo de emojis: la cifra es exacta, pero no se guardan todos.
  const many = await load(chats('🚀'.repeat(1990) + '🙂'.repeat(10)));
  assert.equal(many.extras.emojis[1], 2000);
  assert.equal(many.emojis[1].length, 500);
  assert.deepEqual([computeStats(many, 'UTC').emojis, computeStats(many, 'UTC').emojiTop], [2000, '🚀']);

  // Solo se guarda el título de las conversaciones con mensajes de 2026.
  const old = JSON.stringify([{ uuid: 'v', name: 'Del año pasado', chat_messages: [{ uuid: 'v1', sender: 'human', created_at: '2025-05-01T10:00:00Z', content: [{ type: 'text', text: 'hola' }] }] }, ...JSON.parse(chats('vale'))]);
  assert.deepEqual((await load(old)).titles, ['', 'Charla']);

  // Demasiados ZIP dentro de otro, nombres kilométricos o con caracteres invisibles, y números de parte imposibles.
  const inner = zip([['conversations.json', chats('vale')]]);
  await assert.rejects(load(zip(Array.from({ length: 21 }, (_, i) => [`conversations-${i}.zip`, inner])), 'a.zip'), /demasiados ZIP/);
  await assert.rejects(load(zip([[`${'Tu sesión ha caducado. Entra en otra-web.example '.repeat(40)}.txt`, 'x'], ['a\u202Eb\u0000c.txt', 'x']]), 'a.zip'), (e) => {
    assert.ok(e.message.length < 400, 'el mensaje no reproduce nombres enteros');
    assert.match(e.message, /abc\.txt/);
    return true;
  });
  assert.equal((await load(zip([['conversations-999999999.json', chats('vale')]]), 'a.zip')).report.missingParts, 0);
  assert.equal((await load(zip([[`${'x'.repeat(600)}/conversations.json`, chats('vale')], ['conversations.json', chats('vale')]]), 'a.zip')).report.files.length, 1);

  // Topes de mensajes, conversaciones y archivos: al pasarse se avisa, no se sigue leyendo.
  const two = JSON.stringify([...JSON.parse(chats('vale')), { uuid: 'd', name: 'Otra', chat_messages: [] }]);
  const limited = (data, name, limits) => readExport([file(data, name)], () => {}, { ...LIMITS, ...limits });
  assert.equal((await limited(two, 'c.json', { messages: 2, conversations: 2 })).report.messages, 2);
  await assert.rejects(limited(two, 'c.json', { messages: 1 }), /más datos de los que el navegador puede leer/);
  await assert.rejects(limited(two, 'c.json', { conversations: 1 }), /más datos/);
  const parts = zip([['conversations-000.json', chats('uno')], ['conversations-001.json', chats('dos')]]);
  assert.equal((await limited(parts, 'a.zip', { entries: 2 })).report.files.length, 2);
  await assert.rejects(limited(parts, 'a.zip', { entries: 1 }), /más datos/);
  // Un índice de ZIP que dice traer un millón de archivos no se llega a leer.
  const small = zip([['conversations.json', chats('vale')]]);
  const tail = small.length - 22;
  const index64 = Buffer.alloc(56);
  index64.writeUInt32LE(0x06064b50, 0);
  index64.writeBigUInt64LE(1_000_000n, 32);
  index64.writeBigUInt64LE(BigInt(small.readUInt32LE(tail + 12)), 40);
  index64.writeBigUInt64LE(BigInt(small.readUInt32LE(tail + 16)), 48);
  const locator = Buffer.alloc(20);
  locator.writeUInt32LE(0x07064b50, 0);
  locator.writeBigUInt64LE(BigInt(tail), 8);
  const last = Buffer.from(small.subarray(tail));
  last.writeUInt16LE(0xffff, 10);
  await assert.rejects(load(Buffer.concat([small.subarray(0, tail), index64, locator, last]), 'a.zip'), /demasiados archivos/);

  // Remitente o herramienta que no son texto: se ignoran sin detener la lectura.
  const odd = await load(JSON.stringify([{ uuid: 'c', name: 'Charla', chat_messages: [
    { uuid: 'o1', sender: { toString: 1 }, created_at: at, content: [{ type: 'text', text: 'hola' }] },
    { uuid: 'o2', sender: 'assistant', created_at: at, content: [{ type: 'text', text: 'vale' }, { type: 'tool_use', name: { toString: 1 } }] },
  ] }]));
  assert.deepEqual([odd.report.unknownSender, odd.who], [1, [1]]);
  const node = (id, role, content, metadata = {}) => [id, { id, message: { id, author: { role }, create_time: Date.parse(at) / 1000, content, metadata } }];
  const oddGpt = await load(JSON.stringify([{ conversation_id: 'g', title: 'Charla', mapping: Object.fromEntries([
    node('a', { toString: 'x' }, { content_type: 'text', parts: ['hola'] }),
    node('b', 'user', { content_type: 'text', parts: ['hola'] }),
    node('c', 'assistant', { content_type: 'reasoning_recap', content: 'Pensó' }, { finished_duration_sec: { valueOf: 1 } }),
  ]) }]));
  assert.deepEqual([oddGpt.report.unknownSender, oddGpt.who, oddGpt.hidden.thinking], [1, [0], []]); // sin duración válida no hay «pensando»
});

test('lo oculto no decide el perfil ni asoma en su motivo', () => {
  const stats = computeStats(createDemoDataset(), 'Europe/Madrid');
  const shown = model(stats).model;
  assert.equal(shown.profile.name, 'Maratón imparable');
  assert.match(shown.profile.reason, /días seguidos/);
  // Con la racha oculta, ni el mote ni el motivo pueden salir de ella.
  const noStreak = model(stats, {}, ['longestStreak']).model.profile;
  assert.notEqual(noStreak.name, 'Maratón imparable');
  assert.ok(!noStreak.reason.includes(String(stats.longestStreak)));
  // Con todo lo que alimenta a un perfil oculto, queda el general, sin motivo.
  const none = model(stats, {}, ['longestStreak', 'longestCount', 'favHour', 'favWeekday', 'topics']).model.profile;
  assert.deepEqual([none.name, none.reason], ['Mente curiosa', '']);
  // La fecha del último mensaje también se puede ocultar.
  assert.ok(shown.dataUntil);
  assert.equal(model(stats, {}, ['dataUntil']).model.dataUntil, null);
});

test('en iPhone y iPad el MP4 se guarda en Fotos desde el menú de compartir; en el resto se descarga', () => {
  const mp4 = new File(['x'], 'chatrospectiva-2026.mp4', { type: 'video/mp4' });
  const webm = new File(['x'], 'chatrospectiva-2026.webm', { type: 'video/webm;codecs=vp9,opus' });
  const device = (userAgent, maxTouchPoints, shares = true) => ({ userAgent, maxTouchPoints, ...(shares && { canShare: ({ files }) => files.length === 1 }) });
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
  const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
  assert.equal(savesToPhotos(mp4, device(iphone, 5)), true);
  assert.equal(savesToPhotos(mp4, device(mac, 5)), true, 'un iPad se presenta como un Mac con pantalla táctil');
  assert.equal(savesToPhotos(mp4, device(mac, 0)), false, 'un Mac de verdad descarga');
  assert.equal(savesToPhotos(mp4, device(android, 5)), false);
  assert.equal(savesToPhotos(webm, device(iphone, 5)), false, 'Fotos no admite WebM');
  assert.equal(savesToPhotos(mp4, device(iphone, 5, false)), false, 'sin menú de compartir solo queda descargar');
  assert.deepEqual([canShare(mp4, device(android, 5)), canShare(mp4, device(android, 5, false))], [true, false]);
});

// Exportación ficticia de ChatGPT con las rarezas conocidas del formato.
let nodeCount = 0;
const node = (role, time, parts, extra = {}) => {
  const id = `n${nodeCount++}`;
  return [id, { id, parent: null, message: { id, author: { role }, create_time: time && Date.parse(time) / 1000, content: { content_type: 'text', parts }, recipient: 'all', ...extra } }];
};
const chat = (id, title, nodes) => ({ conversation_id: id, title, create_time: 1, mapping: Object.fromEntries([['raiz', { id: 'raiz', message: null }], ...nodes]) });
const chatA = chat('a', 'Recetas', [
  node('system', '2026-03-02T10:00:00Z', ['']),
  node('user', null, ['perfil'], { content: { content_type: 'user_editable_context' } }),
  node('user', '2026-03-02T10:00:00.5Z', ['¿Cómo hago pan?']),
  node('assistant', '2026-03-02T10:00:01Z', [''], { content: { content_type: 'thoughts', thoughts: [] } }),
  node('assistant', '2026-03-02T10:00:02Z', ['buscando'], { recipient: 'web' }),
  node('tool', '2026-03-02T10:00:03Z', ['resultado']),
  node('assistant', '2026-03-02T10:00:04Z', ['Voy a mirarlo'], { channel: 'commentary' }),
  node('assistant', '2026-03-02T10:00:05Z', ['Con harina.'], { channel: 'final' }),
  node('user', '2026-03-03T10:00:00Z', [{ content_type: 'image_asset_pointer', asset_pointer: 'x' }], { content: { content_type: 'multimodal_text', parts: [{ content_type: 'image_asset_pointer' }] } }),
  node('assistant', '2026-03-03T10:00:09Z', ['Buena pinta.']),
  node('assistant', '2026-03-03T10:00:12Z', ['oculto'], { metadata: { is_visually_hidden_from_conversation: true } }),
]);
const chatB = chat('b', 'Voz', [
  node('user', '2026-03-04T23:30:00Z', [], { content: { content_type: 'multimodal_text', parts: [{ content_type: 'audio_transcription', text: 'hola' }] } }),
  node('user', '2025-05-04T12:00:00Z', ['del año pasado']),
  node('user', null, ['sin fecha']),
]);

test('ChatGPT: cuenta solo lo visible, en un JSON, en partes y en un ZIP dentro de otro', async () => {
  const both = JSON.stringify([chatA, chatB]);
  const parts = [['conversations-000.json', JSON.stringify([chatA])], ['conversations-001.json', JSON.stringify([chatB])]];
  const inputs = [
    [file(both)],
    [file(zip([['chat.html', '<p>'], ['sectioned_conversations.json', '[]'], ['conversations.json', both], ['file_1.dat', 'x']]), 'gpt.zip')],
    [file(zip(parts), 'gpt.zip')],
    parts.map(([name, data]) => file(data, name)),
    [file(zip([['user.json', '{}'], ['Conversations__abc.zip', zip(parts)]]), 'gpt.zip')],
  ];
  for (const files of inputs) {
    const data = await readExport(files);
    assert.equal(data.assistant, 'ChatGPT');
    assert.equal(data.report.missingParts, 0);
    assert.equal(data.report.automatic, 7);
    assert.equal(data.report.invalidDates, 1);
    const stats = computeStats(data, 'UTC');
    assert.deepEqual([stats.conversations, stats.myMessages, stats.claudeMessages, stats.activeDays, stats.longestStreak, stats.longestCount, stats.longestTitle], [2, 3, 2, 3, 3, 4, 'Recetas']);
    assert.equal(computeStats(data, 'Europe/Madrid').activeDays, 3);
    assert.equal(buildModel({ stats, edits: {}, hidden: new Set(), assistant: data.assistant }).model.assistant, 'ChatGPT');
  }
});

test('ChatGPT: pensando, imágenes, voz, internet y emojis', async () => {
  const picture = (metadata) => ({ content_type: 'image_asset_pointer', metadata });
  const recap = (time, seconds) => node('assistant', time, [], { content: { content_type: 'reasoning_recap', content: 'Thought' }, metadata: { finished_duration_sec: seconds } });
  const media = (role, time, ...parts) => node(role, time, [], { content: { content_type: 'multimodal_text', parts } });
  const nodes = [
    media('user', '2026-05-01T10:00:00Z', picture({ dalle: null }), 'Mejora esta foto'), // subida por mí: no cuenta como creada
    recap('2026-05-01T10:00:05Z', 90),
    media('tool', '2026-05-01T10:01:00Z', picture({ dalle: { gen_id: 'x' } })),
    media('tool', '2026-05-01T10:01:10Z', picture({})), // captura de una herramienta
    media('user', '2026-05-01T10:02:00Z', { content_type: 'audio_transcription', text: 'Gracias' }),
    node('assistant', '2026-05-01T10:03:00Z', ['¡Tienes razón! 🚀 ✅ 🚀 © 1'], { metadata: { content_references: [{ type: 'grouped_webpages', items: [] }] } }),
    node('assistant', '2026-05-01T10:04:00Z', ['Vale ✔️'], { metadata: { content_references: [{ type: 'file' }], search_result_groups: [] } }),
    recap('2025-05-01T10:00:05Z', 600),
    recap('2026-05-01T10:00:06Z', 90000), // duración imposible
  ];
  const data = await load(JSON.stringify([chat('x', 'X', nodes), chat('x', 'X', nodes)])); // repetida: no se duplica
  const stats = computeStats(data, 'UTC');
  const want = { thinkMinutes: 2, images: 1, voice: 1, webAnswers: 1, emojis: 4, emojiTop: '🚀', rightCount: 1, thanks: 1, talkMinutes: 4, myMessages: 2, claudeMessages: 2 };
  for (const [key, value] of Object.entries(want)) assert.equal(stats[key], value, key);
  const { model: m } = buildModel({ stats, edits: {}, hidden: new Set(['emojis']), isDemo: false, assistant: 'ChatGPT' });
  assert.deepEqual([m.emojis, m.emojiTop, m.images], [null, null, 1]);
});

test('ChatGPT: avisa si falta una parte y no mezcla dos IA', async () => {
  assert.equal((await load(JSON.stringify([chatA]), 'conversations-002.json')).report.missingParts, 2);
  await assert.rejects(readExport([file(JSON.stringify([chatA])), file(fixture)]), /ChatGPT y de Claude/);
});

test('la última escena dice dónde hacerse uno solo si la casilla está marcada', () => {
  const { model: m } = buildModel({ stats: computeStats(createDemoDataset('ChatGPT'), 'Europe/Madrid'), edits: {}, hidden: new Set(), isDemo: false, assistant: 'ChatGPT' });
  const lines = (model) => sceneItems('summary', model).filter((item) => item.type === 'text').map((item) => item.text);
  assert.equal(m.credit, false); // el modelo no la trae: la pone la casilla de la página
  assert.ok(lines(m).every((line) => !line.includes(SITE_LABEL)));
  assert.equal(lines({ ...m, credit: true }).at(-1), `Haz el tuyo: ${SITE_LABEL}`);
  assert.equal(buildAnswerModel({ ...emptyAnswer(), word: 'Curiosidad' }, 'Gemini').credit, false);
  // En el vídeo no se puede pulsar: se escribe corta, sin protocolo ni barra final.
  assert.match(SITE, /^https:\/\/[^/]+\/.+\/$/);
  assert.equal(`https://${SITE_LABEL}/`, SITE);
});
