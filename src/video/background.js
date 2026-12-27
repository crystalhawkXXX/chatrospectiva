// El mundo de globos. Todo depende solo del tiempo, así que la vista previa y el vídeo salen iguales.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CLAY_SCENES, clayMaterial } from './clay.js';
import { inflate } from './inflate.js';
import { simulate } from './physics.js';
import { INK, LEMON, themeOf, WHITE } from './palette.js';
import { BPM } from './plan.js';
import { PROPS } from './props.js';
import { font, HEIGHT, WIDTH } from './text.js';

const BLACK = '#04010c';
const TAU = Math.PI * 2;
const BEAT = 60 / BPM;
const CAMERA_Z = 20;
const PX = HEIGHT / (2 * CAMERA_Z * Math.tan((35 * Math.PI) / 360)); // píxeles por unidad en el plano del texto
const HERO_Y = -4.05; // centro del tercio inferior, donde nunca hay texto
const EM = 130; // resolución de las letras grandes
const EM_SMALL = 60;

const clamp = (t) => Math.min(1, Math.max(0, t));
const pick = (list, i) => list[i % list.length];
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
// Muelle amortiguado: se pasa un poco y vuelve, como un globo al hincharse.
const spring = (t) => (t <= 0 ? 0 : 1 - Math.exp(-6.5 * t) * Math.cos(11 * t));
// Golpe de cada pulso de la música.
const pulse = (t) => Math.exp(-5 * ((t % BEAT) / BEAT));

const roundBubble = (w, h, r, tail) => (ctx) => {
  ctx.beginPath();
  ctx.roundRect(4, 4, w, h, r);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4 + w * 0.16, h - r * 0.55);
  ctx.quadraticCurveTo(4 + w * 0.17, h + tail * 0.75, 4 + w * 0.07, h + tail);
  ctx.quadraticCurveTo(4 + w * 0.32, h + tail * 0.8, 4 + w * 0.5, h - 4);
  ctx.fill();
};

