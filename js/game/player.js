// Player: movement state machine, sword combat, ledge grabs, climbing,
// potions, doors. Modernized handling (coyote time, jump buffering, auto
// ledge-grab) wrapped around classic cinematic-platformer verbs.

import { TILE, BODY_W, BODY_H, CROUCH_H, PHYS, COMBAT, MAX_HP_CAP, START_HP, PAL, WATER, FLUTE, BOOTS, BOW, SHIELD, BUFFS } from '../config.js';
import { input } from '../engine/input.js';
import { audio } from '../engine/audio.js';
import { Animator, drawFigure, drawShadow } from './sprites.js';
import { rumble } from '../engine/gamepad.js';
import { L } from '../lang.js';
import { moveBody, supportTiles } from './level.js';
import { effects } from './effects.js';

const T = TILE;

export class Player {
  constructor(x, y) {
    this.body = {
      x, y, w: BODY_W, h: BODY_H, vx: 0, vy: 0,
      onGround: false, alive: true, iframes: 0, isPlayer: true, owner: this,
    };
    this.facing = 1;
    this.state = 'idle';
    this.anim = new Animator('idle');
    this.hp = START_HP;
    this.maxHp = START_HP;
    this.armed = false;
    this.hasSword = false;      // found in level 1
    this.engaged = null;        // enemy currently dueling us
    this.disengageT = 0;
    this.parryT = 0;
    this.staggerT = 0;
    this.riposteT = 0;
    this.strikeHitDone = false;
    this.coyote = 0;
    this.fallFrom = y + BODY_H;
    this.stepT = 0;
    this.climb = null;
    this.hang = null;           // { tx, ty } ledge tile
    this.grabCooldown = 0;      // prevents instantly re-catching a released ledge
    this.deadT = 0;
    this.deathType = null;
    this.drinkTarget = null;
    this.drinkApplied = false;
    this.exitT = 0;
    this.godMode = false;
    this.oxygen = WATER.oxygen;
    this.drownT = 0;
    this.strokeCd = 0;
    this.fluteCd = 0;
    this.activeWeapon = 'sword';   // 'sword' | 'bow' — Q cycles
    this.bowCd = 0;
    this.guarding = false;         // holding the shield up
    this.strengthT = 0;            // strength potion timer (2x damage)
    this.invisT = 0;               // invisibility potion timer
  }

  get dmgMul() { return this.strengthT > 0 ? 2 : 1; }

  hasItem(id) { return !!(this.items && this.items[id]); }

  get crouched() { return this.state === 'crouch' || this.state === 'crouchWalk'; }
  get airborne() { return ['jump', 'runJump', 'fall'].includes(this.state); }
  get feetX() { return this.body.x + this.body.w / 2; }
  get feetY() { return this.body.y + this.body.h; }
  get striking() { return this.anim.name === 'strike' && !this.anim.done; }

