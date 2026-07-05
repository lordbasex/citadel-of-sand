// Real-gamepad support via the browser Gamepad API (poll-based).
// Works on Windows, macOS and Linux with any controller the OS exposes —
// Nintendo Switch Pro, Xbox, PlayStation, generic HID — over USB or
// Bluetooth. Browsers normalize them to the "standard" layout, so buttons
// are mapped by POSITION (bottom/east/west/north), which is what platform
// players expect regardless of the letters printed on the pad.
//
//   left stick / D-pad ......... move (up = climb/enter, down = crouch)
//   bottom face button ......... jump / confirm
//   west face button ........... sword strike
//   east face button ........... parry
//   north face button .......... act (potions, doors, levers, valves)
//   LB / LT .................... careful step
//   RB / RT .................... magic flute
//   Start ...................... pause        Select/Back ...... satchel
//
// Rumble (where the browser supports it) pulses on hits and deaths.

import { input } from './input.js';
import { settings } from '../settings.js';

const DEAD = 0.35;
let activePad = null;
let padName = '';
let pendingEvent = null;   // consumed by the game to show a toast

function cleanId(id) {
  // 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)' → 'Pro Controller'
  return (id || '').replace(/\s*\(.*\)\s*/g, '').trim().slice(0, 42) || 'Gamepad';
}

window.addEventListener('gamepadconnected', (e) => {
  if (!e.gamepad) return;
  padName = cleanId(e.gamepad.id);
  pendingEvent = { type: 'connected', id: padName };
});
window.addEventListener('gamepaddisconnected', () => {
  pendingEvent = { type: 'disconnected', id: padName };
  padName = '';
});

// the game polls this once per frame to toast connections
export function takePadEvent() {
  const e = pendingEvent;
  pendingEvent = null;
  return e;
}

// current controller name for status displays ('' when none)
export function padLabel() {
  return activePad ? cleanId(activePad.id) : padName;
}

export function pollGamepads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  // prefer a standard-mapped controller; phantom HID devices sometimes
  // occupy earlier slots than the real pad
  let gp = null;
  for (const g of pads) {
    if (!g || !g.connected) continue;
    if (!gp) gp = g;
    if (g.mapping === 'standard' && gp.mapping !== 'standard') gp = g;
  }
  activePad = gp;
  if (!gp) { input.setPad(null); return; }

  const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const anyOf = (list) => list.some(b);
  const M = settings.padMap;
  const ax = gp.axes[0] || 0;
  const ay = gp.axes[1] || 0;
  const a = {};
  if (ax < -DEAD || b(14)) a.left = true;
  if (ax > DEAD || b(15)) a.right = true;
  if (ay > 0.5 || b(13)) a.down = true;
  if (ay < -0.6 || b(12)) a.up = true;
  if (anyOf(M.jump)) { a.jump = true; a.confirm = true; }
  if (anyOf(M.attack)) a.attack = true;
  if (anyOf(M.parry)) a.parry = true;
  if (anyOf(M.action)) a.action = true;
  if (anyOf(M.careful)) a.careful = true;
  if (anyOf(M.flute)) a.flute = true;
  if (anyOf(M.pause)) a.pause = true;
  if (anyOf(M.inventory)) a.inventory = true;
  // per MDN: when the browser could NOT remap the pad to the "standard"
  // layout, start/select often live on the last two buttons instead
  if (gp.mapping !== 'standard' && gp.buttons.length >= 6) {
    if (b(gp.buttons.length - 1)) a.pause = true;
    if (b(gp.buttons.length - 2)) a.inventory = true;
  }
  input.setPad(a);
}

export function rumble(strength = 0.5, ms = 130) {
  try {
    if (activePad && activePad.vibrationActuator) {
      activePad.vibrationActuator.playEffect('dual-rumble', {
        duration: ms,
        strongMagnitude: Math.min(1, strength),
        weakMagnitude: Math.min(1, strength * 0.6),
      });
    }
  } catch { /* rumble is best-effort */ }
}

export function gamepadConnected() { return !!activePad; }

// --- button capture for the remapping screen ---
let prevPressed = [];

// call once when entering "listen" mode so held buttons don't count
export function snapshotPadButtons() {
  prevPressed = activePad ? activePad.buttons.map(bt => !!(bt && bt.pressed)) : [];
}

// returns the index of a NEWLY pressed button this frame, or -1
export function newPadPress() {
  if (!activePad) { prevPressed = []; return -1; }
  const cur = activePad.buttons.map(bt => !!(bt && bt.pressed));
  let found = -1;
  for (let i = 0; i < cur.length; i++) {
    if (cur[i] && !prevPressed[i]) { found = i; break; }
  }
  prevPressed = cur;
  return found;
}
