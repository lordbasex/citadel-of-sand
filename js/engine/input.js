// Keyboard input with edge detection and timestamped presses (for jump buffering).

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'jump',
  KeyJ: 'attack', KeyX: 'attack',
  KeyK: 'parry', KeyC: 'parry',
  ShiftLeft: 'careful', ShiftRight: 'careful',
  KeyE: 'action',
  KeyF: 'flute',
  KeyI: 'inventory',
  Enter: 'confirm',
  Escape: 'pause', KeyP: 'pause',
  KeyM: 'mute',
  KeyG: 'dbgGod', KeyN: 'dbgNext', Tab: 'dbgMap',
};

class Input {
  constructor() {
    this.held = {};
    this.edge = {};       // true for the single update step after keydown
    this.pressedAt = {};  // performance.now() ms of last keydown
    this.anyKey = false;
    this.virtualHeld = {}; // actions held by the demo-mode autopilot
    this.virtualEdge = {}; // which current edges came from the autopilot
    window.addEventListener('keydown', (e) => this.onDown(e));
    window.addEventListener('keyup', (e) => this.onUp(e));
    window.addEventListener('blur', () => { this.held = {}; });
  }

  // Demo-mode autopilot writes a fresh action set each frame; transitions
  // from released to held produce edges just like real key presses.
  setVirtual(actions) {
    const v = actions || {};
    for (const a of Object.keys(v)) {
      if (v[a] && !this.virtualHeld[a]) {
        this.edge[a] = true;
        this.virtualEdge[a] = true;
        this.pressedAt[a] = performance.now();
      }
    }
    this.virtualHeld = v;
  }

  clearVirtual() {
    // drop held state AND autopilot-created edges so leftover presses can
    // never navigate menus — but keep edges from real keys (intro skip)
    this.virtualHeld = {};
    for (const a of Object.keys(this.virtualEdge || {})) delete this.edge[a];
    this.virtualEdge = {};
  }

  onDown(e) {
    const a = KEYMAP[e.code];
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    this.anyKey = true;
    if (!a) return;
    if (!this.held[a]) {
      this.edge[a] = true;
      this.pressedAt[a] = performance.now();
    }
    this.held[a] = true;
  }

  onUp(e) {
    const a = KEYMAP[e.code];
    if (a) this.held[a] = false;
  }

  down(a) { return !!this.held[a] || !!this.virtualHeld[a]; }
  pressed(a) { return !!this.edge[a]; }
  // Was `a` pressed within the last `window` seconds? (jump buffering)
  buffered(a, window) {
    const t = this.pressedAt[a];
    return t !== undefined && (performance.now() - t) / 1000 <= window;
  }
  consume(a) { this.edge[a] = false; this.pressedAt[a] = undefined; }

  // Called after each fixed update step.
  update() { this.edge = {}; this.virtualEdge = {}; this.anyKey = false; }
}

export const input = new Input();
