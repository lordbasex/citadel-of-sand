// Enemies. All share one body/AI core; tiers change stats, palette and quirks:
//   recruit / guard / elite — patrolling swordsmen with duel AI
//   wraith  — sand ghost that reassembles once after "dying"
//   shadow  — the player's mirror, fast and parry-happy
//   boss    — Malikh the Usurper: duels, teleports away, hurls sand bolts,
//             summons a wraith at half health
//
// Duel AI beats a decision clock: advance to preferred spacing, then choose
// strike / raise guard / hold. Parry timing mirrors the player's rules.

import { TILE, BODY_W, BODY_H, PHYS, COMBAT, PAL, TIERS } from '../config.js';
import { audio } from '../engine/audio.js';
import { Animator, drawFigure, drawBeast, drawShadow } from './sprites.js';
import { moveBody, supportTiles } from './level.js';
import { effects } from './effects.js';

const T = TILE;

export class Enemy {
  constructor(tx, ty, tier) {
    this.tier = tier;
    this.stats = TIERS[tier];
    this.pal = PAL[tier];
    this.body = {
      x: tx * T + (T - BODY_W) / 2, y: (ty + 1) * T - BODY_H,
      w: BODY_W, h: BODY_H, vx: 0, vy: 0,
      onGround: false, alive: true, iframes: 0, isPlayer: false, owner: this,
    };
    this.homeX = this.body.x;
    this.fallFrom = this.body.y + this.body.h;
    this.hp = this.stats.hp;
    this.facing = -1;
    this.anim = new Animator('swordIdle');
    this.alive = true;
    this.alerted = false;
    this.decideT = Math.random() * 0.5;
    this.parryT = 0;
    this.staggerT = 0;
    this.riposteT = 0;
    this.strikeHitDone = false;
    this.patrolDir = Math.random() < 0.5 ? -1 : 1;
    this.patrolPause = Math.random() * 2;
    this.deadT = 0;
    this.charmT = 0;        // dazed by the magic flute
    this.reassembleT = 0;   // wraith resurrection
    this.hasReassembled = false;
    // beasts: shorter bodies, lunge attack cooldowns
    if (this.stats.beast) {
      this.body.h = tier === 'croc' ? 22 : tier === 'lion' ? 40 : 30;
      this.body.w = tier === 'croc' ? 52 : tier === 'lion' ? 42 : 32;
      this.body.y = (ty + 1) * T - this.body.h;
      this.body.x = tx * T + (T - this.body.w) / 2;
      this.homeX = this.body.x;
    }
    this.lungeCd = 0;
    this.lungeT = 0;        // > 0 while mid-lunge
    this.beastPhase = Math.random() * 10;
    // boss state
    this.teleportT = 0;
    this.hitsSinceTeleport = 0;
    this.summoned = false;
    this.castT = 0;
  }

  get feetX() { return this.body.x + this.body.w / 2; }
  get feetY() { return this.body.y + this.body.h; }
  get striking() { return this.anim.name === 'strike' && !this.anim.done; }
  get isBoss() { return this.tier === 'boss'; }
  get isBeast() { return !!this.stats.beast; }

