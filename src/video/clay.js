// Escenas de la edición Claude. `w` es el mundo 3D (Background3D): aquí solo se decide qué se mueve y cómo.
import { topicMask, TOPICS } from '../data/topics.js';
import { compareTime, compareWords } from './props.js';
import { BPM } from './plan.js';

const BEAT = 60 / BPM;
const TAU = Math.PI * 2;
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-6.5 * t) * Math.cos(11 * t));
const mix = (a, b, t) => a + (b - a) * t;
const CREAM = '#f6ecd9';

// El objeto de cada tema sale de su nombre, así que también vale para los temas escritos por la IA o a mano.
export function propOf(name) {
  const mask = topicMask(name);
  const index = TOPICS.findIndex((topic, i) => topic.name === name || mask & (1 << i));
  return TOPICS[index]?.id ?? 'other';
}

function ship(w, t, laps) {
  const slow = laps > 1 ? 1 : 1.75; // si solo se hunde una vez, con calma
  const lap = 2.7;
  const p = Math.min(laps * lap - 0.01, Math.max(0, t - 0.35) / slow);
  const s = p % lap;
  const sink = smooth((s - 1.25) / 1.1);
  const swell = (x) => Math.sin(t * 2.2 + x) * 0.08;
  const rise = spring(t * 0.9);
  for (const [x, z, y, dir] of [[0, -0.5, -4.35, 1], [0, 0.9, -4.95, -1], [0, 1.7, -5.55, 1]]) {
    for (let i = -3; i <= 3; i++) w.prop('wave', [x + i * 2.16 + dir * Math.sin(t * 0.8) * 0.35, y - (1 - rise) * 4 + swell(i + z), z], [0, 0, 0], 1.5);
  }
  w.prop('iceberg', [2.35, -3.6 - (1 - rise) * 5 + swell(2), 0], [0, Math.sin(t) * 0.1, 0], 1.15);
  const x = mix(-5.4, 0.35, 1 - (1 - clamp(s / 1.25)) ** 2) - sink * 0.3;
  const bump = Math.exp(-6 * Math.max(0, s - 1.25)) * (s > 1.25 ? 0.12 : 0);
  w.prop('ship', [x - bump, -3.35 + swell(x) - sink ** 2 * 3.6, 0.35], [0, 0.12, sink * 0.95 + swell(x) * 0.5], 1.5);
}

function steam(w, t, y) {
  for (let i = 0; i < 6; i++) {
    const p = (t * 0.55 + i / 6) % 1;
    const s = 0.2 * Math.sin(p * Math.PI) * smooth((t - 0.8) / 0.5);
    w.put('ball', [Math.sin(i * 2.4 + p * 4) * 0.5 + (i % 3 - 1) * 0.5, y + p * 1.3, 0.2], [0, 0, 0], [s, s, s], CREAM);
  }
}

