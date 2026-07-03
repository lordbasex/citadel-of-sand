// Demo-mode AI ("attract mode"). Plays the game through the same virtual
// input a person would press: it follows per-level waypoint routes (the
// `demo` arrays in levels/levels.js) and reacts to the world — waits for
// chomper openings, steps carefully over spikes, crawls under ceilings,
// leaps gaps at full speed, climbs ledges, drinks potions, and duels with
// parry/riposte timing. Also used headlessly to validate that every level
// is completable (see README).
//
// Route stations: [tileX, tileY, tag?] where tileY is the standing row.
//   tag 'act'      — press E here (potion / door / hourglass)
//   tag 'plate:X'  — this station is the pressure plate for gate X; if a
//                    closed gate blocks the way the pilot re-runs the plate
//   tag 'leap'     — force a running jump at the next edge

import { TILE } from '../config.js';

const T = TILE;

export class AutoPilot {
  constructor(game) {
    this.g = game;
    this.route = (game.level.def.demo || []).map(s => ({ x: s[0], y: s[1], tag: s[2] || null }));
    this.i = 0;
    this.wasAlive = true;
    this.lastX = 0;
    this.stuckT = 0;
    this.backT = 0;
    this.hangT = 0;
    this.jumpCd = 0;
    this.actCd = 0;
    this.gateWaitT = 0;
    this.pendingAct = false;
    this.done = false;
    this.log = [];      // stuck reports, for automated validation
  }

  feetRow(b) { return Math.floor((b.y + b.h - 2) / T); }

  nearestStation(b, wholeRoute = false) {
    const hi = wholeRoute ? this.route.length - 1 : Math.min(this.i, this.route.length - 1);
    let best = 0, bd = Infinity;
    for (let j = 0; j <= hi; j++) {
      const st = this.route[j];
      const d = Math.abs(st.x * T + T / 2 - (b.x + b.w / 2)) +
                Math.abs((st.y + 1) * T - (b.y + b.h)) * 2;
      if (d < bd) { bd = d; best = j; }
    }
    return best;
  }

