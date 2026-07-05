// Tile map, collision physics, and every interactive object: gates, pressure
// plates, spikes, chompers, loose floors, potions, torches, checkpoints,
// exit doors and the final hourglass.
//
// Map legend (see levels/levels.js for the maps themselves):
//   '#' solid block          '.'/' ' empty          '-' loose floor
//   '^' floor spikes         'x' chomper blades     '|' background pillar
//   'A'-'D','F' gates (2 tiles tall, char at bottom; 'E' is the exit door)
//   'a'-'c' TIMED plates (gate stays open ~6s)  'd','f' LATCHING plates
//   '+' exit plate (latching)                   'E' exit door (bottom tile)
//   'o' small potion  'O' big potion  'q' poison  'T' time potion
//   'k' the hero's sword   'm' magic flute   'z' leap boots
//   'y' bronze key         'v' valve key
//   'K' locked door (consumes a key)   'Y' water valve (needs the valve key)
//   '~' water              '!' time bomb (collapses the ceiling)
//   'g'/'j' levers that toggle gates 'G'/'J'
//   'R' return door (go back to the previous level)
//   '*' checkpoint    't' torch       'w' window  'S' player start
//   '1' recruit '2' guard '3' elite '4' sand wraith '5' shadow '6' Malikh
//   'H' the cursed hourglass (final level)

import { TILE, PHYS, PAL, WATER } from '../config.js';
import { audio } from '../engine/audio.js';
import { effects } from './effects.js';

const T = TILE;
export const EMPTY = 0, SOLID = 1, LOOSE = 2;

const TIER_CHARS = {
  '1': 'recruit', '2': 'guard', '3': 'elite', '4': 'wraith', '5': 'shadow', '6': 'boss',
  '7': 'dog', '8': 'lion', '9': 'croc', '0': 'blade',
};