// Cada comparación se mueve como lo que es.
const MOVES = {
  ship: (w, t, laps) => ship(w, t, laps),
  train(w, t) {
    for (let i = 0; i < 14; i++) w.put('brick', [((i * 0.75 - t * 4) % 10.5 + 10.5) % 10.5 - 5.2, -5.5, 0], [0, 0, 0], [0.22, 0.2, 1.3], '#6b4a34');
    w.put('brick', [0, -5.32, 0.35], [0, 0, 0], [11, 0.1, 0.14], '#8b8378');
    const x = mix(-8, 0.4, 1 - (1 - clamp(t / 1.4)) ** 3);
    w.prop('train', [x, -4.15 + Math.sin(t * 16) * 0.025, 0.3], [0, -0.1, 0], 2);
    for (const i of [1, 2]) w.put('brick', [x - 1.1 - i * 2.45, -4.18, 0.2], [0, 0, 0], [2.3, 1.45, 0.8], '#fbf7ee');
  },
  football(w, t) {
    const p = (t / (BEAT * 2)) % 1;
    const y = -5.05 + 4 * p * (1 - p) * 1.9;
    w.prop('football', [Math.sin(t * 0.9) * 1.6, y, 0.4], [0, 0, -t * 2.2], 1.15 * spring(t));
  },
  shoe(w, t) {
    for (const i of [0, 1]) {
      const p = (t / (BEAT * 2) + i / 2) % 1;
      const lift = Math.max(0, Math.sin(p * TAU));
      w.prop('shoe', [Math.cos(p * TAU) * 1.25, -4.7 + lift * 1.2, i ? -0.2 : 0.7], [0, 0, lift * 0.5 - 0.15], 1.35 * spring(t - i * 0.1));
    }
    for (let i = 0; i < 9; i++) w.put('brick', [((i * 1.2 - t * 5) % 10.8 + 10.8) % 10.8 - 5.4, -5.85, 0], [0, 0, 0], [0.6, 0.1, 0.4], CREAM);
  },
  travel(w, t) {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 1.75 - t * (1.6 + (i % 3) * 0.5)) % 12 + 12) % 12 - 6;
      for (const [dx, s] of [[-0.45, 0.34], [0, 0.48], [0.5, 0.36]]) w.put('ball', [x + dx, -2.9 - ((i * 37) % 30) * 0.1, -0.7], [0, 0, 0], [s, s * 0.8, s * 0.7], '#fbf7ee');
    }
    w.prop('travel', [mix(-6, 0, 1 - (1 - clamp(t / 1.3)) ** 3), -4.1 + Math.sin(t * 1.7) * 0.3, 0.5], [0.15, 0, -0.75 + Math.sin(t * 1.7 + 1) * 0.12], 1.75);
  },
  pot(w, t) {
    w.prop('pot', [0, -4.35 + Math.abs(Math.sin(t * 9)) * 0.05, 0.3], [0, Math.sin(t * 0.8) * 0.25, Math.sin(t * 18) * 0.012], 1.75 * spring(t));
    steam(w, t, -3);
  },
  cake(w, t) {
    w.prop('cake', [0, -4.4, 0.3], [0, Math.sin(t * 0.9) * 0.35, 0], (1.1 + 0.65 * smooth((t - 0.4) / 2)) * spring(t));
    steam(w, t, -3.1);
  },
  ring(w, t) {
    w.prop('ring', [0, -4.15 + Math.sin(t * 1.6) * 0.18, 0.4], [0.1, t * 1.7, 0.1], 1.6 * spring(t));
  },
};

