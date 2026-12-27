// Compone cada fotograma: pared + globos + texto + transición. Vista previa y exportación usan este mismo código.
import { Background3D } from './background.js';
import { seededRandom } from '../data/demo.js';
import { Background2D } from './flat.js';
import { INK, lookOf, themeOf } from './palette.js';
import { sceneAt } from './plan.js';
import { sceneItems, sceneOptions } from './scenes.js';
import { balloonsAt, dotsAt, drawItems, HEIGHT, layout, useTheme, WIDTH } from './text.js';

const WIPE = 0.5;

// Grano de papel para la edición Claude: motas y fibras, siempre las mismas.
function createPaper() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(5);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '50,30,20'},${0.03 + random() * 0.06})`;
    const size = 1.5 + random() * 3;
    ctx.fillRect(random() * WIDTH, random() * HEIGHT, size, size);
  }
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 420; i++) {
    const [x, y, a] = [random() * WIDTH, random() * HEIGHT, random() * 6.3];
    ctx.strokeStyle = `rgba(${random() > 0.5 ? '255,255,255' : '50,30,20'},0.09)`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a + 0.7) * 30, y + Math.sin(a + 0.7) * 30);
    ctx.stroke();
  }
  return canvas;
}

export class Stage {
  constructor(canvas, { force2D = false } = {}) {
    this.canvas = canvas;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.is3D = false;
    this.plan = { scenes: [], duration: 0, frames: 0 };
    if (!force2D) {
      try {
        this.background = new Background3D();
        this.is3D = true;
      } catch {
        this.background = null; // Sin WebGL: se usa el fondo 2D.
      }
    }
    this.background ??= new Background2D();
  }

  setContent(model, plan) {
    this.model = model;
    this.plan = plan;
    this.theme = themeOf(model);
    useTheme(this.theme);
    this.background.setContent();
    this.layouts = plan.scenes.map(({ kind }) => {
      const placed = layout(this.ctx, sceneItems(kind, model), sceneOptions(kind));
      return { ...placed, dots: dotsAt(placed) };
    });
  }

  // Pared de estudio: el color pleno, con un poco más de luz detrás de los globos.
  drawWall(color) {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const glow = ctx.createRadialGradient(WIDTH / 2, HEIGHT * 0.74, 0, WIDTH / 2, HEIGHT * 0.74, HEIGHT * 0.62);
    glow.addColorStop(0, 'rgba(255,255,255,0.16)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (this.theme === 'clay') ctx.drawImage(this.paper ??= createPaper(), 0, 0);
  }

  render(time) {
    const { ctx, plan, model } = this;
    if (!plan.scenes.length) return;
    if (this.background.lost) {
      this.background.dispose();
      this.background = new Background2D();
      this.is3D = false;
    }
    useTheme(this.theme);
    const index = sceneAt(plan, time);
    const { kind, start, duration } = plan.scenes[index];
    const t = time - start;
    const look = lookOf(kind, model);
    const placed = this.layouts[index];

    this.background.render(kind, t, look, model, this.is3D ? balloonsAt(ctx, placed, t) : [], placed);
    this.drawWall(look.wall);
    ctx.drawImage(this.background.canvas, 0, 0);
    if (!this.is3D && placed.box) {
      ctx.fillStyle = look.toys[0];
      ctx.beginPath();
      ctx.roundRect(placed.box.x, placed.box.y, placed.box.w, placed.box.h, 90);
      ctx.fill();
    }
    if (!this.is3D) {
      placed.dots.forEach(({ x, y, r, delay }, i) => {
        if (t < delay) return;
        ctx.fillStyle = look.toys[i];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    drawItems(ctx, placed, t, look.text, { wall: look.wall, flatBalloons: this.is3D ? null : look.letters[0] });

    // Transición: tres bocadillos, uno dentro de otro, se hinchan hasta que el último llena la pantalla.
    const next = plan.scenes[index + 1];
    if (!next) return;
    const p = (t - (duration - WIPE)) / (WIPE - 1 / 30);
    if (p <= 0) return;
    const coming = lookOf(next.kind, model);
    [coming.letters[0], coming.toys[1] ?? INK, coming.wall].forEach((color, i) => {
      const q = Math.min(1, Math.max(0, p * 1.35 - i * 0.175));
      if (q > 0) this.drawBubble(color, 1650 * q ** 2.4, (1 - q) * -0.5);
    });
  }

  drawBubble(color, size, angle) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(WIDTH / 2, HEIGHT * 0.6);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (this.theme === 'clay') {
      // Una bola de arcilla aplastada con el dedo: borde irregular.
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const r = 1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 5 + 2) + 0.012 * Math.sin(a * 11);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.roundRect(-1, -0.95, 2, 1.8, 0.62);
    ctx.fill();
    ctx.beginPath(); // el pico, aparte: así no se resta del cuerpo
    ctx.moveTo(-0.5, 0.7);
    ctx.quadraticCurveTo(-0.55, 1.1, -0.82, 1.22);
    ctx.quadraticCurveTo(-0.2, 1.2, 0.05, 0.7);
    ctx.fill();
    ctx.restore();
  }

  dispose() {
    this.background.dispose();
  }
}
