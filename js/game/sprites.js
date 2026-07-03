// Articulated character rendering + keyframe animation.
//
// Instead of static rectangles, every character is an articulated figure
// (head / torso / two 2-segment arms / two 2-segment legs) posed by joint
// angles. Animations are small sets of keyframe poses interpolated with
// smoothstep easing, which gives the fluid, weighty "rotoscoped" motion the
// cinematic-platformer genre is known for — entirely in code.
//
// Swapping in real sprite sheets later: see SpriteSheets at the bottom.
// If a sheet is registered for an animation, it is drawn instead of the
// procedural figure; nothing else in the game needs to change.

// --- Proportions (px, figure ~66 tall, defined facing right) ---
const THIGH = 16, SHIN = 15, TORSO = 22, HEAD_R = 6.5, NECK = 3;
const UARM = 12, FARM = 12, SWORD_LEN = 34;

// Base pose. Angles in radians measured from "straight down"; positive
// swings the limb forward (toward facing). Knee/elbow angles are relative
// to the parent segment.
const BASE = {
  root: { x: 0, y: 0 },  // extra draw offset (used by climb / death slump)
  hipY: 31,              // hip height above the feet anchor
  lean: 0.05,            // torso tilt, + leans forward
  head: 0,
  lArm: [0.18, 0.12], rArm: [-0.2, 0.18],
  lLeg: [0.08, -0.12], rLeg: [-0.08, -0.1],
  sword: null,           // sword angle (0 = level, + = tip up) or null
};