export const CLAY_SCENES = {
  // Una pila de libros: tantos como veces has llenado ese libro.
  messages(w, t, look, model) {
    const like = model.claudeWords ? compareWords(model.claudeWords) : null;
    if (!like) return false;
    const n = Math.min(7, Math.ceil(like.times));
    const thick = Math.min(0.92, 2.9 / n);
    let top = -6.05;
    for (let i = 0; i < n; i++) {
      const part = i === n - 1 && n === Math.ceil(like.times) ? Math.max(0.35, like.times - i) : 1; // el último, por donde vayas
      const h = thick * part;
      const fall = clamp((t - 0.35 - i * 0.2) / 0.32);
      if (fall <= 0) continue;
      const y = top + h / 2 + (1 - fall ** 2) * 7;
      const squash = 1 - 0.16 * Math.exp(-9 * Math.max(0, t - 0.67 - i * 0.2)) * (fall === 1 ? 1 : 0);
      const turn = Math.sin(i * 2.3 + 0.6) * 0.17;
      w.group(Math.sin(i * 1.7) * 0.14, y, 0.2, 0.16, turn, 0);
      w.put('brick', [0, 0, 0], [0, 0, 0], [3.9, h * 0.94 * squash, 2.3], look.toys[i % look.toys.length]);
      w.put('brick', [0.1, 0, 0.06], [0, 0, 0], [3.86, h * 0.66 * squash, 2.34], CREAM);
      w.put('brick', [-1.72, 0, 0.08], [0, 0, 0], [0.5, h * 0.96 * squash, 2.36], look.toys[i % look.toys.length]);
      w.group();
      top += h;
    }
    const arrive = 0.55 + n * 0.2;
    if (t > arrive) w.mascot(t, { x: 0.2, y: top + 0.85 + (1 - spring((t - arrive) * 0.9)) * 3, z: 0.7, size: 0.88, color: '#e8a184', gaze: [Math.sin(t) * 0.6, -0.3], hop: 0.5 });
    return true;
  },

  longest(w, t, look, model) {
    const like = model.talkMinutes ? compareTime(model.talkMinutes) : null;
    if (!like) return false;
    MOVES[like.prop](w, t, like.laps);
    return true;
  },

  // Mira hacia arriba mientras giran los engranajes; al final se le enciende la bombilla.
  thinking(w, t, look) {
    const idea = spring((t - 3.4) * 1.1);
    w.mascot(t, { x: -1.35, y: -4.75 - (1 - spring((t - 0.1) * 0.9)) * 4, size: 1.5, color: look.toys[0], gaze: idea > 0.5 ? [0.35, 0.1] : [0.9, 1], hop: idea > 0.5 ? 0.8 : 0.15 });
    for (const [x, y, s, i] of [[0.35, -3.75, 0.13, 0], [0.75, -3.4, 0.2, 1]]) {
      const k = s * spring(t - 0.6 - i * 0.15) * (1 + 0.08 * Math.sin(t * 4 + i));
      w.put('ball', [x, y, 0.4], [0, 0, 0], [k, k, k], CREAM);
    }
    const out = 1 - smooth((t - 3.2) / 0.3);
    for (const [x, y, s, dir, i] of [[2.05, -3.05, 1.02, 1, 0], [2.95, -4.45, 0.76, -1.34, 1], [1.35, -4.65, 0.62, -1.65, 2]]) {
      w.prop('gear', [x, y, 0.2 - i * 0.12], [0, 0, dir * t * 1.5], s * spring(t - 0.8 - i * 0.14) * out);
    }
    if (idea > 0) w.prop('other', [2.05, -3.75 + Math.sin(t * 2.4) * 0.08, 0.5], [0, Math.sin(t * 1.6) * 0.25, 0], 1.45 * idea);
  },

  // La lupa recorre las páginas y agranda la que mira.
  searches(w, t) {
    const [lx, ly] = [Math.sin(t * 1.35 - 1.1) * 2.5, -4.1 + Math.sin(t * 2.7) * 0.75];
    for (let i = 0; i < 8; i++) {
      const [x, y] = [((i % 4) - 1.5) * 1.75, i < 4 ? -3.25 : -5.1];
      const near = Math.exp(-((x - lx) ** 2 + (y - ly) ** 2) * 1.1);
      w.prop('page', [x, y, near * 0.3], [0, Math.sin(t * 1.3 + i) * 0.16, Math.sin(i * 2.1) * 0.08], (0.82 + near * 0.24) * spring(t - 0.2 - i * 0.07));
    }
    w.prop('lens', [lx + 0.35, ly - 0.35, 1.5], [0, 0, Math.sin(t * 1.35) * 0.12], 1.4 * spring(t - 0.5));
  },

  // Asiente al ritmo mientras pasan rayas largas; cada cabezada deja un visto bueno.
  tics(w, t, look, model) {
    const nod = Math.sin((t / (BEAT * 2)) * TAU);
    if (model.dashes) {
      for (let i = 0; i < 11; i++) {
        const dir = i % 2 ? 1 : -1;
        const x = dir * ((((i * 2.9 + t * (1.5 + (i % 4) * 0.45)) % 13) + 13) % 13 - 6.5);
        const s = spring(t - 0.2 - i * 0.05);
        w.put('capsule', [x, -2.5 - (i % 6) * 0.68, -0.35], [0, 0, Math.PI / 2], [0.2 * s, 0.62 * s, 0.2 * s], look.toys[1]);
      }
    }
    w.mascot(t, { y: -4.35 - (1 - spring((t - 0.1) * 0.9)) * 4, z: 0.9, size: 1.6, color: look.toys[0], gaze: [0, nod * 1.3], hop: 0 });
    if (!model.rightCount) return;
    for (let i = 0; i < 6; i++) {
      const born = 0.6 + i * BEAT * 2;
      const a = [2.5, 0.6, 2.05, 0.95, 2.75, 0.3][i];
      w.prop('check', [Math.cos(a) * 2.95, -4.75 + Math.sin(a) * 2.05, 1.1], [0, Math.sin(t * 2 + i) * 0.25, Math.sin(i * 3) * 0.2], 0.56 * spring((t - born) * 1.2));
    }
  },

  // Un objeto por tema: el principal, grande y en el centro.
  topics(w, t, look, model, panel) {
    const names = model.topics.map((topic) => propOf(topic.name));
    panel?.dots?.forEach(({ x, y, r, delay }, i) => {
      const [px, py, unit] = w.place(x, y);
      w.prop(names[i], [px, py, 0.3], [0, Math.sin(t * 1.4 + i) * 0.2, 0], r * unit * 1.35 * spring(t - delay));
    });
    const seats = [[0, -4.15, 1.55, 0.9], [-2.45, -3.35, 0.86, 0.1], [2.45, -3.35, 0.86, 0.1], [-2.35, -5.2, 0.8, 0.5], [2.35, -5.2, 0.8, 0.5]];
    names.forEach((name, i) => {
      const [x, y, s, z] = seats[i];
      const hit = Math.exp(-5 * (((t + i * BEAT) % (BEAT * 2)) / BEAT));
      const enter = spring((t - 0.7 - i * 0.16) * 0.95);
      w.prop(name, [x, y + hit * 0.14 - (1 - enter) * 3, z], [Math.sin(t * 1.1 + i) * 0.1, Math.sin(t * 1.3 + i * 1.7) * 0.32, Math.sin(t * 1.7 + i) * 0.08], s * enter * (1 + hit * 0.04));
    });
  },

  // Todo lo que ha salido en el vídeo, amontonado.
  summary(w, t, look, model) {
    const set = [...new Set([...model.topics.map((topic) => propOf(topic.name)), ...(model.searches ? ['page', 'lens'] : []), ...(model.thinkMinutes ? ['gear', 'other'] : []), ...(model.rightCount ? ['check'] : [])])];
    if (set.length < 3) return false;
    w.pile('summary-clay', t, Array.from({ length: 20 }, (_, i) => ({ r: 0.62 + (i % 4) * 0.06, prop: set[i % set.length], scale: 1.12, spin: 0.35 })));
    w.mascot(t, { y: -3.7 - (1 - spring(t - 1.3)) * 5, z: 2, size: 1.15, color: look.toys[0], gaze: [Math.sin(t) * 0.4, 0.2] });
    return true;
  },
};