  update(dt, game) {
    const b = this.body;
    b.iframes = Math.max(0, b.iframes - dt);
    this.parryT = Math.max(0, this.parryT - dt);
    this.staggerT = Math.max(0, this.staggerT - dt);
    this.riposteT = Math.max(0, this.riposteT - dt);

    if (!this.alive) { this.updateDead(dt, game); this.anim.update(dt); return; }

    // charmed by the flute: sway harmlessly, deaf to the world
    if (this.charmT > 0) {
      this.charmT -= dt;
      b.vx = 0;
      this.anim.set('idle');
      if (Math.random() < dt * 3) {
        effects.burst(this.feetX, this.body.y - 6, { n: 1, color: '#c88ae8', speed: 15, up: 45, life: 0.9, g: -40, size: 2.5 });
      }
      this.postMove(dt, game);
      return;
    }

    if (this.teleportT > 0) { this.updateTeleport(dt, game); this.anim.update(dt); return; }

    // beasts have their own hunt/lunge brain
    if (this.isBeast) { this.updateBeast(dt, game); return; }

    const player = game.player;
    const pb = player.body;
    const dx = (pb.x + pb.w / 2) - this.feetX;
    const dy = Math.abs((pb.y + pb.h) - this.feetY);
    const dist = Math.abs(dx);

    // --- perception ---
    if (player.invisT > 0) {
      // an invisible Kassim slips past every eye
      this.alerted = false;
      this.updatePatrol(dt, game);
      this.postMove(dt, game);
      return;
    }
    if (!this.alerted) {
      const sees = pb.alive && dy < T * 2.2 && dist < T * 8 &&
        game.level.clearLine(Math.floor(this.feetX / T), Math.floor((pb.x + pb.w / 2) / T), Math.floor((this.body.y + 20) / T));
      if (sees && (Math.sign(dx) === this.facing || dist < T * 2.5)) {
        this.alerted = true;
        audio.sfx('draw');
      } else {
        this.updatePatrol(dt, game);
        this.postMove(dt, game);
        return;
      }
    }

    // lost the player (different floor / far away): return to post
    if (!pb.alive || dy > T * 3 || dist > T * 12) {
      this.alerted = false;
      this.anim.set('swordIdle');
      this.postMove(dt, game);
      return;
    }

    // --- boss-only behaviors ---
    if (this.isBoss) this.updateBoss(dt, game, dist);
    if (this.castT > 0) { this.updateCast(dt, game); this.postMove(dt, game); return; }

    // --- duel ---
    const locked = this.staggerT > 0 || this.striking || this.parryT > 0;
    if (!locked) this.facing = dx >= 0 ? 1 : -1;

    let move = 0;
    const want = COMBAT.engageDist;
    if (!locked) {
      if (dist > want + 10) move = this.facing;
      else if (dist < want - 14) move = -this.facing;
    }

    // don't walk off ledges or into hazards
    if (move !== 0 && !this.stepIsSafe(game.level, move)) move = 0;

    b.vx = move * this.stats.speed;

    // strikes lunge forward like the player's (but never off a ledge)
    if (this.striking && this.anim.t < COMBAT.strikeWind + COMBAT.strikeHit &&
        b.onGround && this.stepIsSafe(game.level, this.facing)) {
      b.vx = this.facing * COMBAT.lunge;
    }

    // decision clock
    this.decideT -= dt;
    if (!locked && this.decideT <= 0 && dist < want + T * 1.6) {
      this.decideT = this.stats.decide * (0.7 + Math.random() * 0.6);
      const r = Math.random();
      // punish the player's whiffed strikes; be careful when they're guarding
      let strikeP = this.stats.strike;
      if (player.striking) strikeP *= 0.4;
      if (this.riposteT > 0) strikeP = 1;
      if (r < strikeP) {
        this.anim.set('strike', { restart: true });
        this.strikeHitDone = false;
        audio.sfx('swing');
        // dual-wielders chain a second cut half the time
        if (this.stats.dual && Math.random() < 0.5) this.chainStrike = true;
      } else if (r < strikeP + this.stats.parry) {
        this.anim.set('parry', { restart: true });
        this.parryT = COMBAT.parryWindow * 1.2;
      }
    }

    if (this.striking) this.resolveStrike(game);

    // the blademaster's second blade follows through immediately
    if (this.chainStrike && this.anim.name === 'strike' && this.anim.done && this.staggerT <= 0) {
      this.chainStrike = false;
      this.anim.set('strike', { restart: true });
      this.anim.speed = 1.25;
      this.strikeHitDone = false;
      audio.sfx('swing');
    } else if (this.anim.name !== 'strike') {
      this.anim.speed = 1;
    }

    // animation
    if (!this.striking && !(this.anim.name === 'parry' && !this.anim.done) &&
        !(this.anim.name === 'hurt' && !this.anim.done)) {
      this.anim.set(Math.abs(b.vx) > 4 ? 'fightWalk' : 'swordIdle');
    }

    this.postMove(dt, game);
  }

