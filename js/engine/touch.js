// On-screen touch controls for tablets and phones.
//
// Left half of the screen: a floating virtual joystick — it anchors
// wherever the thumb lands, drag to move (up = climb/enter, down =
// crouch/dive). Right side: action buttons (jump, strike, parry, act,
// flute) plus small satchel/pause buttons. The overlay appears on the
// first touch and feeds the same input layer as the keyboard, so menus,
// cutscenes and the demo interrupt all behave identically.

import { input } from './input.js';
import { settings } from '../settings.js';

const STICK_MAX = 58;      // knob travel in canvas px
const X_ON = 20;           // horizontal threshold
const UP_ON = 32, DOWN_ON = 28;
const MOUSE_ID = -777;     // fake touch identifier for mouse input

export class TouchControls {
  constructor(canvas) {
    this.canvas = canvas;
    this.game = null;                // wired by main.js for menu taps
    // auto-enable on devices whose PRIMARY pointer is a finger (iPad,
    // Android tablets, phones — including iPads in "desktop" mode);
    // touchscreen laptops fall back to first-touch activation
    this.enabled = (window.matchMedia && matchMedia('(pointer: coarse)').matches) ||
                   (navigator.maxTouchPoints > 1 && /iPad|iPhone|Android|Mobile/i.test(navigator.userAgent + (navigator.platform || '')));
    this.stick = null;               // { id, bx, by, dx, dy }
    this.stickHome = { x: 118, y: 540 - 118 };
    this.buttonTouches = new Map();  // touch id -> button id
    this.buttons = [
      { id: 'jump',      x: 960 - 78,  y: 540 - 88,  r: 46, icon: 'jump' },
      { id: 'attack',    x: 960 - 176, y: 540 - 126, r: 37, icon: 'sword' },
      { id: 'parry',     x: 960 - 88,  y: 540 - 192, r: 34, icon: 'shield' },
      { id: 'action',    x: 960 - 186, y: 540 - 228, r: 30, icon: 'E' },
      { id: 'flute',     x: 960 - 262, y: 540 - 66,  r: 26, icon: 'note' },
      { id: 'careful',   x: 236,       y: 540 - 96,  r: 30, icon: 'shift' },
      { id: 'inventory', x: 960 - 82,  y: 30,        r: 22, icon: 'bag' },
      { id: 'pause',     x: 960 - 30,  y: 30,        r: 22, icon: 'pause' },
    ];
    const opts = { passive: false };
    canvas.addEventListener('touchstart', (e) => this.onStart(e), opts);
    canvas.addEventListener('touchmove', (e) => this.onMove(e), opts);
    canvas.addEventListener('touchend', (e) => this.onEnd(e), opts);
    canvas.addEventListener('touchcancel', (e) => this.onEnd(e), opts);
    // mouse acts as a single "finger": menus become clickable on desktop,
    // and the forced virtual joystick (settings) is usable with a mouse
    const asTouch = (e) => ({ identifier: MOUSE_ID, clientX: e.clientX, clientY: e.clientY });
    let mouseDown = false;
    canvas.addEventListener('mousedown', (e) => {
      mouseDown = true;
      this.onStart({ preventDefault: () => {}, changedTouches: [asTouch(e)], isMouse: true });
    });
    canvas.addEventListener('mousemove', (e) => {
      if (mouseDown) this.onMove({ preventDefault: () => {}, changedTouches: [asTouch(e)] });
    });
    window.addEventListener('mouseup', (e) => {
      if (!mouseDown) return;
      mouseDown = false;
      this.onEnd({ preventDefault: () => {}, changedTouches: [asTouch(e)] });
    });
  }

  get active() { return this.enabled || settings.touchAlways; }