// Superficie de arcilla: huellas y bultos calculados en el propio objeto, que cambian 8 veces por segundo como en el stop-motion.
export function clayMaterial(material) {
  const uniforms = { uBoil: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceColor * 7.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vClay;
uniform float uBoil;
float clayHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float clayNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(clayHash(i), clayHash(i + vec3(1,0,0)), f.x), mix(clayHash(i + vec3(0,1,0)), clayHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(clayHash(i + vec3(0,0,1)), clayHash(i + vec3(1,0,1)), f.x), mix(clayHash(i + vec3(0,1,1)), clayHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float clayHeight(vec3 p) {
  float lumps = clayNoise(p * 2.6 + uBoil);
  float grain = clayNoise(p * 11.0 + uBoil * 2.0);
  float print = sin(length(p.xy * vec2(1.0, 1.25) + lumps * 0.5) * 52.0) * smoothstep(0.52, 0.72, clayNoise(p * 1.7 + 4.0));
  return lumps * 0.085 + grain * 0.014 + print * 0.0028;
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  float h = clayHeight(vClay);
  vec2 slope = vec2(dFdx(h), dFdy(h));
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (slope.x * r1 + slope.y * r2));
}`);
  };
  material.customProgramCacheKey = () => 'clay';
  return { material, boil: (t) => { uniforms.uBoil.value = (Math.floor(t * 8) % 4) * 0.35; } };
}