  update(dt) {
    const g = this.g, p = g.player, b = p.body, level = g.level;
    const A = {};
    this.jumpCd -= dt; this.actCd -= dt;

    if (!b.alive) { this.wasAlive = false; return A; }
    if (!this.wasAlive) {
      // respawned: resume from the closest earlier station
      this.wasAlive = true;
      this.i = this.nearestStation(b);
      this.stuckT = 0; this.gateWaitT = 0; this.pendingAct = false; this.backT = 0;
      this.revTo = null;
    }

    // one-shot states play out on their own
    if (p.state === 'drink' || p.state === 'shatter' || p.state === 'exit' || p.state === 'lever') {
      if (this.pendingAct) { this.pendingAct = false; this.i++; }
      return A;
    }
    // an 'act' that did nothing (door still sliding open, potion already
    // taken...): retry; give up only if the act is genuinely spent
    if (this.pendingAct) {
      this.pendingActT = (this.pendingActT || 0) + dt;
      if (this.pendingActT > 1.6) {
        this.pendingAct = false;
        this.pendingActT = 0;
        this.actTries = (this.actTries || 0) + 1;
        if (this.actTries >= 3) {
          this.actTries = 0;
          const cur = this.route[this.i];
          if (cur && this.actStillNeeded(cur)) this.backT = 0.35; // jiggle and retry
          else this.i++;
        }
      }
    } else {
      this.pendingActT = 0;
    }
    if (p.state === 'climb' || p.state === 'lever' || p.state === 'dead' || p.state === 'victory') return A;

    // incoming sand bolts: duck under them
    if (g.bolts && g.bolts.length) { A.down = true; return A; }

    const st = this.route[this.i];
    const feetX = b.x + b.w / 2;
    const row = this.feetRow(b);

    // hanging from a ledge
    if (p.state === 'hang') {
      this.hangT += dt;
      if (st && st.y >= row) { A.down = true; this.hangT = 0; }       // target at/below: let go
      else if (this.hangT > 1.1) { A.down = true; this.hangT = 0; }   // climb refused: bail out
      else if (this.jumpCd <= 0) { A.jump = true; this.jumpCd = 0.4; }
      return A;
    }
    this.hangT = 0;

    // swimming: hold course and stroke to stay up / rise toward the target
    if (b.inWater) {
      this.stuckT = 0;
      if (st) {
        const dxw = st.x * T + T / 2 - feetX;
        if (Math.abs(dxw) > 8) A[dxw > 0 ? 'right' : 'left'] = true;
        const needUp = st.y <= row || p.oxygen < 5;
        if (needUp && this.jumpCd <= 0) { A.jump = true; this.jumpCd = 0.26; }
        if (st.y > row + 1) A.down = true;     // dive
      }
      return A;
    }

    // duels take precedence over navigation
    const foe = this.pickFoe(p, b);
    if (foe) { this.stuckT = 0; return this.fight(foe, p, b, A); }

    if (!st) { this.done = true; return A; }
    const tx = st.x * T + T / 2;
    const dx = tx - feetX;
    const dyRows = st.y - row;
    const dir = dx > 0 ? 1 : -1;

    // reverse travel (re-running a missed timed plate): walk the route
    // backwards station by station until we're back at the plate
    if (this.revTo !== null && this.revTo !== undefined) {
      const s2 = this.route[this.i];
      if (b.onGround && Math.abs(s2.x * T + T / 2 - feetX) < 14 && s2.y === row) {
        if (this.i > this.revTo) this.i--;
        else this.revTo = null;      // back at the plate: resume forward travel
        return A;
      }
    }
    // arrival — also recognizes overshooting into a later station
    // (e.g. falling past intermediate stepping stones)
    else if (b.onGround) {
      for (let k = this.i; k <= Math.min(this.i + 2, this.route.length - 1); k++) {
        const s2 = this.route[k];
        if (Math.abs(s2.x * T + T / 2 - feetX) < 14 && s2.y === row) {
          // never skip over a station that still has work to do
          // (an unpressed plate, an undrunk potion, the sword...)
          for (let j = this.i; j < k; j++) {
            const sj = this.route[j];
            const needed = sj.tag && (
              (sj.tag.startsWith('plate:') && this.plateStillNeeded(sj.tag)) ||
              (sj.tag === 'act' && this.actStillNeeded(sj)));
            if (needed) {
              this.i = j;
              const px2 = sj.x * T + T / 2;
              if (Math.abs(px2 - feetX) > 10) A[px2 > feetX ? 'right' : 'left'] = true;
              return A;
            }
          }
          if (s2.tag === 'act') {
            this.i = k;
            if (this.actCd <= 0) { A.action = true; this.actCd = 0.7; this.pendingAct = true; }
          } else {
            this.i = k + 1;
            this.actTries = 0;
          }
          this.rewinds = 0;
          return A;
        }
      }
    }

    // stuck bookkeeping (only meaningful while grounded)
    if (b.onGround) {
      if (Math.abs(b.x - this.lastX) < 0.4) this.stuckT += dt; else this.stuckT = 0;
    }
    this.lastX = b.x;
    if (this.backT > 0) {   // stuck recovery: back off briefly, then retry
      this.backT -= dt;
      A[dir > 0 ? 'left' : 'right'] = true;
      return A;
    }

    const curTx = Math.floor(feetX / T);
    const aheadTx = Math.floor((feetX + dir * T * 1.1) / T);

    // closed gate ahead: wait for it; if it never opens, re-run its plate
    const gate = level.gates.find(gt => Math.abs(gt.ty - row) <= 1 && gt.open01 < 0.75 &&
      Math.sign(gt.tx * T + T / 2 - feetX) === dir &&
      Math.abs(gt.tx * T + T / 2 - feetX) < T * 2.2);
    if (gate) {
      this.gateWaitT += dt;
      this.stuckT = 0;
      if (this.gateWaitT > 4.5) {
        this.gateWaitT = 0;
        // if the route continues on OUR side of this gate, we already
        // crossed it — jump the index forward instead of waiting
        const gc = gate.tx * T + T / 2;
        const mySide = Math.sign(feetX - gc);
        let fwd = -1;
        for (let j = this.i; j < this.route.length; j++) {
          const sx = this.route[j].x * T + T / 2;
          if (Math.sign(sx - gc) === mySide && Math.abs(sx - gc) > T * 0.8) { fwd = j; break; }
        }
        if (fwd >= 0) {
          this.i = fwd;
          this.revTo = null;
        } else {
          this.rewinds = (this.rewinds || 0) + 1;
          if (this.rewinds >= 2) {
            this.rewinds = 0;
            this.revTo = null;
            this.i = this.nearestStation(b, true);
          } else {
            const want = 'plate:' + gate.id.toLowerCase();
            for (let j = this.i; j >= 0; j--) {
              const sj = this.route[j];
              const isPlate = sj.tag === want;
              // lever-driven gates: their opener is an 'act' station on the lever
              const isLever = sj.tag === 'act' &&
                level.levers.some(lv2 => lv2.id === gate.id && Math.abs(lv2.tx - sj.x) <= 1);
              if (isPlate || isLever) {
                // walk the route backwards to the opener, station by station
                this.revTo = j;
                this.i = Math.max(j, this.i - 1);
                break;
              }
            }
          }
        }
      }
      return A;
    }
    this.gateWaitT = 0;

    // chomper ahead: cross only in the just-opened window
    for (const c of level.chompers) {
      if (Math.abs(c.ty - row) > 1) continue;
      const d = (c.tx * T + T / 2 - feetX) * dir;
      if (d > -10 && d < T * 1.9 && !(c.t > 0.08 && c.t < 0.55)) {
        this.stuckT = 0;
        return A;                                  // stand and wait for the blades
      }
    }

    // spikes on our row nearby: careful steps
    for (const s of level.spikes) {
      if (s.ty !== row) continue;
      if (Math.abs(s.tx * T + T / 2 - feetX) < T * 1.9) { A.careful = true; break; }
    }

    // target above: find a launch column with clear headroom near the
    // target, walk to it, face the ledge, and jump into the grab
    if (dyRows <= -1 && Math.abs(dx) < 150) {
      let launch = null, bestD = Infinity;
      for (let c = st.x - 3; c <= st.x + 3; c++) {
        if (level.solid(c, row)) continue;                              // inside a wall
        if (level.solid(c, row - 1) || level.solid(c, row - 2)) continue; // overhang
        const d = Math.abs(c * T + T / 2 - feetX);
        if (d < bestD) { bestD = d; launch = c; }
      }
      if (launch !== null) {
        const lx = launch * T + T / 2;
        if (b.onGround && Math.abs(feetX - lx) > 10) {
          A[lx > feetX ? 'right' : 'left'] = true;
          return A;
        }
        if (b.onGround) {
          // jump from a standstill so momentum doesn't carry us away
          if (Math.abs(b.vx) < 40 && this.jumpCd <= 0) {
            A.jump = true; this.jumpCd = 0.85;
            if (Math.abs(dx) > 6) A[dir > 0 ? 'right' : 'left'] = true;
          }
        } else {
          A[dir > 0 ? 'right' : 'left'] = true;   // drift the hands over the corner
        }
        return A;
      }
      // no clear launch column: fall through (wall-hop logic may still work)
    }

    // low ceiling on the way: crawl — only toward a real 1-tile passage
    // (ceiling above, opening at body height, floor underneath)
    if (dyRows >= 0 &&
        (level.solid(curTx, row - 1) ||
         (level.solid(aheadTx, row - 1) && !level.solid(aheadTx, row) && level.solid(aheadTx, row + 1)))) {
      A.down = true;
    }

    // gap ahead
    const gapAhead = !level.solid(aheadTx, row) && !level.solid(aheadTx, row + 1);
    if (gapAhead && b.onGround) {
      let deadly = st.tag === 'leap';
      for (let r2 = row + 1; r2 <= row + 4 && !deadly; r2++) {
        if (level.spikeAt(aheadTx, r2)) deadly = true;
      }
      if (dyRows <= 0 || deadly) {
        // leap from the very edge at full speed (the edge is the near
        // boundary of the first gap tile, not of the current tile)
        const edgeX = dir > 0 ? aheadTx * T : (aheadTx + 1) * T;
        const distToEdge = dir > 0 ? edgeX - (b.x + b.w) : b.x - edgeX;
        if (distToEdge < 8 && Math.abs(b.vx) > 200 && this.jumpCd <= 0) {
          A.jump = true; this.jumpCd = 0.6;
        }
        A[dir > 0 ? 'right' : 'left'] = true;
        return A;
      }
      // otherwise the target is below: walk off and steer in the air
    }

    // target directly below while standing on a pedestal: step off it
    if (dyRows >= 1 && Math.abs(dx) < 12 && b.onGround) {
      if (!level.solid(curTx + 1, row + 1)) { A.right = true; return A; }
      if (!level.solid(curTx - 1, row + 1)) { A.left = true; return A; }
    }

    // wall ahead: hop (the grab/climb systems do the rest)
    if (level.solid(aheadTx, row) && !A.down && b.onGround && this.jumpCd <= 0) {
      A.jump = true; this.jumpCd = 0.55;
    }

    // stuck recovery
    if (this.stuckT > 2.5 && b.onGround && this.jumpCd <= 0) { A.jump = true; this.jumpCd = 0.7; }
    if (this.stuckT > 6) {
      this.stuckT = 0;
      this.backT = 0.45;
      this.log.push({ level: this.g.levelIndex + 1, station: this.i, x: +(feetX / T).toFixed(1), y: row });
    }

    // movement + air steering; refuse mid-fall grabs only on real descents
    // (dyRows can read +1 transiently at the apex of a same-level leap,
    // and holding ↓ there would veto a needed ledge grab)
    if (Math.abs(dx) > 10) A[dir > 0 ? 'right' : 'left'] = true;
    if (!b.onGround && dyRows >= 2) A.down = true;
    return A;
  }