  toCanvas(t) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (t.clientX - r.left) * this.canvas.width / r.width,
      y: (t.clientY - r.top) * this.canvas.height / r.height,
    };
  }

  inGameplay() {
    return !this.game || this.game.state === 'play';
  }

  onStart(e) {
    e.preventDefault();
    if (!this.enabled && !e.isMouse) {
      this.enabled = true;
      const hint = document.getElementById('hint');
      if (hint) hint.style.display = 'none';
    }
    // outside gameplay, taps/clicks drive the menus directly
    if (!this.inGameplay()) {
      for (const t of e.changedTouches) {
        const p = this.toCanvas(t);
        if (this.game) this.game.tapAt(p.x, p.y);
      }
      return;
    }
    // hotbar weapon-swap taps work for everyone (touch or mouse)
    for (const t of e.changedTouches) {
      const p = this.toCanvas(t);
      if (this.game && this.game.tapHotbar(p.x, p.y)) return;
    }
    // the gameplay overlay only reacts when it is active
    if (!this.active) return;
    for (const t of e.changedTouches) {
      const p = this.toCanvas(t);
      const btn = this.buttons.find(b => Math.hypot(p.x - b.x, p.y - b.y) < b.r + 16);
      if (btn) {
        this.buttonTouches.set(t.identifier, btn.id);
      } else if (p.x < this.canvas.width * 0.45 && !this.stick) {
        this.stick = { id: t.identifier, bx: p.x, by: p.y, dx: 0, dy: 0 };
      }
    }
    this.sync();
  }

  onMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.stick && t.identifier === this.stick.id) {
        const p = this.toCanvas(t);
        let dx = p.x - this.stick.bx;
        let dy = p.y - this.stick.by;
        const len = Math.hypot(dx, dy);
        if (len > STICK_MAX) { dx *= STICK_MAX / len; dy *= STICK_MAX / len; }
        this.stick.dx = dx;
        this.stick.dy = dy;
      }
    }
    this.sync();
  }

  onEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.stick && t.identifier === this.stick.id) this.stick = null;
      this.buttonTouches.delete(t.identifier);
    }
    this.sync();
  }

  sync() {
    const a = {};
    if (this.stick) {
      if (this.stick.dx > X_ON) a.right = true;
      if (this.stick.dx < -X_ON) a.left = true;
      if (this.stick.dy > DOWN_ON) a.down = true;
      if (this.stick.dy < -UP_ON) a.up = true;
    }
    for (const id of this.buttonTouches.values()) {
      a[id] = true;
      if (id === 'jump') a.confirm = true;   // the big button also drives menus
    }
    input.setTouch(a);
  }

  // --- rendering (called after the game draws) ---
  draw(ctx) {
    if (!this.active || !this.inGameplay()) return;
    ctx.save();
    ctx.lineWidth = 2;

    // joystick
    const s = this.stick;
    const bx = s ? s.bx : this.stickHome.x;
    const by = s ? s.by : this.stickHome.y;
    ctx.globalAlpha = s ? 0.5 : 0.25;
    ctx.strokeStyle = '#cfc4b0';
    ctx.beginPath(); ctx.arc(bx, by, STICK_MAX + 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(20,14,30,0.4)';
    ctx.beginPath(); ctx.arc(bx, by, STICK_MAX + 8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = s ? 0.85 : 0.35;
    ctx.fillStyle = '#c9963c';
    ctx.beginPath(); ctx.arc(bx + (s ? s.dx : 0), by + (s ? s.dy : 0), 26, 0, Math.PI * 2); ctx.fill();

    // buttons
    const active = new Set(this.buttonTouches.values());
    for (const b of this.buttons) {
      const on = active.has(b.id);
      ctx.globalAlpha = on ? 0.9 : 0.32;
      ctx.fillStyle = on ? 'rgba(62,198,184,0.85)' : 'rgba(20,14,30,0.5)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = on ? '#c8fff4' : 'rgba(207,196,176,0.7)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      this.drawIcon(ctx, b, on ? '#06231d' : '#e8dcc8');
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawIcon(ctx, b, color) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    const { x, y } = b;
    switch (b.icon) {
      case 'jump':   // up arrow
        ctx.beginPath();
        ctx.moveTo(x, y + 14); ctx.lineTo(x, y - 14);
        ctx.moveTo(x - 11, y - 2); ctx.lineTo(x, y - 14); ctx.lineTo(x + 11, y - 2);
        ctx.stroke();
        break;
      case 'sword':
        ctx.beginPath(); ctx.moveTo(x - 11, y + 11); ctx.lineTo(x + 11, y - 11); ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 11, y + 1); ctx.lineTo(x - 1, y + 11);
        ctx.moveTo(x - 11, y + 11); ctx.lineTo(x - 15, y + 15);
        ctx.stroke();
        break;
      case 'shield':
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y - 13);
        ctx.quadraticCurveTo(x + 13, y - 9, x + 12, y);
        ctx.quadraticCurveTo(x + 11, y + 10, x, y + 15);
        ctx.quadraticCurveTo(x - 11, y + 10, x - 12, y);
        ctx.quadraticCurveTo(x - 13, y - 9, x, y - 13);
        ctx.stroke();
        break;
      case 'E':
        ctx.font = 'bold 22px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('E', x, y + 1);
        break;
      case 'note':
        ctx.beginPath(); ctx.ellipse(x - 4, y + 7, 6, 4.5, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 1, y + 6); ctx.lineTo(x + 1, y - 11); ctx.lineTo(x + 10, y - 8); ctx.stroke();
        break;
      case 'shift':
        ctx.font = 'bold 20px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⇧', x, y + 1);
        break;
      case 'bag':
        ctx.lineWidth = 3;
        ctx.strokeRect(x - 9, y - 4, 18, 13);
        ctx.beginPath(); ctx.arc(x, y - 4, 6, Math.PI, 0); ctx.stroke();
        break;
      case 'pause':
        ctx.fillRect(x - 7, y - 9, 5, 18);
        ctx.fillRect(x + 2, y - 9, 5, 18);
        break;
    }
  }
}
