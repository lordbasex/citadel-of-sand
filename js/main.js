// Bootstrap: canvas, fixed-timestep loop, audio unlock, debug URL params.
//   ?debug=1        enables G (god mode), N (skip level), hold Tab (map view)
//   ?level=N        jump straight to level N (1-based) for testing

import { GAME_TIME, START_HP } from './config.js';
import { input } from './engine/input.js';
import { audio } from './engine/audio.js';
import { pollGamepads } from './engine/gamepad.js';
import { TouchControls } from './engine/touch.js';
import { Game } from './game/game.js';
import { LEVELS } from './levels/levels.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const touch = new TouchControls(canvas);

// touch also unlocks audio (autoplay policy)
canvas.addEventListener('touchstart', () => audio.init(), { passive: true });

const params = new URLSearchParams(location.search);
const game = new Game(ctx, { debug: params.get('debug') === '1' });
window.game = game; // console access for debugging / modding
touch.game = game;  // menus become tappable on touch devices

// report uncaught errors to the local dev server (written to error.log);
// fails silently when the game is served statically without serve.py
let errorsReported = 0;
function reportError(kind, msg, src = '', line = 0) {
  if (errorsReported++ > 20) return;
  try {
    navigator.sendBeacon('/log', JSON.stringify({
      t: new Date().toISOString(), kind, msg: String(msg),
      src: String(src).split('/').pop(), line,
      state: game.state, level: game.levelIndex + 1, demo: game.demo,
      px: game.player ? Math.round(game.player.body.x) : null,
      py: game.player ? Math.round(game.player.body.y) : null,
      pstate: game.player ? game.player.state : null,
    }));
  } catch { /* never break the game over telemetry */ }
}
window.addEventListener('error', (e) => reportError('error', e.message, e.filename, e.lineno));
window.addEventListener('unhandledrejection', (e) => reportError('promise', e.reason));

// browsers require a user gesture before audio can start; init() is
// idempotent and resumes a suspended context, so keep listening
const unlock = () => audio.init();
window.addEventListener('keydown', unlock);
window.addEventListener('pointerdown', unlock);

// auto-pause when the window loses focus (not in demo mode — the demo
// should keep playing unattended)
window.addEventListener('blur', () => {
  if (game.state === 'play' && !game.demo) game.openPause();
});

// ?demo=1 starts the self-playing demo (optionally at ?level=N)
if (params.get('demo') === '1') game.demo = true;

// debug: jump straight into a level
if (params.get('level')) {
  const n = Math.max(0, Math.min(LEVELS.length - 1, parseInt(params.get('level'), 10) - 1));
  game.timeLeft = GAME_TIME;
  game.carry = {
    maxHp: START_HP,
    hasSword: n > 0,
    // debug jumps grant every item the campaign would have granted by then
    items: {
      sword: n > 0, flute: n >= 35, boots: n >= 20, key: 0, valveKey: false,
      bow: n >= 12, arrows: n >= 12 ? 8 : 0, shield: n >= 16,
    },
  };
  game.loadLevel(n);
} else if (game.demo) {
  game.startDemo();
}

// fixed 60 Hz simulation, rendering at display rate
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(now) {
  pollGamepads();
  acc += Math.min((now - last) / 1000, 0.1);
  last = now;
  while (acc >= STEP) {
    game.update(STEP);
    input.update();
    acc -= STEP;
  }
  game.draw();
  touch.draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