  plateStillNeeded(tag) {
    const id = tag.slice(6);
    const level = this.g.level;
    if (id === '+') return level.exit && !level.exit.opened;
    const gate = level.gates.find(gt => gt.id === id.toUpperCase());
    return gate ? gate.open01 < 0.7 : false;
  }

  // is there still a reason to press E at this station?
  actStillNeeded(st) {
    const level = this.g.level;
    const pot = level.potions.find(pp => pp.tx === st.x && pp.ty === st.y);
    if (pot) return !pot.taken;
    const lv = level.levers.find(l => Math.abs(l.tx - st.x) <= 1 && l.ty === st.y);
    if (lv) return !lv.on;
    const dr = level.lockedDoors.find(d => Math.abs(d.tx - st.x) <= 2);
    if (dr) return !dr.open && (this.g.player.items.key || 0) > 0;
    if (level.valve && Math.abs(level.valve.tx - st.x) <= 1) return !level.valve.used && this.g.player.hasItem('valveKey');
    if (level.hourglass && Math.abs(level.hourglass.tx - st.x) <= 1) return !level.hourglass.broken;
    if (level.exit && Math.abs(level.exit.tx - st.x) <= 1) return true;   // the door is the goal
    return false;
  }

  pickFoe(p, b) {
    if (!p.hasSword) return null;
    let best = null, bd = Infinity;
    for (const e of this.g.enemies) {
      if (!e.alive || !e.alerted || e.teleportT > 0) continue;
      const d = Math.abs(e.body.x - b.x);
      const dy = Math.abs((e.body.y + e.body.h) - (b.y + b.h));
      if (d < T * 3.6 && dy < 70 && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  fight(foe, p, b, A) {
    const dist = (foe.body.x + foe.body.w / 2) - (b.x + b.w / 2);
    if (Math.abs(dist) > 76) A[dist > 0 ? 'right' : 'left'] = true;
    else if (Math.abs(dist) < 30) A[dist > 0 ? 'left' : 'right'] = true;
    const windup = foe.anim.name === 'strike' && foe.anim.t < 0.13;
    const canAct = p.armed && b.onGround && p.staggerT <= 0 && p.anim.name !== 'strike';
    if (windup && p.parryT <= 0 && canAct) {
      A.parry = true;
    } else if (canAct && Math.abs(dist) < 76 &&
               (foe.staggerT > 0.15 || p.riposteT > 0.1 ||
                (foe.parryT <= 0 && foe.anim.name !== 'strike' && Math.random() < 0.09))) {
      A.attack = true;
    }
    return A;
  }
}