  // --- beast AI: stalk, then leap with open jaws --------------------------
  updateBeast(dt, game) {
    const b = this.body;
    const s = this.stats;
    const p = game.player, pb = p.body;
    this.beastPhase += dt;
    this.lungeCd = Math.max(0, this.lungeCd - dt);
    const dx = (pb.x + pb.w / 2) - this.feetX;
    const dy = Math.abs((pb.y + pb.h) - this.feetY);
    const dist = Math.abs(dx);

    // crocodiles stay in their pool; they only care about swimmers/waders
    if (s.water) {
      b.inWater = game.level.waterAt(Math.floor(this.feetX / T), Math.floor((b.y + b.h * 0.5) / T));
    }

    const playerInvisible = p.invisT > 0;
    const sees = pb.alive && !playerInvisible && dy < T * 2.5 && dist < T * (s.water ? 5 : 7);
    if (sees) this.alerted = true;
    else if (dist > T * 10) this.alerted = false;

    if (this.lungeT > 0) {
      // mid-leap: the bite lands on contact
      this.lungeT -= dt;
      if (pb.alive && pb.iframes <= 0 &&
          pb.x < b.x + b.w && pb.x + pb.w > b.x &&
          pb.y < b.y + b.h && pb.y + pb.h > b.y) {
        game.hurtBody(pb, s.dmg || 1, 'beast', dx >= 0 ? 1 : -1);
        this.lungeT = 0;
      }
    } else if (this.alerted && !pb.alive === false && pb.alive) {
      this.facing = dx >= 0 ? 1 : -1;
      if (dist < T * 2.2 && this.lungeCd <= 0 && dy < T * 1.6) {
        // pounce!
        this.lungeT = 0.55;
        this.lungeCd = s.lungeCd;
        b.vx = this.facing * s.lungeVx;
        if (!s.water || !b.inWater) b.vy = -s.lungeVy;
        audio.sfx('swing');
      } else if (dist > T * 1.1) {
        if (this.stepIsSafeBeast(game.level, this.facing)) {
          b.vx = this.facing * s.speed;
        } else {
          b.vx = 0;
        }
      } else {
        b.vx *= 0.8;
      }
    } else {
      // idle prowl around home
      const wander = Math.sin(this.beastPhase * 0.6) > 0 ? 1 : -1;
      if (Math.abs(b.x - this.homeX) < T * 1.6 && this.stepIsSafeBeast(game.level, wander)) {
        b.vx = wander * s.speed * 0.25;
        this.facing = wander;
      } else {
        b.vx = 0;
      }
    }

    this.postMove(dt, game);
  }

  // beasts avoid pits and spikes, but crocs happily stay in water
  stepIsSafeBeast(level, dir) {
    const b = this.body;
    const tx = Math.floor((dir > 0 ? b.x + b.w + 6 : b.x - 6) / T);
    const fty = Math.floor((b.y + b.h + 3) / T);
    if (this.stats.water) {
      return level.solid(tx, fty) || level.waterAt(tx, fty - 1);
    }
    if (!level.solid(tx, fty)) return false;
    if (level.spikeAt(tx, fty - 1)) return false;
    if (level.waterAt(tx, fty - 1)) return false;
    return true;
  }

  updatePatrol(dt, game) {
    const b = this.body;
    if (this.patrolPause > 0) {
      this.patrolPause -= dt;
      b.vx = 0;
      this.anim.set('idle');
      if (this.patrolPause <= 0) this.patrolDir *= -1;
      return;
    }
    // wander around home position; turn at range limits, hazards and walls
    const range = T * 2.2;
    if ((this.patrolDir > 0 && b.x - this.homeX > range) ||
        (this.patrolDir < 0 && b.x - this.homeX < -range) ||
        !this.stepIsSafe(game.level, this.patrolDir) ||
        (this.lastMove && this.lastMove.hitWall)) {
      this.patrolPause = 1.2 + Math.random() * 1.5;
      b.vx = 0;
      return;
    }
    this.facing = this.patrolDir;
    b.vx = this.patrolDir * 46;
    this.anim.set('walk');
  }

