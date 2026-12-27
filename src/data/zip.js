// Lector mínimo de ZIP: usa el índice del archivo y la descompresión nativa del navegador.
import { AppError } from './errors.js';

const REDOWNLOAD = 'Vuelve a descargarlo desde el enlace que recibiste. El enlace caduca a las 24 horas; si ya no funciona, pide otra exportación.';
const corrupt = (detail) => new AppError(`El ZIP está dañado o incompleto (${detail}).`, REDOWNLOAD);
// El índice se lee entero: una exportación real no se acerca a estos topes.
const MAX_INDEX_ENTRIES = 200_000;
const MAX_INDEX_BYTES = 64 * 1024 * 1024;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

async function view(file, start, end) {
  return new DataView(await file.slice(start, end).arrayBuffer());
}

export async function isZip(file) {
  const v = await view(file, 0, 4);
  return v.byteLength === 4 && [0x04034b50, 0x06054b50].includes(v.getUint32(0, true));
}

export async function listZip(file) {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await view(file, tailStart, file.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw corrupt('no se encuentra su índice');

  let count = tail.getUint16(end + 10, true);
  let size = tail.getUint32(end + 12, true);
  let offset = tail.getUint32(end + 16, true);
  if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) {
    // ZIP64: archivos de más de 4 GB o con muchísimas entradas.
    if (end < 20 || tail.getUint32(end - 20, true) !== 0x07064b50) throw corrupt('índice ZIP64 ausente');
    const at = Number(tail.getBigUint64(end - 12, true));
    const z = await view(file, at, at + 56);
    if (z.byteLength < 56 || z.getUint32(0, true) !== 0x06064b50) throw corrupt('índice ZIP64 ilegible');
    count = Number(z.getBigUint64(32, true));
    size = Number(z.getBigUint64(40, true));
    offset = Number(z.getBigUint64(48, true));
  }
  if (offset + size > file.size) throw corrupt('faltan datos');
  if (count > MAX_INDEX_ENTRIES || size > MAX_INDEX_BYTES) {
    throw new AppError('El ZIP lleva demasiados archivos para leerlo en el navegador.', 'Descomprímelo en un ordenador y carga solo los archivos «conversations».');
  }

  const dir = await view(file, offset, offset + size);
  const entries = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > dir.byteLength || dir.getUint32(p, true) !== 0x02014b50) throw corrupt('índice ilegible');
    const nameLength = dir.getUint16(p + 28, true);
    const extraLength = dir.getUint16(p + 30, true);
    const next = p + 46 + nameLength + extraLength + dir.getUint16(p + 32, true);
    if (next > dir.byteLength) throw corrupt('índice cortado');
    const entry = {
      name: new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nameLength)),
      encrypted: (dir.getUint16(p + 8, true) & 1) === 1,
      method: dir.getUint16(p + 10, true),
      crc: dir.getUint32(p + 16, true),
      packed: dir.getUint32(p + 20, true),
      size: dir.getUint32(p + 24, true),
      offset: dir.getUint32(p + 42, true),
    };
    let x = p + 46 + nameLength;
    const extraEnd = x + extraLength;
    while (x + 4 <= extraEnd) {
      const length = dir.getUint16(x + 2, true);
      if (dir.getUint16(x, true) === 1) {
        let q = x + 4;
        for (const key of ['size', 'packed', 'offset']) {
          if (entry[key] === 0xffffffff && q + 8 <= extraEnd) {
            entry[key] = Number(dir.getBigUint64(q, true));
            q += 8;
          }
        }
      }
      x += 4 + length;
    }
    if (!entry.name.endsWith('/')) entries.push(entry);
    p = next;
  }
  return entries;
}

// Entrega la entrada descomprimida por trozos y comprueba tamaño y CRC al final.
export async function* readZipEntry(file, entry) {
  if (entry.encrypted) throw new AppError('El ZIP está protegido con contraseña.', 'Descomprímelo en tu ordenador y carga los archivos «conversations».');
  if (entry.method !== 0 && entry.method !== 8) throw new AppError('El ZIP usa una compresión que el navegador no sabe leer.', 'Descomprímelo en tu ordenador y carga los archivos «conversations».');
  const header = await view(file, entry.offset, entry.offset + 30);
  if (header.byteLength < 30 || header.getUint32(0, true) !== 0x04034b50) throw corrupt('entrada ilegible');
  const start = entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  let stream = file.slice(start, start + entry.packed).stream();
  if (entry.method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));

  const reader = stream.getReader();
  let total = 0;
  let crc = 0xffffffff;
  try {
    for (;;) {
      let step;
      try {
        step = await reader.read();
      } catch {
        throw corrupt('no se puede descomprimir');
      }
      if (step.done) break;
      total += step.value.length;
      if (total > entry.size) throw corrupt('tamaño inesperado');
      for (let i = 0; i < step.value.length; i++) crc = CRC_TABLE[(crc ^ step.value[i]) & 255] ^ (crc >>> 8);
      yield step.value;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  if (total !== entry.size || (crc ^ 0xffffffff) >>> 0 !== entry.crc) throw corrupt('no supera la comprobación de integridad');
}
