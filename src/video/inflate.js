// Convierte cualquier silueta (una letra, un bocadillo) en un globo 3D.
// La altura sale de resolver la ecuación de una membrana hinchada, así que las curvas son las de un globo real.
import { BufferAttribute, BufferGeometry } from 'three';

// `draw(ctx)` pinta la silueta en un lienzo de W × H. Devuelve la malla centrada, en píxeles de ese lienzo.
function blur(data, W, H) {
  const pass = (from, step) => {
    const to = new Float32Array(from.length);
    for (let i = W; i < from.length - W; i++) to[i] = (from[i - step] + 2 * from[i] + from[i + step]) / 4;
    return to;
  };
  return pass(pass(data, 1), W);
}

export function inflate(draw, W, H, { steps = 140, puff = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  draw(ctx);
  const pixels = ctx.getImageData(0, 0, W, H).data;
  let mask = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) mask[y * W + x] = pixels[(y * W + x) * 4 + 3] / 255;

  // Un borde suavizado permite situar el contorno entre dos píxeles, sin escalones.
  for (let k = 0; k < 3; k++) mask = blur(mask, W, H);

  const inside = [];
  for (let i = 0; i < mask.length; i++) if (mask[i] > 0.5) inside.push(i);
  let u = new Float32Array(W * H);
  for (let k = 0; k < steps; k++) {
    for (const i of inside) u[i] += 1.88 * ((u[i - 1] + u[i + 1] + u[i - W] + u[i + W] + 1) / 4 - u[i]);
  }

  for (let k = 0; k < 2; k++) u = blur(u, W, H);
  for (let i = 0; i < u.length; i++) u[i] *= Math.min(1, Math.max(0, (mask[i] - 0.5) * 2.5));

  const position = [];
  const normal = [];
  const index = [];
  const slope = (i) => [(u[i + 1] ?? 0) - (u[i - 1] ?? 0), (u[i - W] ?? 0) - (u[i + W] ?? 0)];
  const vertex = (x, y, height, [gx, gy]) => {
    const z = Math.sqrt(Math.max(0, 2 * height));
    const n = [-gx * puff, -gy * puff, 2 * z + 1e-4];
    const length = Math.hypot(...n);
    position.push(x - W / 2, H / 2 - y, z * puff);
    normal.push(n[0] / length, n[1] / length, n[2] / length);
    return position.length / 3 - 1;
  };
  const corners = new Map();
  const edges = new Map();
  const corner = (i) => {
    if (!corners.has(i)) corners.set(i, vertex(i % W, Math.floor(i / W), u[i], slope(i)));
    return corners.get(i);
  };
  const edge = (a, b) => {
    const key = Math.min(a, b) * W * H + Math.max(a, b);
    if (!edges.has(key)) {
      const p = (0.5 - mask[a]) / (mask[b] - mask[a]);
      const [ga, gb] = [slope(a), slope(b)];
      const mix = (m, n) => m + (n - m) * p;
      edges.set(key, vertex(mix(a % W, b % W), mix(Math.floor(a / W), Math.floor(b / W)), 0, [mix(ga[0], gb[0]), mix(ga[1], gb[1])]));
    }
    return edges.get(key);
  };
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const i = y * W + x;
      const cell = [i, i + W, i + W + 1, i + 1];
      const polygon = [];
      cell.forEach((a, k) => {
        const b = cell[(k + 1) % 4];
        if (mask[a] > 0.5) polygon.push(corner(a));
        if (mask[a] > 0.5 !== mask[b] > 0.5) polygon.push(edge(a, b));
      });
      for (let k = 2; k < polygon.length; k++) index.push(polygon[0], polygon[k - 1], polygon[k]);
    }
  }

  // La cara de atrás es la misma, reflejada.
  const count = position.length / 3;
  const faces = index.length;
  for (let v = 0; v < count; v++) {
    position.push(position[v * 3], position[v * 3 + 1], -position[v * 3 + 2]);
    normal.push(normal[v * 3], normal[v * 3 + 1], -normal[v * 3 + 2]);
  }
  for (let f = 0; f < faces; f += 3) index.push(index[f] + count, index[f + 2] + count, index[f + 1] + count);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setIndex(index);
  return geometry;
}
