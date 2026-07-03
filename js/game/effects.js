// Particle effects and screen flashes. World-space particles; screen-space flash.

export class Effects {
  constructor() {
    this.parts = [];
    this.flashA = 0;
    this.flashColor = '#fff';
  }

  burst(x, y, { n = 8, color = '#c8a06a', speed = 90, up = 60, life = 0.5, size = 3, g = 500, spread = Math.PI } = {}) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - up * Math.random(),
        g, life: life * (0.6 + Math.random() * 0.7), t: 0,
        size: size * (0.6 + Math.random() * 0.8),
        color,
      });
    }
  }

  sand(x, y, n = 8) { this.burst(x, y, { n, color: '#c8a06a', speed: 70, life: 0.45 }); }
  dust(x, y, n = 6) { this.burst(x, y, { n, color: '#7a6a55', speed: 45, up: 30, life: 0.6, size: 2.5, g: 60 }); }
  sparks(x, y) { this.burst(x, y, { n: 10, color: '#ffe08a', speed: 170, life: 0.3, size: 2, g: 700, spread: Math.PI * 1.6 }); }
  dissolve(x, y, color = '#cbb489') { this.burst(x, y, { n: 26, color, speed: 60, up: 90, life: 1.1, size: 3.5, g: -30, spread: Math.PI * 2 }); }
  rubble(x, y) {
    this.burst(x, y, { n: 14, color: '#8a6a4a', speed: 130, up: 120, life: 0.7, size: 4, g: 900 });
    this.burst(x, y, { n: 10, color: '#5a4632', speed: 80, up: 60, life: 0.5, size: 3, g: 900 });
  }
  glitter(x, y, color = '#ffd76a') { this.burst(x, y, { n: 12, color, speed: 40, up: 80, life: 0.9, size: 2, g: -60, spread: Math.PI * 2 }); }

  flash(color = '#fff', a = 0.5) { this.flashColor = color; this.flashA = Math.max(this.flashA, a); }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt;
      if (p.t >= p.life) { this.parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.flashA = Math.max(0, this.flashA - dt * 2.2);
  }

  draw(ctx) {
    for (const p of this.parts) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = p.size;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx, w, h) {
    if (this.flashA <= 0) return;
    ctx.globalAlpha = this.flashA;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  clear() { this.parts.length = 0; this.flashA = 0; }
}

export const effects = new Effects();
