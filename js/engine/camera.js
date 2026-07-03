// Camera with target follow, soft deadzone, level clamping and screen shake.

import { VIEW_W, VIEW_H, TILE } from '../config.js';

export class Camera {
  constructor() {
    this.x = 0; this.y = 0;
    this.shakeT = 0; this.shakeDur = 1; this.shakeMag = 0;
    this.sx = 0; this.sy = 0;
  }

  snapTo(target, level) {
    this.x = target.x - VIEW_W / 2;
    this.y = target.y - VIEW_H * 0.58;
    this.clamp(level);
  }

  follow(target, level, dt) {
    const tx = target.x - VIEW_W / 2;
    const ty = target.y - VIEW_H * 0.58;
    const k = 1 - Math.pow(0.0001, dt);      // exponential smoothing
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * Math.min(1, k * 0.8);
    this.clamp(level);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const m = this.shakeMag * Math.max(0, this.shakeT / this.shakeDur);
      this.sx = (Math.random() * 2 - 1) * m;
      this.sy = (Math.random() * 2 - 1) * m;
    } else { this.sx = 0; this.sy = 0; }
  }

  clamp(level) {
    const maxX = level.w * TILE - VIEW_W;
    const maxY = level.h * TILE - VIEW_H;
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(maxY, this.y));
  }

  shake(mag = 12, dur = 0.3) {
    if (mag >= this.shakeMag || this.shakeT <= 0) {
      this.shakeMag = mag; this.shakeDur = dur; this.shakeT = dur;
    }
  }

  apply(ctx) {
    ctx.save();
    ctx.translate(-Math.round(this.x + this.sx), -Math.round(this.y + this.sy));
  }

  restore(ctx) { ctx.restore(); }
}
