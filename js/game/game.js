// Game orchestration: state machine (title → intro → levels → ending),
// the global hourglass countdown, saves, transitions, lighting and HUD glue.

import { VIEW_W, VIEW_H, TILE, GAME_TIME, TIME_PER_LEVEL, TIME_CAP, RETRY_TIME, START_HP, STORAGE_KEY } from '../config.js';
import { input } from '../engine/input.js';
import { audio } from '../engine/audio.js';
import { Camera } from '../engine/camera.js';
import { takePadEvent, snapshotPadButtons, newPadPress } from '../engine/gamepad.js';
import { settings, saveSettings, resetPadMap } from '../settings.js';
import { Level } from './level.js';
import { Player, updateArrows, drawArrows } from './player.js';
import { Enemy, updateBolts, drawBolts } from './enemies.js';
import { AutoPilot } from './autopilot.js';
import { effects } from './effects.js';
import { LEVELS } from '../levels/levels.js';
import { INTRO, ENDING } from './cutscenes.js';
import {
  drawHUD, drawTitle, drawLevelCard, drawPause, drawGameOver, drawVictory,
  drawHowTo, drawLangScreen, drawInventory, drawSettings, drawPadMap,
  Menu, CutscenePlayer, fmtTime,
} from './ui.js';
import { L, LANGS, setLang, initLang, hintTxt } from '../lang.js';

const W = VIEW_W, H = VIEW_H;

export class Game {
  constructor(ctx, { debug = false } = {}) {
    this.ctx = ctx;
    this.debug = debug;
    this.camera = new Camera();
    // first visit: ask for a language before anything else
    this.state = initLang() ? 'title' : 'lang';
    this.langMenu = new Menu(Object.values(LANGS).map(l => ({ id: l.code, label: l.name })));
    this.titleT = 0;
    this.cardT = 0;
    this.fadeA = 0;
    this.player = null;
    this.level = null;
    this.enemies = [];
    this.bolts = [];
    this.arrows = [];
    this.levelIndex = 0;
    this.timeLeft = GAME_TIME;
    this.timeFrozen = false;
    this.deaths = 0;
    this.kills = 0;
    this.bossDefeated = false;
    this.checkpoint = null;
    this.bannerT = 0;
    this.hintT = 0;
    this.hintText = '';
    this.shownHints = new Set();
    this.warned300 = false;
    this.warned60 = false;
    this.endingDelay = 0;
    this.demo = false;
    this.autopilot = null;
    this.demoGrace = 0;
    this.demoWaitT = 0;
    this.carry = { maxHp: START_HP, hasSword: false, items: {} };
    this.levelStates = {};        // per-level snapshots for backtracking
    this.invOpen = false;
    this.save = this.loadSave();
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = W;
    this.lightCanvas.height = H;
    this.buildTitleMenu();
  }

