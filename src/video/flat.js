// Alternativa sin WebGL: los mismos colores y un montón de bocadillos planos.
import { HEIGHT, WIDTH } from './text.js';

export class Background2D {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.ctx = this.canvas.getContext('2d');
    this.lost = false;
  }

  setContent() {}

  render(kind, t, look) {
    const { ctx } = this;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 22; i++) {
      const size = (70 + ((i * 37) % 50)) * Math.min(1, Math.max(0, (t - 0.1 - i * 0.04) / 0.4));
      if (size <= 0) continue;
      ctx.save();
      ctx.translate(((i * 211) % 1080), 1420 + ((i * 97) % 470) - Math.abs(Math.sin(t * 3.35 + i)) * 26);
      ctx.rotate(Math.sin(t + i) * 0.2);
      ctx.scale(size, size);
      ctx.fillStyle = look.toys[i % look.toys.length];
      ctx.beginPath();
      ctx.roundRect(-1, -0.72, 2, 1.44, 0.6);
      ctx.moveTo(-0.45, 0.7);
      ctx.lineTo(-0.72, 1.15);
      ctx.lineTo(0.1, 0.7);
      ctx.fill();
      ctx.restore();
    }
  }

  dispose() {}
}
