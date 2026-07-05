// HUD, menus, screens, and the letterboxed cutscene player.

import { VIEW_W, VIEW_H, GAME_TIME } from '../config.js';
import { input } from '../engine/input.js';
import { audio } from '../engine/audio.js';
import { L, levelTxt, sceneTxt } from '../lang.js';
import { padLabel } from '../engine/gamepad.js';
import { settings } from '../settings.js';

const W = VIEW_W, H = VIEW_H;
const SERIF = 'Georgia, "Times New Roman", serif';

export function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function text(ctx, str, x, y, size, color = '#efe6d4', align = 'center', weight = '') {
  ctx.font = `${weight} ${size}px ${SERIF}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrapLines(ctx, str, maxW, size) {
  ctx.font = `${size}px ${SERIF}`;
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w;
    if (ctx.measureText(trial).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = trial;
  }
  if (cur) lines.push(cur);
  return lines;
}

// --- HUD --------------------------------------------------------------------
function drawVial(ctx, x, y, filled, big = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#d24545' : 'rgba(60,30,30,0.8)';
  ctx.strokeStyle = 'rgba(20,10,10,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(10, 0);
  ctx.lineTo(5, 12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(2, 2, 2.5, 3);
  }
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const p = game.player;
  // bottom bar
  const g = ctx.createLinearGradient(0, H - 42, 0, H);
  g.addColorStop(0, 'rgba(8,4,14,0)');
  g.addColorStop(1, 'rgba(8,4,14,0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 42, W, 42);

  // player vials
  for (let i = 0; i < p.maxHp; i++) drawVial(ctx, 14 + i * 16, H - 22, i < p.hp);

  // enemy vials while dueling
  const e = p.engaged;
  if (e && e.alive) {
    for (let i = 0; i < e.stats.hp; i++) drawVial(ctx, W - 26 - i * 16, H - 22, i < e.hp);
    text(ctx, e.isBoss ? 'MALIKH' : '', W - 20, H - 34, 13, '#c88ae8', 'right');
  }

  // timer
  const t = game.timeLeft;
  const low = t < 300;
  const crit = t < 60;
  const pulse = crit && Math.floor(t * 2) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = 0.92;
  const col = pulse ? '#ff6a5e' : low ? '#ffb347' : '#efe6d4';
  // little hourglass icon
  const hx = W / 2 - 34, hy = 20;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 7); ctx.lineTo(hx + 5, hy - 7);
  ctx.moveTo(hx - 5, hy + 7); ctx.lineTo(hx + 5, hy + 7);
  ctx.moveTo(hx - 4, hy - 7); ctx.lineTo(hx + 4, hy + 7);
  ctx.moveTo(hx + 4, hy - 7); ctx.lineTo(hx - 4, hy + 7);
  ctx.stroke();
  text(ctx, fmtTime(t), W / 2 + 8, 21, 24, col, 'center', 'bold');
  ctx.restore();

  // demo mode chip + input visualizer (demo always shows it; players can
  // enable it in Settings to stream/record their gameplay)
  if (game.demo) {
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(Date.now() / 350);
    text(ctx, L.demoChip, 70, 21, 17, '#3ec6b8', 'center', 'bold');
    ctx.globalAlpha = 0.8;
    text(ctx, L.demoStop, 70, 40, 11, '#8b7a94');
    ctx.globalAlpha = 1;
  }
  if (game.demo || settings.showInputs) drawDemoKeys(ctx);

  // level banner
  if (game.bannerT > 0) {
    const a = Math.min(1, game.bannerT);
    ctx.globalAlpha = a;
    text(ctx, `${game.levelIndex + 1}. ${levelTxt(game.levelIndex, game.level.def).name}`, W / 2, 56, 19, '#c9963c');
    ctx.globalAlpha = 1;
  }

  // potion buff clocks under the hearts — a shrinking ring with the seconds left
  let bx = 22;
  if (p.strengthT > 0) { drawBuffClock(ctx, bx, H - 58, p.strengthT, 10, '#ff7a3a', L.buffStrength); bx += 78; }
  if (p.invisT > 0) drawBuffClock(ctx, bx, H - 58, p.invisT, 10, '#cfd5ff', L.buffInvis);

  // item hotbar (bottom-center) + oxygen while diving
  drawHotbar(ctx, game);
  const p2 = game.player;
  if (p2.oxygen !== undefined && p2.oxygen < 11.9) {
    const frac = Math.max(0, p2.oxygen / 12);
    const bw = 120;
    ctx.fillStyle = 'rgba(8,4,14,0.6)';
    ctx.fillRect(W / 2 - bw / 2 - 2, 36, bw + 4, 10);
    ctx.fillStyle = frac < 0.3 ? '#ff6a5e' : '#41a8ff';
    ctx.fillRect(W / 2 - bw / 2, 38, bw * frac, 6);
  }

  // hint toast
  if (game.hintT > 0 && game.hintText) {
    const a = Math.min(1, game.hintT * 2);
    ctx.globalAlpha = a * 0.95;
    ctx.font = `16px ${SERIF}`;
    const w = ctx.measureText(game.hintText).width + 30;
    ctx.fillStyle = 'rgba(8,4,14,0.8)';
    ctx.fillRect(W / 2 - w / 2, H - 92, w, 30);
    ctx.strokeStyle = 'rgba(201,150,60,0.5)';
    ctx.strokeRect(W / 2 - w / 2, H - 92, w, 30);
    text(ctx, game.hintText, W / 2, H - 77, 16, '#efe6d4');
    ctx.globalAlpha = 1;
  }
}

function drawBuffClock(ctx, x, y, t, max, color, label) {
  const frac = Math.max(0, Math.min(1, t / max));
  const blink = t < 2.5 && Math.floor(t * 4) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.35 : 0.92;
  ctx.fillStyle = 'rgba(8,4,14,0.6)';
  ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
  text(ctx, Math.ceil(t), x, y + 1, 12, color, 'center', 'bold');
  text(ctx, label, x + 18, y + 1, 10, color, 'left', 'bold');
  ctx.restore();
}

// --- input visualizer ---------------------------------------------------------
// Shows which keys are being "pressed" — by the demo autopilot, or by the
// player (keyboard, gamepad or touch) when enabled in Settings.
// Held actions light while held; taps (strike/parry/jump) glow ~0.25s.
function keyLit(action) {
  if (input.down(action)) return true;
  const t = input.pressedAt[action];
  return t !== undefined && performance.now() - t < 250;
}

function drawKeycap(ctx, x, y, w, h, label, cap, lit) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fillStyle = lit ? 'rgba(62,198,184,0.92)' : 'rgba(16,12,26,0.55)';
  ctx.fill();
  ctx.strokeStyle = lit ? '#c8fff4' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + (cap ? h / 2 - 5 : h / 2), 13, lit ? '#06231d' : '#cfc4b0', 'center', 'bold');
  if (cap) text(ctx, cap, x + w / 2, y + h - 8, 8, lit ? '#06231d' : '#8b7a94');
}

export function drawDemoKeys(ctx) {
  const kw = 34, kh = 32, gap = 6;
  const px = W - 226, py = 50;
  // backdrop
  ctx.beginPath();
  ctx.roundRect(px - 8, py - 8, 220, kh * 2 + gap + 16, 8);
  ctx.fillStyle = 'rgba(8,4,14,0.4)';
  ctx.fill();
  // row 1: shift + action keys
  drawKeycap(ctx, px, py, 52, kh, '⇧', L.keyCaps.careful, keyLit('careful'));
  drawKeycap(ctx, px + 52 + gap, py, kw, kh, 'J', L.keyCaps.strike, keyLit('attack'));
  drawKeycap(ctx, px + 52 + (kw + gap) * 1 + gap, py, kw, kh, 'K', L.keyCaps.parry, keyLit('parry'));
  drawKeycap(ctx, px + 52 + (kw + gap) * 2 + gap, py, kw, kh, 'E', L.keyCaps.act, keyLit('action'));
  // row 2: arrows + space
  const y2 = py + kh + gap;
  drawKeycap(ctx, px, y2, kw, kh, '←', null, keyLit('left'));
  drawKeycap(ctx, px + (kw + gap), y2, kw, kh, '↓', null, keyLit('down'));
  drawKeycap(ctx, px + (kw + gap) * 2, y2, kw, kh, '→', null, keyLit('right'));
  drawKeycap(ctx, px + (kw + gap) * 3, y2, 86, kh, '␣', L.keyCaps.jump, keyLit('jump'));
}

// --- items: icons, hotbar, and the bodega panel --------------------------------
function drawItemIcon(ctx, id, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  if (id === 'sword') {
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(8, -8); ctx.stroke();
    ctx.strokeStyle = '#8a7040'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-2, 8); ctx.moveTo(-8, 8); ctx.lineTo(-11, 11); ctx.stroke();
  } else if (id === 'flute') {
    ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-9, 4); ctx.lineTo(9, -4); ctx.stroke();
    ctx.fillStyle = '#5c4020';
    for (const fx of [-4, 0, 4]) { ctx.beginPath(); ctx.arc(fx, -fx * 0.4, 1.4, 0, Math.PI * 2); ctx.fill(); }
  } else if (id === 'boots') {
    ctx.fillStyle = '#3ec6b8';
    ctx.fillRect(-8, -7, 5, 11); ctx.fillRect(-8, 2, 11, 4);
    ctx.fillRect(2, -7, 5, 11); ctx.fillRect(2, 2, 11, 4);
  } else if (id === 'key') {
    ctx.strokeStyle = '#ffd050'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(-4, -3, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(8, 7); ctx.moveTo(4, 8); ctx.lineTo(7, 4); ctx.stroke();
  } else if (id === 'valveKey') {
    ctx.strokeStyle = '#41a8ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 8); ctx.moveTo(-3, 8); ctx.lineTo(3, 8); ctx.stroke();
  } else if (id === 'bow') {
    ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 9, -Math.PI * 0.38, Math.PI * 0.38); ctx.stroke();
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(3.4, -8.3); ctx.lineTo(3.4, 8.3); ctx.stroke();
    ctx.strokeStyle = '#efe6d4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(6, 0); ctx.stroke();
  } else if (id === 'arrows') {
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 2;
    for (const off of [-4, 2]) {
      ctx.beginPath(); ctx.moveTo(off - 5, 8); ctx.lineTo(off + 5, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(off + 5, -6); ctx.lineTo(off + 1, -5); ctx.moveTo(off + 5, -6); ctx.lineTo(off + 5, -2); ctx.stroke();
    }
  } else if (id === 'shield') {
    ctx.fillStyle = '#8d8272'; ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -9); ctx.lineTo(8, -5); ctx.lineTo(8, 2);
    ctx.quadraticCurveTo(8, 8, 0, 10);
    ctx.quadraticCurveTo(-8, 8, -8, 2); ctx.lineTo(-8, -5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9963c';
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawHotbar(ctx, game) {
  const items = game.carry.items || {};
  const p = game.player;
  const owned = ['sword', 'bow', 'shield', 'flute', 'boots', 'key', 'valveKey'].filter(id =>
    id === 'key' ? (items.key || 0) > 0 : items[id]);
  if (!owned.length) return;
  const s = 34, gap = 6;
  const total = owned.length * (s + gap) - gap;
  let x = W / 2 - total / 2;
  game.hotbarRects = [];
  for (const id of owned) {
    game.hotbarRects.push({ id, x, y: H - 44, w: s, h: s });
    // the equipped weapon glows; Q swaps between sword and bow
    const active = items.bow && p &&
      ((id === 'sword' && p.activeWeapon === 'sword') || (id === 'bow' && p.activeWeapon === 'bow'));
    ctx.fillStyle = active ? 'rgba(62,42,14,0.8)' : 'rgba(8,4,14,0.55)';
    ctx.beginPath(); ctx.roundRect(x, H - 44, s, s, 6); ctx.fill();
    ctx.strokeStyle = active ? '#ffd050' : 'rgba(201,150,60,0.4)';
    ctx.lineWidth = active ? 2 : 1.5; ctx.stroke();
    drawItemIcon(ctx, id, x + s / 2, H - 44 + s / 2, 0.95);
    if (id === 'bow') {
      const n = items.arrows || 0;
      text(ctx, '×' + n, x + s - 5, H - 44 + s - 6, 10.5, n > 0 ? '#d8c8a0' : '#ff6a5e', 'right', 'bold');
    }
    if (active) text(ctx, 'Q', x + 6, H - 44 + 10, 9, '#ffd050', 'left', 'bold');
    if (id === 'key' && items.key > 1) {
      text(ctx, '×' + items.key, x + s - 6, H - 44 + s - 7, 11, '#ffd050', 'right', 'bold');
    }
    if (id === 'flute') {
      const cd = game.player.fluteCd || 0;
      if (cd > 0) {
        ctx.fillStyle = 'rgba(10,6,18,0.72)';
        ctx.beginPath(); ctx.roundRect(x, H - 44, s, s, 6); ctx.fill();
        text(ctx, Math.ceil(cd), x + s / 2, H - 44 + s / 2, 14, '#c88ae8', 'center', 'bold');
      } else {
        text(ctx, 'F', x + s - 7, H - 44 + 9, 10, '#c88ae8', 'right', 'bold');
      }
    }
    x += s + gap;
  }
}

export function drawInventory(ctx, game) {
  const items = game.carry.items || {};
  ctx.fillStyle = 'rgba(6,3,10,0.82)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, L.invTitle, W / 2, H * 0.16, 34, '#c9963c', 'center', 'bold');
  const defs = [
    ['sword', items.sword], ['bow', items.bow], ['shield', items.shield],
    ['flute', items.flute], ['boots', items.boots],
    ['key', (items.key || 0) > 0], ['valveKey', items.valveKey],
  ];
  let y = H * 0.23;
  for (const [id, owned] of defs) {
    ctx.globalAlpha = owned ? 1 : 0.28;
    ctx.fillStyle = 'rgba(20,14,30,0.8)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 260, y - 20, 520, 42, 8); ctx.fill();
    drawItemIcon(ctx, id, W / 2 - 232, y, 1.0);
    let name = L.itemNames[id];
    if (id === 'key' && items.key > 1) name += ` ×${items.key}`;
    if (id === 'bow' && owned) name += ` ×${items.arrows || 0}`;
    text(ctx, owned ? name : '— ? —', W / 2 - 205, y - 6, 15, '#ffd9a0', 'left', 'bold');
    text(ctx, owned ? L.itemDescs[id] : L.itemUnknown, W / 2 - 205, y + 11, 12, '#cfc4b0', 'left');
    ctx.globalAlpha = 1;
    y += 51;
  }
  text(ctx, L.invClose, W / 2, H * 0.92, 14, '#6b5d7a');
}

// --- menus -------------------------------------------------------------------
export class Menu {
  constructor(items) {
    this.items = items;
    this.idx = 0;
    this.rects = [];         // touch hit zones, refreshed on every draw
    this.pendingPick = null; // set by tap(), consumed by update()
  }

  update() {
    if (this.pendingPick) {
      const p = this.pendingPick;
      this.pendingPick = null;
      return p;
    }
    if (input.pressed('down')) { this.idx = (this.idx + 1) % this.items.length; audio.sfx('menu'); }
    if (input.pressed('up')) { this.idx = (this.idx + this.items.length - 1) % this.items.length; audio.sfx('menu'); }
    if (input.pressed('confirm') || input.pressed('jump') || input.pressed('attack')) {
      audio.sfx('select');
      return this.items[this.idx].id;
    }
    return null;
  }

  // direct touch: returns true when the tap landed on an item
  tap(x, y) {
    for (let i = 0; i < this.rects.length; i++) {
      const r = this.rects[i];
      if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        this.idx = i;
        this.pendingPick = this.items[i].id;
        audio.sfx('select');
        return true;
      }
    }
    return false;
  }

  draw(ctx, cx, y, spacing = 34) {
    this.rects = [];
    this.items.forEach((it, i) => {
      const sel = i === this.idx;
      if (sel) {
        text(ctx, '❯', cx - ctx.measureText(it.label).width / 2 - 26, y + i * spacing, 18, '#c9963c');
      }
      text(ctx, it.label, cx, y + i * spacing, 20, sel ? '#ffd9a0' : it.dim ? '#6b5d7a' : '#cfc4b0');
      const w = ctx.measureText(it.label).width;
      // generous finger-sized hit zones
      this.rects.push({ x: cx - w / 2 - 40, y: y + i * spacing - spacing / 2, w: w + 80, h: spacing });
    });
  }
}

// --- title screen --------------------------------------------------------------
export function drawTitle(ctx, t, menu, subtitle) {
  // dusk sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#151030'); g.addColorStop(0.6, '#3a2145'); g.addColorStop(1, '#b4562e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = '#efe6d4';
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t + i * 1.7));
    ctx.fillRect((i * 137.5) % W, (i * 71.3) % (H * 0.5), 2, 2);
  }
  ctx.globalAlpha = 1;
  // citadel silhouette
  ctx.fillStyle = '#0d0918';
  ctx.fillRect(W * 0.08, H * 0.72, W * 0.84, H * 0.28);
  for (let x = W * 0.08; x < W * 0.92; x += 26) ctx.fillRect(x, H * 0.72 - 12, 14, 12);
  const tower = (cx, tw, th) => {
    ctx.fillRect(cx - tw / 2, H - th, tw, th);
    ctx.beginPath(); ctx.arc(cx, H - th, tw / 2 + 4, Math.PI, 0); ctx.fill();
  };
  tower(W * 0.2, 44, H * 0.5);
  tower(W * 0.82, 44, H * 0.46);
  // drifting sand
  ctx.fillStyle = 'rgba(232,200,128,0.5)';
  for (let i = 0; i < 26; i++) {
    const p = (t * 0.06 + i * 0.038) % 1;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.5;
    ctx.fillRect(p * W, H * 0.3 + ((i * 53) % (H * 0.4)) + Math.sin(t + i) * 8, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;

  // title
  text(ctx, 'CITADEL', W / 2, H * 0.28, 74, '#efe6d4', 'center', 'bold');
  text(ctx, 'OF SAND', W / 2, H * 0.42, 74, '#c9963c', 'center', 'bold');
  ctx.strokeStyle = 'rgba(201,150,60,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 190, H * 0.5); ctx.lineTo(W / 2 + 190, H * 0.5);
  ctx.stroke();
  text(ctx, subtitle || L.subtitle, W / 2, H * 0.545, 16, '#8b7a94');

  menu.draw(ctx, W / 2, H * 0.66);
  ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 2.5);
  text(ctx, L.titleHint, W / 2, H * 0.93, 13, '#8b7a94');
  ctx.globalAlpha = 1;

  // connected controller status
  const pad = padLabel();
  if (pad) {
    text(ctx, '🎮 ' + pad, 16, H - 18, 14, '#3ec6b8', 'left');
  }
}

// --- language selection (first boot / title menu) -------------------------------
export function drawLangScreen(ctx, t, menu) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#151030'); g.addColorStop(0.6, '#3a2145'); g.addColorStop(1, '#b4562e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#efe6d4';
  for (let i = 0; i < 50; i++) {
    ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t + i * 1.7));
    ctx.fillRect((i * 137.5) % W, (i * 71.3) % (H * 0.5), 2, 2);
  }
  ctx.globalAlpha = 1;
  text(ctx, 'CITADEL OF SAND', W / 2, H * 0.26, 34, '#c9963c', 'center', 'bold');
  text(ctx, 'Choose your language  ·  Elige tu idioma', W / 2, H * 0.4, 20, '#efe6d4');
  menu.draw(ctx, W / 2, H * 0.55);
}

// --- level intro card -----------------------------------------------------------
export function drawLevelCard(ctx, game, t) {
  ctx.fillStyle = '#0b0812';
  ctx.fillRect(0, 0, W, H);
  const a = Math.min(1, t * 2);
  ctx.globalAlpha = a;
  const txt = levelTxt(game.levelIndex, game.level.def);
  text(ctx, L.levelTag(game.levelIndex + 1), W / 2, H * 0.32, 18, '#8b7a94');
  text(ctx, txt.name.toUpperCase(), W / 2, H * 0.42, 42, '#c9963c', 'center', 'bold');
  const lines = wrapLines(ctx, txt.story, W * 0.55, 17);
  lines.forEach((ln, i) => text(ctx, ln, W / 2, H * 0.55 + i * 26, 17, '#cfc4b0'));
  text(ctx, L.remaining(fmtTime(game.timeLeft)), W / 2, H * 0.75, 15, '#6b5d7a');
  if (t > 0.9) {
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 4);
    text(ctx, L.pressEnter, W / 2, H * 0.86, 15, '#8b7a94');
  }
  ctx.globalAlpha = 1;
}

// --- pause / gameover / victory / howto ----------------------------------------
export function drawOverlayBox(ctx, title, color = '#c9963c') {
  ctx.fillStyle = 'rgba(6,3,10,0.78)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, H * 0.22, 44, color, 'center', 'bold');
}

export function drawPause(ctx, menu, game) {
  drawOverlayBox(ctx, L.paused);
  const name = levelTxt(game.levelIndex, game.level.def).name;
  text(ctx, L.pauseInfo(game.levelIndex + 1, name, fmtTime(game.timeLeft)), W / 2, H * 0.32, 16, '#8b7a94');
  menu.draw(ctx, W / 2, H * 0.45);
  L.pauseHelp.forEach((h, i) => text(ctx, h, W / 2, H * 0.72 + i * 24, 14, '#8b7a94'));
}

export function drawGameOver(ctx, menu, game, reason) {
  drawOverlayBox(ctx, L.goTitle, '#ff6a5e');
  text(ctx, reason === 'time' ? L.goTime : L.goDeath, W / 2, H * 0.34, 17, '#cfc4b0');
  text(ctx, L.goReached(game.levelIndex + 1, game.deaths), W / 2, H * 0.44, 15, '#6b5d7a');
  menu.draw(ctx, W / 2, H * 0.58);
}

export function drawVictory(ctx, menu, game, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#4a7bb8'); g.addColorStop(0.7, '#e8a25e'); g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(6,3,10,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, L.vicTitle, W / 2, H * 0.2, 44, '#ffd9a0', 'center', 'bold');
  text(ctx, L.vicSub, W / 2, H * 0.3, 19, '#efe6d4');
  const stats = [
    [L.statTime, fmtTime(game.timeLeft)],
    [L.statDeaths, String(game.deaths)],
    [L.statFoes, String(game.kills)],
    [L.statRating, L.ratings[rating(game)]],
  ];
  stats.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 30, H * 0.42 + i * 30, 17, '#cfc4b0', 'right');
    text(ctx, v, W / 2 + 30, H * 0.42 + i * 30, 17, '#ffd9a0', 'left');
  });
  menu.draw(ctx, W / 2, H * 0.78);
}

function rating(game) {
  const spare = game.timeLeft / GAME_TIME;
  if (game.deaths === 0 && spare > 0.4) return 0;
  if (game.deaths <= 3 && spare > 0.25) return 1;
  if (game.deaths <= 8) return 2;
  return 3;
}

export function drawHowTo(ctx) {
  drawOverlayBox(ctx, L.howtoTitle);
  L.howtoRows.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 40, H * 0.33 + i * 27, 16, '#ffd9a0', 'right');
    text(ctx, v, W / 2 - 20, H * 0.33 + i * 27, 15, '#cfc4b0', 'left');
  });
  text(ctx, L.howtoFoot, W / 2, H * 0.85, 14, '#8b7a94');
  text(ctx, L.howtoBack, W / 2, H * 0.92, 14, '#6b5d7a');
}

// --- settings screens -----------------------------------------------------------
export function drawSettings(ctx, game) {
  ctx.fillStyle = '#0b0812';
  ctx.fillRect(0, 0, W, H);
  text(ctx, L.settingsTitle, W / 2, H * 0.18, 40, '#c9963c', 'center', 'bold');
  game.settingsMenu.draw(ctx, W / 2, H * 0.38, 44);
  text(ctx, L.settingsFoot, W / 2, H * 0.88, 14, '#6b5d7a');
}

export function drawPadMap(ctx, game) {
  ctx.fillStyle = '#0b0812';
  ctx.fillRect(0, 0, W, H);
  text(ctx, L.pmTitle, W / 2, H * 0.13, 34, '#c9963c', 'center', 'bold');
  const pad = padLabel();
  text(ctx, pad ? '🎮 ' + pad : L.pmNoPad, W / 2, H * 0.21, 15, pad ? '#3ec6b8' : '#ff6a5e');
  if (game.padListen) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 250);
    text(ctx, L.pmListen(L.padActions[game.padListen]), W / 2, H * 0.5, 24, '#ffd9a0', 'center', 'bold');
    ctx.globalAlpha = 1;
    text(ctx, L.pmCancel, W / 2, H * 0.6, 15, '#8b7a94');
  } else {
    game.padMapMenu.draw(ctx, W / 2, H * 0.32, 32);
    text(ctx, L.pmHint, W / 2, H * 0.92, 14, '#6b5d7a');
  }
}

// --- cutscene player -------------------------------------------------------------
export class CutscenePlayer {
  constructor(scenes, kind = 'intro') {
    this.scenes = scenes;
    this.kind = kind;      // 'intro' | 'ending' — used for translated text
    this.i = 0;
    this.t = 0;
    this.done = false;
  }

  update(dt) {
    if (this.done) return;
    this.t += dt;
    const sc = this.scenes[this.i];
    if (input.pressed('confirm') || input.pressed('jump') || input.pressed('attack')) {
      input.consume('confirm'); input.consume('jump'); input.consume('attack');
      this.next();
    } else if (input.pressed('pause')) {
      input.consume('pause');
      this.done = true;
    } else if (this.t > sc.dur) {
      this.next();
    }
  }

  next() {
    this.i++;
    this.t = 0;
    if (this.i >= this.scenes.length) this.done = true;
  }

  draw(ctx) {
    if (this.done) return;
    const sc = this.scenes[this.i];
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    sc.draw(ctx, this.t, W, H);
    ctx.restore();
    // letterbox
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, 52);
    ctx.fillRect(0, H - 108, W, 108);
    // typewriter text (translated when the language provides it)
    const full = sceneTxt(this.kind, this.i, sc.text);
    const chars = Math.floor(this.t * 40);
    const shown = full.slice(0, chars);
    const lines = wrapLines(ctx, full, W * 0.72, 18);
    let used = 0;
    lines.forEach((ln, i) => {
      const part = shown.slice(used, used + ln.length + 1);
      used += ln.length + 1;
      text(ctx, part, W / 2, H - 76 + i * 26, 18, '#e8dcc8');
    });
    ctx.globalAlpha = 0.5;
    text(ctx, L.cutHint, W - 20, H - 16, 12, '#6b5d7a', 'right');
    ctx.globalAlpha = 1;
  }
}