  stepIsSafe(level, dir) {
    const b = this.body;
    const aheadX = dir > 0 ? b.x + b.w + 6 : b.x - 6;
    const tx = Math.floor(aheadX / T);
    const fty = Math.floor((b.y + b.h + 3) / T);
    if (!level.solid(tx, fty)) return false;                    // pit
    if (level.spikeAt(tx, fty - 1)) return false;               // spikes
    if (level.waterAt(tx, fty - 1)) return false;               // guards can't swim
    for (const c of level.chompers) {
      if (c.tx === tx && Math.abs(c.ty - (fty - 1)) <= 1) return false;
    }
    return true;
  }

  resolveStrike(game) {
    const t = this.anim.t;
    if (this.strikeHitDone || t < COMBAT.strikeWind || t > COMBAT.strikeWind + COMBAT.strikeHit + 0.06) return;
    const p = game.player;
    const pb = p.body;
    const dx = (pb.x + pb.w / 2) - this.feetX;
    if (Math.sign(dx) !== this.facing && Math.abs(dx) > 14) return;
    if (Math.abs(dx) > COMBAT.range + pb.w / 2) return;
    if (Math.abs((pb.y + pb.h) - this.feetY) > T * 1.4) return;
    this.strikeHitDone = true;
    if (p.parryT > 0) {
      audio.sfx('clash');
      effects.sparks(this.feetX + this.facing * 34, this.body.y + 26);
      this.staggerT = COMBAT.parryStagger;
      this.anim.set('hurt', { restart: true });
      p.riposteT = COMBAT.riposteWindow;
    } else {
      p.hurt(1, this.facing, 'sword', game);
    }
  }

  hurt(dmg, dir, game) {
    const b = this.body;
    if (!this.alive || b.iframes > 0) return;
    this.hp -= dmg;
    b.iframes = 0.4;
    this.alerted = true;
    this.charmT = 0;   // pain breaks the flute's spell
    audio.sfx('hit');
    effects.sand(this.feetX, this.body.y + 28, 10);
    if (this.hp <= 0) { this.die(game); return; }
    b.vx = dir * 170;
    this.staggerT = Math.max(this.staggerT, 0.3);
    this.anim.set('hurt', { restart: true });
    if (this.isBoss) {
      this.hitsSinceTeleport++;
      if (this.hitsSinceTeleport >= 2) this.startTeleport(game);
      if (!this.summoned && this.hp <= Math.ceil(this.stats.hp / 2)) {
        this.summoned = true;
        this.castT = 0.001; // next update triggers the summon cast
        this.castKind = 'summon';
        // in the finale, half strength is when he brings the roof down
        if (!this.roofDown && game.level.bombs.length) {
          this.roofDown = true;
          for (const bm of game.level.bombs) {
            if (bm.state === 'idle') { bm.state = 'fuse'; bm.t = -0.4 - Math.random() * 0.8; }
          }
          game.camera.shake(10, 0.5);
        }
      }
    }
  }

  die(game) {
    this.alive = false;
    this.body.alive = false;
    this.deadT = 0;
    this.anim.set('die', { restart: true });
    audio.sfx('die');
    game.kills++;
    if (this.tier === 'wraith' || this.tier === 'shadow' || this.isBoss) {
      audio.sfx('sand');
      effects.dissolve(this.feetX, this.body.y + 30, this.tier === 'shadow' ? '#6a5fa0' : '#cbb489');
    }
    if (this.tier === 'wraith' && !this.hasReassembled) {
      this.reassembleT = 3.2;
    }
    if (this.isBoss) game.onBossDefeated();
  }

  updateDead(dt, game) {
    const b = this.body;
    if (!b.onGround) moveBody(b, game.level, dt);
    this.deadT += dt;
    // wraiths rise again once
    if (this.reassembleT > 0) {
      this.reassembleT -= dt;
      if (this.reassembleT <= 0.9 && Math.floor(this.reassembleT * 10) % 2 === 0) {
        effects.dissolve(this.feetX, this.feetY - 20, '#cbb489');
      }
      if (this.reassembleT <= 0) {
        this.hasReassembled = true;
        this.alive = true;
        b.alive = true;
        this.hp = this.stats.hp;
        b.iframes = 0.8;
        this.anim.set('swordIdle', { restart: true });
        audio.sfx('sand');
      }
    }
  }