  // ---------------------------------------------------------------------
  update(dt, game) {
    const b = this.body;
    const level = game.level;
    b.iframes = Math.max(0, b.iframes - dt);
    this.parryT = Math.max(0, this.parryT - dt);
    this.staggerT = Math.max(0, this.staggerT - dt);
    this.riposteT = Math.max(0, this.riposteT - dt);
    this.grabCooldown = Math.max(0, this.grabCooldown - dt);
    this.strokeCd = Math.max(0, this.strokeCd - dt);
    this.fluteCd = Math.max(0, this.fluteCd - dt);
    this.bowCd = Math.max(0, this.bowCd - dt);
    this.strengthT = Math.max(0, this.strengthT - dt);
    this.invisT = Math.max(0, this.invisT - dt);

    // weapon switching (once the bow is found)
    if (this.hasItem('bow') && input.pressed('weapon')) {
      input.consume('weapon');
      this.activeWeapon = this.activeWeapon === 'sword' ? 'bow' : 'sword';
      audio.sfx('draw');
    }

    // water: buoyant physics + breath
    const wasWet = b.inWater;
    b.inWater = level.waterAt(Math.floor(this.feetX / TILE), Math.floor((b.y + b.h * 0.6) / TILE));
    if (b.inWater && !wasWet && b.vy > 200) {
      audio.sfx('land');
      effects.burst(this.feetX, b.y + b.h * 0.5, { n: 10, color: '#9cc8ff', speed: 90, up: 120, life: 0.5, g: 300 });
    }
    if (b.inWater) this.fallFrom = this.feetY;  // water breaks any fall
    const headWet = level.waterAt(Math.floor((b.x + b.w / 2) / TILE), Math.floor((b.y + 6) / TILE));
    if (headWet && b.alive) {
      this.oxygen = Math.max(0, this.oxygen - dt);
      if (Math.random() < dt * 2) {
        effects.burst(b.x + b.w / 2, b.y + 4, { n: 1, color: '#bfe0ff', speed: 20, up: 90, life: 0.8, g: -160, size: 2.5 });
      }
      if (this.oxygen <= 0) {
        this.drownT += dt;
        if (this.drownT >= WATER.drownTick) {
          this.drownT = 0;
          b.iframes = 0;
          this.hurt(1, 0, 'drown', game);
        }
      }
    } else {
      this.oxygen = Math.min(WATER.oxygen, this.oxygen + dt * 4);
      this.drownT = 0;
    }

    // the magic flute: charm the nearest enemy
    if (this.hasItem('flute') && input.pressed('flute') && this.fluteCd <= 0 && b.alive) {
      input.consume('flute');
      let best = null, bd = Infinity;
      for (const e of game.enemies) {
        if (!e.alive || e.isBoss) continue;
        const d = Math.abs(e.body.x - b.x);
        if (d < TILE * FLUTE.range && d < bd &&
            Math.abs((e.body.y + e.body.h) - this.feetY) < TILE * 2.5) { best = e; bd = d; }
      }
      audio.sfx('potionBig');
      effects.glitter(this.feetX, b.y + 10, '#c88ae8');
      if (best) {
        best.charmT = FLUTE.charm;
        best.alerted = false;
        effects.glitter(best.feetX, best.body.y, '#c88ae8');
        this.fluteCd = FLUTE.cooldown;
      } else {
        this.fluteCd = 2;   // no one heard it: only a short retry delay
      }
    }

    switch (this.state) {
      case 'dead': this.updateDead(dt, game); break;
      case 'climb': this.updateClimb(dt, game); break;
      case 'hang': this.updateHang(dt, game); break;
      case 'drink': this.updateDrink(dt, game); break;
      case 'lever': case 'shatter': this.updateOneShot(dt, game); break;
      case 'exit': this.updateExit(dt, game); break;
      case 'victory': this.anim.set('victory'); break;
      default: this.updateNormal(dt, game); break;
    }

    this.anim.update(dt);
  }

