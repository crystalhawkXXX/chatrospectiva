// Montón de globos que entran, chocan y saltan con la música. Se simula una vez con semilla fija y se guarda:
// después cada fotograma es una consulta, y la vista previa y el vídeo salen idénticos.
import { seededRandom } from '../data/demo.js';
import { BPM } from './plan.js';

const RATE = 30; // fotogramas guardados por segundo
const SUB = 4;
const BAR = 240 / BPM;
const WALL = 4.05;
const GRAVITY = 26;

// `sizes`: radio de cada globo. Devuelve `at(i, t)` → { x, y, z, spin }.
export function simulate(sizes, seconds, { floor = -6.2, seed = 11 } = {}) {
  const random = seededRandom(seed);
  const n = sizes.length;
  const dt = 1 / RATE / SUB;
  const bodies = sizes.map((r, i) => {
    const side = i % 2 ? 1 : -1;
    return {
      r, side, born: 0.12 + (i / n) * 1.5, inside: false,
      x: side * (WALL + 1.6 + random()), y: -3.2 + random() * 1.1, z: 0.5 + (random() - 0.5) * 1.2,
      vx: -side * (5 + random() * 6), vy: 2 + random() * 3, vz: 0, spin: (random() - 0.5) * 2, w: (random() - 0.5) * 6,
    };
  });
  const frames = Math.ceil(seconds * RATE) + 2;
  const track = new Float32Array(frames * n * 4);

  for (let f = 0; f < frames; f++) {
    for (let s = 0; s < SUB; s++) {
      const t = (f + s / SUB) / RATE;
      const bar = Math.round(t / BAR);
      const jump = bar >= 2 && Math.abs(t - bar * BAR) < dt / 2;
      for (const b of bodies) {
        if (t < b.born) continue;
        if (jump) {
          b.vy += 5.5 + random() * 3;
          b.vx += (random() - 0.5) * 3;
          b.w += (random() - 0.5) * 5;
        }
        b.vy -= GRAVITY * dt;
        const drag = 1 - 0.5 * dt;
        b.vx *= drag; b.vy *= drag; b.vz *= drag; b.w *= 1 - 1.6 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += b.w * dt;
      }
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < n; i++) {
          const a = bodies[i];
          if (t < a.born) continue;
          for (let j = i + 1; j < n; j++) {
            const b = bodies[j];
            if (t < b.born) continue;
            const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
            const reach = a.r + b.r;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= reach * reach || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const [nx, ny, nz] = [dx / d, dy / d, dz / d];
            const [ma, mb] = [b.r ** 2 / (a.r ** 2 + b.r ** 2), a.r ** 2 / (a.r ** 2 + b.r ** 2)];
            const push = (reach - d) * 0.6;
            a.x -= nx * push * ma; a.y -= ny * push * ma; a.z -= nz * push * ma;
            b.x += nx * push * mb; b.y += ny * push * mb; b.z += nz * push * mb;
            const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
            if (speed >= 0) continue;
            const hit = -1.25 * speed;
            a.vx -= nx * hit * ma; a.vy -= ny * hit * ma; a.vz -= nz * hit * ma;
            b.vx += nx * hit * mb; b.vy += ny * hit * mb; b.vz += nz * hit * mb;
          }
        }
        for (const b of bodies) {
          if (t < b.born) continue;
          if (Math.abs(b.x) < WALL - b.r) b.inside = true;
          if (b.inside && Math.abs(b.x) > WALL - b.r) {
            b.x = Math.sign(b.x) * (WALL - b.r);
            if (b.vx * b.x > 0) b.vx *= -0.4;
          }
          if (b.y < floor + b.r) {
            b.y = floor + b.r;
            if (b.vy < 0) b.vy *= Math.abs(b.vy) > 1.2 ? -0.42 : 0;
            b.vx *= 0.985;
            b.w += (-b.vx / b.r - b.w) * 0.06;
          }
          if (Math.abs(b.z - 0.5) > 0.7) { b.z = 0.5 + 0.7 * Math.sign(b.z - 0.5); b.vz *= -0.3; }
        }
      }
    }
    bodies.forEach((b, i) => track.set([b.x, b.y, b.z, b.spin], (f * n + i) * 4));
  }

  return (i, t) => {
    const at = Math.min(frames - 1.001, Math.max(0, t * RATE));
    const f = Math.floor(at);
    const p = at - f;
    const value = (k) => track[(f * n + i) * 4 + k] * (1 - p) + track[((f + 1) * n + i) * 4 + k] * p;
    return { x: value(0), y: value(1), z: value(2), spin: value(3) };
  };
}