function P(o = {}) {
  const p = { ...BASE, root: { ...BASE.root }, lArm: [...BASE.lArm], rArm: [...BASE.rArm], lLeg: [...BASE.lLeg], rLeg: [...BASE.rLeg] };
  for (const k of Object.keys(o)) {
    if (k === 'root') p.root = { ...p.root, ...o.root };
    else if (Array.isArray(o[k])) p[k] = [...o[k]];
    else p[k] = o[k];
  }
  return p;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

function lerpPose(a, b, t) {
  const s = (x, y) => lerp(x, y, t);
  return {
    root: { x: s(a.root.x, b.root.x), y: s(a.root.y, b.root.y) },
    hipY: s(a.hipY, b.hipY), lean: s(a.lean, b.lean), head: s(a.head, b.head),
    lArm: [s(a.lArm[0], b.lArm[0]), s(a.lArm[1], b.lArm[1])],
    rArm: [s(a.rArm[0], b.rArm[0]), s(a.rArm[1], b.rArm[1])],
    lLeg: [s(a.lLeg[0], b.lLeg[0]), s(a.lLeg[1], b.lLeg[1])],
    rLeg: [s(a.rLeg[0], b.rLeg[0]), s(a.rLeg[1], b.rLeg[1])],
    sword: a.sword === null || b.sword === null ? (t < 0.5 ? a.sword : b.sword) : s(a.sword, b.sword),
  };
}

// --- Animation definitions: { loop, frames: [{ d: seconds, p: pose }] } ---
export const ANIMS = {
  idle: { loop: true, frames: [
    { d: 1.0, p: P({ hipY: 31, lean: 0.04 }) },
    { d: 1.0, p: P({ hipY: 30.2, lean: 0.07, lArm: [0.22, 0.16], rArm: [-0.24, 0.2] }) },
  ]},
  walk: { loop: true, frames: [ // careful step: slow, low, deliberate
    { d: 0.17, p: P({ hipY: 29.5, lean: 0.12, lLeg: [0.42, -0.2], rLeg: [-0.3, -0.3], lArm: [-0.25, 0.1], rArm: [0.3, 0.2] }) },
    { d: 0.17, p: P({ hipY: 30.2, lean: 0.1, lLeg: [0.05, -0.35], rLeg: [-0.02, -0.12], lArm: [0, 0.12], rArm: [0.05, 0.15] }) },
    { d: 0.17, p: P({ hipY: 29.5, lean: 0.12, lLeg: [-0.3, -0.3], rLeg: [0.42, -0.2], lArm: [0.3, 0.2], rArm: [-0.25, 0.1] }) },
    { d: 0.17, p: P({ hipY: 30.2, lean: 0.1, lLeg: [-0.02, -0.12], rLeg: [0.05, -0.35], lArm: [0.05, 0.15], rArm: [0, 0.12] }) },
  ]},
  run: { loop: true, frames: [
    { d: 0.09, p: P({ hipY: 29, lean: 0.38, lLeg: [0.95, -0.35], rLeg: [-0.8, -1.15], lArm: [-0.9, 0.9], rArm: [0.85, 1.0] }) },
    { d: 0.09, p: P({ hipY: 30, lean: 0.36, lLeg: [0.45, -0.8], rLeg: [-0.25, -0.5], lArm: [-0.4, 0.7], rArm: [0.4, 0.8] }) },
    { d: 0.09, p: P({ hipY: 28.5, lean: 0.4, lLeg: [-0.15, -0.9], rLeg: [0.35, -0.15], lArm: [0.2, 0.6], rArm: [-0.2, 0.7] }) },
    { d: 0.09, p: P({ hipY: 29, lean: 0.38, lLeg: [-0.8, -1.15], rLeg: [0.95, -0.35], lArm: [0.85, 1.0], rArm: [-0.9, 0.9] }) },
    { d: 0.09, p: P({ hipY: 30, lean: 0.36, lLeg: [-0.25, -0.5], rLeg: [0.45, -0.8], lArm: [0.4, 0.8], rArm: [-0.4, 0.7] }) },
    { d: 0.09, p: P({ hipY: 28.5, lean: 0.4, lLeg: [0.35, -0.15], rLeg: [-0.15, -0.9], lArm: [-0.2, 0.7], rArm: [0.2, 0.6] }) },
  ]},
  fightWalk: { loop: true, frames: [ // sideways shuffle with sword up
    { d: 0.16, p: P({ hipY: 29.5, lean: 0.18, lLeg: [0.5, -0.15], rLeg: [-0.35, -0.2], lArm: [-0.55, -0.25], rArm: [1.25, 0.42], sword: 0.35 }) },
    { d: 0.16, p: P({ hipY: 30, lean: 0.16, lLeg: [0.25, -0.3], rLeg: [-0.1, -0.15], lArm: [-0.5, -0.3], rArm: [1.2, 0.5], sword: 0.3 }) },
  ]},
  crouch: { loop: true, frames: [
    { d: 0.6, p: P({ hipY: 15, lean: 0.55, head: -0.25, lLeg: [1.15, -2.0], rLeg: [-0.45, -1.15], lArm: [0.5, 0.7], rArm: [0.2, 0.9] }) },
    { d: 0.6, p: P({ hipY: 15.5, lean: 0.52, head: -0.22, lLeg: [1.15, -2.0], rLeg: [-0.45, -1.15], lArm: [0.55, 0.72], rArm: [0.25, 0.9] }) },
  ]},
  crouchWalk: { loop: true, frames: [
    { d: 0.2, p: P({ hipY: 16, lean: 0.6, head: -0.25, lLeg: [1.2, -1.9], rLeg: [-0.5, -1.0], lArm: [-0.2, 0.6], rArm: [0.5, 0.8] }) },
    { d: 0.2, p: P({ hipY: 16, lean: 0.6, head: -0.25, lLeg: [0.3, -1.5], rLeg: [0.5, -1.6], lArm: [0.3, 0.6], rArm: [-0.1, 0.8] }) },
    { d: 0.2, p: P({ hipY: 16, lean: 0.6, head: -0.25, lLeg: [-0.5, -1.0], rLeg: [1.2, -1.9], lArm: [0.5, 0.8], rArm: [-0.2, 0.6] }) },
    { d: 0.2, p: P({ hipY: 16, lean: 0.6, head: -0.25, lLeg: [0.5, -1.6], rLeg: [0.3, -1.5], lArm: [-0.1, 0.8], rArm: [0.3, 0.6] }) },
  ]},
  jump: { loop: false, frames: [ // standing jump: coil then extend
    { d: 0.07, p: P({ hipY: 21, lean: 0.35, lLeg: [0.8, -1.5], rLeg: [-0.4, -1.1], lArm: [-0.7, 0.2], rArm: [-0.8, 0.3] }) },
    { d: 0.2, p: P({ hipY: 32, lean: 0.12, lLeg: [0.35, -0.25], rLeg: [-0.35, -0.7], lArm: [1.9, 0.5], rArm: [1.6, 0.6] }) },
    { d: 0.3, p: P({ hipY: 31, lean: 0.08, lLeg: [0.25, -0.5], rLeg: [-0.2, -0.6], lArm: [0.9, 0.4], rArm: [0.6, 0.5] }) },
  ]},
  runJump: { loop: false, frames: [ // long leap: full split stretch
    { d: 0.12, p: P({ hipY: 30, lean: 0.42, lLeg: [1.25, -0.15], rLeg: [-1.05, -0.85], lArm: [-1.0, 0.6], rArm: [1.15, 0.7] }) },
    { d: 0.25, p: P({ hipY: 31, lean: 0.3, lLeg: [1.05, -0.3], rLeg: [-0.85, -0.6], lArm: [-0.7, 0.5], rArm: [0.9, 0.6] }) },
    { d: 0.3, p: P({ hipY: 30, lean: 0.2, lLeg: [0.5, -0.7], rLeg: [-0.3, -0.5], lArm: [0.3, 0.5], rArm: [0.2, 0.6] }) },
  ]},
  fall: { loop: true, frames: [
    { d: 0.22, p: P({ hipY: 31, lean: -0.08, lLeg: [0.35, -0.5], rLeg: [-0.25, -0.35], lArm: [2.5, 0.4], rArm: [2.2, 0.3] }) },
    { d: 0.22, p: P({ hipY: 31, lean: -0.12, lLeg: [0.25, -0.4], rLeg: [-0.35, -0.5], lArm: [2.2, 0.5], rArm: [2.55, 0.35] }) },
  ]},
  land: { loop: false, frames: [
    { d: 0.1, p: P({ hipY: 18, lean: 0.5, head: -0.2, lLeg: [0.95, -1.8], rLeg: [-0.5, -1.2], lArm: [0.6, 0.5], rArm: [0.3, 0.6] }) },
    { d: 0.16, p: P({ hipY: 28, lean: 0.15 }) },
  ]},
  swim: { loop: true, frames: [ // breaststroke sweep
    { d: 0.3, p: P({ hipY: 30, lean: 0.85, head: -0.5, lArm: [2.2, 0.6], rArm: [1.9, 0.5], lLeg: [0.6, -0.9], rLeg: [-0.2, -0.5] }) },
    { d: 0.3, p: P({ hipY: 30, lean: 0.8, head: -0.5, lArm: [0.9, 0.3], rArm: [0.6, 0.4], lLeg: [-0.2, -0.4], rLeg: [0.55, -0.85] }) },
  ]},
  hang: { loop: true, frames: [ // both hands on the ledge overhead
    { d: 0.7, p: P({ hipY: 31, lean: 0.1, head: 0.35, lArm: [2.85, 0.25], rArm: [3.0, -0.1], lLeg: [0.2, -0.45], rLeg: [-0.12, -0.3] }) },
    { d: 0.7, p: P({ hipY: 31, lean: 0.13, head: 0.32, lArm: [2.9, 0.2], rArm: [3.02, -0.12], lLeg: [0.12, -0.35], rLeg: [-0.2, -0.4] }) },
  ]},
  climb: { loop: false, frames: [ // hang -> muscle up -> knee on ledge -> stand
    { d: 0.18, p: P({ root: { x: 0, y: 0 }, hipY: 31, lean: 0.15, head: 0.3, lArm: [2.85, 0.25], rArm: [3.0, -0.1], lLeg: [0.25, -0.5], rLeg: [-0.1, -0.3] }) },
    { d: 0.2, p: P({ root: { x: 5, y: -22 }, hipY: 26, lean: 0.5, head: 0.1, lArm: [2.2, 0.9], rArm: [2.4, 0.7], lLeg: [1.3, -1.6], rLeg: [0.1, -0.6] }) },
    { d: 0.2, p: P({ root: { x: 13, y: -42 }, hipY: 18, lean: 0.62, head: -0.1, lArm: [1.0, 0.8], rArm: [0.7, 0.9], lLeg: [1.25, -2.0], rLeg: [-0.3, -1.1] }) },
    { d: 0.17, p: P({ root: { x: 20, y: -52 }, hipY: 29, lean: 0.12 }) },
  ]},
  swordIdle: { loop: true, frames: [ // en garde
    { d: 0.5, p: P({ hipY: 29.5, lean: 0.2, lLeg: [0.5, -0.2], rLeg: [-0.45, -0.25], lArm: [-0.55, -0.3], rArm: [1.15, 0.5], sword: 0.3 }) },
    { d: 0.5, p: P({ hipY: 28.8, lean: 0.22, lLeg: [0.5, -0.22], rLeg: [-0.45, -0.28], lArm: [-0.5, -0.32], rArm: [1.2, 0.44], sword: 0.38 }) },
  ]},
  strike: { loop: false, frames: [ // wind-up, lunge, held extension, recover
    { d: 0.14, p: P({ hipY: 29, lean: 0.05, lLeg: [0.4, -0.2], rLeg: [-0.5, -0.35], lArm: [-0.6, -0.3], rArm: [2.5, 1.2], sword: 1.5 }) },
    { d: 0.1, p: P({ hipY: 27, lean: 0.55, lLeg: [0.85, -0.5], rLeg: [-0.75, -0.2], lArm: [-0.9, -0.2], rArm: [1.62, 0.05], sword: -0.06 }) },
    { d: 0.1, p: P({ hipY: 27, lean: 0.58, lLeg: [0.85, -0.5], rLeg: [-0.75, -0.2], lArm: [-0.9, -0.2], rArm: [1.6, 0.02], sword: 0 }) },
    { d: 0.14, p: P({ hipY: 29.5, lean: 0.2, lLeg: [0.5, -0.2], rLeg: [-0.45, -0.25], lArm: [-0.55, -0.3], rArm: [1.15, 0.5], sword: 0.3 }) },
  ]},
  parry: { loop: false, frames: [ // blade snaps vertical
    { d: 0.08, p: P({ hipY: 29, lean: 0.1, lLeg: [0.4, -0.2], rLeg: [-0.5, -0.3], lArm: [-0.5, -0.3], rArm: [1.35, 0.75], sword: 1.35 }) },
    { d: 0.26, p: P({ hipY: 29, lean: 0.08, lLeg: [0.4, -0.2], rLeg: [-0.5, -0.3], lArm: [-0.5, -0.3], rArm: [1.4, 0.8], sword: 1.42 }) },
  ]},
  hurt: { loop: false, frames: [
    { d: 0.09, p: P({ hipY: 29, lean: -0.35, head: -0.3, lArm: [1.1, 0.6], rArm: [0.9, 0.7], lLeg: [-0.2, -0.3], rLeg: [0.3, -0.4] }) },
    { d: 0.28, p: P({ hipY: 30, lean: -0.1, head: -0.1, lArm: [0.5, 0.4], rArm: [0.3, 0.5] }) },
  ]},
  die: { loop: false, frames: [
    { d: 0.14, p: P({ hipY: 28, lean: -0.3, head: -0.35, lArm: [1.4, 0.5], rArm: [1.2, 0.6] }) },
    { d: 0.2, p: P({ hipY: 18, lean: 0.35, head: 0.3, lLeg: [0.9, -1.7], rLeg: [-0.5, -1.3], lArm: [0.8, 0.6], rArm: [0.6, 0.7] }) },
    { d: 0.24, p: P({ root: { x: 6, y: 0 }, hipY: 9, lean: 1.05, head: 0.5, lLeg: [1.0, -0.7], rLeg: [0.6, -0.4], lArm: [1.3, 0.4], rArm: [1.5, 0.3] }) },
    { d: 0.4, p: P({ root: { x: 10, y: 0 }, hipY: 5, lean: 1.45, head: 0.6, lLeg: [1.25, -0.2], rLeg: [1.05, -0.15], lArm: [1.8, 0.15], rArm: [2.1, 0.1] }) },
  ]},
  drink: { loop: false, frames: [
    { d: 0.22, p: P({ hipY: 20, lean: 0.45, head: -0.2, lLeg: [1.0, -1.8], rLeg: [-0.5, -1.2], lArm: [0.4, 0.6], rArm: [1.5, 1.4] }) },
    { d: 0.5, p: P({ hipY: 20, lean: 0.3, head: -0.55, lLeg: [1.0, -1.8], rLeg: [-0.5, -1.2], lArm: [0.4, 0.6], rArm: [2.5, 2.2] }) },
    { d: 0.22, p: P({ hipY: 28, lean: 0.1 }) },
  ]},
  lever: { loop: false, frames: [
    { d: 0.18, p: P({ hipY: 30, lean: 0.25, lArm: [0.1, 0.2], rArm: [2.2, 0.6] }) },
    { d: 0.24, p: P({ hipY: 27, lean: 0.4, lArm: [0.2, 0.3], rArm: [1.0, 0.4] }) },
  ]},
  cast: { loop: false, frames: [ // sorcerer telegraph
    { d: 0.3, p: P({ hipY: 30, lean: -0.15, lArm: [2.7, 0.4], rArm: [2.9, 0.2], head: -0.2 }) },
    { d: 0.2, p: P({ hipY: 29, lean: 0.3, lArm: [1.5, 0.05], rArm: [1.55, 0.0], head: 0.1 }) },
  ]},
  victory: { loop: true, frames: [
    { d: 0.6, p: P({ hipY: 31, lean: -0.05, lArm: [2.9, 0.3], rArm: [3.0, 0.2] }) },
    { d: 0.6, p: P({ hipY: 30.4, lean: -0.02, lArm: [2.8, 0.35], rArm: [2.9, 0.25] }) },
  ]},
};

export class Animator {
  constructor(name = 'idle') { this.name = name; this.t = 0; this.speed = 1; this.done = false; }

  set(name, { restart = false, speed = 1 } = {}) {
    if (this.name !== name || restart) { this.name = name; this.t = 0; this.done = false; }
    this.speed = speed;
  }

  update(dt) {
    this.t += dt * this.speed;
    const a = ANIMS[this.name];
    if (!a) return;
    const total = a.frames.reduce((s, f) => s + f.d, 0);
    if (a.loop) { this.t %= total; }
    else if (this.t >= total) { this.t = total - 0.0001; this.done = true; }
  }

  get total() {
    const a = ANIMS[this.name];
    return a ? a.frames.reduce((s, f) => s + f.d, 0) : 1;
  }
  get progress() { return Math.min(1, this.t / this.total); }

  pose() {
    const a = ANIMS[this.name] || ANIMS.idle;
    const fr = a.frames;
    let t = this.t, i = 0;
    while (i < fr.length && t > fr[i].d) { t -= fr[i].d; i++; }
    if (i >= fr.length) return fr[fr.length - 1].p;
    const cur = fr[i];
    const nxt = a.loop ? fr[(i + 1) % fr.length] : fr[Math.min(i + 1, fr.length - 1)];
    return lerpPose(cur.p, nxt.p, ease(Math.min(1, t / cur.d)));
  }
}

// --- Figure renderer ---
const dir = (a, l) => [Math.sin(a) * l, Math.cos(a) * l];

function limb(ctx, x, y, a1, a2, l1, l2, w, color) {
  const [dx1, dy1] = dir(a1, l1);
  const kx = x + dx1, ky = y + dy1;
  const [dx2, dy2] = dir(a1 + a2, l2);
  const ex = kx + dx2, ey = ky + dy2;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey);
  ctx.stroke();
  return [ex, ey, kx, ky];
}