  // --- ordinary ground/air movement --------------------------------------
  updateNormal(dt, game) {
    const b = this.body;
    const level = game.level;
    const dir = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const careful = input.down('careful');
    const downHeld = input.down('down');

    // swimming replaces ordinary movement while in water
    if (b.inWater) {
      this.setCrouch(false);
      this.armed = false;
      if (dir !== 0) {
        b.vx += dir * 900 * dt;
        b.vx = Math.max(-WATER.swimSpeed, Math.min(WATER.swimSpeed, b.vx));
        this.facing = dir;
      } else {
        b.vx *= Math.max(0, 1 - 5 * dt);
      }
      if (input.buffered('jump', PHYS.jumpBuffer) && this.strokeCd <= 0) {
        b.vy = -WATER.strokeVel;
        this.strokeCd = WATER.strokeCd;
        input.consume('jump');
        audio.sfx('step');
      }
      if (downHeld) b.vy = Math.min(b.vy + 500 * dt, 220);
      moveBody(b, level, dt);
      this.state = 'swim';
      this.anim.set('swim');
      if (b.onGround && input.pressed('action')) {
        this.tryInteract(game);
        if (this.state !== 'swim') return;
      }
      level.applyHazards(b, game, { careful: true });
      return;
    }

    // engage / disengage the sword
    this.updateEngagement(dt, game);

    if (b.onGround) this.coyote = PHYS.coyoteTime;
    else this.coyote -= dt;

    // -- stagger locks controls briefly after being parried / hurt
    const locked = this.staggerT > 0 || this.striking || (this.anim.name === 'parry' && !this.anim.done && this.parryT > 0);

    // -- crouching (also drops through to hang when at an edge)
    if (b.onGround && !locked) {
      if (downHeld && !this.crouched && !this.armed) this.setCrouch(true);
      else if (!downHeld && this.crouched && this.headroom(level)) this.setCrouch(false);
    }

    // -- horizontal
    let speed = PHYS.runSpeed;
    if (this.crouched) speed = PHYS.crouchSpeed;
    else if (this.guarding) speed = SHIELD.guardSpeed;
    else if (careful) speed = PHYS.walkSpeed;
    else if (this.armed && b.onGround) speed = PHYS.fightSpeed;

    const accel = b.onGround ? PHYS.accel : PHYS.airAccel;
    if (dir !== 0 && !locked) {
      b.vx += dir * accel * dt;
      b.vx = Math.max(-speed, Math.min(speed, b.vx));
      if (b.onGround) this.facing = dir;
    } else if (b.onGround) {
      const f = PHYS.friction * dt;
      if (Math.abs(b.vx) <= f) b.vx = 0; else b.vx -= Math.sign(b.vx) * f;
    }

    // careful step / crouch never walks off an edge
    if (b.onGround && (careful || this.crouched) && dir !== 0) {
      const frontX = b.x + (dir > 0 ? b.w + 2 : -2) + b.vx * dt;
      const ftx = Math.floor(frontX / T);
      const fty = Math.floor((b.y + b.h + 3) / T);
      if (!level.solid(ftx, fty)) b.vx = 0;
    }

    // -- bow: fire arrows from anywhere on the ground (Q switches back)
    if (this.activeWeapon === 'bow' && this.hasItem('bow') && b.onGround && !locked &&
        input.pressed('attack') && this.bowCd <= 0) {
      input.consume('attack');
      if ((this.items.arrows || 0) > 0) {
        this.items.arrows--;
        this.bowCd = 0.55;
        this.invisT = 0;                      // attacking breaks invisibility
        this.anim.set('parry', { restart: true });   // raised-arm pose as the draw
        audio.sfx('swing');
        game.arrows.push({
          x: this.feetX + this.facing * 14,
          y: b.y + 22,
          vx: this.facing * BOW.arrowSpeed,
          t: 0, stuck: 0,
        });
      } else {
        audio.sfx('tick');
        game.showHint(L.noArrows, 2);
      }
    }

    // -- shield guard: hold parry with the shield to block frontal blows
    this.guarding = this.hasItem('shield') && input.down('parry') && b.onGround &&
      !this.striking && this.activeWeapon === 'sword';

    // -- combat actions
    if (this.armed && b.onGround && !locked && this.activeWeapon === 'sword') {
      if (input.pressed('attack')) {
        this.anim.set('strike', { restart: true });
        this.strikeHitDone = false;
        this.invisT = 0;                      // attacking breaks invisibility
        audio.sfx('swing');
        input.consume('attack');
      } else if (input.pressed('parry')) {
        this.anim.set('parry', { restart: true });
        this.parryT = COMBAT.parryWindow;
        input.consume('parry');
      }
    } else if (this.guarding && input.pressed('parry')) {
      // shield up also grants the timing parry window
      this.parryT = COMBAT.parryWindow;
      input.consume('parry');
    }
    if (this.guarding) {
      this.anim.set('parry');                 // held final pose = shield stance
    }
    if (this.striking) {
      // the strike carries a short lunge forward, closing duel distance
      if (this.anim.t < COMBAT.strikeWind + COMBAT.strikeHit && b.onGround) {
        b.vx = this.facing * COMBAT.lunge;
      }
      this.resolveStrike(game);
    }

    // -- interactions (action key): potions, exit, hourglass
    if (b.onGround && !locked && input.pressed('action')) {
      this.tryInteract(game);
      if (this.state === 'drink' || this.state === 'shatter' || this.state === 'exit') return;
    }
    if (b.onGround && !locked && input.pressed('up') && this.tryExit(game)) {
      input.consume('up');
      return;
    }

    // -- climb down over an edge
    if (b.onGround && !locked && downHeld && input.buffered('jump', PHYS.jumpBuffer)) {
      if (this.tryHangDown(level)) { input.consume('jump'); return; }
    }

    // -- jump (with buffering + coyote)
    const wantJump = input.buffered('jump', PHYS.jumpBuffer) || (input.pressed('up') && !this.armed);
    if (wantJump && this.coyote > 0 && !locked && !downHeld) {
      const running = Math.abs(b.vx) > 150;
      const bootMul = this.hasItem('boots') ? (running ? BOOTS.runJumpMul : BOOTS.jumpMul) : 1;
      b.vy = -(running ? PHYS.runJumpVel : PHYS.jumpVel) * bootMul;
      b.onGround = false;
      this.coyote = 0;
      this.setCrouch(false);
      this.state = running ? 'runJump' : 'jump';
      this.anim.set(running ? 'runJump' : 'jump', { restart: true });
      this.armed = false;
      audio.sfx('jump');
      input.consume('jump');
    }

    // -- physics
    const wasAir = !b.onGround;
    if (wasAir) this.fallFrom = Math.min(this.fallFrom, this.feetY);
    const res = moveBody(b, level, dt);

    // knock loose floors: from above (standing) and below (head bump)
    if (b.onGround) for (const [tx, ty] of supportTiles(b, level)) level.triggerLoose(tx, ty);
    if (res.bumped) for (let tx = res.bumped.tx0; tx <= res.bumped.tx1; tx++) level.triggerLoose(tx, res.bumped.ty);

    // -- landing (may kill: deadly fall or spike impalement)
    if (res.landed) this.onLand(game);
    if (this.state === 'dead') return;
    if (b.onGround) this.fallFrom = this.feetY;

    // -- mid-air: try to catch a ledge
    if (!b.onGround && !downHeld && b.vy > -60 && this.tryGrab(level)) return;

    // -- state/animation from movement
    if (!b.onGround) {
      if (this.state !== 'jump' && this.state !== 'runJump') this.state = 'fall';
      if (b.vy > 160 && !['fall'].includes(this.anim.name)) { this.state = 'fall'; this.anim.set('fall'); }
      else if ((this.state === 'jump' || this.state === 'runJump') && this.anim.done) this.anim.set('fall');
    } else if (!locked) {
      if (this.crouched) {
        this.state = Math.abs(b.vx) > 5 ? 'crouchWalk' : 'crouch';
        this.anim.set(this.state === 'crouchWalk' ? 'crouchWalk' : 'crouch');
      } else if (this.armed) {
        this.state = 'fight';
        if (!this.striking && !(this.anim.name === 'parry' && !this.anim.done)) {
          this.anim.set(Math.abs(b.vx) > 5 ? 'fightWalk' : 'swordIdle');
        }
        // face the enemy while dueling
        if (this.engaged && this.engaged.alive) {
          this.facing = this.engaged.body.x + this.engaged.body.w / 2 > this.feetX ? 1 : -1;
        }
      } else if (Math.abs(b.vx) > PHYS.walkSpeed + 15) {
        this.state = 'run'; this.anim.set('run');
      } else if (Math.abs(b.vx) > 4) {
        this.state = 'walk'; this.anim.set('walk');
      } else if (this.anim.name === 'land' && !this.anim.done) {
        this.state = 'land';
      } else {
        this.state = 'idle'; this.anim.set('idle');
      }
    }

    // footsteps
    if (b.onGround && Math.abs(b.vx) > 30) {
      this.stepT -= dt * Math.abs(b.vx);
      if (this.stepT <= 0) { audio.sfx('step'); this.stepT = 70; }
    }

    // hazards
    level.applyHazards(b, game, { careful: careful || this.crouched });
  }

