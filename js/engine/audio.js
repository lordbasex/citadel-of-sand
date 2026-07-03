// WebAudio: synthesized sound effects and a generative music engine.
// Everything is generated in code — no audio files. The AudioContext is
// created lazily on the first user gesture (browser autoplay policy).
//
// The music is not a fixed melody loop: each track is a mood recipe — a
// chord progression (~40–60 s harmonic cycle) played as slow emotive pads
// and bass, with a seeded melodic line improvised on top in the track's
// scale. The melody generator never repeats verbatim, so long play
// sessions don't grate. Every level has its own track, and the intro and
// ending have theirs.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// --- Scales & track recipes -------------------------------------------------
const SCALES = {
  doubleHarmonic: [0, 1, 4, 5, 7, 8, 11],   // the classic "Persian" color
  harmonicMinor:  [0, 2, 3, 5, 7, 8, 11],
  naturalMinor:   [0, 2, 3, 5, 7, 8, 10],
  phrygian:       [0, 1, 3, 5, 7, 8, 10],
  dorian:         [0, 2, 3, 5, 7, 9, 10],
  major:          [0, 2, 4, 5, 7, 9, 11],
};

// prog: chord roots as scale degrees; chordBeats × prog.length = harmonic cycle.
// density: how talkative the melody is. bias: upward-motion tendency.
// perc: 'none' | 'soft' | 'drive'. shimmer: adds a bell-like octave ghost.
const GEN = {
  title:  { bpm: 70, root: 50, scale: 'doubleHarmonic', prog: [0, 5, 3, 4, 0, 5, 6, 4], chordBeats: 8,
            density: 0.5, lead: 'triangle', leadOct: 2, leadVol: 0.1, padVol: 0.055, bassVol: 0.13, perc: 'soft', seed: 7 },
  intro:  { bpm: 62, root: 45, scale: 'phrygian', prog: [0, 0, 5, 4, 0, 3, 4, 0], chordBeats: 8,
            density: 0.32, lead: 'sine', leadOct: 2, leadVol: 0.1, padVol: 0.07, bassVol: 0.13, perc: 'none', seed: 21 },
  ending: { bpm: 72, root: 50, scale: 'major', prog: [0, 4, 5, 3, 0, 4, 1, 4], chordBeats: 8,
            density: 0.55, lead: 'triangle', leadOct: 2, leadVol: 0.11, padVol: 0.06, bassVol: 0.12, perc: 'soft', seed: 33 },
  lvl1:   { bpm: 78, root: 45, scale: 'harmonicMinor', prog: [0, 5, 2, 6, 0, 5, 3, 4], chordBeats: 8,
            density: 0.4, lead: 'triangle', leadOct: 2, leadVol: 0.095, padVol: 0.05, bassVol: 0.12, perc: 'soft', seed: 101 },
  lvl2:   { bpm: 72, root: 40, scale: 'dorian', prog: [0, 3, 5, 4, 0, 3, 6, 4], chordBeats: 8,
            density: 0.38, lead: 'sine', leadOct: 2, leadVol: 0.1, padVol: 0.06, bassVol: 0.12, perc: 'soft', shimmer: true, seed: 102 },
  lvl3:   { bpm: 84, root: 38, scale: 'phrygian', prog: [0, 1, 0, 5, 0, 1, 4, 0], chordBeats: 8,
            density: 0.44, lead: 'triangle', leadOct: 2, leadVol: 0.095, padVol: 0.05, bassVol: 0.14, perc: 'drive', seed: 103 },
  lvl4:   { bpm: 88, root: 43, scale: 'harmonicMinor', prog: [0, 5, 6, 4, 2, 5, 6, 4], chordBeats: 8,
            density: 0.5, lead: 'triangle', leadOct: 2, leadVol: 0.1, padVol: 0.05, bassVol: 0.13, perc: 'drive', bias: 0.25, seed: 104 },
  lvl5:   { bpm: 76, root: 42, scale: 'naturalMinor', prog: [0, 5, 3, 6, 0, 3, 5, 4], chordBeats: 8,
            density: 0.52, lead: 'triangle', leadOct: 2, leadVol: 0.105, padVol: 0.065, bassVol: 0.12, perc: 'soft', seed: 105 },
  lvl6:   { bpm: 80, root: 47, scale: 'doubleHarmonic', prog: [0, 3, 0, 4, 0, 3, 6, 4], chordBeats: 8,
            density: 0.3, lead: 'sine', leadOct: 2, leadVol: 0.1, padVol: 0.06, bassVol: 0.12, perc: 'none', shimmer: true, seed: 106 },
  lvl7:   { bpm: 92, root: 48, scale: 'harmonicMinor', prog: [0, 6, 5, 4, 0, 6, 2, 4], chordBeats: 8,
            density: 0.55, lead: 'triangle', leadOct: 2, leadVol: 0.1, padVol: 0.05, bassVol: 0.13, perc: 'drive', seed: 107 },
  lvl8:   { bpm: 96, root: 38, scale: 'doubleHarmonic', prog: [0, 1, 0, 6, 0, 1, 4, 5], chordBeats: 8,
            density: 0.48, lead: 'sawtooth', leadOct: 2, leadVol: 0.055, padVol: 0.05, bassVol: 0.15, perc: 'drive', seed: 108 },
};