// deterministic per-tile variation for brickwork
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export class Level {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.name = def.name;
    this.rows = def.map;
    this.h = this.rows.length;
    this.w = Math.max(...this.rows.map(r => r.length));
    this.grid = new Uint8Array(this.w * this.h);
    this.pal = { ...PAL, ...(def.palette || {}) };
    this.dark = def.dark || 0;
    this.skyRows = def.skyRows || 0;

    this.gates = []; this.gateMap = new Map();
    this.plates = [];
    this.levers = [];
    this.spikes = []; this.spikeMap = new Map();
    this.chompers = [];
    this.loose = new Map();      // key -> {state, shakeT}
    this.fallers = [];           // detached tiles in flight
    this.rubbleMarks = [];
    this.potions = [];
    this.torches = [];
    this.windows = [];
    this.pillars = [];
    this.checkpoints = [];
    this.enemySpawns = [];
    this.bombs = [];
    this.water = new Set();      // tile keys under water
    this.waterDrain = 0;         // 0..1 while draining
    this.drained = false;
    this.valve = null;
    this.lockedDoors = [];       // 'K' doors (solid until unlocked)
    this.lockedMap = new Map();
    this.backDoor = null;        // 'R' return door
    this.exit = null;
    this.hourglass = null;
    this.playerStart = { x: 2 * T, y: 2 * T };
    this.time = 0;

    for (let y = 0; y < this.h; y++) {
      const row = this.rows[y];
      for (let x = 0; x < this.w; x++) {
        const ch = x < row.length ? row[x] : '.';
        const i = y * this.w + x;
        switch (ch) {
          case '#': this.grid[i] = SOLID; break;
          case '-': this.grid[i] = LOOSE; this.loose.set(i, { state: 'intact', shakeT: 0 }); break;
          case '^': { const s = { tx: x, ty: y, ext: 0, calm: 0 }; this.spikes.push(s); this.spikeMap.set(i, s); break; }
          case 'x': this.chompers.push({ tx: x, ty: y, t: Math.random() * 1.6 }); break;
          case '|': this.pillars.push({ tx: x, ty: y }); break;
          case 't': this.torches.push({ tx: x, ty: y, seed: Math.random() * 10 }); break;
          case 'w': this.windows.push({ tx: x, ty: y }); break;
          case '*': this.checkpoints.push({ tx: x, ty: y, lit: false }); break;
          case 'o': this.potions.push({ tx: x, ty: y, kind: 'small', taken: false }); break;
          case 'O': this.potions.push({ tx: x, ty: y, kind: 'big', taken: false }); break;
          case 'q': this.potions.push({ tx: x, ty: y, kind: 'poison', taken: false }); break;
          case 'T': this.potions.push({ tx: x, ty: y, kind: 'time', taken: false }); break;
          case 'k': this.potions.push({ tx: x, ty: y, kind: 'sword', taken: false }); break;
          case 'm': this.potions.push({ tx: x, ty: y, kind: 'flute', taken: false }); break;
          case 'z': this.potions.push({ tx: x, ty: y, kind: 'boots', taken: false }); break;
          case 'y': this.potions.push({ tx: x, ty: y, kind: 'key', taken: false }); break;
          case 'v': this.potions.push({ tx: x, ty: y, kind: 'valveKey', taken: false }); break;
          case 'r': this.potions.push({ tx: x, ty: y, kind: 'bow', taken: false }); break;
          case 's': this.potions.push({ tx: x, ty: y, kind: 'arrows', taken: false }); break;
          case 'h': this.potions.push({ tx: x, ty: y, kind: 'shield', taken: false }); break;
          case 'n': this.potions.push({ tx: x, ty: y, kind: 'strength', taken: false }); break;
          case 'i': this.potions.push({ tx: x, ty: y, kind: 'invis', taken: false }); break;
          case '~': this.water.add(i); break;
          case '!': this.bombs.push({ tx: x, ty: y, state: 'idle', t: 0 }); break;
          case 'Y': this.valve = { tx: x, ty: y, used: false }; break;
          case 'R': this.backDoor = { tx: x, ty: y }; break;
          case 'K': {
            const dr = { tx: x, ty: y, open: false };
            this.lockedDoors.push(dr);
            this.lockedMap.set(i, dr);
            this.lockedMap.set((y - 1) * this.w + x, dr);
            break;
          }
          case 'g': case 'j':
            this.levers.push({ tx: x, ty: y, id: ch.toUpperCase(), on: false });
            break;
          case '+': this.plates.push({ tx: x, ty: y, id: '+', latching: true, pressed: false, latched: false }); break;
          case 'E': this.exit = { tx: x, ty: y, open01: 0, opened: false }; break;
          case 'H': this.hourglass = { tx: x, ty: y, broken: false, t: 0 }; break;
          case 'S': this.playerStart = { x: x * T + (T - 22) / 2, y: (y + 1) * T - 66 }; break;
          default:
            if ('ABCDFGJ'.includes(ch)) {
              const g = { tx: x, ty: y, id: ch, open01: 0, target: 0, holdT: 0, wasOpen: false };
              this.gates.push(g);
              this.gateMap.set(i, g);
              this.gateMap.set((y - 1) * this.w + x, g);
            } else if (ch >= 'a' && ch <= 'f') {
              this.plates.push({ tx: x, ty: y, id: ch, latching: 'def'.includes(ch), pressed: false, latched: false });
            } else if (TIER_CHARS[ch]) {
              this.enemySpawns.push({ tx: x, ty: y, tier: TIER_CHARS[ch] });
            }
        }
      }
    }
  }

  key(tx, ty) { return ty * this.w + tx; }
  cell(tx, ty) {
    if (tx < 0 || tx >= this.w || ty < 0 || ty >= this.h) return SOLID;
    return this.grid[ty * this.w + tx];
  }
  solid(tx, ty) {
    if (tx < 0 || tx >= this.w || ty < 0) return true;
    if (ty >= this.h) return true;
    const v = this.grid[ty * this.w + tx];
    if (v === SOLID || v === LOOSE) return true;
    const g = this.gateMap.get(ty * this.w + tx);
    if (g && g.open01 < 0.7) return true;
    const dr = this.lockedMap.get(ty * this.w + tx);
    if (dr && !dr.open) return true;
    return false;
  }

  waterAt(tx, ty) {
    return !this.drained && this.water.has(ty * this.w + tx);
  }
  // horizontal line of sight along a row (for enemy vision)
  clearLine(tx0, tx1, ty) {
    const a = Math.min(tx0, tx1), b = Math.max(tx0, tx1);
    for (let x = a; x <= b; x++) if (this.solid(x, ty)) return false;
    return true;
  }

  spikeAt(tx, ty) { return this.spikeMap.get(this.key(tx, ty)); }

  triggerLoose(tx, ty) {
    const k = this.key(tx, ty);
    const l = this.loose.get(k);
    if (!l || l.state !== 'intact') return;
    l.state = 'shaking';
    l.shakeT = 0.45;
    audio.sfx('crumble');
  }

  // --- update -------------------------------------------------------------
  // bodies: array of { x, y, w, h, onGround, alive } used by plates & hazards.
  // game provides hurtBody(body, dmg, type, dirX) and callbacks.
  update(dt, game) {
    this.time += dt;
    const bodies = game.pressBodies();

    // pressure plates
    const openReq = {}; // gate letter -> 'timed' | 'latch'
    for (const p of this.plates) {
      const px = p.tx * T, py = p.ty * T;
      let on = false;
      for (const b of bodies) {
        if (b.x + b.w > px + 6 && b.x < px + T - 6 && Math.abs((b.y + b.h) - (py + T)) < 6) { on = true; break; }
      }
      if (on && !p.pressed) { audio.sfx('plate'); }
      p.pressed = on;
      if (on && p.latching) p.latched = true;
      if (p.id === '+') {
        if (p.latched && this.exit && !this.exit.opened) { this.exit.opened = true; audio.sfx('door'); }
        continue;
      }
      const gateId = p.id.toUpperCase();
      if (p.latching ? p.latched : on) {
        openReq[gateId] = p.latching ? 'latch' : 'timed';
      }
    }

    // levers hold their gates open while switched on
    for (const lv of this.levers) {
      if (lv.on) openReq[lv.id] = 'lever';
    }

    // gates
    for (const g of this.gates) {
      if (g.id === 'G' || g.id === 'J') {
        // lever-driven gates follow the lever directly
        g.target = openReq[g.id] === 'lever' ? 1 : 0;
        g.holdT = 0;
        const b4 = g.open01;
        if (g.open01 < g.target) { if (g.open01 === 0) audio.sfx('gate'); g.open01 = Math.min(1, g.open01 + dt * 0.75); }
        else if (g.open01 > g.target) {
          g.open01 = Math.max(0, g.open01 - dt * 1.5);
          if (b4 > 0 && g.open01 === 0) { audio.sfx('gateSlam'); game.camera.shake(5, 0.15); }
        }
        continue;
      }
      const req = openReq[g.id];
      if (req === 'latch') { g.target = 1; g.holdT = Infinity; }
      else if (req === 'timed') { g.target = 1; g.holdT = 6; }
      else if (g.holdT !== Infinity) {
        g.holdT -= dt;
        if (g.holdT <= 0) g.target = 0;
      }
      const before = g.open01;
      if (g.open01 < g.target) {
        if (g.open01 === 0) audio.sfx('gate');
        g.open01 = Math.min(1, g.open01 + dt * 0.75);
      } else if (g.open01 > g.target) {
        g.open01 = Math.max(0, g.open01 - dt * 1.5);
        if (before > 0 && g.open01 === 0) { audio.sfx('gateSlam'); game.camera.shake(5, 0.15); }
      }
      g.wasOpen = g.open01 > 0.7;
    }

    // exit door swings open
    if (this.exit && this.exit.opened && this.exit.open01 < 1) {
      this.exit.open01 = Math.min(1, this.exit.open01 + dt * 0.6);
    }

    // spikes: extend when someone is near
    for (const s of this.spikes) {
      let near = false;
      for (const b of bodies) {
        if (!b.alive) continue;
        const cx = b.x + b.w / 2;
        if (Math.abs(cx - (s.tx * T + T / 2)) < T * 1.7 && Math.abs((b.y + b.h) - (s.ty + 1) * T) < T * 1.6) { near = true; break; }
      }
      if (near) { if (s.ext === 0) audio.sfx('draw'); s.ext = Math.min(1, s.ext + dt * 9); s.calm = 0.8; }
      else { s.calm -= dt; if (s.calm <= 0) s.ext = Math.max(0, s.ext - dt * 4); }
    }

    // chompers
    for (const c of this.chompers) {
      const prev = this.chomperClosed(c);
      c.t = (c.t + dt) % 1.6;
      if (!prev && this.chomperClosed(c)) {
        const d = Math.abs(c.tx * T - game.player.body.x);
        if (d < 760) audio.sfx('chomp');
      }
    }

    // loose floors shaking / detaching
    for (const [k, l] of this.loose) {
      if (l.state === 'shaking') {
        l.shakeT -= dt;
        if (l.shakeT <= 0) {
          l.state = 'gone';
          const tx = k % this.w, ty = Math.floor(k / this.w);
          this.grid[k] = EMPTY;
          this.fallers.push({ x: tx * T, y: ty * T, vy: 30 });
        }
      }
    }

    // falling tiles
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      const f = this.fallers[i];
      f.vy = Math.min(f.vy + PHYS.gravity * dt, PHYS.maxFall);
      f.y += f.vy * dt;
      // hurt bodies it lands on
      for (const b of bodies) {
        if (!b.alive) continue;
        if (b.x + b.w > f.x + 4 && b.x < f.x + T - 4 && f.y + T > b.y && f.y + T < b.y + b.h * 0.7) {
          game.hurtBody(b, 2, 'rubble', 0);
        }
      }
      const ty = Math.floor((f.y + T) / T);
      const tx = Math.floor((f.x + T / 2) / T);
      if (this.solid(tx, ty) || f.y > this.h * T) {
        f.y = ty * T - T;
        effects.rubble(f.x + T / 2, f.y + T);
        audio.sfx('crash');
        game.camera.shake(6, 0.2);
        this.rubbleMarks.push({ tx, ty: ty - 1 });
        // rubble smashes what it lands beside
        this.fallers.splice(i, 1);
      }
    }

    // checkpoints
    for (const c of this.checkpoints) {
      if (c.lit) continue;
      const p = game.player.body;
      if (Math.abs((p.x + p.w / 2) - (c.tx * T + T / 2)) < T * 0.7 && Math.abs((p.y + p.h) - (c.ty + 1) * T) < T) {
        c.lit = true;
        audio.sfx('checkpoint');
        effects.glitter(c.tx * T + T / 2, c.ty * T + 10, '#ffd76a');
        game.setCheckpoint(c.tx * T + (T - p.w) / 2, (c.ty + 1) * T - p.h);
      }
    }

    // time bombs: proximity fuse, then the ceiling comes down
    for (const bm of this.bombs) {
      if (bm.state === 'done') continue;
      const bx = bm.tx * T + T / 2, by = (bm.ty + 1) * T;
      if (bm.state === 'idle') {
        for (const b of bodies) {
          if (!b.alive) continue;
          if (Math.abs(b.x + b.w / 2 - bx) < T * 0.9 && Math.abs(b.y + b.h - by) < T * 1.4) {
            bm.state = 'fuse'; bm.t = 0;
            audio.sfx('tick');
            break;
          }
        }
      } else if (bm.state === 'fuse') {
        const prev = bm.t;
        bm.t += dt;
        if (Math.floor(bm.t * 4) !== Math.floor(prev * 4)) audio.sfx('tick');
        if (bm.t >= 1.6) this.explodeBomb(bm, game, bodies);
      }
    }

    // water draining after the valve is opened
    if (this.draining && !this.drained) {
      this.waterDrain = Math.min(1, this.waterDrain + dt / 2.5);
      if (this.waterDrain >= 1) { this.drained = true; audio.sfx('sand'); }
    }

    // hourglass idle animation
    if (this.hourglass) this.hourglass.t += dt;
  }

  explodeBomb(bm, game, bodies) {
    bm.state = 'done';
    const bx = bm.tx * T + T / 2, by = bm.ty * T + T / 2;
    audio.sfx('crash');
    audio.sfx('gateSlam');
    game.camera.shake(16, 0.5);
    effects.flash('#ffcf90', 0.35);
    effects.rubble(bx, by);
    // blast damage
    for (const b of bodies) {
      if (!b.alive) continue;
      const d = Math.hypot(b.x + b.w / 2 - bx, b.y + b.h / 2 - by);
      if (d < T * 1.8) game.hurtBody(b, 2, 'bomb', b.x + b.w / 2 < bx ? -1 : 1);
    }
    // bring the ceiling down: first solid row above, three tiles wide
    for (let tx = bm.tx - 1; tx <= bm.tx + 1; tx++) {
      for (let sy = bm.ty - 1; sy >= Math.max(1, bm.ty - 6); sy--) {
        const k = this.key(tx, sy);
        if (this.grid[k] === SOLID || this.grid[k] === LOOSE) {
          this.grid[k] = EMPTY;
          this.loose.delete(k);
          this.fallers.push({ x: tx * T, y: sy * T, vy: -60 });
          break;
        }
      }
      // and the shelf right under it (one row only — never the main floor)
      const kd = this.key(tx, bm.ty + 1);
      if (this.grid[kd] === SOLID) {
        this.grid[kd] = EMPTY;
        this.fallers.push({ x: tx * T, y: (bm.ty + 1) * T, vy: 0 });
      }
    }
  }

  useValve(game) {
    if (!this.valve || this.valve.used) return false;
    this.valve.used = true;
    this.draining = true;
    audio.sfx('gate');
    audio.sfx('potionBig');
    return true;
  }

  chomperClosed(c) { return c.t >= 1.2 && c.t < 1.45; }
  chomperWarn(c) { return c.t >= 1.05 && c.t < 1.2; }

  // --- hazards vs a body ----------------------------------------------------
  // Returns nothing; applies damage through game.hurtBody.
  applyHazards(body, game, opts = {}) {
    if (!body.alive || body.iframes > 0) return;
    const cx = body.x + body.w / 2;
    const feetY = body.y + body.h;
    const tx = Math.floor(cx / T);

    // spikes: walking/running through them hurts unless stepping carefully.
    // (Falling onto them is lethal — handled in Player.onLand, where the
    // fall distance is known.)
    const footTile = Math.floor((feetY - 2) / T);
    const s = this.spikeAt(tx, footTile);
    if (s && s.ext > 0.5 && !opts.careful && Math.abs(body.vx) > PHYS.walkSpeed + 8) {
      game.hurtBody(body, 1, 'spikes', body.vx >= 0 ? -1 : 1);
    }

    // chompers occupy their tile + the tile above
    for (const c of this.chompers) {
      if (!this.chomperClosed(c)) continue;
      const zx = c.tx * T + 9, zw = T - 18;
      const zy = (c.ty - 1) * T, zh = 2 * T;
      if (body.x + body.w > zx && body.x < zx + zw && body.y + body.h > zy && body.y < zy + zh) {
        effects.sand(cx, body.y + body.h / 2, 12);
        game.hurtBody(body, 1, 'chomper', body.x + body.w / 2 < c.tx * T + T / 2 ? -1 : 1);
      }
    }
  }

  // =========================================================================
  // Rendering
  // =========================================================================
  visibleRange(cam, vw, vh) {
    return {
      x0: Math.max(0, Math.floor(cam.x / T) - 1),
      x1: Math.min(this.w - 1, Math.ceil((cam.x + vw) / T) + 1),
      y0: Math.max(0, Math.floor(cam.y / T) - 1),
      y1: Math.min(this.h - 1, Math.ceil((cam.y + vh) / T) + 1),
    };
  }

  drawBack(ctx, cam, vw, vh) {
    const r = this.visibleRange(cam, vw, vh);
    const pal = this.pal;
    // background wall / sky
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        if (this.cell(x, y) !== EMPTY && this.cell(x, y) !== LOOSE) continue;
        if (y < this.skyRows) continue; // transparent: sky gradient shows through
        const v = hash(x, y) * 0.12;
        ctx.fillStyle = shadeMix(pal.bgWall, pal.bgWallDark, v * 6);
        ctx.fillRect(x * T, y * T, T, T);
        // faint brick seams
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(x * T, y * T + (y % 2 ? 19 : 0), T, 1.5);
        if (hash(x * 3, y) > 0.5) ctx.fillRect(x * T + ((y % 2) ? 12 : 26), y * T + 2, 1.5, T - 4);
      }
    }
    // windows
    for (const wd of this.windows) {
      const x = wd.tx * T, y = wd.ty * T;
      ctx.fillStyle = '#120e22';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + T);
      ctx.lineTo(x + 8, y + 14);
      ctx.quadraticCurveTo(x + T / 2, y - 2, x + T - 8, y + 14);
      ctx.lineTo(x + T - 8, y + T);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, y, 0, y + T);
      grad.addColorStop(0, '#2b1a3f');
      grad.addColorStop(1, '#a1502e');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // moon sliver in some windows
      if (hash(wd.tx, wd.ty) > 0.6) {
        ctx.fillStyle = 'rgba(240,235,210,0.8)';
        ctx.beginPath(); ctx.arc(x + T / 2 + 6, y + 16, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // pillars
    for (const p of this.pillars) {
      const x = p.tx * T, y = p.ty * T;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 6, y, T - 12, T);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x + 6, y, 4, T);
    }
    // exit door (recessed)
    if (this.exit) this.drawExit(ctx);
    // hourglass
    if (this.hourglass) this.drawHourglass(ctx);
    // checkpoint braziers
    for (const c of this.checkpoints) this.drawCheckpoint(ctx, c);
    // plates
    for (const p of this.plates) this.drawPlate(ctx, p);
    // potions
    for (const p of this.potions) if (!p.taken) this.drawPotion(ctx, p);
    // torches (flames drawn here, light overlay elsewhere)
    for (const t of this.torches) this.drawTorch(ctx, t);
    // chomper frames (behind actors)
    for (const c of this.chompers) this.drawChomperFrame(ctx, c);
    // new-world objects
    for (const lv of this.levers) this.drawLever(ctx, lv);
    for (const bm of this.bombs) this.drawBomb(ctx, bm);
    for (const dr of this.lockedDoors) this.drawLockedDoor(ctx, dr);
    if (this.valve) this.drawValve(ctx);
    if (this.backDoor) this.drawBackDoor(ctx);
  }

  drawTiles(ctx, cam, vw, vh) {
    const r = this.visibleRange(cam, vw, vh);
    const pal = this.pal;
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        const v = this.cell(x, y);
        if (v !== SOLID && v !== LOOSE) continue;
        let px = x * T, py = y * T;
        let loose = null;
        if (v === LOOSE) {
          loose = this.loose.get(this.key(x, y));
          if (loose && loose.state === 'shaking') {
            px += Math.sin(this.time * 60) * 2;
            py += Math.sin(this.time * 47) * 1.5;
          }
        }
        const tint = 0.92 + hash(x, y) * 0.16;
        ctx.fillStyle = shadeMix(pal.wall, pal.wallDark, 1 - (tint - 0.92) / 0.16);
        ctx.fillRect(px, py, T, T);
        // top highlight when exposed
        if (!this.solid(x, y - 1)) {
          ctx.fillStyle = pal.wallLight;
          ctx.fillRect(px, py, T, 4);
        }
        // mortar seams
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(px, py + T - 1.5, T, 1.5);
        ctx.fillRect(px + ((y % 2) ? 13 : 27), py + 3, 1.5, T - 5);
        if (v === LOOSE) {
          // crack marks so the player can read the trap
          ctx.strokeStyle = 'rgba(30,18,8,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 5); ctx.lineTo(px + 14, py + 14); ctx.lineTo(px + 10, py + 24);
          ctx.moveTo(px + 28, py + 4); ctx.lineTo(px + 24, py + 16) ; ctx.lineTo(px + 32, py + 28);
          ctx.stroke();
        }
      }
    }
    // rubble marks
    ctx.fillStyle = 'rgba(60,40,22,0.9)';
    for (const m of this.rubbleMarks) {
      const px = m.tx * T, py = (m.ty + 1) * T;
      ctx.beginPath();
      ctx.moveTo(px + 2, py); ctx.lineTo(px + 10, py - 7); ctx.lineTo(px + 20, py - 3);
      ctx.lineTo(px + 30, py - 8); ctx.lineTo(px + T - 2, py);
      ctx.closePath(); ctx.fill();
    }
    // falling tiles
    for (const f of this.fallers) {
      ctx.fillStyle = this.pal.wall;
      ctx.fillRect(f.x, f.y, T, T);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(f.x, f.y + T - 2, T, 2);
    }
  }

  drawFront(ctx, cam, vw, vh) {
    // spikes over actors' feet
    for (const s of this.spikes) this.drawSpikes(ctx, s);
    // gates in front so the player reads them as barriers
    for (const g of this.gates) this.drawGate(ctx, g);
    // chomper blades chop in front of actors
    for (const c of this.chompers) this.drawChomperBlades(ctx, c);
    // water, translucent over everything in it
    if (this.water.size && !this.drained) this.drawWater(ctx, cam, vw, vh);
  }

  drawWater(ctx, cam, vw, vh) {
    const r = this.visibleRange(cam, vw, vh);
    const a = 1 - this.waterDrain;
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        if (!this.water.has(this.key(x, y))) continue;
        ctx.fillStyle = `rgba(40,110,200,${0.34 * a})`;
        ctx.fillRect(x * T, y * T, T, T);
        // surface shimmer where the tile above is dry
        if (!this.water.has(this.key(x, y - 1))) {
          const w1 = Math.sin(this.time * 2.2 + x * 1.7) * 2;
          ctx.fillStyle = `rgba(170,220,255,${0.5 * a})`;
          ctx.fillRect(x * T, y * T + 2 + w1, T, 2.5);
        }
      }
    }
  }

  drawLever(ctx, lv) {
    const x = lv.tx * T + T / 2, y = (lv.ty + 1) * T;
    ctx.fillStyle = '#4a3626';
    ctx.fillRect(x - 8, y - 8, 16, 8);
    ctx.strokeStyle = lv.on ? '#3ec6b8' : '#9a8a6a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + (lv.on ? 10 : -10), y - 22);
    ctx.stroke();
    ctx.fillStyle = lv.on ? '#3ec6b8' : '#c9963c';
    ctx.beginPath(); ctx.arc(x + (lv.on ? 10 : -10), y - 22, 4, 0, Math.PI * 2); ctx.fill();
  }

  drawBomb(ctx, bm) {
    if (bm.state === 'done') return;
    const x = bm.tx * T + T / 2, y = (bm.ty + 1) * T - 8;
    const flash = bm.state === 'fuse' && Math.floor(bm.t * 8) % 2 === 0;
    ctx.fillStyle = flash ? '#e04a3a' : '#23202c';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6a6156';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 3, y - 7); ctx.quadraticCurveTo(x + 9, y - 14, x + 5, y - 17); ctx.stroke();
    // fuse spark
    const sp = bm.state === 'fuse' ? bm.t * 5 : this.time * 3;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(x + 5 + Math.sin(sp) * 1.5, y - 17, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  drawLockedDoor(ctx, dr) {
    const x = dr.tx * T, yTop = (dr.ty - 1) * T;
    if (dr.open) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, yTop - 6, T, 8);
      return;
    }
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(x + 2, yTop, T - 4, 2 * T);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 1; i < 4; i++) ctx.fillRect(x + 2, yTop + i * (2 * T) / 4, T - 4, 3);
    // golden lock
    ctx.fillStyle = '#ffd050';
    ctx.fillRect(x + T / 2 - 6, yTop + T - 8, 12, 12);
    ctx.strokeStyle = '#ffd050';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + T / 2, yTop + T - 9, 5, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(x + T / 2 - 1.5, yTop + T - 4, 3, 5);
  }

  drawValve(ctx) {
    const v = this.valve;
    const x = v.tx * T + T / 2, y = v.ty * T + T / 2 + 6;
    ctx.strokeStyle = v.used ? '#3ec6b8' : '#8d8272';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    const rot = v.used ? this.time * 0 + 0.8 : 0;
    for (let i = 0; i < 3; i++) {
      const a = rot + i * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3626';
    ctx.fillRect(x - 3, y + 11, 6, T / 2);
  }

  drawBackDoor(ctx) {
    const d = this.backDoor;
    const x = d.tx * T, yTop = (d.ty - 1) * T;
    ctx.fillStyle = '#241c14';
    ctx.beginPath();
    ctx.moveTo(x + 6, yTop + 2 * T);
    ctx.lineTo(x + 6, yTop + 14);
    ctx.quadraticCurveTo(x + T / 2, yTop, x + T - 6, yTop + 14);
    ctx.lineTo(x + T - 6, yTop + 2 * T);
    ctx.closePath();
    ctx.fill();
    // back arrow
    ctx.strokeStyle = 'rgba(201,150,60,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + T - 13, yTop + T + 4);
    ctx.lineTo(x + 13, yTop + T + 4);
    ctx.moveTo(x + 20, yTop + T - 3);
    ctx.lineTo(x + 13, yTop + T + 4);
    ctx.lineTo(x + 20, yTop + T + 11);
    ctx.stroke();
  }

  // --- object renderers ---
  drawGate(ctx, g) {
    const x = g.tx * T, yTop = (g.ty - 1) * T;
    const rise = g.open01 * (2 * T - 8);
    const hVis = 2 * T - rise;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x, yTop - 6, T, 8); // lintel slot
    if (hVis > 2) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, yTop, T, 2 * T); ctx.clip();
      const gy = yTop - rise;
      ctx.fillStyle = '#3d3a33';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 5 + i * 9, gy, 4, 2 * T);
      ctx.fillStyle = '#55503f';
      ctx.fillRect(x + 1, gy + 6, T - 2, 4);
      ctx.fillRect(x + 1, gy + 2 * T - 14, T - 2, 4);
      ctx.fillStyle = '#211f1a';
      ctx.fillRect(x + 1, gy + 2 * T - 4, T - 2, 4); // bottom spikes bar
      ctx.restore();
    }
  }

  drawPlate(ctx, p) {
    const x = p.tx * T, y = (p.ty + 1) * T;
    const down = (p.pressed || p.latched) ? 3 : 0;
    ctx.fillStyle = p.id === '+' ? '#7a5a2a' : '#6a6156';
    ctx.fillRect(x + 6, y - 5 + down, T - 12, 5 - down + 2);
    ctx.fillStyle = p.id === '+' ? '#c9963c' : '#8d8272';
    ctx.fillRect(x + 6, y - 6 + down, T - 12, 3);
    if (p.latching && p.id !== '+') {
      ctx.fillStyle = '#3ec6b8';
      ctx.fillRect(x + T / 2 - 2, y - 6 + down, 4, 2);
    }
  }

  drawSpikes(ctx, s) {
    const x = s.tx * T, base = (s.ty + 1) * T;
    const hgt = 4 + s.ext * 22;
    ctx.fillStyle = '#c9c2b2';
    for (let i = 0; i < 5; i++) {
      const sx = x + 4 + i * 8;
      ctx.beginPath();
      ctx.moveTo(sx, base);
      ctx.lineTo(sx + 3, base - hgt * (0.7 + hash(s.tx, i) * 0.3));
      ctx.lineTo(sx + 6, base);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, base - 3, T, 3);
  }

  drawChomperFrame(ctx, c) {
    const x = c.tx * T, y = (c.ty - 1) * T;
    ctx.fillStyle = 'rgba(20,12,6,0.55)';
    ctx.fillRect(x, y - 4, T, 2 * T + 4);
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(x, y - 6, 6, 2 * T + 6);
    ctx.fillRect(x + T - 6, y - 6, 6, 2 * T + 6);
    ctx.fillRect(x, y - 8, T, 6);
  }

  drawChomperBlades(ctx, c) {
    const x = c.tx * T, y = (c.ty - 1) * T;
    // 0..1: how closed the jaws are
    let cl = 0;
    if (this.chomperWarn(c)) cl = (c.t - 1.05) / 0.15;
    else if (this.chomperClosed(c)) cl = 1;
    else if (c.t >= 1.45 && c.t < 1.6) cl = 1 - (c.t - 1.45) / 0.15;
    const reach = cl * (T - 4) / 2;
    ctx.fillStyle = '#d8d2c2';
    // top jaw teeth
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const sx = x + 4 + i * 8;
      ctx.moveTo(sx, y - 2);
      ctx.lineTo(sx + 4, y - 2 + reach + 20);
      ctx.lineTo(sx + 8, y - 2);
    }
    ctx.fill();
    // bottom jaw
    const by = y + 2 * T;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const sx = x + 4 + i * 8;
      ctx.moveTo(sx, by);
      ctx.lineTo(sx + 4, by - reach - 14);
      ctx.lineTo(sx + 8, by);
    }
    ctx.fill();
    if (cl > 0.9) {
      ctx.fillStyle = 'rgba(255,240,200,0.25)';
      ctx.fillRect(x + 2, y, T - 4, 2 * T);
    }
  }

  drawPotion(ctx, p) {
    const x = p.tx * T + T / 2, y = (p.ty + 1) * T;
    if (p.kind === 'sword') {
      // sword resting on the floor, glinting
      ctx.save();
      ctx.translate(x, y - 4);
      ctx.rotate(-0.12);
      ctx.strokeStyle = '#dfe6ee';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
      ctx.strokeStyle = '#8a7040';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-16, 4); ctx.moveTo(-16, 0); ctx.lineTo(-22, 0); ctx.stroke();
      const g = 0.5 + 0.5 * Math.sin(this.time * 4);
      ctx.fillStyle = `rgba(255,255,240,${g * 0.9})`;
      ctx.beginPath(); ctx.arc(6, 0, 2 + g * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    if (['flute', 'boots', 'key', 'valveKey', 'bow', 'arrows', 'shield'].includes(p.kind)) {
      this.drawItemPickup(ctx, p, x, y);
      return;
    }
    const big = p.kind === 'big';
    const r = big ? 8 : 5.5;
    const colors = { small: '#d24545', big: '#ffd050', poison: '#4fc44f', time: '#41a8ff', strength: '#ff7a3a', invis: '#cfd5ff' };
    const c = colors[p.kind];
    const bob = Math.sin(this.time * 3 + p.tx) * 1.5;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x, y - r - 2 + bob * 0.3, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 2.5, y - r * 2 - 6 + bob * 0.3, 5, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r - 3.5 + bob * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fill();
    // bubbles
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.5 + Math.sin(this.time * 5 + p.ty) * 0.3;
    ctx.beginPath(); ctx.arc(x + 3, y - r * 2 - 8 + bob, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawItemPickup(ctx, p, x, y) {
    const bob = Math.sin(this.time * 3 + p.tx) * 2;
    const gy = y - 14 + bob;
    // soft glow so item pickups read as special
    const grad = ctx.createRadialGradient(x, gy, 2, x, gy, 16);
    grad.addColorStop(0, 'rgba(255,230,150,0.35)');
    grad.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - 16, gy - 16, 32, 32);
    ctx.save();
    ctx.translate(x, gy);
    if (p.kind === 'flute') {
      ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(11, -4); ctx.stroke();
      ctx.fillStyle = '#7a5a2a';
      for (const fx of [-5, 0, 5]) { ctx.beginPath(); ctx.arc(fx, -fx * 0.36, 1.5, 0, Math.PI * 2); ctx.fill(); }
    } else if (p.kind === 'boots') {
      ctx.fillStyle = '#3ec6b8';
      ctx.fillRect(-8, -8, 6, 12);
      ctx.fillRect(-8, 2, 13, 5);
      ctx.fillRect(2, -8, 6, 12);
      ctx.fillRect(2, 2, 13, 5);
    } else if (p.kind === 'key') {
      ctx.strokeStyle = '#ffd050'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-5, -3, 4.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(9, 7); ctx.moveTo(5, 8); ctx.lineTo(8, 4); ctx.stroke();
    } else if (p.kind === 'valveKey') {
      ctx.strokeStyle = '#41a8ff'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 10); ctx.moveTo(-4, 10); ctx.lineTo(4, 10); ctx.stroke();
    } else if (p.kind === 'bow') {
      ctx.strokeStyle = '#c9963c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-2, 0, 10, -Math.PI / 2.6, Math.PI / 2.6); ctx.stroke();
      ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(2, 9); ctx.stroke();
    } else if (p.kind === 'arrows') {
      ctx.strokeStyle = '#a88a5a'; ctx.lineWidth = 2.5;
      for (const off of [-4, 0, 4]) {
        ctx.beginPath(); ctx.moveTo(off - 5, 8); ctx.lineTo(off + 5, -8); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(off + 5, -8); ctx.lineTo(off + 1, -7); ctx.moveTo(off + 5, -8); ctx.lineTo(off + 5, -3); ctx.stroke();
      }
    } else if (p.kind === 'shield') {
      ctx.strokeStyle = '#8d8272'; ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(141,130,114,0.3)';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9963c';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawTorch(ctx, t) {
    const x = t.tx * T + T / 2, y = t.ty * T + T * 0.62;
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(x - 2.5, y - 8, 5, 16);
    ctx.fillStyle = '#332619';
    ctx.fillRect(x - 4, y + 6, 8, 4);
    const fl = Math.sin(this.time * 11 + t.seed) * 2 + Math.sin(this.time * 23 + t.seed * 3);
    const grad = ctx.createRadialGradient(x, y - 14, 1, x, y - 14, 12);
    grad.addColorStop(0, '#fff3c0');
    grad.addColorStop(0.4, this.pal.flame);
    grad.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x + fl * 0.5, y - 14, 6 + fl * 0.4, 10 + fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCheckpoint(ctx, c) {
    const x = c.tx * T + T / 2, y = (c.ty + 1) * T;
    ctx.fillStyle = '#6a5138';
    ctx.fillRect(x - 7, y - 10, 14, 10);
    ctx.fillStyle = '#4a3626';
    ctx.fillRect(x - 9, y - 12, 18, 4);
    if (c.lit) {
      const fl = Math.sin(this.time * 9 + c.tx) * 2;
      const grad = ctx.createRadialGradient(x, y - 18, 1, x, y - 18, 14);
      grad.addColorStop(0, '#ffffd0');
      grad.addColorStop(0.5, '#3ec6b8');
      grad.addColorStop(1, 'rgba(62,198,184,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y - 18, 6, 10 + fl, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawExit(ctx) {
    const e = this.exit;
    const x = e.tx * T - 8, y = (e.ty - 1) * T, w = T + 16, h = 2 * T;
    // frame
    ctx.fillStyle = '#4a3626';
    ctx.fillRect(x - 6, y - 10, w + 12, h + 10);
    ctx.fillStyle = '#2a1c10';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + 14);
    ctx.quadraticCurveTo(x + w / 2, y - 10, x + w, y + 14);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    // sliding door panel
    const rise = e.open01 * (h - 8);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h);
    ctx.lineTo(x + 3, y + 16);
    ctx.quadraticCurveTo(x + w / 2, y - 6, x + w - 3, y + 16);
    ctx.lineTo(x + w - 3, y + h);
    ctx.closePath();
    ctx.clip();
    // glow behind when open
    if (e.open01 > 0) {
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, '#ffe9b0');
      grad.addColorStop(1, '#c98a3c');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    }
    ctx.fillStyle = '#6e5138';
    ctx.fillRect(x + 3, y - rise, w - 6, h);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 1; i < 4; i++) ctx.fillRect(x + 3, y - rise + i * h / 4, w - 6, 3);
    ctx.fillStyle = '#c9963c';
    ctx.beginPath(); ctx.arc(x + w / 2, y - rise + h / 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawHourglass(ctx) {
    const hg = this.hourglass;
    const x = hg.tx * T + T / 2, base = (hg.ty + 1) * T;
    const s = 1.6; // big prop
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(s, s);
    // pedestal
    ctx.fillStyle = '#3a2c20';
    ctx.fillRect(-20, -6, 40, 6);
    // frame
    ctx.strokeStyle = '#c9963c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -8); ctx.lineTo(14, -8);
    ctx.moveTo(-14, -52); ctx.lineTo(14, -52);
    ctx.moveTo(-13, -8); ctx.lineTo(-13, -52);
    ctx.moveTo(13, -8); ctx.lineTo(13, -52);
    ctx.stroke();
    if (!hg.broken) {
      // glass
      ctx.fillStyle = 'rgba(190,220,235,0.25)';
      ctx.beginPath();
      ctx.moveTo(-11, -10); ctx.lineTo(11, -10); ctx.lineTo(1.5, -30); ctx.lineTo(11, -50); ctx.lineTo(-11, -50); ctx.lineTo(-1.5, -30);
      ctx.closePath(); ctx.fill();
      // sand: top triangle drains, bottom fills
      ctx.fillStyle = '#e8c880';
      ctx.beginPath();
      ctx.moveTo(-8, -46); ctx.lineTo(8, -46); ctx.lineTo(0.5, -31); ctx.lineTo(-0.5, -31);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-9, -16, 18, 6);
      // falling stream
      ctx.fillRect(-0.75, -31, 1.5, 15 + Math.sin(hg.t * 20) * 0.5);
      // ominous glow
      const g = ctx.createRadialGradient(0, -30, 2, 0, -30, 30);
      g.addColorStop(0, 'rgba(180,80,255,0.18)');
      g.addColorStop(1, 'rgba(180,80,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-30, -60, 60, 60);
    } else {
      ctx.strokeStyle = 'rgba(190,220,235,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-11, -10); ctx.lineTo(-4, -22); ctx.moveTo(11, -10); ctx.lineTo(5, -26);
      ctx.stroke();
      ctx.fillStyle = '#e8c880';
      ctx.fillRect(-14, -12, 28, 5);
    }
    ctx.restore();
  }
}

// --- shared body physics ----------------------------------------------------
// body: { x, y, w, h, vx, vy, onGround } — x/y is the top-left corner.
export function moveBody(body, level, dt) {
  const res = { hitWall: false, landed: false, bumped: null };
  if (body.inWater) {
    body.vy = Math.min(body.vy + WATER.gravity * dt, WATER.maxSink);
  } else {
    body.vy = Math.min(body.vy + PHYS.gravity * dt, PHYS.maxFall);
  }

  // horizontal
  let nx = body.x + body.vx * dt;
  if (body.vx > 0) {
    const edge = nx + body.w;
    const tx = Math.floor(edge / T);
    if (colColumn(level, tx, body.y, body.h)) {
      nx = tx * T - body.w - 0.01;
      body.vx = 0; res.hitWall = true;
    }
  } else if (body.vx < 0) {
    const tx = Math.floor(nx / T);
    if (colColumn(level, tx, body.y, body.h)) {
      nx = (tx + 1) * T + 0.01;
      body.vx = 0; res.hitWall = true;
    }
  }
  body.x = nx;

  // vertical
  let ny = body.y + body.vy * dt;
  const wasGround = body.onGround;
  body.onGround = false;
  if (body.vy >= 0) {
    const edge = ny + body.h;
    const ty = Math.floor(edge / T);
    if (colRow(level, ty, body.x, body.w)) {
      ny = ty * T - body.h;
      if (!wasGround && body.vy > 40) res.landed = true;
      body.vy = 0;
      body.onGround = true;
    }
  } else {
    const ty = Math.floor(ny / T);
    if (colRow(level, ty, body.x, body.w)) {
      ny = (ty + 1) * T + 0.01;
      body.vy = 0;
      res.bumped = { ty, tx0: Math.floor(body.x / T), tx1: Math.floor((body.x + body.w) / T) };
    }
  }
  body.y = ny;
  return res;
}

function colColumn(level, tx, y, h) {
  const y0 = Math.floor((y + 2) / T), y1 = Math.floor((y + h - 2) / T);
  for (let ty = y0; ty <= y1; ty++) if (level.solid(tx, ty)) return true;
  return false;
}
function colRow(level, ty, x, w) {
  const x0 = Math.floor((x + 2) / T), x1 = Math.floor((x + w - 2) / T);
  for (let tx = x0; tx <= x1; tx++) if (level.solid(tx, ty)) return true;
  return false;
}

// tiles the body is standing on (for loose-floor triggering)
export function supportTiles(body, level) {
  const out = [];
  const ty = Math.floor((body.y + body.h + 2) / T);
  const x0 = Math.floor((body.x + 2) / T), x1 = Math.floor((body.x + body.w - 2) / T);
  for (let tx = x0; tx <= x1; tx++) {
    if (level.cell(tx, ty) === LOOSE) out.push([tx, ty]);
  }
  return out;
}

function shadeMix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const cl = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 255) * (1 - cl) + ((b >> 16) & 255) * cl);
  const g = Math.round(((a >> 8) & 255) * (1 - cl) + ((b >> 8) & 255) * cl);
  const bb = Math.round((a & 255) * (1 - cl) + (b & 255) * cl);
  return `rgb(${r},${g},${bb})`;
}