export class Background3D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.lost = false;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(WIDTH, HEIGHT, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.onLost = (event) => {
      event.preventDefault();
      this.lost = true;
    };
    this.canvas.addEventListener('webglcontextlost', this.onLost);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, WIDTH / HEIGHT, 0.1, 80);
    this.createStudio();
    const { material: clay, boil } = clayMaterial(new THREE.MeshStandardMaterial({ roughness: 0.86, envMapIntensity: 0.62 }));
    this.boil = boil;
    this.materials = { balloon: new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.95 }), clay };
    this.theme = 'balloon';

    this.meshes = new Map();
    this.pools = {
      ball: () => new THREE.SphereGeometry(1, 40, 28),
      brick: () => new RoundedBoxGeometry(1, 1, 1, 3, 0.22),
      capsule: () => new THREE.CapsuleGeometry(0.5, 1, 8, 20),
      smile: () => new THREE.TorusGeometry(1, 0.17, 12, 32, Math.PI * 0.8),
      chat: () => {
        const g = inflate(roundBubble(130, 48, 23, 15), 140, 76, { steps: 300, puff: 0.6 });
        g.translate(1, -9, 0);
        return g.scale(1 / 65, 1 / 65, 1 / 65);
      },
      bubble: () => {
        const g = inflate(roundBubble(120, 90, 42, 30), 135, 135, { steps: 420, puff: 0.62 });
        g.translate(3.5, -18.5, 0);
        return g.scale(1 / 60, 1 / 60, 1 / 60);
      },
      // La misma burbuja con menos detalle para los montones: cuatro veces menos trabajo en un móvil.
      crumb: () => {
        const g = inflate(roundBubble(60, 45, 21, 15), 70, 70, { steps: 200, puff: 0.62 });
        g.translate(1, -8.5, 0);
        return g.scale(1 / 30, 1 / 30, 1 / 30);
      },
    };
    this.dummy = new THREE.Object3D();
    this.parent = new THREE.Object3D();
    this.matrix = new THREE.Matrix4();
    this.layer = new THREE.Matrix4();
    this.color = new THREE.Color();
    this.tracks = new Map();
    this.ruler = document.createElement('canvas').getContext('2d');
  }

  // Estudio de fotos: cúpula clara, tres pantallas de luz para los reflejos y un foco que da la sombra.
  createStudio() {
    const room = new THREE.Scene();
    const add = (geometry, color, strength, position) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide }));
      mesh.position.set(...position);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    add(new THREE.SphereGeometry(30, 32, 16), '#ffffff', 0.16, [0, 0, 0]);
    add(new THREE.PlaneGeometry(16, 9), '#ffffff', 9, [-9, 14, 10]);
    add(new THREE.PlaneGeometry(5, 18), '#ffffff', 5, [17, 3, 6]);
    add(new THREE.PlaneGeometry(26, 6), '#c9b8ff', 1.6, [0, -16, 4]);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(room, 0.02);
    this.scene.environment = this.environment.texture;
    pmrem.dispose();
    room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9a8ff', 1.15));
    const sun = new THREE.DirectionalLight('#ffffff', 1);
    sun.position.set(-3.2, 6, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 9, bottom: -9, near: 1, far: 40 });
    sun.shadow.radius = 7;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.sun = sun;
    this.scene.add(sun);

    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: INK, opacity: 0.17 }));
    this.wall.receiveShadow = true;
    this.scene.add(this.wall);
  }

  mesh(name, create = this.pools[name], max = 90) {
    let mesh = this.meshes.get(name);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(create(), this.materials[this.theme], max);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.meshes.set(name, mesh);
      this.scene.add(mesh);
    }
    return mesh;
  }

  put(mesh, [x, y, z], [rx, ry, rz], [sx, sy, sz], color) {
    if (typeof mesh === 'string') mesh = this.mesh(mesh, undefined, mesh === 'brick' ? 380 : 90);
    if (mesh.count >= mesh.instanceMatrix.count || sx < 1e-3) return;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.scale.set(sx, Math.max(sy, 1e-3), Math.max(sz, 1e-3));
    this.dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.matrix.multiplyMatrices(this.parent.matrix, this.dummy.matrix));
    mesh.setColorAt(mesh.count, this.color.set(color));
    mesh.count++;
  }

  group(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.parent.position.set(x, y, z);
    this.parent.rotation.set(rx, ry, rz);
    this.parent.scale.setScalar(Math.max(s, 1e-3));
    this.parent.updateMatrix();
  }

  // Píxeles del vídeo → unidades del mundo, en el plano del texto.
  place(x, y) {
    return [(x - WIDTH / 2) / PX, (HEIGHT / 2 - y) / PX, 1 / PX];
  }

  // Objeto por capas de props.js. Con `scale` 1 ocupa 2 unidades.
  prop(name, [x, y, z], [rx, ry, rz], scale) {
    if (scale < 1e-3) return;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.scale.setScalar(scale);
    this.dummy.updateMatrix();
    const base = this.matrix.multiplyMatrices(this.parent.matrix, this.dummy.matrix).clone();
    PROPS[name].forEach((part, i) => {
      const mesh = this.mesh(`prop:${name}:${i}`, () => {
        const size = 116;
        const g = inflate((ctx) => {
          ctx.translate(8, 8);
          if (part.turn) { ctx.translate(50, 50); ctx.rotate(part.turn); ctx.translate(-50, -50); }
          ctx.lineCap = ctx.lineJoin = 'round';
          if (part.d) ctx.fill(new Path2D(part.d));
          if (part.s) { ctx.lineWidth = part.w; ctx.stroke(new Path2D(part.s)); }
          if (part.t) { ctx.font = font(part.px, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(part.t, part.x, part.y); }
        }, size, size, { steps: 180, puff: part.puff ?? 0.6 });
        return g.scale(1 / 50, 1 / 50, 1 / 50);
      }, 26);
      if (mesh.count >= mesh.instanceMatrix.count) return;
      this.layer.makeTranslation(0, 0, part.z ?? 0);
      mesh.setMatrixAt(mesh.count, this.layer.premultiply(base));
      mesh.setColorAt(mesh.count, this.color.set(part.c));
      mesh.count++;
    });
  }

  // Globo con forma de letra: 1 unidad = 1 em, centrado en el ancho de la letra y en la altura de las mayúsculas.
  glyph(char, em = EM) {
    return this.mesh(`${this.theme}${em}:${char}`, () => {
      this.ruler.font = font(em, 800);
      const advance = this.ruler.measureText(char).width;
      const [W, H] = [Math.ceil(advance + em * 0.5), Math.ceil(em * 1.5)];
      const g = inflate((ctx) => {
        ctx.font = font(em, 800);
        ctx.lineJoin = 'round';
        ctx.lineWidth = em * 0.045;
        ctx.fillText(char, (W - advance) / 2, H / 2 + em * 0.35);
        ctx.strokeText(char, (W - advance) / 2, H / 2 + em * 0.35);
      }, W, H, { puff: 1.15 });
      return g.scale(1 / em, 1 / em, 1 / em);
    }, em === EM ? 24 : 12);
  }

  // Letras del texto principal, colocadas donde las habría puesto el texto plano.
  letters(balloons, t, look) {
    let i = 0;
    for (const { char, x, y, px, delay = 0 } of balloons) {
      const n = i++;
      if (!char.trim()) continue;
      const local = t - 0.12 - delay - n * 0.045;
      const s = (spring(local) * px) / PX;
      const bob = Math.sin(t * 2.1 + n * 0.8) * 0.05;
      const beat = 1 + 0.035 * pulse(t);
      this.put(this.glyph(char), [(x - WIDTH / 2) / PX, (HEIGHT / 2 - y) / PX + bob, 0.4], [Math.sin(t * 1.3 + n) * 0.1, Math.sin(t * 1.1 + n * 0.7) * 0.22, Math.sin(t * 1.7 + n * 1.9) * 0.035 + (1 - clamp(local * 3)) * 0.6], [s * beat, s * (2 - beat), s], pick(look.letters, n));
    }
  }

  // La mascota: un bocadillo con cara. `look` va de −1 a 1 y mueve los ojos y el cuerpo.
  mascot(t, { x = 0, y = HERO_Y, z = 0.6, size = 1.5, color, gaze = [0, 0], glasses = 0, hop = 1 }) {
    const beat = pulse(t);
    const jump = hop * Math.abs(Math.sin((t / BEAT / 2) * Math.PI)) * 0.42;
    const squash = 1 + 0.07 * beat * hop;
    this.group(x, y + jump, z, -gaze[1] * 0.2, gaze[0] * 0.35 + Math.sin(t * 1.4) * 0.08, Math.sin((t / BEAT / 4) * TAU) * 0.07, size);
    this.put('bubble', [0, 0, 0], [0, 0, 0], [squash, 2 - squash, 1.1], color);
    if (this.theme === 'clay') for (const side of [-1, 1]) this.put('capsule', [side * 1.12, -0.1 + Math.sin(t * 6.7 + side) * 0.05, 0.1], [0, 0, side * (0.75 + 0.25 * Math.sin(t * 3.35 + side))], [0.2, 0.24, 0.2], color);
    const blink = t % 2.8 > 2.66 ? 0.12 : 1;
    const [gx, gy] = [gaze[0] * 0.1, gaze[1] * 0.08];
    for (const side of [-1, 1]) {
      this.put('ball', [side * 0.3 + gx, 0.14 + gy, 0.5], [0, 0, 0], [0.105, 0.155 * blink, 0.07], BLACK);
      if (blink === 1) this.put('ball', [side * 0.3 + gx + 0.035, 0.2 + gy, 0.56], [0, 0, 0], [0.034, 0.04, 0.02], WHITE);
      this.put('ball', [side * 0.55 + gx * 0.6, -0.1, 0.4], [0, side * 0.4, 0], [0.1, 0.06, 0.05], '#ff7f9f');
    }
    this.put('smile', [gx, -0.03 + gy, 0.53], [0, 0, Math.PI * 1.1], [0.17, 0.17, 0.17], BLACK);
    if (glasses > 0) {
      const slide = (1 - glasses) * 2.6; // entran por un lado, sin pasar por delante del nombre
      for (const side of [-1, 1]) this.put('brick', [side * 0.31 + gx + slide, 0.16 + gy, 0.62], [0, 0, side * -0.06], [0.52, 0.36, 0.16], BLACK);
      this.put('brick', [gx + slide, 0.24 + gy, 0.6], [0, 0, 0], [0.3, 0.09, 0.1], BLACK);
    }
    this.group();
  }

  track(key, sizes, options) {
    if (!this.tracks.has(key)) {
      if (this.tracks.size > 12) this.tracks.clear();
      this.tracks.set(key, simulate(sizes, 8, options));
    }
    return this.tracks.get(key);
  }

  pile(kind, t, bodies, options) {
    const at = this.track(`${kind}:${bodies.map((b) => b.r.toFixed(2)).join()}`, bodies.map((b) => b.r), options);
    bodies.forEach(({ r, mesh, prop, scale = 1, color, spin = 1 }, i) => {
      const p = at(i, t);
      const s = r * scale;
      if (prop) this.prop(prop, [p.x, p.y, p.z], [Math.sin(i + t) * 0.18, Math.sin(i * 2 + t * 0.8) * 0.35, p.spin * spin], s);
      else this.put(mesh, [p.x, p.y, p.z], [Math.sin(i + t) * 0.18, Math.sin(i * 2 + t * 0.8) * 0.35, p.spin * spin], [s, s, s], color);
    });
  }

  render(kind, t, look, model, balloons = [], panel = null) {
    this.theme = themeOf(model);
    this.boil(t);
    this.wall.material.opacity = this.theme === 'clay' ? 0.13 : 0.17;
    for (const mesh of this.meshes.values()) {
      mesh.count = 0;
      mesh.material = this.materials[this.theme];
    }
    this.camera.position.set(Math.sin(t * 0.5) * 0.35, Math.sin(t * 0.37) * 0.2, CAMERA_Z);
    this.camera.lookAt(0, 0, 0);
    this.wall.position.z = -0.85;
    this.group();
    this.letters(balloons, t, look);
    // La edición Claude cambia algunas escenas; si no tiene la suya, vale la común.
    if (this.theme !== 'clay' || !CLAY_SCENES[kind] || CLAY_SCENES[kind](this, t, look, model, panel) === false) this[kind](t, look, model, panel);
    for (const mesh of this.meshes.values()) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  intro(t, { toys }) {
    // Asoma por abajo, mira las cifras y luego a quien ve el vídeo.
    const up = spring((t - 0.7) * 0.8);
    const front = smooth((t - 3) / 0.5);
    this.mascot(t, { y: -8.3 + up * 4.15, size: 1.85, color: toys[0], gaze: [Math.sin(t * 1.6) * 0.8 * (1 - front), 0.9 * (1 - front)], hop: clamp(t - 1.6) });
  }

  // Un montón de bocadillos, más grande cuantos más mensajes.
  messages(t, { toys }, model) {
    const total = model.myMessages ?? model.claudeMessages ?? model.conversations;
    const n = Math.round(Math.min(42, 6 + 9 * Math.log10(1 + total)));
    this.pile('messages', t, Array.from({ length: n }, (_, i) => ({ r: 0.5 + ((i * 7) % 5) * 0.08, mesh: 'crumb', scale: 1.12, color: pick(toys, i), spin: 0.45 })));
  }

  // Un ladrillo por día: cada fila es un mes. Los días activos crecen y se encienden.
  days(t, { toys }, model) {
    this.group(0, HERO_Y - 0.1, 2.3, 0.86, Math.sin(t * 0.55) * 0.1, 0, 0.86);
    const max = model.daily ? Math.max(...model.daily) : 1;
    for (let day = 0; day < 365; day++) {
      const date = new Date(Date.UTC(2026, 0, 1 + day));
      const x = (date.getUTCDate() - 16) * 0.245;
      const z = (date.getUTCMonth() - 5.5) * 0.43;
      const enter = spring((t - 0.15 - (day / 365) * 1.5) * 1.1);
      const active = model.daily ? model.daily[day] > 0 : false;
      const wave = Math.max(0, Math.sin(day * 0.035 - t * 3.2)) ** 6 * 0.35;
      const h = (active ? 0.4 + 1.15 * Math.sqrt(model.daily[day] / max) + wave : 0.16) * enter;
      this.put('brick', [x, h / 2, z], [0, 0, 0], [0.21 * enter, h, 0.36 * enter], active ? toys[1] : toys[0]);
    }
    this.group();
  }

  // Un sol (o una luna) con 24 rayos: uno por hora, tan largo como los mensajes enviados.
  moment(t, { toys }, model) {
    this.group(0, HERO_Y - 0.12, 0.3, -0.12, Math.sin(t * 0.7) * 0.2, 0, 0.86); // la barra más larga cabe en cualquier dirección
    const max = model.hours ? Math.max(...model.hours) : 1;
    const beat = 1 + 0.05 * pulse(t);
    const rise = spring((t - 0.1) * 0.9);
    this.put('ball', [0, 0, 0.1], [0, 0, 0], [0.95 * rise * beat, 0.95 * rise * beat, 0.8 * rise], toys[0]);
    for (let h = 0; h < 24; h++) {
      const a = Math.PI / 2 - (h / 24) * TAU;
      const value = model.hours ? model.hours[h] / max : 0.5 + 0.3 * Math.sin(t * 2.4 + h * 0.8);
      const best = h === model.hour;
      const length = (0.36 + value * 0.84) * spring((t - 0.35 - h * 0.035) * 1.1) * (best ? 1 + 0.14 * pulse(t) : 1);
      const r = 1.14 + length / 2;
      this.put('capsule', [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a - Math.PI / 2], [0.235, length / 2, 0.24], best ? toys[2] : toys[1]);
    }
    this.group();
  }

  // Un chat que no para: cada dos pulsos entra una burbuja nueva y empuja a las demás.
  longest(t, { toys }, model) {
    const turn = BEAT * 2;
    const last = Math.min(model.longestCount - 1, Math.floor(Math.max(0, t - 0.1) / turn) + 2);
    const born = (i) => 0.1 + (i < 3 ? i * 0.16 : (i - 2) * turn);
    let scroll = Math.min(2, last);
    for (let i = 3; i <= last; i++) scroll += smooth((t - born(i)) / 0.28);
    for (let i = Math.max(0, last - 5); i <= last; i++) {
      const y = -5.55 + (scroll - i) * 1.32;
      const k = 1.62 * spring((t - born(i)) * 1.1) * smooth((-1.75 - y) / 0.5);
      if (k <= 0) continue;
      const mine = i % 2 === 0;
      const x = (mine ? 1 : -1) * 1.45;
      this.put('chat', [x, y, 0.4], [0, (mine ? Math.PI : 0) + Math.sin(t * 1.3 + i) * 0.14, Math.sin(t * 1.7 + i) * 0.03], [k, k, k], mine ? toys[0] : toys[1]);
      for (let d = 0; d < 3; d++) {
        const lift = Math.max(0, Math.sin(t * 6.7 - d * 0.8)) * 0.1;
        const r = 0.075 * k;
        this.put('ball', [x + (d - 1) * 0.42 * (k / 1.62), y + lift, 0.95], [0, 0, 0], [r, r, r], mine ? WHITE : INK);
      }
    }
  }

  // El montón es la gráfica: cuantas más bolas de un color, más peso tuvo ese tema.
  topics(t, { toys }, model, panel) {
    const weights = model.topics.map((topic, i) => topic.count ?? model.topics.length - i); // sin cifras, manda el orden
    const sum = weights.reduce((a, b) => a + b, 0);
    const balls = [];
    weights.forEach((weight, i) => {
      const n = Math.max(1, Math.round((weight / sum) * 30));
      for (let k = 0; k < n; k++) balls.push({ order: (k + 0.5) / n, i });
    });
    balls.sort((a, b) => a.order - b.order || a.i - b.i);
    this.pile('topics', t, balls.map(({ i }, k) => ({ r: 0.52 + (k % 3) * 0.07, mesh: 'ball', color: toys[i] })));
    panel?.dots?.forEach(({ x, y, r, delay }, i) => {
      const s = (spring(t - delay) * r) / PX;
      this.put('ball', [(x - WIDTH / 2) / PX, (HEIGHT / 2 - y) / PX, 0.4], [0, 0, 0], [s, s, s], toys[i]);
    });
  }

  // Las letras de la palabra caen repetidas y forman un montón.
  word(t, { toys }, model) {
    const chars = Array.from(model.word.text.toUpperCase()).filter((c) => c.trim()).slice(0, 14);
    const n = Math.max(20, Math.min(26, chars.length * 3));
    this.pile('word', t, Array.from({ length: n }, (_, i) => ({ r: 0.62 + (i % 4) * 0.05, mesh: this.glyph(chars[i % chars.length], EM_SMALL), scale: 2.35, color: pick(toys, i * 3 + Math.floor(i / 4)), spin: 0.6 })));
  }

  // Bocadillo gigante que lleva el texto escrito encima.
  highlight(t, { toys }, model, panel) {
    if (panel?.box) {
      const { x, y, w, h } = panel.box;
      const key = `panel:${Math.round(w)}x${Math.round(h)}`;
      const k = 8; // píxeles de vídeo por celda
      const [cw, ch] = [Math.round(w / k), Math.round(h / k)];
      const mesh = this.mesh(key, () => inflate(roundBubble(cw, ch, 13, 17), cw + 8, ch + 30, { steps: 420, puff: 0.3 }).translate(0, -11, 0).scale(k / PX, k / PX, k / PX), 1);
      const s = spring((t - 0.05) * 0.95);
      this.put(mesh, [(x + w / 2 - WIDTH / 2) / PX, (HEIGHT / 2 - y - h / 2) / PX, -0.75], [0, 0, 0], [s, s, 1], toys[0]);
    }
    this.mascot(t, { x: -1.55, y: -4.35 - (1 - spring(t - 0.7)) * 5, size: 1.5, color: toys[1], gaze: [0.5, 0.9] });
  }

  profile(t, { toys }) {
    const wear = smooth((t - 4 * BEAT) / 0.35);
    this.mascot(t, { y: HERO_Y - 0.05 - (1 - spring((t - 0.2) * 0.9)) * 5, size: 1.95, color: toys[0], gaze: [Math.sin(t * 1.2) * 0.35, 0.15], glasses: wear, hop: 0.6 });
  }

  // Salta de cifra en cifra sobre el año que viene.
  goal(t, { letters, toys }) {
    const step = Math.max(0, t - 1.2) / (BEAT * 2);
    const from = Math.floor(step);
    const p = step - from;
    const path = [0, 1, 2, 3, 2, 1];
    const place = (i) => (pick(path, i) - 1.5) * 1.72;
    const x = place(from) + (place(from + 1) - place(from)) * smooth(p);
    Array.from('2027').forEach((char, i) => {
      const landed = Math.abs(place(from) - (i - 1.5) * 1.72) < 0.1 ? Math.exp(-p * 6) * (t > 1.2 ? 1 : 0) : 0;
      const s = 2.5 * spring(t - 0.15 - i * 0.1);
      this.put(this.glyph(char), [(i - 1.5) * 1.72, -5.1 - landed * 0.16, 0], [0, Math.sin(t * 1.2 + i) * 0.16, 0], [s * (1 + landed * 0.08), s * (1 - landed * 0.14), s], letters[i]);
    });
    this.mascot(t, { x, y: -3.32 + Math.sin(p * Math.PI) * 0.85 + (1 - spring(t - 0.7)) * -6, z: 0.5, size: 0.86, color: toys[0], gaze: [Math.sign(place(from + 1) - x) * 0.7, 0.1], hop: 0 });
  }

  summary(t, { toys }) {
    this.pile('summary', t, Array.from({ length: 26 }, (_, i) => ({ r: 0.48 + (i % 4) * 0.07, mesh: i % 3 ? 'crumb' : 'ball', scale: i % 3 ? 1.12 : 1, color: pick(toys, i), spin: 0.45 })));
    this.mascot(t, { y: -3.55 - (1 - spring(t - 1.3)) * 5, z: 2, size: 1.25, color: this.theme === 'clay' ? toys[0] : LEMON, gaze: [Math.sin(t) * 0.4, 0.2] });
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    for (const mesh of this.meshes.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.wall.geometry.dispose();
    this.wall.material.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.sun.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // Al cambiar de contenido se liberan las letras y paneles que ya no hacen falta.
  setContent() {
    if (this.meshes.size < 160) return;
    for (const [name, mesh] of this.meshes) {
      if (!name.includes(':')) continue;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
      this.meshes.delete(name);
    }
  }
}