// small fast seeded PRNG so each track improvises consistently
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class GenMusic {
  constructor(def, start) {
    this.def = def;
    this.spb = 60 / def.bpm;
    this.beat = 0;
    this.nextT = start;
    this.rand = mulberry32(def.seed);
    this.melPos = null;      // current melodic scale-degree position
    this.busyUntil = 0;      // beat when the melody may speak again
  }
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.trackName = null;
    this.gen = null;
    this._timer = null;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    this.musGain = this.ctx.createGain();
    this.musGain.gain.value = 0.95;
    this.musGain.connect(this.master);
    // atmospheric echo on the music bus
    const delay = this.ctx.createDelay(1);
    delay.delayTime.value = 0.28;
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.32;
    this.musGain.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(this.master);
    // Pre-render 1s of white noise for percussive sounds.
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._timer = setInterval(() => this._schedule(), 90);
    if (this._pending) { const p = this._pending; this._pending = null; this.playMusic(p); }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    return this.muted;
  }

  // --- SFX primitives ---
  _tone({ f0 = 440, f1 = null, type = 'square', dur = 0.15, vol = 0.2, when = 0, attack = 0.004 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== null) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.12, vol = 0.2, when = 0, f = 1800, q = 0.8, type = 'bandpass', f1 = null }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
    if (f1 !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(flt); flt.connect(g); g.connect(this.sfxGain);
    s.start(t); s.stop(t + dur + 0.02);
  }

  sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'step':      this._noise({ dur: 0.05, vol: 0.07, f: 900, q: 1.5 }); break;
      case 'jump':      this._noise({ dur: 0.16, vol: 0.08, f: 500, f1: 1600, type: 'bandpass' }); break;
      case 'land':      this._noise({ dur: 0.09, vol: 0.14, f: 500, q: 1 }); break;
      case 'landHard':  this._noise({ dur: 0.2, vol: 0.3, f: 300, q: 1 }); this._tone({ f0: 90, f1: 45, type: 'sine', dur: 0.2, vol: 0.3 }); break;
      case 'grab':      this._noise({ dur: 0.08, vol: 0.18, f: 700 }); this._tone({ f0: 140, f1: 90, type: 'sine', dur: 0.1, vol: 0.15 }); break;
      case 'climb':     this._noise({ dur: 0.14, vol: 0.1, f: 600 }); break;
      case 'draw':      this._noise({ dur: 0.22, vol: 0.12, f: 2500, f1: 5200, q: 3 }); break;
      case 'swing':     this._noise({ dur: 0.12, vol: 0.12, f: 1400, f1: 3800, q: 2 }); break;
      case 'clash':
        this._tone({ f0: 2300, f1: 1600, type: 'square', dur: 0.09, vol: 0.10 });
        this._tone({ f0: 3100, f1: 2400, type: 'triangle', dur: 0.16, vol: 0.10 });
        this._noise({ dur: 0.1, vol: 0.16, f: 4200, q: 4 });
        break;
      case 'hit':       this._noise({ dur: 0.14, vol: 0.22, f: 700, q: 0.7 }); this._tone({ f0: 220, f1: 110, type: 'sawtooth', dur: 0.12, vol: 0.12 }); break;
      case 'hurt':      this._tone({ f0: 330, f1: 160, type: 'square', dur: 0.18, vol: 0.14 }); break;
      case 'die':       this._tone({ f0: 240, f1: 55, type: 'sawtooth', dur: 0.7, vol: 0.18 }); this._noise({ dur: 0.5, vol: 0.15, f: 400, f1: 90 }); break;
      case 'gate':      this._noise({ dur: 0.9, vol: 0.14, f: 150, q: 1, type: 'lowpass' }); this._tone({ f0: 60, f1: 75, type: 'sawtooth', dur: 0.9, vol: 0.07 }); break;
      case 'gateSlam':  this._noise({ dur: 0.25, vol: 0.28, f: 220, type: 'lowpass' }); this._tone({ f0: 80, f1: 40, type: 'sine', dur: 0.3, vol: 0.3 }); break;
      case 'plate':     this._tone({ f0: 520, f1: 360, type: 'square', dur: 0.08, vol: 0.10 }); this._noise({ dur: 0.06, vol: 0.1, f: 900 }); break;
      case 'chomp':     this._noise({ dur: 0.13, vol: 0.24, f: 2600, f1: 900, q: 2 }); this._tone({ f0: 180, f1: 70, type: 'square', dur: 0.1, vol: 0.12 }); break;
      case 'crumble':   this._noise({ dur: 0.3, vol: 0.12, f: 800, f1: 300, q: 1 }); break;
      case 'crash':     this._noise({ dur: 0.35, vol: 0.3, f: 400, f1: 120 }); this._tone({ f0: 100, f1: 40, type: 'sine', dur: 0.3, vol: 0.25 }); break;
      case 'potion':    this._tone({ f0: 700, f1: 1300, type: 'sine', dur: 0.25, vol: 0.14 }); this._tone({ f0: 1050, f1: 1900, type: 'sine', dur: 0.3, vol: 0.1, when: 0.1 }); break;
      case 'potionBig': for (let i = 0; i < 4; i++) this._tone({ f0: 620 * (1 + i * 0.34), type: 'sine', dur: 0.4, vol: 0.1, when: i * 0.09 }); break;
      case 'poison':    this._tone({ f0: 500, f1: 140, type: 'sawtooth', dur: 0.5, vol: 0.14 }); break;
      case 'timeup':    for (let i = 0; i < 3; i++) this._tone({ f0: 880, f1: 860, type: 'square', dur: 0.15, vol: 0.12, when: i * 0.2 }); break;
      case 'sand':      this._noise({ dur: 0.6, vol: 0.14, f: 2500, f1: 700, q: 0.6 }); break;
      case 'checkpoint':this._tone({ f0: 660, type: 'triangle', dur: 0.3, vol: 0.12 }); this._tone({ f0: 990, type: 'triangle', dur: 0.4, vol: 0.1, when: 0.12 }); break;
      case 'door':      this._noise({ dur: 1.1, vol: 0.13, f: 130, type: 'lowpass' }); this._tone({ f0: 50, f1: 68, type: 'sawtooth', dur: 1.1, vol: 0.08 }); break;
      case 'teleport':  this._tone({ f0: 1400, f1: 200, type: 'sine', dur: 0.4, vol: 0.13 }); this._noise({ dur: 0.4, vol: 0.1, f: 3000, f1: 500 }); break;
      case 'bolt':      this._tone({ f0: 900, f1: 300, type: 'sawtooth', dur: 0.3, vol: 0.12 }); break;
      case 'tick':      this._tone({ f0: 1200, type: 'square', dur: 0.04, vol: 0.07 }); break;
      case 'menu':      this._tone({ f0: 480, type: 'square', dur: 0.05, vol: 0.07 }); break;
      case 'select':    this._tone({ f0: 620, f1: 940, type: 'square', dur: 0.12, vol: 0.09 }); break;
      case 'sting':     this._tone({ f0: 62, type: 'sawtooth', dur: 1.2, vol: 0.15 }); this._tone({ f0: 66, type: 'sawtooth', dur: 1.2, vol: 0.12 }); break;
      case 'fanfare':
        [62, 66, 69, 74].forEach((m, i) => this._tone({ f0: mtof(m + 12), type: 'triangle', dur: 0.5, vol: 0.12, when: i * 0.13 }));
        break;
    }
  }

  // --- Generative music engine ---
  playMusic(name) {
    if (!this.ctx) { this._pending = name; return; }
    if (this.trackName === name) return;
    this.trackName = name;
    const def = GEN[name];
    if (!def) { this.gen = null; this.trackName = null; return; }
    this.gen = new GenMusic(def, this.ctx.currentTime + 0.15);
  }

  stopMusic() { this.trackName = null; this.gen = null; }

  _schedule() {
    if (!this.gen || !this.ctx) return;
    const ahead = this.ctx.currentTime + 0.6;
    // if the tab slept, don't machine-gun the backlog — resync instead
    if (this.gen.nextT < this.ctx.currentTime - 1) this.gen.nextT = this.ctx.currentTime + 0.1;
    let guard = 0;
    while (this.gen.nextT < ahead && guard++ < 64) this._emitBeat();
  }

  _degMidi(def, deg, oct = 0) {
    const sc = SCALES[def.scale];
    const i = ((deg % 7) + 7) % 7;
    return def.root + sc[i] + 12 * (Math.floor(deg / 7) + oct);
  }

  _note(f, t, d, wave, vol, attack = 0.03) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = wave; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, d - d * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.musGain);
    o.start(t); o.stop(t + d + 0.05);
  }

  _kick(t) {
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g); g.connect(this.musGain); o.start(t); o.stop(t + 0.16);
  }

  _percNoise(t, hat) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = hat ? 'highpass' : 'bandpass';
    f.frequency.value = hat ? 6500 : 1900; f.Q.value = 2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(hat ? 0.05 : 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    s.connect(f); f.connect(g); g.connect(this.musGain); s.start(t); s.stop(t + 0.08);
  }

  _emitBeat() {
    const gm = this.gen, d = gm.def, spb = gm.spb, t0 = gm.nextT;
    const cycle = d.prog.length * d.chordBeats;
    const pos = gm.beat % cycle;
    const chordIdx = Math.floor(pos / d.chordBeats);
    const bic = pos % d.chordBeats;                    // beat within the chord
    const rootDeg = d.prog[chordIdx];

    if (bic === 0) {
      // emotive pad: slow-swelling triad an octave up
      for (const off of [0, 2, 4]) {
        this._note(mtof(this._degMidi(d, rootDeg + off, 1)), t0, d.chordBeats * spb * 1.08, 'sine', d.padVol, spb * 1.5);
      }
      // deep bass root
      this._note(mtof(this._degMidi(d, rootDeg, 0) - 12), t0, d.chordBeats * spb * 0.95, 'sine', d.bassVol, 0.05);
    }
    if (bic === Math.floor(d.chordBeats / 2)) {
      this._note(mtof(this._degMidi(d, rootDeg, 0) - 12), t0, d.chordBeats * spb * 0.45, 'sine', d.bassVol * 0.65, 0.05);
    }

    // improvised melody: short phrases that wander stepwise and resolve
    // onto a chord tone, then breathe. The seeded stream never loops.
    if (gm.beat >= gm.busyUntil && gm.rand() < d.density) {
      const chordTone = rootDeg + [0, 2, 4][Math.floor(gm.rand() * 3)] + 7 * (d.leadOct || 2);
      if (gm.melPos === null || Math.abs(gm.melPos - chordTone) > 9) gm.melPos = chordTone;
      const nNotes = 2 + Math.floor(gm.rand() * 4);
      let off = 0;
      for (let i = 0; i < nNotes; i++) {
        const last = i === nNotes - 1;
        if (last) {
          gm.melPos = chordTone;
        } else if (gm.melPos < chordTone) gm.melPos += 1;
        else if (gm.melPos > chordTone) gm.melPos -= 1;
        else gm.melPos += gm.rand() < 0.5 + (d.bias || 0) ? 1 : -1;
        const dur = last ? 1.5 + gm.rand() * 2 : [0.5, 0.5, 1][Math.floor(gm.rand() * 3)];
        const f = mtof(this._degMidi(d, gm.melPos, 0));
        this._note(f, t0 + off * spb, dur * spb * 0.95, d.lead, d.leadVol, 0.04);
        if (d.shimmer) this._note(f * 2, t0 + off * spb, dur * spb * 0.9, 'sine', d.leadVol * 0.35, 0.06);
        off += dur;
      }
      gm.busyUntil = gm.beat + Math.ceil(off) + 1 + Math.floor(gm.rand() * 3);
    }

    // percussion
    const r = gm.rand();
    if (d.perc === 'soft') {
      if (bic === 0) this._kick(t0);
      if (bic === d.chordBeats - 2 && r < 0.7) this._percNoise(t0, false);
      if (bic % 2 === 1 && r < 0.22) this._percNoise(t0 + spb * 0.5, true);
    } else if (d.perc === 'drive') {
      if (bic % 4 === 0) this._kick(t0);
      if (bic % 4 === 2) this._percNoise(t0, false);
      if (r < 0.5) this._percNoise(t0 + spb * 0.5, true);
      if (bic === d.chordBeats - 1 && r < 0.4) this._kick(t0 + spb * 0.5);
    }

    gm.beat++;
    gm.nextT += spb;
  }
}

export const audio = new AudioEngine();
