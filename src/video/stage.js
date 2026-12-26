// Compone cada fotograma: fondo + figuras + texto + transición. Vista previa y exportación usan este mismo código.
import { Background2D, Background3D } from './background.js';
import { SCENES } from './palette.js';
import { sceneAt } from './plan.js';
import { sceneItems } from './scenes.js';
import { drawItems, HEIGHT, layout, WIDTH } from './text.js';

const WIPE = 0.45;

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
    this.layouts = plan.scenes.map(({ kind }) => layout(this.ctx, sceneItems(kind, model)));
  }

  gradient(kind) {
    const fill = this.ctx.createLinearGradient(0, 0, WIDTH * 0.4, HEIGHT);
    SCENES[kind].background.forEach((color, i) => fill.addColorStop(i, color));
    return fill;
  }

  render(time) {
    const { ctx, plan, model } = this;
    if (!plan.scenes.length) return;
    if (this.background.lost) {
      this.background.dispose();
      this.background = new Background2D();
      this.is3D = false;
    }
    const index = sceneAt(plan, time);
    const { kind, start, duration } = plan.scenes[index];
    const t = time - start;

    ctx.fillStyle = this.gradient(kind);
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    this.background.render(kind, t, model);
    ctx.drawImage(this.background.canvas, 0, 0);
    drawItems(ctx, this.layouts[index], t, SCENES[kind].text, SCENES[kind].background[0]);

    // Transición: un bocadillo con el color de la escena siguiente crece hasta llenar la pantalla.
    const next = plan.scenes[index + 1];
    const p = (t - (duration - WIPE)) / (WIPE - 1 / 30);
    if (next && p > 0) {
      const size = 1500 * Math.min(1, p) ** 2.2;
      ctx.fillStyle = this.gradient(next.kind);
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - size, HEIGHT * 0.62 - size, size * 2, size * 2, size * 0.3);
      ctx.moveTo(WIDTH / 2 - size * 0.5, HEIGHT * 0.62 + size * 0.98);
      ctx.lineTo(WIDTH / 2 - size * 0.75, HEIGHT * 0.62 + size * 1.4);
      ctx.lineTo(WIDTH / 2, HEIGHT * 0.62 + size * 0.98);
      ctx.fill();
    }
  }

  dispose() {
    this.background.dispose();
  }
}