  updateEngagement(dt, game) {
    let nearest = null, nd = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || !e.alerted) continue;
      const d = Math.abs(e.body.x - this.body.x);
      const dy = Math.abs(e.body.y - this.body.y);
      if (d < T * 6 && dy < T * 2.2 && d < nd) { nearest = e; nd = d; }
    }
    this.engaged = nearest;
    if (nearest && this.hasSword && this.body.onGround && !this.crouched) {
      if (!this.armed) { this.armed = true; audio.sfx('draw'); }
      this.disengageT = 0.8;
    } else if (this.armed) {
      this.disengageT -= dt;
      if (this.disengageT <= 0 || !this.hasSword) this.armed = false;
    }
  }

  resolveStrike(game) {
    const t = this.anim.t;
    if (this.strikeHitDone || t < COMBAT.strikeWind || t > COMBAT.strikeWind + COMBAT.strikeHit + 0.06) return;
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const eb = e.body;
      const dx = (eb.x + eb.w / 2) - this.feetX;
      if (Math.sign(dx) !== this.facing && Math.abs(dx) > 14) continue;
      if (Math.abs(dx) > COMBAT.range + eb.w / 2) continue;
      if (Math.abs((eb.y + eb.h) - this.feetY) > T * 1.4) continue;
      this.strikeHitDone = true;
      if (e.parryT > 0 && this.riposteT <= 0) {
        audio.sfx('clash');
        effects.sparks(this.feetX + this.facing * 34, this.body.y + 26);
        this.staggerT = COMBAT.parryStagger;
        e.riposteT = COMBAT.riposteWindow;
        e.onParrySuccess?.();
      } else {
        e.hurt(this.dmgMul, this.facing, game);
      }
      break;
    }
  }

  tryInteract(game) {
    const level = game.level;
    const near = (tx, ty, rx = 0.75, ry = 0.8) =>
      Math.abs(this.feetX - (tx * T + T / 2)) < T * rx &&
      Math.abs(this.feetY - (ty + 1) * T) < T * ry;

    // levers: toggle their gates from across the map
    for (const lv of level.levers) {
      if (near(lv.tx, lv.ty, 1.0)) {
        lv.on = !lv.on;
        audio.sfx('plate');
        this.state = 'lever';
        this.anim.set('lever', { restart: true });
        this.body.vx = 0;
        input.consume('action');
        return;
      }
    }
    // the water valve
    if (level.valve && !level.valve.used && near(level.valve.tx, level.valve.ty, 0.9)) {
      if (this.hasItem('valveKey')) {
        level.useValve(game);
        game.showHint(L.valveUsed, 4);
        this.state = 'lever';
        this.anim.set('lever', { restart: true });
      } else {
        game.showHint(L.needValveKey, 3.5);
      }
      input.consume('action');
      return;
    }
    // locked doors
    for (const dr of level.lockedDoors) {
      if (!dr.open && near(dr.tx, dr.ty, 0.95)) {
        if ((this.items.key || 0) > 0) {
          this.items.key--;
          dr.open = true;
          audio.sfx('door');
          effects.glitter(dr.tx * T + T / 2, dr.ty * T, '#ffd050');
          this.state = 'lever';
          this.anim.set('lever', { restart: true });
        } else {
          game.showHint(L.needKey, 3.5);
        }
        input.consume('action');
        return;
      }
    }
    // return door: walk back to the previous level
    if (level.backDoor && game.levelIndex > 0 && near(level.backDoor.tx, level.backDoor.ty)) {
      input.consume('action');
      game.goBack();
      return;
    }
    // potions
    for (const p of level.potions) {
      if (p.taken) continue;
      if (Math.abs(this.feetX - (p.tx * T + T / 2)) < T * 0.65 && Math.abs(this.feetY - (p.ty + 1) * T) < T * 0.8) {
        this.state = 'drink';
        this.anim.set('drink', { restart: true });
        this.drinkTarget = p;
        this.drinkApplied = false;
        this.body.vx = 0;
        input.consume('action');
        return;
      }
    }
    // hourglass finale
    const hg = level.hourglass;
    if (hg && !hg.broken && game.bossDefeated &&
        Math.abs(this.feetX - (hg.tx * T + T / 2)) < T * 1.2) {
      this.state = 'shatter';
      this.anim.set('strike', { restart: true });
      this.body.vx = 0;
      game.shatterHourglass();
      input.consume('action');
      return;
    }
    this.tryExit(game);
  }

  tryExit(game) {
    const e = game.level.exit;
    if (!e || !e.opened || e.open01 < 0.9) return false;
    if (Math.abs(this.feetX - (e.tx * T + T / 2)) > T * 0.7) return false;
    if (Math.abs(this.feetY - (e.ty + 1) * T) > T * 0.6) return false;
    // some levels demand an item before they let you leave (level 1: the sword)
    const need = game.level.def.needItem;
    if (need && !this.hasItem(need) && !(need === 'sword' && this.hasSword)) {
      game.showHint(L.needItemHint(L.itemNames[need] || need), 4.5);
      audio.sfx('gateSlam');
      return false;
    }
    this.state = 'exit';
    this.exitT = 0;
    this.body.vx = 0;
    audio.sfx('select');
    return true;
  }

  // --- crouching ----------------------------------------------------------
  setCrouch(on) {
    const b = this.body;
    if (on && b.h !== CROUCH_H) { b.y += b.h - CROUCH_H; b.h = CROUCH_H; }
    else if (!on && b.h !== BODY_H) { b.y -= BODY_H - b.h; b.h = BODY_H; }
    if (on) this.state = 'crouch';
    else if (this.crouched) this.state = 'idle';   // actually leave the crouch state
  }
  headroom(level) {
    const b = this.body;
    const topY = b.y + b.h - BODY_H;
    const x0 = Math.floor((b.x + 2) / T), x1 = Math.floor((b.x + b.w - 2) / T);
    const ty = Math.floor((topY + 2) / T);
    for (let tx = x0; tx <= x1; tx++) if (level.solid(tx, ty)) return false;
    return true;
  }

  // --- ledge grabbing -------------------------------------------------------
  tryGrab(level) {
    if (this.grabCooldown > 0) return false;
    const b = this.body;
    const dir = this.facing;
    const hx = dir > 0 ? b.x + b.w + 5 : b.x - 5;
    const tx = Math.floor(hx / T);
    const handY = b.y + 10;
    const ty = Math.floor(handY / T);
    for (const cy of [ty, ty + 1]) {
      if (!level.solid(tx, cy) || level.solid(tx, cy - 1)) continue;
      const cornerY = cy * T;
      const tol = Math.max(PHYS.grabReach, Math.abs(b.vy) * 0.02 + 6);
      if (Math.abs(handY - cornerY) > tol) continue;
      // snap into hanging position
      b.x = dir > 0 ? tx * T - b.w - 1 : (tx + 1) * T + 1;
      b.y = cornerY - 14;
      b.vx = 0; b.vy = 0;
      this.hang = { tx, ty: cy };
      this.state = 'hang';
      this.anim.set('hang', { restart: true });
      this.fallFrom = this.feetY;
      audio.sfx('grab');
      effects.dust(hx, cornerY, 4);
      return true;
    }
    return false;
  }

  tryHangDown(level) {
    const b = this.body;
    const fty = Math.floor((b.y + b.h + 3) / T);
    // find which side has the drop, closest edge first
    for (const side of [this.facing, -this.facing]) {
      const edgeX = side > 0 ? b.x + b.w + 4 : b.x - 4;
      const etx = Math.floor(edgeX / T);
      const underTx = Math.floor((side > 0 ? b.x + b.w - 4 : b.x + 4) / T);
      if (level.solid(etx, fty) || !level.solid(underTx, fty)) continue;
      // hang from the corner of the tile we were standing on
      this.setCrouch(false);
      b.x = side > 0 ? (underTx + 1) * T + 1 : underTx * T - b.w - 1;
      b.y = fty * T - 14;
      b.vx = 0; b.vy = 0;
      this.facing = -side;
      this.hang = { tx: underTx, ty: fty };
      this.state = 'hang';
      this.anim.set('hang', { restart: true });
      this.fallFrom = this.feetY;
      audio.sfx('grab');
      return true;
    }
    return false;
  }

  updateHang(dt, game) {
    const level = game.level;
    const h = this.hang;
    // ledge disappeared (loose floor fell / gate moved)
    if (!h || !level.solid(h.tx, h.ty)) { this.release(); return; }
    if (input.pressed('down')) { this.release(); input.consume('down'); return; }
    if (input.pressed('up') || input.buffered('jump', 0.05)) {
      // need headroom on top of the ledge
      if (!level.solid(h.tx, h.ty - 1) && !level.solid(h.tx, h.ty - 2)) {
        this.state = 'climb';
        this.anim.set('climb', { restart: true });
        this.climb = {
          fromX: this.body.x, fromY: this.body.y,
          toX: h.tx * T + (T - this.body.w) / 2,
          toY: h.ty * T - BODY_H,
        };
        audio.sfx('climb');
        input.consume('jump'); input.consume('up');
      }
    }
  }

  release() {
    this.state = 'fall';
    this.anim.set('fall');
    this.hang = null;
    this.fallFrom = this.feetY;
    this.grabCooldown = 0.3;
  }

  updateClimb(dt, game) {
    if (this.anim.done) {
      this.body.x = this.climb.toX;
      this.body.y = this.climb.toY;
      this.body.vx = 0; this.body.vy = 0;
      this.body.onGround = true;
      this.climb = null;
      this.hang = null;
      this.state = 'idle';
      this.anim.set('idle');
    }
  }

  updateDrink(dt, game) {
    if (!this.drinkApplied && this.anim.progress > 0.45) {
      this.drinkApplied = true;
      const p = this.drinkTarget;
      p.taken = true;
      const px = p.tx * T + T / 2, py = p.ty * T + 10;
      switch (p.kind) {
        case 'small':
          this.hp = Math.min(this.maxHp, this.hp + 1);
          audio.sfx('potion'); effects.glitter(px, py, '#ff8080');
          break;
        case 'big':
          this.maxHp = Math.min(MAX_HP_CAP, this.maxHp + 1);
          this.hp = this.maxHp;
          audio.sfx('potionBig'); effects.flash('#ffd050', 0.25); effects.glitter(px, py, '#ffd050');
          break;
        case 'poison':
          audio.sfx('poison'); effects.flash('#4fc44f', 0.3);
          game.hurtBody(this.body, 1, 'poison', 0);
          break;
        case 'time':
          game.addTime(90);
          audio.sfx('potionBig'); effects.flash('#41a8ff', 0.25); effects.glitter(px, py, '#41a8ff');
          break;
        case 'sword':
          this.hasSword = true;
          this.items.sword = true;
          audio.sfx('draw'); effects.flash('#dfe6ee', 0.2); effects.glitter(px, py + 20, '#dfe6ee');
          game.showHint(L.swordHint, 5);
          break;
        case 'flute':
          this.items.flute = true;
          audio.sfx('potionBig'); effects.flash('#c88ae8', 0.25); effects.glitter(px, py, '#c88ae8');
          game.showHint(L.fluteHint, 5.5);
          break;
        case 'boots':
          this.items.boots = true;
          audio.sfx('potionBig'); effects.flash('#3ec6b8', 0.25); effects.glitter(px, py, '#3ec6b8');
          game.showHint(L.bootsHint, 5);
          break;
        case 'key':
          this.items.key = (this.items.key || 0) + 1;
          audio.sfx('checkpoint'); effects.glitter(px, py, '#ffd050');
          game.showHint(L.keyHint, 4);
          break;
        case 'valveKey':
          this.items.valveKey = true;
          audio.sfx('checkpoint'); effects.glitter(px, py, '#41a8ff');
          game.showHint(L.valveKeyHint, 4.5);
          break;
        case 'bow':
          this.items.bow = true;
          this.items.arrows = Math.min(BOW.maxArrows, (this.items.arrows || 0) + 8);
          audio.sfx('potionBig'); effects.flash('#c9963c', 0.2); effects.glitter(px, py, '#c9963c');
          game.showHint(L.bowHint, 5.5);
          break;
        case 'arrows':
          this.items.arrows = Math.min(BOW.maxArrows, (this.items.arrows || 0) + 5);
          audio.sfx('checkpoint'); effects.glitter(px, py, '#a88a5a');
          game.showHint(L.arrowsHint(this.items.arrows), 3);
          break;
        case 'shield':
          this.items.shield = true;
          audio.sfx('potionBig'); effects.flash('#8d8272', 0.2); effects.glitter(px, py, '#c9963c');
          game.showHint(L.shieldHint, 5.5);
          break;
        case 'strength':
          this.strengthT = BUFFS.strength;
          audio.sfx('potionBig'); effects.flash('#ff7a3a', 0.3); effects.glitter(px, py, '#ff7a3a');
          game.showHint(L.strengthHint, 4);
          break;
        case 'invis':
          this.invisT = BUFFS.invis;
          audio.sfx('teleport'); effects.flash('#cfd5ff', 0.25); effects.glitter(px, py, '#cfd5ff');
          game.showHint(L.invisHint, 4);
          break;
      }
    }
    if (this.anim.done) { this.state = 'idle'; this.anim.set('idle'); }
  }

  updateOneShot(dt, game) {
    if (this.anim.done) { this.state = 'idle'; this.anim.set('idle'); }
  }

  updateExit(dt, game) {
    this.exitT += dt;
    this.anim.set('walk');
    if (this.exitT > 0.9) game.onLevelComplete();
  }

  updateDead(dt, game) {
    const b = this.body;
    if (!b.onGround) moveBody(b, game.level, dt);
    this.deadT += dt;
    if (this.deadT > 1.7) game.onPlayerDeath(this.deathType);
  }

  onLand(game) {
    const fallDist = (this.feetY - this.fallFrom) / T;
    this.fallFrom = this.feetY;
    // landing on extended spikes from any real height is death
    const s = game.level.spikeAt(Math.floor(this.feetX / T), Math.floor((this.feetY - 2) / T));
    if (s && s.ext > 0.5 && fallDist > 1.2 && !this.godMode) {
      effects.burst(this.feetX, this.feetY - 10, { n: 18, color: '#c8a06a', speed: 110 });
      game.camera.shake(10, 0.3);
      audio.sfx('hit');
      this.die('spikes', game);
      return;
    }
    if (fallDist > PHYS.deadlyFall && !this.godMode) {
      audio.sfx('landHard');
      game.camera.shake(14, 0.4);
      effects.sand(this.feetX, this.feetY, 18);
      this.die('fall', game);
      return;
    }
    if (fallDist > PHYS.safeFall) {
      audio.sfx('landHard');
      game.camera.shake(9, 0.3);
      effects.sand(this.feetX, this.feetY, 12);
      if (!this.godMode) this.hurt(1, 0, 'fall', game);
      this.anim.set('land', { restart: true });
      this.state = 'land';
    } else if (fallDist > 0.9) {
      audio.sfx('land');
      effects.dust(this.feetX, this.feetY, 5);
      this.anim.set('land', { restart: true });
      this.state = 'land';
    }
  }

  hurt(dmg, dir, type, game) {
    const b = this.body;
    if (!b.alive || b.iframes > 0 || this.godMode) return;
    // the raised shield turns away frontal blows (attacks push you back,
    // so a frontal hit arrives with dir opposite to your facing)
    if (this.guarding && dir !== 0 && dir === -this.facing &&
        type !== 'spikes' && type !== 'rubble' && type !== 'bomb' && type !== 'drown' && type !== 'poison') {
      audio.sfx('clash');
      effects.sparks(this.feetX + this.facing * 20, b.y + 28);
      b.vx = dir * 120;
      b.iframes = 0.25;
      return;
    }
    this.hp -= dmg;
    b.iframes = COMBAT.hurtIframes;
    audio.sfx('hurt');
    rumble(0.6, 150);
    effects.sand(this.feetX, this.body.y + 30, 10);
    game.camera.shake(7, 0.25);
    if (this.hp <= 0) { this.die(type, game); return; }
    if (this.state === 'hang') this.release();
    if (dir !== 0 && this.state !== 'climb') { b.vx = dir * 210; b.vy = Math.min(b.vy, -140); b.onGround = false; }
    if (this.state !== 'hang' && this.state !== 'climb') {
      this.staggerT = Math.max(this.staggerT, 0.25);
      this.anim.set('hurt', { restart: true });
    }
  }

  die(type, game) {
    if (!this.body.alive) return;
    this.body.alive = false;
    this.hp = 0;
    this.deathType = type;
    this.state = 'dead';
    this.deadT = 0;
    this.anim.set('die', { restart: true });
    this.armed = false;
    audio.sfx('die');
    rumble(1, 400);
    if (type === 'spikes') effects.burst(this.feetX, this.feetY - 20, { n: 16, color: '#c8a06a', speed: 100 });
  }

  respawn(x, y) {
    const b = this.body;
    b.x = x; b.y = y; b.vx = 0; b.vy = 0;
    b.h = BODY_H;
    b.alive = true;
    b.iframes = 1.2;
    this.hp = this.maxHp;
    this.state = 'idle';
    this.anim.set('idle', { restart: true });
    this.hang = null; this.climb = null;
    this.armed = false;
    this.fallFrom = y + BODY_H;
    this.staggerT = 0; this.parryT = 0;
  }

  draw(ctx) {
    const b = this.body;
    // invulnerability flicker
    if (b.iframes > 0 && b.alive && Math.floor(b.iframes * 14) % 2 === 0) return;

    if (b.onGround || this.state === 'dead') drawShadow(ctx, this.feetX, this.feetY, 14);

    let alpha;
    if (this.state === 'exit') alpha = Math.max(0, 1 - this.exitT / 0.8);
    else if (this.invisT > 0) alpha = 0.35 + (this.invisT < 2 ? 0.25 * Math.sin(this.invisT * 12) : 0);

    const pose = this.anim.pose();
    let flask;
    if (this.state === 'drink' && this.drinkTarget) {
      flask = { small: '#d24545', big: '#ffd050', poison: '#4fc44f', time: '#41a8ff' }[this.drinkTarget.kind];
    }
    drawFigure(ctx, this.feetX, this.feetY, pose, {
      pal: PAL.hero, facing: this.facing, alpha, flask,
      animator: this.anim, sheet: 'hero',
    });

    // shield on the forearm while guarding; bow silhouette when equipped
    if (this.guarding) {
      ctx.save();
      ctx.globalAlpha = alpha ?? 1;
      ctx.fillStyle = 'rgba(141,130,114,0.9)';
      ctx.strokeStyle = '#c9963c';
      ctx.lineWidth = 2.5;
      const sx = this.feetX + this.facing * 16, sy = this.body.y + 26;
      ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (this.activeWeapon === 'bow' && this.hasItem('bow') && this.body.alive) {
      ctx.save();
      ctx.globalAlpha = alpha ?? 1;
      ctx.strokeStyle = '#c9963c';
      ctx.lineWidth = 3;
      const bx2 = this.feetX + this.facing * 13, by2 = this.body.y + 26;
      ctx.beginPath();
      ctx.arc(bx2, by2, 12, (this.facing > 0 ? -1 : Math.PI - 1) * 0.9, (this.facing > 0 ? 1 : Math.PI + 1) * 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// --- player arrows -----------------------------------------------------------
export function updateArrows(game, dt) {
  const T2 = T;
  for (let i = game.arrows.length - 1; i >= 0; i--) {
    const a = game.arrows[i];
    a.t += dt;
    if (a.stuck > 0) {
      a.stuck -= dt;
      if (a.stuck <= 0) game.arrows.splice(i, 1);
      continue;
    }
    a.x += a.vx * dt;
    a.y += 40 * dt * Math.min(1, a.t * 2);   // gentle drop over distance
    const tx = Math.floor(a.x / T2), ty = Math.floor(a.y / T2);
    if (game.level.solid(tx, ty) || a.t > 3) {
      a.stuck = 2.5;                          // quivering in the wall
      continue;
    }
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const eb = e.body;
      if (a.x > eb.x - 2 && a.x < eb.x + eb.w + 2 && a.y > eb.y && a.y < eb.y + eb.h) {
        e.hurt(BOW.dmg * game.player.dmgMul, Math.sign(a.vx), game);
        game.arrows.splice(i, 1);
        break;
      }
    }
  }
}

export function drawArrows(game, ctx) {
  for (const a of game.arrows) {
    const dir = Math.sign(a.vx) || 1;
    const wob = a.stuck > 0 ? Math.sin(a.stuck * 25) * 2 : 0;
    ctx.save();
    ctx.translate(a.x, a.y + wob);
    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-dir * 14, 0); ctx.lineTo(dir * 4, 0); ctx.stroke();
    ctx.fillStyle = '#e8e4d8';
    ctx.beginPath(); ctx.moveTo(dir * 8, 0); ctx.lineTo(dir * 2, -3); ctx.lineTo(dir * 2, 3); ctx.fill();
    ctx.strokeStyle = '#a86a4a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-dir * 14, -2); ctx.lineTo(-dir * 10, 0); ctx.moveTo(-dir * 14, 2); ctx.lineTo(-dir * 10, 0); ctx.stroke();
    ctx.restore();
  }
}