  // --- boss ---------------------------------------------------------------
  updateBoss(dt, game, dist) {
    // desperate phase: throw sand bolts when the player keeps distance
    if (this.hp <= 2 && dist > T * 3 && this.castT <= 0 && Math.random() < dt * 0.8) {
      this.castT = 0.001;
      this.castKind = 'bolt';
    }
  }

  updateCast(dt, game) {
    if (this.castT === 0.001) {
      this.anim.set('cast', { restart: true });
      audio.sfx('draw');
    }
    this.castT += dt;
    this.body.vx = 0;
    if (this.castT > 0.32 && !this.castDone) {
      this.castDone = true;
      if (this.castKind === 'summon') {
        const w = new Enemy(Math.floor(this.feetX / T) - this.facing * 2, Math.floor(this.feetY / T) - 1, 'wraith');
        w.alerted = true;
        game.enemies.push(w);
        effects.dissolve(w.feetX, w.body.y + 30, '#cbb489');
        audio.sfx('teleport');
      } else {
        game.bolts.push({
          x: this.feetX + this.facing * 20, y: this.body.y + 24,
          vx: this.facing * 340, t: 0,
        });
        audio.sfx('bolt');
      }
    }
    if (this.castT > 0.6) { this.castT = 0; this.castDone = false; }
  }

  startTeleport(game) {
    this.hitsSinceTeleport = 0;
    this.teleportT = 0.8;
    audio.sfx('teleport');
    effects.dissolve(this.feetX, this.body.y + 30, '#9a6ad0');
  }

  updateTeleport(dt, game) {
    this.teleportT -= dt;
    if (this.teleportT <= 0) {
      // reappear on the far side of the player
      const p = game.player;
      const dir = p.feetX > this.feetX ? 1 : -1;
      const targetX = p.body.x + dir * T * 3.2;
      const tx = Math.max(1, Math.min(game.level.w - 2, Math.floor(targetX / T)));
      // find ground below the target column
      let ty = Math.floor(p.feetY / T);
      let ok = false;
      for (let dy = -1; dy < 4; dy++) {
        if (game.level.solid(tx, ty + dy) && !game.level.solid(tx, ty + dy - 1) && !game.level.solid(tx, ty + dy - 2)) {
          this.body.x = tx * T + (T - this.body.w) / 2;
          this.body.y = (ty + dy) * T - this.body.h;
          ok = true;
          break;
        }
      }
      if (!ok) { this.teleportT = 0.4; return; } // try again shortly
      this.body.vx = 0; this.body.vy = 0;
      this.body.iframes = 0.5;
      effects.dissolve(this.feetX, this.body.y + 30, '#9a6ad0');
      audio.sfx('teleport');
    }
  }

  postMove(dt, game) {
    const b = this.body;
    if (!b.onGround) this.fallFrom = Math.min(this.fallFrom, b.y + b.h);
    this.lastMove = moveBody(b, game.level, dt);
    if (this.lastMove.landed) this.onLand(game);
    if (b.onGround) {
      this.fallFrom = b.y + b.h;
      for (const [tx, ty] of supportTiles(b, game.level)) game.level.triggerLoose(tx, ty);
    }
    game.level.applyHazards(b, game, { careful: false });
    this.anim.update(dt);
  }

  // traps kill enemies exactly like they kill the player: being shoved
  // onto spikes or off a deep drop is a legitimate way to win a duel
  onLand(game) {
    if (!this.alive) return;
    const b = this.body;
    const fallDist = (b.y + b.h - this.fallFrom) / T;
    this.fallFrom = b.y + b.h;
    const s = game.level.spikeAt(Math.floor(this.feetX / T), Math.floor((b.y + b.h - 2) / T));
    if (s && s.ext > 0.3 && fallDist > 1.2) {
      effects.burst(this.feetX, b.y + b.h - 10, { n: 14, color: '#c8a06a', speed: 100 });
      audio.sfx('hit');
      this.hp = 0;
      this.die(game);
    } else if (fallDist > PHYS.deadlyFall) {
      audio.sfx('landHard');
      effects.sand(this.feetX, b.y + b.h, 12);
      this.hp = 0;
      this.die(game);
    } else if (fallDist > PHYS.safeFall) {
      this.hurt(1, 0, game);
    }
  }