  // --- persistence ---
  loadSave() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch { return {}; }
  }
  writeSave() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save)); } catch { /* private mode */ }
  }
  saveProgress() {
    this.save.progress = {
      level: this.levelIndex,
      maxHp: this.carry.maxHp,
      hasSword: this.carry.hasSword,
      items: { ...this.carry.items },
      timeLeft: Math.round(this.timeLeft),
      deaths: this.deaths,
      kills: this.kills,
    };
    this.writeSave();
  }

  buildTitleMenu() {
    const items = [{ id: 'new', label: L.newGame }];
    if (this.save.progress && this.save.progress.level > 0) {
      items.push({ id: 'continue', label: L.continueLvl(this.save.progress.level + 1) });
    }
    items.push({ id: 'demo', label: L.demoMode });
    items.push({ id: 'howto', label: L.howToPlay });
    items.push({ id: 'settings', label: L.settingsItem });
    items.push({ id: 'lang', label: L.language });
    this.titleMenu = new Menu(items);
  }

  buildSettingsMenu() {
    const onOff = (v) => v ? L.stOn : L.stOff;
    this.settingsMenu = new Menu([
      { id: 'touch', label: L.stTouch(onOff(settings.touchAlways)) },
      { id: 'inputs', label: L.stInputs(onOff(settings.showInputs)) },
      { id: 'padmap', label: L.stPadMap },
      { id: 'back', label: L.stBack },
    ]);
  }

  buildPadMapMenu() {
    const items = Object.keys(L.padActions).map(a => ({
      id: a,
      label: `${L.padActions[a]}  —  ${L.pmBtn(settings.padMap[a])}`,
    }));
    items.push({ id: 'reset', label: L.pmReset });
    items.push({ id: 'back', label: L.stBack });
    this.padMapMenu = new Menu(items);
  }

  startDemo() {
    this.demo = true;
    this.demoGrace = 0.6;   // swallow the keypress that launched the demo
    this.demoWaitT = 0;
    this.startNewGame();
  }

  exitDemo() {
    this.demo = false;
    this.autopilot = null;
    input.clearVirtual();
    this.state = 'title';
    this.buildTitleMenu();
    audio.playMusic('title');
  }

  // --- flow ---
  startNewGame() {
    this.timeLeft = GAME_TIME;
    this.deaths = 0;
    this.kills = 0;
    this.carry = { maxHp: START_HP, hasSword: false, items: {} };
    this.levelStates = {};
    this.levelIndex = 0;
    this.cutscene = new CutscenePlayer(INTRO, 'intro');
    this.state = 'intro';
    audio.playMusic('intro');
  }

  continueGame() {
    const p = this.save.progress;
    this.timeLeft = Math.max(p.timeLeft, RETRY_TIME);
    this.deaths = p.deaths || 0;
    this.kills = p.kills || 0;
    this.carry = { maxHp: p.maxHp || START_HP, hasSword: !!p.hasSword, items: p.items ? { ...p.items } : {} };
    if (this.carry.hasSword) this.carry.items.sword = true;
    this.levelStates = {};
    this.loadLevel(p.level);
  }

  loadLevel(i, opts = {}) {
    this.levelIndex = i;
    if (!this.carry.items) this.carry.items = {};
    this.level = new Level(LEVELS[i], i);
    if (this.levelStates[i]) this.restoreLevelState(this.levelStates[i]);
    let sx = this.level.playerStart.x, sy = this.level.playerStart.y;
    if (opts.atExit && this.level.exit) {
      sx = this.level.exit.tx * TILE + 9;
      sy = (this.level.exit.ty + 1) * TILE - 66;
    }
    this.player = new Player(sx, sy);
    this.player.maxHp = this.carry.maxHp;
    this.player.hp = this.carry.maxHp;
    this.player.items = this.carry.items;          // shared: pickups persist
    this.player.hasSword = this.carry.hasSword || !!this.carry.items.sword;
    this.player.godMode = this.god || false;
    if (!this.levelStates[i]) {
      this.enemies = this.level.enemySpawns.map(s => new Enemy(s.tx, s.ty, s.tier));
    }
    // the finale's Malikh fights at full power
    if (LEVELS[i].bossHp) {
      for (const e of this.enemies) {
        if (e.isBoss && e.alive) { e.stats = { ...e.stats, hp: LEVELS[i].bossHp }; e.hp = LEVELS[i].bossHp; }
      }
    }
    this.autopilot = this.demo ? new AutoPilot(this) : null;
    this.bolts = [];
    this.arrows = [];
    this.bossDefeated = !!(this.levelStates[i] && this.levelStates[i].bossDefeated);
    this.checkpoint = { x: this.player.body.x, y: this.player.body.y };
    this.camera.snapTo({ x: this.player.feetX, y: this.player.feetY }, this.level);
    effects.clear();
    this.shownHints.clear();
    this.state = opts.quick ? 'play' : 'levelcard';
    if (opts.quick) { this.fadeA = 1; this.bannerT = 3; audio.playMusic(this.level.def.music || 'lvl1'); }
    this.cardT = 0;
    this.bannerT = opts.quick ? 3 : 0;
    this.saveProgress();
  }

  // --- level state snapshots (for walking back to earlier levels) ---
  captureLevelState() {
    const lv = this.level;
    return {
      grid: Uint8Array.from(lv.grid),
      gates: lv.gates.map(g => ({ open01: g.open01, target: g.target, holdT: g.holdT === Infinity ? 'inf' : g.holdT })),
      plates: lv.plates.map(p => ({ latched: p.latched })),
      levers: lv.levers.map(l => l.on),
      loose: [...lv.loose.entries()].map(([k, s]) => [k, s.state]),
      potions: lv.potions.map(p => p.taken),
      checkpoints: lv.checkpoints.map(c => c.lit),
      exit: lv.exit ? { opened: lv.exit.opened, open01: lv.exit.open01 } : null,
      lockedDoors: lv.lockedDoors.map(d => d.open),
      bombs: lv.bombs.map(b => b.state === 'done' ? 'done' : 'idle'),
      valve: lv.valve ? lv.valve.used : false,
      drained: lv.drained || lv.draining,
      rubbleMarks: lv.rubbleMarks.slice(),
      bossDefeated: this.bossDefeated,
      enemies: this.enemies.map(e => ({
        tier: e.tier, x: e.body.x, y: e.body.y,
        alive: e.alive, hp: e.hp, hasReassembled: e.hasReassembled,
      })),
    };
  }

  restoreLevelState(st) {
    const lv = this.level;
    lv.grid.set(st.grid);
    st.gates.forEach((g, i) => { const gt = lv.gates[i]; if (!gt) return; gt.open01 = g.open01; gt.target = g.target; gt.holdT = g.holdT === 'inf' ? Infinity : g.holdT; });
    st.plates.forEach((p, i) => { if (lv.plates[i]) lv.plates[i].latched = p.latched; });
    st.levers.forEach((on, i) => { if (lv.levers[i]) lv.levers[i].on = on; });
    for (const [k, state] of st.loose) { const l = lv.loose.get(k); if (l) l.state = state; if (state === 'gone') lv.loose.delete(k); }
    st.potions.forEach((tk, i) => { if (lv.potions[i]) lv.potions[i].taken = tk; });
    st.checkpoints.forEach((lit, i) => { if (lv.checkpoints[i]) lv.checkpoints[i].lit = lit; });
    if (st.exit && lv.exit) { lv.exit.opened = st.exit.opened; lv.exit.open01 = st.exit.open01; }
    st.lockedDoors.forEach((open, i) => { if (lv.lockedDoors[i]) lv.lockedDoors[i].open = open; });
    st.bombs.forEach((s, i) => { if (lv.bombs[i]) lv.bombs[i].state = s; });
    if (lv.valve) lv.valve.used = st.valve;
    if (st.drained) { lv.drained = true; lv.waterDrain = 1; }
    lv.rubbleMarks = st.rubbleMarks.slice();
    this.enemies = st.enemies.map(se => {
      const e = new Enemy(0, 0, se.tier);
      e.body.x = se.x; e.body.y = se.y;
      e.homeX = se.x;
      e.alive = se.alive; e.body.alive = se.alive;
      e.hp = se.hp; e.hasReassembled = se.hasReassembled;
      if (!se.alive) { e.deadT = 99; e.reassembleT = 0; e.anim.set('die'); e.anim.t = 99; }
      return e;
    });
  }

  goBack() {
    if (this.levelIndex === 0) return;
    this.levelStates[this.levelIndex] = this.captureLevelState();
    audio.sfx('door');
    this.loadLevel(this.levelIndex - 1, { atExit: true, quick: true });
  }

  beginPlay() {
    this.state = 'play';
    this.fadeA = 1;
    this.bannerT = 4;
    audio.playMusic(this.level.def.music || 'dungeon');
  }

  onLevelComplete() {
    this.carry.maxHp = this.player.maxHp;
    this.carry.hasSword = this.player.hasSword;
    this.levelStates[this.levelIndex] = this.captureLevelState();
    this.addTime(this.level.def.timeBonus || TIME_PER_LEVEL);  // each level pours sand back
    audio.sfx('fanfare');
    if (this.levelIndex + 1 < LEVELS.length) {
      this.loadLevel(this.levelIndex + 1);
    } else {
      this.startEnding();
    }
  }

  onPlayerDeath(type) {
    this.deaths++;
    if (this.timeLeft <= 0) { this.gameOver('time'); return; }
    // classic rule: death costs you nothing but the sand that keeps falling
    this.player.respawn(this.checkpoint.x, this.checkpoint.y);
    this.camera.snapTo({ x: this.player.feetX, y: this.player.feetY }, this.level);
    this.fadeA = 1;
  }

  gameOver(reason) {
    this.reason = reason;
    this.state = 'gameover';
    audio.stopMusic();
    audio.sfx('sting');
    this.gameOverMenu = new Menu([
      { id: 'retry', label: L.tryAgain(this.levelIndex + 1) },
      { id: 'title', label: L.returnTitle },
    ]);
  }

  onBossDefeated() {
    this.bossDefeated = true;
    this.showHint(this.level.hourglass ? L.hourglassHint : L.bossFled, 7);
  }

  shatterHourglass() {
    const hg = this.level.hourglass;
    hg.broken = true;
    this.timeFrozen = true;
    effects.flash('#ffe9c0', 0.8);
    effects.glitter(hg.tx * TILE + TILE / 2, hg.ty * TILE - 40, '#e8c880');
    audio.sfx('crash');
    audio.sfx('fanfare');
    this.camera.shake(16, 0.7);
    this.endingDelay = 2.0;
  }

  startEnding() {
    this.save.best = this.betterBest({ timeLeft: Math.round(this.timeLeft), deaths: this.deaths });
    delete this.save.progress;
    this.writeSave();
    this.buildTitleMenu();
    this.cutscene = new CutscenePlayer(ENDING, 'ending');
    this.state = 'ending';
    audio.playMusic('ending');
    this.victoryMenu = new Menu([{ id: 'title', label: L.returnTitle }]);
  }

  betterBest(run) {
    const b = this.save.best;
    if (!b || run.timeLeft > b.timeLeft) return run;
    return b;
  }

  // --- helpers used by entities/level ---
  pressBodies() {
    const out = [this.player.body];
    for (const e of this.enemies) out.push(e.body);
    return out;
  }

  hurtBody(body, dmg, type, dir) {
    if (body.isPlayer) body.owner.hurt(dmg, dir, type, this);
    else body.owner.hurt(dmg, dir, this);
  }

  setCheckpoint(x, y) { this.checkpoint = { x, y }; }
  addTime(s) { this.timeLeft = Math.min(this.timeLeft + s, TIME_CAP); }

  // Direct screen taps (tablets): menu items are tappable, and the
  // "press Enter" screens advance on any tap.
  tapAt(x, y) {
    const menu = {
      title: this.titleMenu,
      lang: this.langMenu,
      pause: this.pauseMenu,
      gameover: this.gameOverMenu,
      victory: this.victoryMenu,
      settings: this.settingsMenu,
      padmap: this.padListen ? null : this.padMapMenu,
    }[this.state];
    if (menu && menu.tap(x, y)) return;
    if (this.invOpen) { this.invOpen = false; audio.sfx('menu'); return; }
    if (['levelcard', 'intro', 'ending', 'howto'].includes(this.state)) {
      input.pressTap();
    }
  }
  showHint(txt, dur = 4.5) { this.hintText = txt; this.hintT = dur; }

  // tapping the hotbar sword/bow tile during play swaps weapons (tablets/mouse);
  // rects are refreshed by drawHotbar every frame
  tapHotbar(x, y) {
    if (this.state !== 'play' || !this.player) return false;
    for (const r of (this.hotbarRects || [])) {
      if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
      if ((r.id === 'sword' || r.id === 'bow') && this.player.hasItem('bow') &&
          this.player.activeWeapon !== r.id) {
        this.player.activeWeapon = r.id;
        audio.sfx('draw');
        return true;
      }
      return false;
    }
    return false;
  }

  // =====================================================================
  update(dt) {
    // demo mode: any real key during play hands control back to the title.
    // During cutscenes and level cards, keys skip/advance them instead
    // (so you can fast-forward the intro without leaving the demo).
    if (this.demo) {
      this.demoGrace = Math.max(0, this.demoGrace - dt);
      const skippable = this.state === 'intro' || this.state === 'ending' || this.state === 'levelcard';
      if (input.anyKey && this.demoGrace <= 0 && !skippable) { this.exitDemo(); return; }
      if (this.state !== 'play') input.clearVirtual();
    }

    if (input.pressed('mute')) { const m = audio.toggleMute(); this.showHint(m ? L.muted : L.soundOn, 1.2); }

    // toast controller connections in any state
    const pe = takePadEvent();
    if (pe) {
      audio.sfx(pe.type === 'connected' ? 'checkpoint' : 'menu');
      this.showHint(pe.type === 'connected' ? L.padConnected(pe.id) : L.padDisconnected, 4);
    }

    this.fadeA = Math.max(0, this.fadeA - dt * 1.6);

    switch (this.state) {
      case 'title': {
        this.titleT += dt;
        audio.playMusic('title');
        const pick = this.titleMenu.update();
        if (pick === 'new') this.startNewGame();
        else if (pick === 'continue') this.continueGame();
        else if (pick === 'demo') this.startDemo();
        else if (pick === 'howto') { this.howtoReturn = 'title'; this.state = 'howto'; }
        else if (pick === 'settings') { this.buildSettingsMenu(); this.state = 'settings'; }
        else if (pick === 'lang') this.state = 'lang';
        break;
      }
      case 'howto': {
        if (input.pressed('confirm') || input.pressed('pause') || input.pressed('jump')) {
          this.state = this.howtoReturn || 'title';
        }
        break;
      }
      case 'lang': {
        this.titleT += dt;
        const pick = this.langMenu.update();
        if (pick) {
          setLang(pick);
          this.buildTitleMenu();
          this.state = 'title';
        }
        break;
      }
      case 'settings': {
        if (input.pressed('pause')) { this.state = 'title'; break; }
        const pick = this.settingsMenu.update();
        if (pick === 'touch') { settings.touchAlways = !settings.touchAlways; saveSettings(); this.buildSettingsMenu(); this.settingsMenu.idx = 0; }
        else if (pick === 'inputs') { settings.showInputs = !settings.showInputs; saveSettings(); this.buildSettingsMenu(); this.settingsMenu.idx = 1; }
        else if (pick === 'padmap') { this.padListen = null; this.buildPadMapMenu(); this.state = 'padmap'; }
        else if (pick === 'back') this.state = 'title';
        break;
      }
      case 'padmap': {
        if (this.padListen) {
          // waiting for the next controller button
          const idx = newPadPress();
          if (idx >= 0) {
            settings.padMap[this.padListen] = [idx];
            saveSettings();
            audio.sfx('select');
            this.padListen = null;
            this.buildPadMapMenu();
          } else if (input.pressed('pause')) {
            this.padListen = null;
          }
          break;
        }
        if (input.pressed('pause')) { this.buildSettingsMenu(); this.state = 'settings'; break; }
        const pick = this.padMapMenu.update();
        if (pick === 'back') { this.buildSettingsMenu(); this.state = 'settings'; }
        else if (pick === 'reset') { resetPadMap(); this.buildPadMapMenu(); audio.sfx('select'); }
        else if (pick) { this.padListen = pick; snapshotPadButtons(); }
        break;
      }
      case 'intro': {
        this.cutscene.update(dt);
        if (this.cutscene.done) this.loadLevel(0);
        break;
      }
      case 'levelcard': {
        this.cardT += dt;
        if ((this.cardT > 0.6 && (input.pressed('confirm') || input.pressed('jump'))) ||
            this.cardT > 6 || (this.demo && this.cardT > 1.4)) {
          this.beginPlay();
        }
        break;
      }
      case 'play': this.updatePlay(dt); break;
      case 'pause': {
        const pick = this.pauseMenu.update();
        if (pick === 'resume' || input.pressed('pause')) this.state = 'play';
        else if (pick === 'restart') { this.loadLevel(this.levelIndex); }
        else if (pick === 'howto') { this.howtoReturn = 'pause'; this.state = 'howto'; }
        else if (pick === 'title') { this.saveProgress(); this.state = 'title'; this.buildTitleMenu(); audio.playMusic('title'); }
        break;
      }
      case 'gameover': {
        if (this.demo) {
          this.demoWaitT += dt;
          if (this.demoWaitT > 2.5) {
            this.demoWaitT = 0;
            this.timeLeft = RETRY_TIME;
            this.warned300 = false; this.warned60 = false;
            this.loadLevel(this.levelIndex);
          }
          break;
        }
        const pick = this.gameOverMenu.update();
        if (pick === 'retry') {
          this.timeLeft = RETRY_TIME;
          this.warned300 = false; this.warned60 = false;
          this.loadLevel(this.levelIndex);
        } else if (pick === 'title') { this.state = 'title'; this.buildTitleMenu(); }
        break;
      }
      case 'ending': {
        this.cutscene.update(dt);
        effects.update(dt);
        if (this.cutscene.done) this.state = 'victory';
        break;
      }
      case 'victory': {
        if (this.demo) {
          this.demoWaitT += dt;
          if (this.demoWaitT > 8) { this.demoWaitT = 0; this.exitDemo(); }
          break;
        }
        const pick = this.victoryMenu.update();
        if (pick === 'title') { this.state = 'title'; this.buildTitleMenu(); audio.playMusic('title'); }
        break;
      }
    }
  }

  openPause() {
    this.state = 'pause';
    this.pauseMenu = new Menu([
      { id: 'resume', label: L.resume },
      { id: 'restart', label: L.restartLevel },
      { id: 'howto', label: L.howToPlay },
      { id: 'title', label: L.quitTitle },
    ]);
  }

  updatePlay(dt) {
    if (!this.player || !this.level) return;   // never tick a half-loaded level
    // demo autopilot drives the virtual input before anything reads it
    if (this.demo && this.autopilot) {
      input.setVirtual(this.autopilot.update(dt));
    }

    if (input.pressed('pause')) {
      input.consume('pause');
      this.openPause();
      return;
    }

    // the bodega: freeze the world while browsing your items
    if (input.pressed('inventory') && !this.demo) {
      input.consume('inventory');
      this.invOpen = !this.invOpen;
      audio.sfx('menu');
    }
    if (this.invOpen) {
      if (input.pressed('confirm') || input.pressed('action')) { this.invOpen = false; audio.sfx('menu'); }
      return;
    }

    // debug keys
    if (this.debug) {
      if (input.pressed('dbgGod')) {
        this.god = !this.god;
        this.player.godMode = this.god;
        this.showHint(this.god ? 'God mode ON' : 'God mode OFF', 1.5);
      }
      if (input.pressed('dbgNext')) { this.onLevelComplete(); return; }
    }

    // the hourglass never stops
    if (!this.timeFrozen && this.player.body.alive) {
      this.timeLeft -= dt;
      if (!this.warned300 && this.timeLeft < 300) { this.warned300 = true; audio.sfx('timeup'); this.showHint(L.fiveMin, 4); }
      if (!this.warned60 && this.timeLeft < 60) { this.warned60 = true; audio.sfx('timeup'); this.showHint(L.finalMin, 3); }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.gameOver('time');
        return;
      }
    }

    this.level.update(dt, this);
    this.player.update(dt, this);
    for (const e of this.enemies) e.update(dt, this);
    updateBolts(this, dt);
    updateArrows(this, dt);
    effects.update(dt);
    this.camera.follow({ x: this.player.feetX, y: this.player.feetY - 26 }, this.level, dt);

    this.bannerT = Math.max(0, this.bannerT - dt);
    this.hintT = Math.max(0, this.hintT - dt);
    if (this.endingDelay > 0) {
      this.endingDelay -= dt;
      if (this.endingDelay <= 0) this.startEnding();
    }

    // level-defined tutorial hints
    const hints = this.level.def.hints;
    if (hints) {
      const ptx = Math.floor(this.player.feetX / TILE);
      for (const h of hints) {
        if (this.shownHints.has(h.tx)) continue;
        if (Math.abs(ptx - h.tx) <= 1) {
          this.shownHints.add(h.tx);
          const raw = (L.code === 'es' && h.textES) ? h.textES : h.text;
          this.showHint(hintTxt(this.levelIndex, hints.indexOf(h), raw), 4.5);
        }
      }
    }
  }

  // =====================================================================
  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);

    switch (this.state) {
      case 'title':
        drawTitle(ctx, this.titleT, this.titleMenu,
          this.save.best ? L.bestLine(fmtTime(this.save.best.timeLeft), this.save.best.deaths) : undefined);
        break;
      case 'howto': drawHowTo(ctx); break;
      case 'settings': drawSettings(ctx, this); break;
      case 'padmap': drawPadMap(ctx, this); break;
      case 'lang': drawLangScreen(ctx, this.titleT, this.langMenu); break;
      case 'intro': case 'ending': this.cutscene.draw(ctx); break;
      case 'levelcard': drawLevelCard(ctx, this, this.cardT); break;
      case 'play':
        this.drawWorld(ctx);
        drawHUD(ctx, this);
        if (this.invOpen) drawInventory(ctx, this);
        break;
      case 'pause':
        this.drawWorld(ctx);
        drawPause(ctx, this.pauseMenu, this);
        break;
      case 'gameover':
        this.drawWorld(ctx);
        drawGameOver(ctx, this.gameOverMenu, this, this.reason);
        break;
      case 'victory': drawVictory(ctx, this.victoryMenu, this, this.titleT); break;
    }

    effects.drawFlash(ctx, W, H);
    if (this.fadeA > 0) {
      ctx.globalAlpha = this.fadeA;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  drawWorld(ctx) {
    const level = this.level;
    const cam = this.camera;

    // backdrop
    if (level.skyRows > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, level.pal.sky0);
      g.addColorStop(0.55, level.pal.sky1);
      g.addColorStop(1, level.pal.sky2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // stars + distant towers with parallax
      ctx.fillStyle = '#efe6d4';
      for (let i = 0; i < 40; i++) {
        ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(level.time + i * 1.7));
        ctx.fillRect(((i * 137.5 - cam.x * 0.1) % W + W) % W, (i * 61.3) % (H * 0.45), 2, 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(13,9,24,0.85)';
      for (let i = 0; i < 7; i++) {
        const bx = ((i * 260 - cam.x * 0.25) % (W + 400) + W + 400) % (W + 400) - 200;
        const bh = 90 + (i * 53) % 110;
        ctx.fillRect(bx, H * 0.62 - bh, 70 + (i * 37) % 60, bh + H);
        ctx.beginPath(); ctx.arc(bx + 35 + ((i * 37) % 60) / 2, H * 0.62 - bh, 38, Math.PI, 0); ctx.fill();
      }
    } else {
      ctx.fillStyle = level.pal.bgWallDark;
      ctx.fillRect(0, 0, W, H);
    }

    cam.apply(ctx);
    level.drawBack(ctx, cam, W, H);
    level.drawTiles(ctx, cam, W, H);
    for (const e of this.enemies) e.draw(ctx);
    this.player.draw(ctx);
    drawBolts(this, ctx);
    drawArrows(this, ctx);
    level.drawFront(ctx, cam, W, H);
    effects.draw(ctx);
    cam.restore(ctx);

    // torch-lit darkness
    if (level.dark > 0) this.drawLighting(ctx, level, cam);

    // debug map view (hold Tab, or set game.debugMapHold from the console)
    if (this.debug && (input.down('dbgMap') || this.debugMapHold)) this.drawDebugMap(ctx, level);
  }

  drawLighting(ctx, level, cam) {
    const lc = this.lightCanvas.getContext('2d');
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, W, H);
    lc.fillStyle = `rgba(6,3,14,${level.dark})`;
    lc.fillRect(0, 0, W, H);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, a) => {
      const x = wx - cam.x - cam.sx, y = wy - cam.y - cam.sy;
      if (x < -r || x > W + r || y < -r || y > H + r) return;
      const g = lc.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill();
    };
    for (const t of level.torches) hole(t.tx * TILE + TILE / 2, t.ty * TILE + 10, 130, 0.95);
    for (const c of level.checkpoints) if (c.lit) hole(c.tx * TILE + TILE / 2, c.ty * TILE, 90, 0.8);
    if (level.exit && level.exit.opened) hole(level.exit.tx * TILE + TILE / 2, level.exit.ty * TILE, 110, 0.85);
    hole(this.player.feetX, this.player.body.y + 24, 150, 0.8);
    ctx.drawImage(this.lightCanvas, 0, 0);
  }

  drawDebugMap(ctx, level) {
    const s = Math.min(W / (level.w * TILE), H / (level.h * TILE));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, W, H);
    ctx.scale(s, s);
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const v = level.cell(x, y);
        if (v === 1) ctx.fillStyle = '#8a6a4a';
        else if (v === 2) ctx.fillStyle = '#b08a4a';
        else continue;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
    for (const g of level.gates) { ctx.fillStyle = '#888'; ctx.fillRect(g.tx * TILE, (g.ty - 1) * TILE, TILE, 2 * TILE); }
    for (const sp of level.spikes) { ctx.fillStyle = '#fff'; ctx.fillRect(sp.tx * TILE, sp.ty * TILE + 20, TILE, 20); }
    for (const c of level.chompers) { ctx.fillStyle = '#f66'; ctx.fillRect(c.tx * TILE, (c.ty - 1) * TILE, TILE, 2 * TILE); }
    for (const p of level.plates) { ctx.fillStyle = '#3ec6b8'; ctx.fillRect(p.tx * TILE, p.ty * TILE + 30, TILE, 10); }
    for (const p of level.potions) if (!p.taken) { ctx.fillStyle = '#f4d'; ctx.fillRect(p.tx * TILE + 10, p.ty * TILE + 10, 20, 20); }
    for (const e of this.enemies) if (e.alive) { ctx.fillStyle = '#f00'; ctx.fillRect(e.body.x, e.body.y, e.body.w, e.body.h); }
    if (level.exit) { ctx.fillStyle = '#ff0'; ctx.fillRect(level.exit.tx * TILE, (level.exit.ty - 1) * TILE, TILE, 2 * TILE); }
    ctx.fillStyle = '#0f0';
    ctx.fillRect(this.player.body.x, this.player.body.y, this.player.body.w, this.player.body.h);
    ctx.restore();
  }
}
