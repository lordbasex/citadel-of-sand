// Global constants: canvas, tiles, physics tuning, palettes, timing.
// All gameplay tuning lives here so the feel can be adjusted in one place.

export const VIEW_W = 960;
export const VIEW_H = 540;
export const TILE = 40;

// Player body (pixels)
export const BODY_W = 22;
export const BODY_H = 66;
export const CROUCH_H = 38;

export const PHYS = {
  gravity: 1900,
  maxFall: 950,
  runSpeed: 262,        // ~6.5 tiles/s
  walkSpeed: 92,        // careful step
  crouchSpeed: 70,
  fightSpeed: 118,      // shuffle speed while sword is drawn
  accel: 2100,
  friction: 2400,
  airAccel: 1150,
  jumpVel: 585,         // standing jump
  runJumpVel: 545,      // running jump (flatter, longer)
  coyoteTime: 0.10,
  jumpBuffer: 0.14,
  grabReach: 17,        // vertical tolerance when catching a ledge (px)
  safeFall: 3.4,        // tiles: falls beyond this cost 1 hp
  deadlyFall: 6.6,      // tiles: falls beyond this kill outright
};

export const GAME_TIME = 45 * 60;       // starting sand: 45:00
export const TIME_PER_LEVEL = 90;        // sand gained per completed level
export const TIME_CAP = 99 * 60 + 59;    // the HUD shows up to 99:59
export const RETRY_TIME = 12 * 60;       // minimum sand on a continue/retry
export const RETRY_TIME_PER_LEVEL = 7 * 60; // legacy: still used as a floor factor

// Water
export const WATER = {
  gravity: 320, maxSink: 170, swimSpeed: 140, strokeVel: 235, strokeCd: 0.22,
  oxygen: 12,          // seconds of breath
  drownTick: 1.5,      // damage cadence once out of air
};

// Items ("la bodega"). Icons are drawn procedurally in ui.js.
export const ITEM_IDS = ['sword', 'flute', 'boots', 'key', 'valveKey'];
export const FLUTE = { charm: 10, cooldown: 25, range: 6 };   // tiles / seconds
export const BOOTS = { jumpMul: 1.14, runJumpMul: 1.12 };

export const MAX_HP_CAP = 6;
export const START_HP = 3;

// Combat timing (seconds)
export const COMBAT = {
  strikeWind: 0.14,   // wind-up before the blade goes live
  strikeHit: 0.10,    // active window
  strikeRecover: 0.24,
  parryWindow: 0.30,
  parryStagger: 0.62, // how long a parried attacker is open
  riposteWindow: 0.55,
  hurtIframes: 0.85,
  range: 55,          // px reach of a sword strike
  lunge: 115,         // forward speed during a strike's active frames
  engageDist: 54,     // preferred duel spacing
};

// Dusk-desert palette. Levels can override `wall`, `wallDark`, `mortar`, `bg`, `sky`.
export const PAL = {
  sky0: '#151030', sky1: '#3a2145', sky2: '#b4562e',
  wall: '#8a6a4a', wallDark: '#6e5138', wallLight: '#9d7d59',
  mortar: '#4a3626', bgWall: '#3a2c20', bgWallDark: '#2c2018',
  torch: '#ffb347', flame: '#ff8c2e',
  brass: '#c9963c', turquoise: '#3ec6b8',
  blood: '#c8a06a',                        // "blood" is sand in this cursed city
  hero: { skin: '#d9a066', cloth: '#e8e0d0', sash: '#b03030', turban: '#efe6d4', blade: '#dfe6ee' },
  recruit: { skin: '#c98f5a', cloth: '#4a6086', sash: '#2c3a55', turban: '#5d759e', blade: '#b8c0cc' },
  guard:   { skin: '#c98f5a', cloth: '#35508c', sash: '#c9963c', turban: '#8a6420', blade: '#cdd5df' },
  elite:   { skin: '#b57f4e', cloth: '#8c2f35', sash: '#c9963c', turban: '#3a3a44', blade: '#dfe6ee' },
  wraith:  { skin: '#cbb489', cloth: '#b9a077', sash: '#8f7a52', turban: '#cbb489', blade: '#e8d9ae', ghost: true },
  shadow:  { skin: '#2a2233', cloth: '#3a2d4d', sash: '#6a3fa0', turban: '#2a2233', blade: '#8a7fd0', ghost: true },
  boss:    { skin: '#b78a5c', cloth: '#1e1626', sash: '#7a3fa0', turban: '#0f0b16', blade: '#b48ce8' },
};

// Enemy tier definitions: hp, aggression, parry skill, decision cadence.
export const TIERS = {
  recruit: { hp: 2, strike: 0.34, parry: 0.10, decide: 0.95, speed: 82,  score: 1 },
  guard:   { hp: 3, strike: 0.46, parry: 0.26, decide: 0.72, speed: 96,  score: 2 },
  elite:   { hp: 4, strike: 0.55, parry: 0.46, decide: 0.55, speed: 108, score: 3 },
  wraith:  { hp: 2, strike: 0.50, parry: 0.18, decide: 0.62, speed: 104, score: 2 },
  shadow:  { hp: 4, strike: 0.62, parry: 0.52, decide: 0.50, speed: 118, score: 5 },
  boss:    { hp: 6, strike: 0.60, parry: 0.55, decide: 0.52, speed: 112, score: 10 },
};

export const STORAGE_KEY = 'citadel-of-sand-v1';