  onParrySuccess() {
    // small chance the duelist immediately counterattacks after parrying
    if (Math.random() < this.stats.parry) {
      this.decideT = 0.05;
    }
  }

  draw(ctx) {
    const b = this.body;
    if (this.isBeast) {
      if (!this.alive && this.deadT > 2.2) return;
      if (b.iframes > 0 && this.alive && Math.floor(b.iframes * 16) % 2 === 0) return;
      if (b.onGround) drawShadow(ctx, this.feetX, this.feetY, b.w / 2 - 4, 0.25);
      const state = !this.alive ? 'die' : this.lungeT > 0 ? 'lunge' : Math.abs(b.vx) > 20 ? 'trot' : 'idle';
      drawBeast(ctx, this.feetX, this.feetY, this.tier, state, this.beastPhase, this.pal, this.facing, this.deadT);
      return;
    }
    if (!this.alive && this.tier === 'wraith' && this.reassembleT > 0) {
      // sand pile
      ctx.fillStyle = '#cbb489';
      ctx.beginPath();
      ctx.ellipse(this.feetX, this.feetY - 4, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (!this.alive && (this.tier === 'wraith' || this.tier === 'shadow' || this.isBoss) && this.deadT > 1.1) return;
    if (this.teleportT > 0) return;
    if (b.iframes > 0 && this.alive && Math.floor(b.iframes * 16) % 2 === 0) return;

    if (b.onGround) drawShadow(ctx, this.feetX, this.feetY, 13, 0.25);
    const pose = this.anim.pose();
    const fade = !this.alive ? Math.max(0.25, 1 - this.deadT * 0.25) : undefined;
    drawFigure(ctx, this.feetX, this.feetY, pose, {
      pal: this.pal, facing: this.facing,
      helmet: this.tier === 'recruit' || this.tier === 'guard' || this.tier === 'elite' || this.tier === 'blade',
      hood: this.isBoss, cape: this.isBoss || this.tier === 'blade',
      dual: !!this.stats.dual,
      alpha: this.pal.ghost ? Math.min(0.82, fade ?? 0.82) : fade,
      animator: this.anim, sheet: this.isBoss ? 'boss' : 'guard',
    });
  }
}

// Malikh's sand bolts (updated/drawn by Game). Crouch or parry to survive.
export function updateBolts(game, dt) {
  const p = game.player;
  for (let i = game.bolts.length - 1; i >= 0; i--) {
    const bolt = game.bolts[i];
    bolt.t += dt;
    bolt.x += bolt.vx * dt;
    const tx = Math.floor(bolt.x / T), ty = Math.floor(bolt.y / T);
    if (game.level.solid(tx, ty) || bolt.t > 4) {
      effects.sand(bolt.x, bolt.y, 8);
      game.bolts.splice(i, 1);
      continue;
    }
    const pb = p.body;
    if (pb.alive && bolt.x > pb.x - 4 && bolt.x < pb.x + pb.w + 4 && bolt.y > pb.y && bolt.y < pb.y + pb.h) {
      if (p.parryT > 0) {
        audio.sfx('clash');
        effects.sparks(bolt.x, bolt.y);
      } else {
        p.hurt(1, Math.sign(bolt.vx), 'bolt', game);
      }
      game.bolts.splice(i, 1);
    }
  }
}

export function drawBolts(game, ctx) {
  for (const b of game.bolts) {
    const grad = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, 10);
    grad.addColorStop(0, '#ffe9c0');
    grad.addColorStop(0.5, '#c88ae8');
    grad.addColorStop(1, 'rgba(150,80,220,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,150,240,0.5)';
    ctx.fillRect(b.x - Math.sign(b.vx) * 16, b.y - 2, 12, 4);
  }
}
