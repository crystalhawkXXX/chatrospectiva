// Fondos animados. Todo depende solo del tiempo, así que la vista previa y el vídeo salen iguales.
import * as THREE from 'three';
import { seededRandom } from '../data/demo.js';
import { SCENES, SHADE } from './palette.js';
import { HEIGHT, WIDTH } from './text.js';

THREE.ColorManagement.enabled = false; // Los colores se pintan tal cual, para garantizar el contraste.

const TAU = Math.PI * 2;
const HERO_Y = -4.1; // Centro del tercio inferior, donde nunca hay texto.
const MAX_BUBBLES = 420;

const random = seededRandom(7);
const FLOATERS = Array.from({ length: 30 }, () => ({
  x: (random() - 0.5) * 9, y: random(), z: -7 + random() * 7, size: 0.18 + random() * 0.4, speed: 0.02 + random() * 0.035, spin: random() * TAU, color: Math.floor(random() * 4),
}));

const clamp = (t) => Math.min(1, Math.max(0, t));
const pop = (t) => { // entrada con un pequeño rebote
  const p = clamp(t) - 1;
  return 1 + 2.4 * p ** 3 + 1.4 * p ** 2;
};
const pick = (list, i) => list[i % list.length];

function bubbleShape() {
  const [w, h, r] = [1, 0.72, 0.3];
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(-0.45, -h);
  s.lineTo(-0.72, -h - 0.5);
  s.lineTo(0.1, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vColor;
  void main() {
    vColor = instanceColor;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = `
  varying vec3 vNormal;
  varying vec3 vColor;
  void main() {
    float light = clamp(dot(normalize(vNormal), normalize(vec3(0.4, 0.8, 0.7))) * 0.7 + 0.45, 0.0, 1.0);
    gl_FragColor = vec4(vColor * mix(${SHADE.toFixed(2)}, 1.0, light), 1.0);
  }`;

export class Background3D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.lost = false;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(WIDTH, HEIGHT, false);
    this.renderer.setClearColor(0x000000, 0);
    this.onLost = (event) => {
      event.preventDefault();
      this.lost = true;
    };
    this.canvas.addEventListener('webglcontextlost', this.onLost);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, WIDTH / HEIGHT, 0.1, 60);
    this.camera.position.z = 20;
    this.material = new THREE.ShaderMaterial({ vertexShader, fragmentShader });

    const bubble = new THREE.ExtrudeGeometry(bubbleShape(), { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 8 });
    bubble.center();
    this.meshes = {
      bubble: this.createMesh(bubble, MAX_BUBBLES),
      box: this.createMesh(new THREE.BoxGeometry(1, 1, 1), 400),
      ball: this.createMesh(new THREE.SphereGeometry(1, 48, 32), 8),
      knot: this.createMesh(new THREE.TorusKnotGeometry(1, 0.36, 180, 24, 2, 3), 1),
    };
    this.dummy = new THREE.Object3D();
    this.parent = new THREE.Object3D();
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }

  createMesh(geometry, max) {
    const mesh = new THREE.InstancedMesh(geometry, this.material, max);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.scene.add(mesh);
    return mesh;
  }

  put(name, [x, y, z], [rx, ry, rz], [sx, sy, sz], color) {
    const mesh = this.meshes[name];
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.scale.set(Math.max(sx, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4));
    this.dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.matrix.multiplyMatrices(this.parent.matrix, this.dummy.matrix));
    mesh.setColorAt(mesh.count, this.color.set(color));
    mesh.count++;
  }

  group(x, y, z, rx, ry, rz) {
    this.parent.position.set(x, y, z);
    this.parent.rotation.set(rx, ry, rz);
    this.parent.updateMatrix();
  }

  render(kind, t, model) {
    for (const mesh of Object.values(this.meshes)) mesh.count = 0;
    const { shapes, accent, hero = kind } = SCENES[kind];
    this.group(0, 0, 0, 0, 0, 0);
    for (const f of FLOATERS) {
      const s = f.size * pop(t / 0.8);
      this.put('bubble', [f.x, -10 + ((f.y + t * f.speed) % 1) * 20, f.z], [Math.sin(t * 0.7 + f.spin) * 0.4, Math.sin(t * 0.5 + f.spin) * 0.7, Math.sin(t * 0.4 + f.spin) * 0.25], [s, s, s], shapes[f.color]);
    }
    this[hero](t, model, shapes, accent);
    for (const mesh of Object.values(this.meshes)) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  intro(t, model, shapes) {
    const s = 1.55 * pop((t - 0.15) / 0.9);
    this.put('bubble', [0, HERO_Y, 0], [Math.sin(t * 1.1) * 0.18, Math.sin(t * 0.9) * 0.55, Math.sin(t * 1.3) * 0.08], [s, s, s * 1.4], shapes[0]);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU + t * 0.5;
      const r = 2.7 + Math.sin(i * 2.4 + t) * 0.35;
      const k = 0.17 * pop((t - 0.3 - i * 0.012) / 0.7);
      this.put('bubble', [Math.cos(a) * r, HERO_Y + Math.sin(a) * r * 0.55 + Math.sin(i * 1.7 + t * 2) * 0.12, Math.sin(a) * 2.2], [0, Math.cos(a) * 0.7, 0.2], [k, k, k], pick(shapes, i + 1));
    }
  }

  messages(t, model, shapes) {
    const n = 230;
    for (let i = 0; i < n; i++) {
      const p = (i / n + t * 0.045) % 1;
      const a = i * 2.39996 + t * 0.55;
      const r = 0.4 + p * 3.6;
      const k = 0.27 * pop((t - 0.1 - (i / n) * 0.6) / 0.7) * Math.sin(Math.PI * clamp(p * 1.04));
      this.put('bubble', [Math.cos(a) * r, -7.2 + p * 5.2, Math.sin(a) * r * 0.8], [0.15, a * 0.3, Math.sin(a) * 0.4], [k, k, k], pick(shapes, i));
    }
  }

  // Un cubo por día: cada fila es un mes. Los días activos crecen y se encienden.
  days(t, model, shapes, accent) {
    this.group(0, HERO_Y + 0.1, 0, 0.78, Math.sin(t * 0.5) * 0.12, 0);
    const max = model.daily ? Math.max(...model.daily) : 1;
    for (let day = 0; day < 365; day++) {
      const date = new Date(Date.UTC(2026, 0, 1 + day));
      const x = (date.getUTCDate() - 16) * 0.2;
      const z = (date.getUTCMonth() - 5.5) * 0.4;
      const enter = pop((t - 0.2 - (day / 365) * 1.1) / 0.5);
      const active = model.daily ? model.daily[day] > 0 : false;
      const wave = Math.sin(x * 1.4 + z + t * 2) * 0.12;
      const h = active ? 0.35 + 0.95 * Math.sqrt(model.daily[day] / max) : model.daily ? 0.08 : 0.35 + wave * 2;
      this.put('box', [x, (h * enter) / 2, z], [0, 0, 0], [0.155 * enter, h * enter, 0.29 * enter], active ? accent : model.daily ? shapes[0] : pick(shapes, date.getUTCMonth()));
    }
  }

  // Reloj de 24 barras: cada barra es una hora y su largo, los mensajes enviados.
  moment(t, model, shapes, accent) {
    this.group(0, HERO_Y - 0.15, 0, -0.35, Math.sin(t * 0.6) * 0.25, 0);
    const max = model.hours ? Math.max(...model.hours) : 1;
    for (let h = 0; h < 24; h++) {
      const a = Math.PI / 2 - (h / 24) * TAU;
      const value = model.hours ? model.hours[h] / max : 0.45 + 0.25 * Math.sin(t * 2 + h);
      const best = h === model.hour;
      const length = (0.18 + value * 1.1) * pop((t - 0.2 - h * 0.03) / 0.6);
      const r = 0.8 + length / 2;
      this.put('box', [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a], [length, 0.19, best ? 0.7 : 0.4], best ? accent : pick(shapes, h));
    }
  }

  // Doble hélice: un hilo por cada voz de la conversación.
  longest(t, model, shapes) {
    const n = 34;
    for (let i = 0; i < n * 2; i++) {
      const voice = i % 2;
      const p = Math.floor(i / 2) / (n - 1);
      const a = p * TAU * 1.75 + t * 0.9 + voice * Math.PI;
      const k = 0.24 * pop((t - 0.15 - p * 0.8) / 0.5);
      this.put('bubble', [(p - 0.5) * 8, HERO_Y + Math.sin(a) * 1.35, Math.cos(a) * 1.35], [0, Math.cos(a) * 0.6 + voice * Math.PI, 0], [k, k, k], voice ? shapes[1] : shapes[2]);
    }
  }

  topics(t, model, shapes) {
    const n = model.topics.length;
    const weights = model.topics.map((topic, i) => topic.count ?? n - i); // sin cifras, manda el orden
    const max = Math.max(...weights);
    weights.forEach((weight, i) => {
      const s = (0.35 + 0.6 * Math.sqrt(weight / max)) * (n > 3 ? 0.8 : 1.2) * pop((t - 0.2 - i * 0.12) / 0.7);
      const x = n === 1 ? 0 : (i / (n - 1) - 0.5) * 5;
      this.put('ball', [x, HERO_Y + Math.sin(t * 1.4 + i * 1.9) * 0.3 + (i % 2 ? 0.95 : -0.75), 0], [0, 0, 0], [s, s, s], pick(shapes, i));
    });
  }

  profile(t, model, shapes) {
    const s = 1.25 * pop((t - 0.15) / 0.9);
    this.put('knot', [0, HERO_Y, 0], [t * 0.35, t * 0.55, 0], [s, s, s], shapes[1]);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU - t * 0.4;
      const k = 0.15 * pop((t - 0.4 - i * 0.012) / 0.6);
      this.put('bubble', [Math.cos(a) * 3, HERO_Y + Math.sin(a * 2 + t) * 0.5, Math.sin(a) * 3], [0, Math.cos(a) * 0.7, 0], [k, k, k], pick(shapes, i));
    }
  }

  summary(t, model, shapes) {
    this.group(0, HERO_Y - 0.6, 0, 0.5, 0, 0);
    for (let i = 0; i < 187; i++) {
      const x = ((i % 17) - 8) * 0.56;
      const z = (Math.floor(i / 17) - 5) * 0.62;
      const y = Math.sin(x * 0.9 + t * 1.5) * 0.4 + Math.cos(z * 0.8 + t * 1.1) * 0.4;
      const k = 0.2 * pop((t - 0.1 - Math.hypot(x, z) * 0.08) / 0.6);
      this.put('bubble', [x, y, z], [-0.4, Math.sin(t + x) * 0.4, 0], [k, k, k], pick(shapes, (i % 17) + Math.floor(i / 17)));
    }
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    for (const mesh of Object.values(this.meshes)) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

// Alternativa sin WebGL: bocadillos planos con los mismos colores.
export class Background2D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.ctx = this.canvas.getContext('2d');
    this.lost = false;
  }

  bubble(x, y, size, angle, color) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(Math.max(size, 1e-4), Math.max(size, 1e-4));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-1, -0.72, 2, 1.44, 0.3);
    ctx.moveTo(-0.45, 0.7);
    ctx.lineTo(-0.72, 1.22);
    ctx.lineTo(0.1, 0.7);
    ctx.fill();
    ctx.restore();
  }

  render(kind, t) {
    const { shapes } = SCENES[kind];
    this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
    for (const f of FLOATERS) this.bubble(WIDTH / 2 + f.x * 120, HEIGHT * 1.1 - ((f.y + t * f.speed) % 1) * HEIGHT * 1.2, f.size * 130 * pop(t / 0.8), Math.sin(t * 0.4 + f.spin) * 0.25, shapes[f.color]);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + t * 0.5;
      this.bubble(WIDTH / 2 + Math.cos(a) * 390, 1585 + Math.sin(a) * 190, 34 * pop((t - 0.3 - i * 0.015) / 0.6), Math.sin(a) * 0.3, pick(shapes, i));
    }
    this.bubble(WIDTH / 2, 1575, 175 * pop((t - 0.15) / 0.8), Math.sin(t * 1.2) * 0.08, shapes[1]);
  }

  dispose() {}
}