function shade(hex, f) {
  // darken/lighten a #rrggbb by factor f
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Draw a figure at feet anchor (fx, fy) in current transform space.
// opts: { pal, facing, anim (Animator) or pose, helmet, hood, cape, flask,
//         sword (override angle/null), ghost, alpha, shadow }
export function drawFigure(ctx, fx, fy, pose, opts = {}) {
  const pal = opts.pal;
  const facing = opts.facing || 1;
  if (SpriteSheets.draw(ctx, fx, fy, opts)) return;

  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(facing, 1);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  else if (pal.ghost) ctx.globalAlpha = 0.82;

  const rx = pose.root.x, ry = pose.root.y;
  const hipX = rx, hipY = -pose.hipY + ry;
  const shX = hipX + Math.sin(pose.lean) * TORSO;
  const shY = hipY - Math.cos(pose.lean) * TORSO;

  const clothDark = shade(pal.cloth, 0.66);
  const skinDark = shade(pal.skin, 0.72);

  // cape (drawn first, behind everything)
  if (opts.cape) {
    ctx.fillStyle = shade(pal.cloth, 0.5);
    ctx.beginPath();
    ctx.moveTo(shX - 2, shY);
    ctx.quadraticCurveTo(shX - 22, hipY, shX - 16 - Math.sin(Date.now() / 300) * 3, 2 + ry);
    ctx.lineTo(shX - 4, hipY + 8);
    ctx.closePath();
    ctx.fill();
  }

  // far limbs (left side = away from viewer when facing right)
  limb(ctx, shX, shY, pose.lArm[0], pose.lArm[1], UARM, FARM, 5, skinDark);
  limb(ctx, hipX, hipY, pose.lLeg[0], pose.lLeg[1], THIGH, SHIN, 7, clothDark);

  // torso
  ctx.strokeStyle = pal.cloth;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(shX, shY); ctx.stroke();
  // sash
  ctx.strokeStyle = pal.sash;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(lerp(hipX, shX, 0.2) - 5, lerp(hipY, shY, 0.25));
  ctx.lineTo(lerp(hipX, shX, 0.75) + 5, lerp(hipY, shY, 0.72));
  ctx.stroke();

  // near leg
  limb(ctx, hipX, hipY, pose.rLeg[0], pose.rLeg[1], THIGH, SHIN, 7, pal.cloth);

  // head
  const ha = pose.lean + pose.head;
  const hx = shX + Math.sin(ha) * (NECK + HEAD_R);
  const hy = shY - Math.cos(ha) * (NECK + HEAD_R);
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(hx, hy, HEAD_R, 0, Math.PI * 2); ctx.fill();
  if (opts.hood) {
    ctx.fillStyle = pal.turban;
    ctx.beginPath();
    ctx.arc(hx - 1, hy - 1, HEAD_R + 2.5, Math.PI * 0.6, Math.PI * 2.25);
    ctx.lineTo(hx - HEAD_R - 4, hy + 6);
    ctx.closePath(); ctx.fill();
  } else if (opts.helmet) {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.arc(hx, hy - 1, HEAD_R + 1.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(hx + HEAD_R - 2.5, hy - 3, 3, 7); // nose guard
  } else {
    // turban band + tail
    ctx.strokeStyle = pal.turban;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(hx, hy - 1.5, HEAD_R - 0.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.strokeStyle = shade(pal.turban, 0.8);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(hx - HEAD_R + 1, hy - 2);
    ctx.quadraticCurveTo(hx - HEAD_R - 5, hy + 3, hx - HEAD_R - 3, hy + 9);
    ctx.stroke();
  }

  // near arm (+ sword / flask)
  const swordAngle = opts.sword !== undefined ? opts.sword : pose.sword;
  const [handX, handY] = limb(ctx, shX, shY, pose.rArm[0], pose.rArm[1], UARM, FARM, 5.5, pal.skin);
  if (swordAngle !== null && swordAngle !== undefined) {
    const tipX = handX + Math.cos(swordAngle) * SWORD_LEN;
    const tipY = handY - Math.sin(swordAngle) * SWORD_LEN;
    ctx.strokeStyle = pal.blade;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(tipX, tipY); ctx.stroke();
    ctx.strokeStyle = '#8a7040';
    ctx.lineWidth = 2;
    const gx = Math.cos(swordAngle + Math.PI / 2) * 4, gy = -Math.sin(swordAngle + Math.PI / 2) * 4;
    ctx.beginPath();
    ctx.moveTo(handX + gx + Math.cos(swordAngle) * 4, handY + gy - Math.sin(swordAngle) * 4);
    ctx.lineTo(handX - gx + Math.cos(swordAngle) * 4, handY - gy - Math.sin(swordAngle) * 4);
    ctx.stroke();
  }
  if (opts.flask) {
    ctx.fillStyle = opts.flask;
    ctx.beginPath(); ctx.arc(handX, handY - 2, 4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

export function drawShadow(ctx, x, y, w, alpha = 0.3) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y, w, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- Sprite-sheet hook -----------------------------------------------------
// To replace the procedural figures with real rotoscoped sprite sheets:
//   SpriteSheets.register('hero', { src: 'assets/hero.png', frameW: 64,
//     frameH: 80, anims: { run: { row: 0, frames: 8, fps: 12 }, ... } });
// drawFigure() will then blit frames instead of drawing the skeleton for any
// entity whose opts.sheet matches a registered sheet id.
export const SpriteSheets = {
  sheets: {},
  register(id, def) {
    const img = new Image();
    img.src = def.src;
    this.sheets[id] = { ...def, img, ready: false };
    img.onload = () => { this.sheets[id].ready = true; };
  },
  draw(ctx, fx, fy, opts) {
    const sh = opts.sheet && this.sheets[opts.sheet];
    if (!sh || !sh.ready || !opts.animator) return false;
    const an = sh.anims[opts.animator.name];
    if (!an) return false;
    const idx = Math.floor(opts.animator.t * (an.fps || 12)) % an.frames;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(opts.facing || 1, 1);
    ctx.drawImage(sh.img, idx * sh.frameW, an.row * sh.frameH, sh.frameW, sh.frameH,
      -sh.frameW / 2, -sh.frameH, sh.frameW, sh.frameH);
    ctx.restore();
    return true;
  },
};
