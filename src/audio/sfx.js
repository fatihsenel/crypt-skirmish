// Sound effects with the Web Audio API, run through a small reverb so they sound like a stone
// crypt. Blows, spells and falls play a made clip (`sample`, from samples.js's pack); the rest,
// and those until the pack is in, are built from two primitives: filtered noise bursts and
// oscillator tones with exponential envelopes.
//
// Browsers only allow audio after a user gesture, so call sfx.unlock() from
// the first click / key press. Until then every play call is a silent no-op.

import { loadSettings, levelGain } from '../game/settings.js';
import { readPack } from './linePack.js';
import { CRY_OF, EFFECTS, FALL, HIT, cryNames, thrifty } from './samples.js';

const STORAGE_KEY = 'crypt-skirmish:muted';
const SPATIAL_KEY = 'crypt-skirmish:spatial';
const ACOUSTICS_KEY = 'crypt-skirmish:acoustics';
const rand = (a, b) => a + Math.random() * (b - a);
/** The level of a monster's cry under the blow that caused it. */
const CRY_HURT = 0.6;
/** Monsters that borrow another's voice: the ghast and the ghosts hiss like ghouls, spiders and the basilisk like rats, gargoyles like the wight, the ochre jelly like the mimic, zombies like ghouls and a swarm like the rats. */
const SOUND_ALIAS = { h: 'u', e: 'u', q: 'u', k: 'r', y: 'u', t: 'u', x: 'w', l: 'w', z: 'r', a: 'w', v: 'o', j: 'm', i: 'm', d: 'u', c: 'r', f: 'n', p: 'u', H: 'o', Y: 'g', E: 'u', O: 'r', G: 'o', V: 'o' };

/** Per-biome room acoustics (procedural reverb impulse duration, decay, wet mix & HF damping). */
export const ACOUSTICS = {
  camp:    { id: 'camp',    label: 'Warm Hearth',      seconds: 0.9, decay: 3.8, wet: 0.16, dampHz: 2400 },
  crypt:   { id: 'crypt',   label: 'Damp Stone Crypt', seconds: 1.8, decay: 2.8, wet: 0.28, dampHz: 3200 },
  cistern: { id: 'cistern', label: 'Flooded Cistern',  seconds: 2.9, decay: 1.9, wet: 0.42, dampHz: 4600 },
  ossuary: { id: 'ossuary', label: 'Bone Catacombs',   seconds: 1.5, decay: 2.3, wet: 0.32, dampHz: 5400 },
  vault:   { id: 'vault',   label: 'Cathedral Vault',  seconds: 3.4, decay: 1.7, wet: 0.46, dampHz: 3800 },
  frost:   { id: 'frost',   label: 'Glacial Cavern',   seconds: 2.6, decay: 2.0, wet: 0.40, dampHz: 6200 },
};

/** Select the matching acoustic room impulse for the current camp / room / act. */
export function acousticsForRoom({ campOpen = false, nodeId = '', act = 0, isBoss = false } = {}) {
  if (campOpen) return 'camp';
  if (isBoss || ['vault', 'throne', 'sanctum', 'tomb', 'labyrinth'].includes(nodeId)) return 'vault';
  if (['cistern', 'halls'].includes(nodeId)) return 'cistern';
  if (['ossuary', 'catacombs', 'barrow'].includes(nodeId)) return 'ossuary';
  if (act === 5 || ['rimegate', 'icefall', 'hoard'].includes(nodeId)) return 'frost';
  return 'crypt';
}

function loadMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function loadSpatial() {
  try {
    return localStorage.getItem(SPATIAL_KEY) !== '0';
  } catch {
    return true;
  }
}

function loadAcousticsOverride() {
  try {
    const v = localStorage.getItem(ACOUSTICS_KEY);
    return v && ACOUSTICS[v] ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** Decode a recording: old Safari only takes callbacks. */
export const decode = (ctx, data) => new Promise((ok, no) => {
  const p = ctx.decodeAudioData(data, ok, no);
  if (p?.then) p.then(ok, no);
});

/** Where a clip's sound starts, in seconds: some browsers keep the silence MP3 puts before it. */
function onset(buffer) {
  const d = buffer.getChannelData(0);
  const most = Math.min(d.length, Math.round(buffer.sampleRate * 0.08));
  for (let i = 0; i < most; i++) if (Math.abs(d[i]) > 0.01) return Math.max(0, i / buffer.sampleRate - 0.002);
  return 0;
}

class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = loadMuted();
    this.spatial = loadSpatial();
    this.acoustics = 'crypt';
    this.acousticsOverride = loadAcousticsOverride();
    this._spatializer = null;
    this._pan = 0;
    this.impulses = new Map();
    this.volume = 0.7;
    /** Each kind of sound's own level (0..1), under the mute switch: see setLevel. */
    this.levels = (({ music, effects, voices }) => ({ music, effects, voices }))(loadSettings());
    this.ambientOn = false;
    this.woke = false; // the first-tap toll has played
    this.samples = new Map(); // the made clips by name: { buffer, from }
    this.learning = null;
    this.lastTake = new Map();
  }

  // --- setup ----------------------------------------------------------------
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      // On an iPhone, Web Audio is "ambient" by default: the silent switch mutes it. As playback
      // it sounds like a video's would (Safari 17+; elsewhere navigator.audioSession is absent).
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* keep the default */ }
      const c = (this.ctx = new Ctx());
      // Silent in the background (another tab or app, a locked screen), back on return. If the
      // browser won't resume without a tap (Safari), the next tap does it (main.js).
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (c.state !== 'running') return;
          this.away = true;
          c.suspend().catch(() => {});
        } else if (this.away) {
          this.away = false;
          c.resume().catch(() => {});
        }
      });

      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(c.destination);

      // Effects go dry + through a biome-reactive damped ConvolverNode reverb.
      this.bus = c.createGain();
      this.bus.connect(this.master);
      this.verbFilter = c.createBiquadFilter();
      this.verbFilter.type = 'lowpass';
      this.verb = c.createConvolver();
      this.verbWet = c.createGain();
      this.bus.connect(this.verbFilter).connect(this.verb).connect(this.verbWet).connect(this.master);
      this.applyAcoustics(this.activeAcoustics(), true);

      // One level stage per kind of sound: effects (and the ambience, kept dry), music, voices.
      const stage = (kind, to) => {
        const g = c.createGain();
        g.gain.value = levelGain(this.levels[kind]);
        g.connect(to);
        return g;
      };
      this.fx = stage('effects', this.bus);
      this.ambLevel = stage('effects', this.master);
      this.musicLevel = stage('music', this.bus);
      this.scoreLevel = stage('music', this.master); // the recorded music brings its own room
      this.voiceLevel = stage('voices', this.bus);

      this.noiseBuf = this.makeNoise(2);
    }
    // 'interrupted' is Safari's after a call or the app going to the background.
    // Called from a gesture: wake it, with a silent blip started inside the gesture itself
    // (some iPhones only wake for that, even when the context says it's running).
    // The first time it runs, a low toll answers the tap: the music and the hum fade in, so
    // without it a first tap seems to do nothing.
    this.ctx.resume().then(() => {
      if (this.woke || !this.ready) return;
      this.woke = true;
      this.wake();
    }, () => {});
    const blip = this.ctx.createBufferSource();
    blip.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    blip.connect(this.ctx.destination);
    blip.start();
    this.startAmbient();
  }

  get ready() {
    return this.ctx && this.ctx.state === 'running';
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      /* storage unavailable: setting just won't persist */
    }
    if (this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume, t, 0.05);
    }
  }

  /** Set one kind of sound's level: 'music', 'effects' or 'voices', 0..1. */
  setLevel(kind, value) {
    this.levels[kind] = value;
    if (!this.ctx) return;
    const nodes = { effects: [this.fx, this.ambLevel], music: [this.musicLevel, this.scoreLevel], voices: [this.voiceLevel] }[kind];
    const t = this.ctx.currentTime;
    for (const n of nodes ?? []) {
      n.gain.cancelScheduledValues(t);
      n.gain.setTargetAtTime(levelGain(value), t, 0.03);
    }
  }

  makeNoise(seconds) {
    const c = this.ctx;
    const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  makeImpulse(seconds, decay) {
    const c = this.ctx;
    const len = c.sampleRate * seconds;
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // --- primitives -----------------------------------------------------------
  env(t, gain, attack, dur) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }

  /** Active acoustic profile id (user override takes precedence over room auto-selection). */
  activeAcoustics() {
    return this.acousticsOverride !== 'auto' && ACOUSTICS[this.acousticsOverride]
      ? this.acousticsOverride
      : (ACOUSTICS[this.acoustics] ? this.acoustics : 'crypt');
  }

  /** Set room acoustics automatically for the current biome/camp. */
  setAcoustics(presetId) {
    if (!ACOUSTICS[presetId]) return;
    const prev = this.activeAcoustics();
    this.acoustics = presetId;
    const next = this.activeAcoustics();
    if (next !== prev) this.applyAcoustics(next);
  }

  /** Set a manual room acoustics override ('auto' or any key of ACOUSTICS). */
  setAcousticsOverride(presetId) {
    this.acousticsOverride = presetId !== 'auto' && ACOUSTICS[presetId] ? presetId : 'auto';
    try {
      localStorage.setItem(ACOUSTICS_KEY, this.acousticsOverride);
    } catch { /* private mode */ }
    this.applyAcoustics(this.activeAcoustics());
  }

  applyAcoustics(presetId, snap = false) {
    if (!this.ctx || !this.verb || !this.verbWet || !this.verbFilter) return;
    const p = ACOUSTICS[presetId] ?? ACOUSTICS.crypt;
    let buf = this.impulses.get(p.id);
    if (!buf) {
      buf = this.makeImpulse(p.seconds, p.decay);
      this.impulses.set(p.id, buf);
    }
    if (this.verb.buffer !== buf) this.verb.buffer = buf;
    const t = this.ctx.currentTime;
    this.verbFilter.frequency.cancelScheduledValues(t);
    this.verbWet.gain.cancelScheduledValues(t);
    if (snap) {
      this.verbFilter.frequency.setValueAtTime(p.dampHz, t);
      this.verbWet.gain.setValueAtTime(p.wet, t);
    } else {
      this.verbFilter.frequency.setTargetAtTime(p.dampHz, t, 0.12);
      this.verbWet.gain.setTargetAtTime(p.wet, t, 0.12);
    }
  }

  /** Toggle 3D stereo panning on/off. */
  setSpatial(on) {
    this.spatial = Boolean(on);
    try {
      localStorage.setItem(SPATIAL_KEY, this.spatial ? '1' : '0');
    } catch { /* private mode */ }
  }

  /** Register a board-to-stereo panner function `(pos) => -0.85..+0.85`. */
  setSpatializer(fn) {
    this._spatializer = typeof fn === 'function' ? fn : null;
  }

  /** Compute clamped stereo pan (-0.85..+0.85) for a world `{ x, z }` or unit. */
  panFor(pos) {
    if (!this.spatial || !pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return 0;
    if (!this._spatializer) return 0;
    const raw = Number(this._spatializer(pos));
    return Number.isFinite(raw) ? Math.max(-0.85, Math.min(0.85, raw)) : 0;
  }

  /** Execute `fn()` with spatial stereo focus bound to a board tile or unit. */
  at(pos, fn) {
    const prev = this._pan;
    this._pan = this.panFor(pos);
    try {
      return fn();
    } finally {
      this._pan = prev;
    }
  }

  /** Return `out` wrapped with a StereoPannerNode when `pan` is non-zero and spatial audio is enabled. */
  routePanned(out, pan = this._pan) {
    if (!this.ctx || !this.spatial || !pan || Math.abs(pan) < 0.02 || typeof this.ctx.createStereoPanner !== 'function') {
      return out;
    }
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    p.connect(out);
    return p;
  }

  /** Audition left-to-right stereo panning with a crisp chime sweep (for Settings Studio). */
  testStereoPan() {
    this.play((t) => {
      const notes = [[440, -0.85, 0], [554.37, 0, 0.16], [659.25, 0.85, 0.32]];
      for (const [freq, pan, delay] of notes) {
        this.tone(t + delay, { type: 'triangle', freq, dur: 0.24, gain: 0.18, lowpass: 3400, pan });
      }
    });
  }

  noise(t, { dur = 0.2, filter = 'bandpass', freq = 1000, freqEnd, q = 1, gain = 0.4, attack = 0.004, out, pan } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const dest = this.routePanned(out || this.fx, pan !== undefined ? pan : (out ? 0 : this._pan));
    src.connect(f).connect(this.env(t, gain, attack, dur)).connect(dest);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  tone(t, { type = 'sine', freq = 440, freqEnd, dur = 0.2, gain = 0.2, attack = 0.004, lowpass, out, pan } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    let node = o;
    if (lowpass) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node = o.connect(f);
    }
    const dest = this.routePanned(out || this.fx, pan !== undefined ? pan : (out ? 0 : this._pan));
    node.connect(this.env(t, gain, attack, dur)).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  click(t, freq = 3000, gain = 0.15) {
    this.noise(t, { dur: 0.025, filter: 'bandpass', freq, q: 4, gain });
  }

  /** Run fn(t) only if audio is unlocked; t = now + delay seconds. */
  play(fn, delay = 0) {
    if (!this.ready || this.muted) return;
    fn(this.ctx.currentTime + delay);
  }

  // --- made clips (samples.js) ------------------------------------------------
  /** Fetch and decode the pack of made clips, once; until it's in, the synth plays. */
  learn() {
    if (this.learning || !this.ctx || thrifty() || typeof fetch !== 'function') return this.learning;
    this.learning = fetch(`${import.meta.env.BASE_URL}sounds/effects.bin`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((data) => Promise.all([...readPack(new Uint8Array(data))].map(([name, clip]) => decode(this.ctx, clip.data.slice().buffer)
        .then((buffer) => this.samples.set(name, { buffer, from: onset(buffer) })))))
      .catch(() => { this.learning = null; }); // tried again on the next tap
    return this.learning;
  }

  /** A take of `names` that's in, not the one `key` played last; null if none is. */
  take(key, names) {
    const here = names.filter((n) => this.samples.has(n));
    const fresh = here.length > 1 ? here.filter((n) => n !== this.lastTake.get(key)) : here;
    if (!fresh.length) return null;
    const name = fresh[Math.floor(Math.random() * fresh.length)];
    this.lastTake.set(key, name);
    return this.samples.get(name);
  }

  /** Play a take of the sound `id` (EFFECTS); false if it isn't in, and the synth should. */
  sample(id, { gain = 1, rate = 1 } = {}) {
    if (!this.ready || this.muted) return false;
    const [n, level] = EFFECTS[id];
    const clip = this.take(id, Array.from({ length: n }, (_, i) => `${id}${i + 1}`));
    if (!clip) return false;
    this.playClip(clip, { gain: gain * level, rate: rate * rand(0.95, 1.05), out: this.fx });
    return true;
  }

  playClip({ buffer, from }, { gain, rate, out, at = this.ctx.currentTime }) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.routePanned(out));
    src.start(at, from);
  }

  // --- movement -------------------------------------------------------------
  step(code) {
    code = SOUND_ALIAS[code] ?? code; // a ghast sounds like a ghoul, a spider like a rat
    if (code === 'P') code = 'F'; // a paladin clanks like a fighter
    if (code === 'M') code = 'R'; // a monk's bare feet barely sound
    this.play((t) => {
      if (code === 'F' || code === 'C') {
        this.noise(t, { dur: 0.09, filter: 'lowpass', freq: 380, gain: 0.35 });
        this.tone(t + 0.01, { type: 'triangle', freq: rand(2200, 2800), dur: 0.06, gain: 0.025 }); // armor clink
        if (code === 'C') this.noise(t + 0.02, { dur: 0.06, filter: 'highpass', freq: 5000, gain: 0.05 }); // chain mail
      } else if (code === 's') {
        this.click(t, rand(2200, 3200), 0.18);
        this.click(t + 0.035, rand(1500, 2500), 0.12);
      } else if (code === 'g' || code === 'b') {
        this.noise(t, { dur: 0.05, filter: 'bandpass', freq: rand(700, 1000), q: 1.5, gain: 0.18 });
      } else if (code === 'o') {
        this.tone(t, { type: 'sine', freq: 70, freqEnd: 40, dur: 0.15, gain: 0.45 }); // heavy stomp
        this.noise(t, { dur: 0.1, filter: 'lowpass', freq: 300, gain: 0.4 });
      } else if (code === 'r') {
        for (let i = 0; i < 3; i++) this.click(t + i * 0.03, rand(3500, 5500), 0.06); // claws skitter
      } else if (code === 'u') {
        this.noise(t, { dur: 0.16, filter: 'bandpass', freq: rand(350, 500), q: 1.2, gain: 0.16, attack: 0.04 }); // a dragging shuffle
      } else if (code === 'w') {
        this.noise(t, { dur: 0.09, filter: 'lowpass', freq: 380, gain: 0.35 });
        this.noise(t + 0.01, { dur: 0.08, filter: 'highpass', freq: 4500, gain: 0.07 }); // rusted mail
      } else if (code === 'm') {
        this.tone(t, { type: 'sine', freq: 85, freqEnd: 50, dur: 0.14, gain: 0.35 }); // a heavy, wet hop
        this.noise(t, { dur: 0.12, filter: 'lowpass', freq: 500, gain: 0.25 });
      } else if (code === 'R') {
        this.noise(t, { dur: 0.05, filter: 'lowpass', freq: 500, gain: 0.07 }); // barely a sound
      } else {
        this.noise(t, { dur: 0.08, filter: 'lowpass', freq: 600, gain: 0.14 }); // soft robe/boots
      }
    });
  }

  // --- attacks --------------------------------------------------------------
  whoosh(heavy = false) {
    if (this.sample(heavy ? 'swing-heavy' : 'swing')) return;
    this.play((t) => {
      this.noise(t, {
        dur: heavy ? 0.3 : 0.2,
        filter: 'bandpass',
        freq: heavy ? 250 : 500,
        freqEnd: heavy ? 1400 : 2600,
        q: 1.8,
        gain: heavy ? 0.4 : 0.32,
        attack: 0.06,
      });
    });
  }

  bow() {
    if (this.sample('bow')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.02, filter: 'highpass', freq: 2500, gain: 0.25 });
      this.tone(t, { type: 'triangle', freq: 210, freqEnd: 170, dur: 0.28, gain: 0.22 });
      this.tone(t, { type: 'sine', freq: 420, freqEnd: 340, dur: 0.15, gain: 0.08 });
      this.noise(t + 0.03, { dur: 0.3, filter: 'bandpass', freq: 3200, freqEnd: 1600, q: 3, gain: 0.07 }); // arrow whistle
    });
  }

  cast() {
    if (this.sample('cast')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.45, filter: 'bandpass', freq: 250, freqEnd: 3000, q: 1.2, gain: 0.3, attack: 0.15 });
      this.tone(t, { type: 'sawtooth', freq: 180, freqEnd: 720, dur: 0.4, gain: 0.07, attack: 0.1, lowpass: 1600 });
      for (let i = 0; i < 6; i++) this.click(t + 0.1 + Math.random() * 0.3, rand(1500, 4000), 0.06); // crackle
    });
  }

  fireImpact() {
    if (this.sample('fire-impact')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.6, filter: 'lowpass', freq: 2400, freqEnd: 180, gain: 0.6 });
      this.tone(t, { type: 'sine', freq: 95, freqEnd: 38, dur: 0.4, gain: 0.55 });
      for (let i = 0; i < 10; i++) this.click(t + 0.05 + Math.random() * 0.6, rand(1200, 4500), rand(0.04, 0.1));
    });
  }

  /** Sound of a blow landing; depends on what got hit. */
  hit(targetCode, { crit = false, fire = false } = {}) {
    if (!fire && this.sample(`hit-${HIT[targetCode] ?? 'flesh'}`)) {
      if (crit) this.sample('crit');
      const bank = CRY_OF[targetCode]; // about every other blow, it cries out too
      const cry = bank && Math.random() < 0.5 && this.take(`${bank}:hurt`, cryNames(bank, 'hurt'));
      if (cry) this.playClip(cry, { gain: CRY_HURT, rate: rand(0.96, 1.04), out: this.voiceLevel });
      return;
    }
    targetCode = SOUND_ALIAS[targetCode] ?? targetCode;
    if (targetCode === 'P') targetCode = 'F';
    if (fire) this.fireImpact();
    this.play((t) => {
      if (!fire) {
        if (targetCode === 'F') {
          // steel on plate: inharmonic ringing partials
          for (const [f, g] of [[520, 0.09], [1310, 0.06], [2150, 0.05], [3460, 0.035]]) {
            this.tone(t, { type: 'sine', freq: f * rand(0.97, 1.03), dur: 0.5, gain: g, attack: 0.002 });
          }
          this.noise(t, { dur: 0.04, filter: 'highpass', freq: 3000, gain: 0.3 });
        } else if (targetCode === 'C') {
          this.noise(t, { dur: 0.18, filter: 'highpass', freq: 4000, gain: 0.25 }); // chain mail rattle
        } else if (targetCode === 'r') {
          this.squeakNow(t, 0.7);
        } else if (targetCode === 's') {
          // hollow bone impact: resonant woody-bone clacks
          for (let i = 0; i < 6; i++) {
            this.noise(t + Math.random() * 0.14, { dur: 0.028, filter: 'bandpass', freq: rand(1200, 2900), q: 6.5, gain: 0.22, attack: 0.002 });
          }
        } else if (targetCode === 'u') {
          this.hissNow(t, 0.45);
        } else if (targetCode === 'w') {
          for (const [f, g] of [[360, 0.07], [920, 0.05], [1680, 0.03]]) {
            this.tone(t, { type: 'sine', freq: f * rand(0.97, 1.03), dur: 0.35, gain: g, attack: 0.002 }); // dull, rusted mail
          }
          this.groanNow(t + 0.04, 0.45);
        } else if (targetCode === 'm') {
          this.noise(t, { dur: 0.14, filter: 'bandpass', freq: 620, freqEnd: 1450, q: 3.2, gain: 0.22 }); // wet ooze / splintering lid
          this.click(t + 0.02, 580, 0.24);
        } else if (targetCode === 'o') {
          // heavy leather + muscular impact thud (no raw buzz over recorded orc hurt clips)
          this.noise(t, { dur: 0.11, filter: 'lowpass', freq: 480, gain: 0.34 });
          this.tone(t, { type: 'triangle', freq: 115, freqEnd: 68, dur: 0.16, gain: 0.22, lowpass: 340 });
        }
        // body thud underneath everything
        this.tone(t, { type: 'sine', freq: 150, freqEnd: 55, dur: 0.2, gain: 0.5 });
        this.noise(t, { dur: 0.12, filter: 'lowpass', freq: 900, gain: 0.35 });
      }
      if (crit) {
        this.tone(t, { type: 'sine', freq: 70, freqEnd: 35, dur: 0.5, gain: 0.5 });
        this.tone(t + 0.05, { type: 'triangle', freq: 1320, dur: 0.6, gain: 0.05 });
        this.tone(t + 0.05, { type: 'triangle', freq: 1980, dur: 0.6, gain: 0.035 });
      }
    });
  }

  miss() {
    if (this.sample('miss')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.16, filter: 'bandpass', freq: 2200, freqEnd: 900, q: 2, gain: 0.12, attack: 0.03 });
      this.click(t + 0.12, 1200, 0.08); // glances off the floor
    });
  }

  /** A heartbeat under a crit or a kill: two low thumps. */
  thump(strength = 1) {
    this.play((t) => {
      for (const [at, g] of [[0, 0.5], [0.17, 0.32]]) {
        this.tone(t + at, { type: 'sine', freq: 62, freqEnd: 38, dur: 0.16, gain: g * strength, attack: 0.006, lowpass: 240 });
      }
    });
  }

  /** Visceral physical death foley (vocals handled cleanly by voices.js so no synth sirens clash with clips). */
  death(code) {
    if (this.sample(`fall-${FALL[HIT[code] ?? 'flesh']}`)) return;
    code = SOUND_ALIAS[code] ?? code;
    if (code === 'P') code = 'F';
    this.play((t) => {
      if (code === 'g' || code === 'b') {
        // light gear scatter + small tumble
        this.noise(t + 0.08, { dur: 0.14, filter: 'bandpass', freq: 1400, freqEnd: 520, q: 1.5, gain: 0.18 });
      } else if (code === 'r') {
        this.squeakNow(t, 1.25);
      } else if (code === 'o') {
        // heavy armored brute collapse + weapon clatter
        this.noise(t + 0.12, { dur: 0.22, filter: 'lowpass', freq: 420, gain: 0.35 });
        this.noise(t + 0.32, { dur: 0.12, filter: 'highpass', freq: 2600, gain: 0.14 });
      } else if (code === 'n') {
        // dark soul escaping in a breathy swirl
        this.noise(t, { dur: 1.25, filter: 'bandpass', freq: 780, freqEnd: 140, q: 1.8, gain: 0.26, attack: 0.18 });
        this.tone(t + 0.05, { type: 'sine', freq: 220, freqEnd: 68, dur: 1.1, gain: 0.14, lowpass: 600 });
      } else if (code === 's') {
        // tumbling pile of dry bones
        for (let i = 0; i < 16; i++) {
          this.noise(t + 0.08 + Math.random() * 0.58, { dur: 0.03, filter: 'bandpass', freq: rand(1100, 3200), q: 6.5, gain: rand(0.1, 0.24), attack: 0.002 });
        }
      } else if (code === 'u') {
        this.hissNow(t, 1.25);
        this.noise(t + 0.2, { dur: 0.45, filter: 'bandpass', freq: 340, freqEnd: 140, q: 2.5, gain: 0.2 });
      } else if (code === 'w') {
        this.groanNow(t, 1.35);
        this.noise(t + 0.25, { dur: 1.2, filter: 'bandpass', freq: 520, freqEnd: 110, q: 1.4, gain: 0.24, attack: 0.25 }); // crumbles to ash
      } else if (code === 'm') {
        for (let i = 0; i < 8; i++) this.click(t + Math.random() * 0.38, rand(420, 1250), rand(0.16, 0.32)); // splintering timber lid
        this.noise(t + 0.1, { dur: 0.55, filter: 'bandpass', freq: 680, freqEnd: 180, q: 3, gain: 0.28 }); // wet collapse
      } else if (code === 'F' || code === 'C') {
        // steel plate/mail clatter on fall
        this.noise(t + 0.22, { dur: 0.18, filter: 'highpass', freq: 2800, gain: 0.16 });
      }
      // realistic body hits the stone floor
      this.tone(t + 0.48, { type: 'sine', freq: 98, freqEnd: 38, dur: 0.28, gain: 0.48, lowpass: 240 });
      this.noise(t + 0.48, { dur: 0.18, filter: 'lowpass', freq: 520, gain: 0.32 });
    });
  }

  /** A monster's organic cry as it attacks (fallback for creatures without recorded clips). */
  voice(code) {
    code = SOUND_ALIAS[code] ?? code;
    if (code === 'P') code = 'F';
    this.play((t) => {
      if (code === 'r') this.squeakNow(t, 1);
      else if (code === 'u') this.hissNow(t, 1);
      else if (code === 'w') this.groanNow(t, 1);
      else if (code === 'o') {
        this.noise(t, { dur: 0.24, filter: 'bandpass', freq: 340, freqEnd: 220, q: 2.2, gain: 0.28, attack: 0.03 });
        this.tone(t, { type: 'triangle', freq: 112, freqEnd: 82, dur: 0.24, gain: 0.16, lowpass: 420 });
      } else if (code === 'm') {
        // wooden hinge creak + wet squelch + heavy jaw slam
        this.noise(t, { dur: 0.22, filter: 'bandpass', freq: 380, freqEnd: 820, q: 4.5, gain: 0.22, attack: 0.03 });
        for (const d of [0.24, 0.30]) {
          this.click(t + d, rand(520, 860), 0.34);
          this.noise(t + d, { dur: 0.09, filter: 'bandpass', freq: 740, freqEnd: 280, q: 2.2, gain: 0.3 });
        }
      }
    });
  }

  /** Ghoul/feral hiss: dual vocal-tract breath bands + low guttural snarl undertone. */
  hissNow(t, len = 1) {
    this.noise(t, { dur: 0.44 * len, filter: 'bandpass', freq: 3800, freqEnd: 2100, q: 2.4, gain: 0.22, attack: 0.03 });
    this.noise(t + 0.02, { dur: 0.38 * len, filter: 'bandpass', freq: 1450, freqEnd: 880, q: 3.2, gain: 0.16, attack: 0.04 });
    this.tone(t + 0.02, { type: 'triangle', freq: 132, freqEnd: 84, dur: 0.34 * len, gain: 0.11, attack: 0.05, lowpass: 460 });
  }

  /** Wight/undead tomb groan: formant-filtered chest resonance + hollow breath. */
  groanNow(t, len = 1) {
    this.tone(t, { type: 'triangle', freq: 94, freqEnd: 62, dur: 0.62 * len, gain: 0.18, attack: 0.09, lowpass: 380 });
    this.tone(t, { type: 'sawtooth', freq: 101, freqEnd: 66, dur: 0.62 * len, gain: 0.075, attack: 0.1, lowpass: 480 });
    this.noise(t, { dur: 0.56 * len, filter: 'bandpass', freq: 420, freqEnd: 260, q: 2.6, gain: 0.16, attack: 0.1 });
    this.noise(t + 0.05, { dur: 0.48 * len, filter: 'bandpass', freq: 980, freqEnd: 680, q: 3.4, gain: 0.08, attack: 0.12 });
  }

  /** Rat / vermin chitter (organic rapid chirps + scurrying breath — no raw 8-bit square beeps). */
  squeak() {
    this.play((t) => this.squeakNow(t, 1));
  }

  squeakNow(t, len = 1) {
    for (let i = 0; i < 3; i++) {
      const at = t + i * 0.068 * len;
      const start = rand(2100, 2900);
      this.tone(at, { type: 'sine', freq: start, freqEnd: start * rand(0.62, 0.78), dur: 0.055 * len, gain: 0.09, attack: 0.005, lowpass: 3800 });
      this.noise(at, { dur: 0.045 * len, filter: 'bandpass', freq: start * 1.1, q: 4.5, gain: 0.09, attack: 0.004 });
    }
  }

  /** Orc war cry (Aggressive). */
  roar() {
    if (this.sample('roar')) return;
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 110, freqEnd: 150, dur: 0.7, gain: 0.2, attack: 0.08, lowpass: 900 });
      this.tone(t, { type: 'sawtooth', freq: 165, freqEnd: 210, dur: 0.7, gain: 0.1, attack: 0.08, lowpass: 900 });
      this.noise(t, { dur: 0.7, filter: 'bandpass', freq: 500, q: 1.5, gain: 0.3, attack: 0.08 });
    });
  }

  // --- spells & abilities -----------------------------------------------------
  /** Chill Touch: a hollow, ghostly moan. */
  necro() {
    if (this.sample('necro')) return;
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 220, freqEnd: 140, dur: 0.6, gain: 0.12, attack: 0.1 });
      this.tone(t, { type: 'sine', freq: 233, freqEnd: 147, dur: 0.6, gain: 0.1, attack: 0.1 }); // beating, eerie
      this.noise(t, { dur: 0.5, filter: 'bandpass', freq: 900, freqEnd: 300, q: 4, gain: 0.12, attack: 0.15 });
    });
  }

  /** Sacred Flame: a bright bell and a whoosh from above. */
  radiant() {
    if (this.sample('radiant')) return;
    this.play((t) => {
      [1047, 1319, 1568].forEach((f, i) => this.tone(t + i * 0.03, { type: 'sine', freq: f, dur: 0.9, gain: 0.06 }));
      this.noise(t, { dur: 0.5, filter: 'bandpass', freq: 3000, freqEnd: 500, q: 1, gain: 0.3, attack: 0.05 });
      this.tone(t + 0.15, { type: 'sine', freq: 120, freqEnd: 50, dur: 0.4, gain: 0.35 });
    });
  }

  /** Turn Undead: a choir-like chord swelling up. */
  turnUndead() {
    if (this.sample('turn-undead')) return;
    this.play((t) => {
      for (const f of [262, 330, 392, 523, 659]) {
        this.tone(t, { type: 'triangle', freq: f, dur: 1.4, gain: 0.05, attack: 0.3, lowpass: 2500 });
        this.tone(t, { type: 'triangle', freq: f * 1.004, dur: 1.4, gain: 0.04, attack: 0.3, lowpass: 2500 });
      }
      this.noise(t + 0.2, { dur: 0.9, filter: 'bandpass', freq: 2000, freqEnd: 6000, q: 2, gain: 0.08, attack: 0.3 });
    });
  }

  /** Animate Dead: a low rumble and bones knitting together. */
  raise() {
    if (this.sample('raise')) return;
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 55, freqEnd: 82, dur: 1.4, gain: 0.2, attack: 0.3, lowpass: 400 });
      this.noise(t, { dur: 1.2, filter: 'lowpass', freq: 200, freqEnd: 900, gain: 0.35, attack: 0.3 });
      for (let i = 0; i < 18; i++) this.click(t + 0.5 + Math.random() * 0.9, rand(1500, 3800), rand(0.06, 0.16));
    });
  }

  /** Potion: cork pop and a few gulps. */
  potion() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 500, freqEnd: 1400, dur: 0.06, gain: 0.25 }); // pop
      for (let i = 0; i < 3; i++) this.tone(t + 0.25 + i * 0.22, { type: 'sine', freq: 180, freqEnd: 110, dur: 0.12, gain: 0.3 });
    });
    this.heal();
  }

  // --- the dungeon ------------------------------------------------------------
  /** A heavy wooden door creaking open. */
  door() {
    this.play((t) => {
      this.click(t, 900, 0.25); // latch
      this.tone(t + 0.08, { type: 'sawtooth', freq: 190, freqEnd: 330, dur: 0.6, gain: 0.05, attack: 0.1, lowpass: 1400 });
      this.tone(t + 0.3, { type: 'sawtooth', freq: 300, freqEnd: 240, dur: 0.4, gain: 0.04, attack: 0.05, lowpass: 1600 });
      this.tone(t + 0.75, { type: 'sine', freq: 90, freqEnd: 45, dur: 0.3, gain: 0.3 }); // thud against the wall
    });
  }

  /** A lever thrown, the chain rattling, and the portcullis crashing down (or grinding up). */
  portcullis(down) {
    this.play((t) => {
      this.click(t, 600, 0.3); // the lever
      for (let i = 0; i < 6; i++) this.noise(t + 0.1 + i * 0.06, { dur: 0.04, filter: 'bandpass', freq: 2200 + i * 150, gain: 0.18 }); // chain
      if (down) {
        this.tone(t + 0.5, { type: 'sine', freq: 70, freqEnd: 35, dur: 0.45, gain: 0.45 }); // the bars hit the floor
        for (const [f, g] of [[620, 0.06], [1310, 0.04], [2090, 0.03]]) this.tone(t + 0.5, { type: 'triangle', freq: f, dur: 0.8, gain: g });
      } else {
        this.tone(t + 0.15, { type: 'sawtooth', freq: 110, freqEnd: 150, dur: 0.7, gain: 0.04, attack: 0.1, lowpass: 900 }); // grinding up
      }
    });
  }

  /** Spikes shooting out of the floor. */
  trap() {
    this.play((t) => {
      this.click(t, 1500, 0.3); // click of the plate
      this.noise(t + 0.08, { dur: 0.12, filter: 'highpass', freq: 2500, gain: 0.4 });
      for (const [f, g] of [[880, 0.06], [1870, 0.04], [2900, 0.03]]) {
        this.tone(t + 0.08, { type: 'sine', freq: f, dur: 0.35, gain: g });
      }
    });
  }

  /** A hidden trap is spotted. */
  discover() {
    this.play((t) => {
      this.tone(t, { type: 'triangle', freq: 784, dur: 0.18, gain: 0.07 });
      this.tone(t + 0.12, { type: 'triangle', freq: 1175, dur: 0.3, gain: 0.07 });
    });
  }

  /** A new monster for the bestiary: a soft, low bell and its answer, under the fight's noise. */
  bestiary() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 659, dur: 0.6, gain: 0.045, attack: 0.01 });
      this.tone(t, { type: 'sine', freq: 1318, dur: 0.35, gain: 0.015, attack: 0.01 });
      this.tone(t + 0.16, { type: 'sine', freq: 988, dur: 0.8, gain: 0.04, attack: 0.01 });
    }, 0.25);
  }

  /** An elite comes into view: a low horn-like swell under a bright gold ring. */
  elite() {
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 147, dur: 0.7, gain: 0.05, attack: 0.06, lowpass: 900 });
      this.tone(t + 0.18, { type: 'sawtooth', freq: 220, dur: 0.8, gain: 0.045, attack: 0.06, lowpass: 1100 });
      this.tone(t + 0.18, { type: 'triangle', freq: 1320, dur: 0.6, gain: 0.03 });
    }, 0.1);
  }

  /** Chest lid creaks open, coins and glass clink. */
  chest() {
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 140, freqEnd: 260, dur: 0.4, gain: 0.05, attack: 0.05, lowpass: 1200 });
      for (let i = 0; i < 8; i++) {
        this.tone(t + 0.35 + i * rand(0.03, 0.07), { type: 'sine', freq: rand(2800, 4600), dur: 0.12, gain: 0.05 });
      }
    });
  }

  /** Feet on a flight of stone steps, echoing down a stairwell (`down`) or up into the hall. */
  stairway(down = true) {
    this.play((t) => {
      for (let i = 0; i < 3; i++) {
        this.noise(t + i * 0.16, { dur: 0.07, filter: 'lowpass', freq: 520 - i * 90, gain: 0.22 - i * 0.04 });
      }
      this.tone(t, { type: 'sine', freq: down ? 220 : 150, freqEnd: down ? 110 : 260, dur: 0.6, gain: 0.04, attack: 0.08, lowpass: 900 });
    });
  }

  /** The way down opens up. */
  stairs() {
    this.play((t) => {
      [392, 523, 659].forEach((f, i) => this.tone(t + i * 0.18, { type: 'sine', freq: f, dur: 0.9, gain: 0.07, attack: 0.05 }));
    });
  }

  /** One Magic Missile dart: a bright descending zap. */
  missile(i = 0) {
    if (this.sample('missile', { rate: 1 + i * 0.08 })) return; // each dart a little higher
    this.play((t) => {
      this.tone(t, { type: 'square', freq: 1400 + i * 180, freqEnd: 500, dur: 0.18, gain: 0.05, lowpass: 3500 });
      this.tone(t, { type: 'sine', freq: 2100 + i * 240, freqEnd: 900, dur: 0.22, gain: 0.06 });
    });
  }

  missileHit() {
    if (this.sample('missile-hit')) return;
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 600, freqEnd: 140, dur: 0.18, gain: 0.25 });
      this.noise(t, { dur: 0.08, filter: 'highpass', freq: 2500, gain: 0.15 });
    });
  }

  /** Burning Hands: a roaring gout of flame. */
  fireCone() {
    if (this.sample('fire-cone')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.9, filter: 'lowpass', freq: 600, freqEnd: 3200, gain: 0.55, attack: 0.08 });
      this.noise(t + 0.05, { dur: 0.8, filter: 'bandpass', freq: 1200, freqEnd: 400, q: 0.8, gain: 0.3, attack: 0.1 });
      this.tone(t, { type: 'sine', freq: 80, freqEnd: 45, dur: 0.8, gain: 0.35, attack: 0.05 });
      for (let i = 0; i < 14; i++) this.click(t + 0.1 + Math.random() * 0.8, rand(1200, 4500), rand(0.04, 0.1));
    });
  }

  /** A brazier going over: an iron clang, then the coals' roar and sparks. */
  brazier() {
    this.play((t) => {
      this.tone(t, { type: 'triangle', freq: 340, freqEnd: 300, dur: 0.5, gain: 0.25, attack: 0.002 });
      this.tone(t, { type: 'square', freq: 523, freqEnd: 500, dur: 0.18, gain: 0.06, attack: 0.002 });
    });
    this.fireCone();
  }

  /** Lightning Bolt: a crackling crack and a rolling rumble. */
  thunder() {
    if (this.sample('thunder')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.12, filter: 'highpass', freq: 2500, gain: 0.7, attack: 0.002 });
      for (let i = 0; i < 18; i++) this.click(t + Math.random() * 0.35, rand(2000, 7000), rand(0.06, 0.16));
      this.noise(t + 0.05, { dur: 1.3, filter: 'lowpass', freq: 900, freqEnd: 90, gain: 0.6, attack: 0.02 });
      this.tone(t + 0.04, { type: 'sine', freq: 60, freqEnd: 32, dur: 1.1, gain: 0.5 });
    });
  }

  /** Ice Storm's frost spreading: a dry crackle over a glassy shimmer. */
  freeze() {
    if (this.sample('freeze')) return;
    this.play((t) => {
      for (let i = 0; i < 24; i++) this.click(t + 0.15 + (i / 24) * 0.9 + Math.random() * 0.05, rand(3500, 8000), rand(0.03, 0.08));
      this.noise(t + 0.1, { dur: 1.1, filter: 'highpass', freq: 5000, freqEnd: 8000, gain: 0.08, attack: 0.3 });
      this.tone(t + 0.2, { type: 'sine', freq: 2093, dur: 0.9, gain: 0.025, attack: 0.2 });
      this.tone(t + 0.3, { type: 'sine', freq: 3136, dur: 0.8, gain: 0.015, attack: 0.2 });
    });
  }

  /** The frost thawing: a few soft drips. */
  thaw() {
    this.play((t) => {
      [0, 0.22, 0.5, 0.71].forEach((d, i) => {
        const f = [1400, 1150, 1650, 1250][i];
        this.tone(t + d, { type: 'sine', freq: f, freqEnd: f * 1.6, dur: 0.09, gain: 0.07, attack: 0.003 });
      });
      this.noise(t, { dur: 0.9, filter: 'lowpass', freq: 700, gain: 0.05, attack: 0.2 });
    });
  }

  /** Rules 9: the alarm gong, a deep bronze crash that hangs in the air. */
  gong() {
    this.play((t) => {
      this.noise(t, { dur: 0.25, filter: 'bandpass', freq: 600, gain: 0.35, attack: 0.002 });
      for (const [f, g] of [[98, 0.3], [147, 0.18], [233, 0.12], [311, 0.08], [415, 0.05]]) {
        this.tone(t, { type: 'sine', freq: f, freqEnd: f * 0.97, dur: 2.6, gain: g, attack: 0.01 });
      }
      this.noise(t + 0.05, { dur: 2.2, filter: 'bandpass', freq: 900, freqEnd: 400, q: 4, gain: 0.06, attack: 0.05 });
    });
  }

  /** Grave mode: a soul leaving, a soft rising shimmer with a low bell under it. */
  soul() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 523, freqEnd: 1046, dur: 1.6, gain: 0.05, attack: 0.3 });
      this.tone(t + 0.15, { type: 'sine', freq: 784, freqEnd: 1568, dur: 1.4, gain: 0.03, attack: 0.3 });
      this.tone(t, { type: 'triangle', freq: 131, dur: 1.8, gain: 0.08, attack: 0.01 });
    });
  }

  /** Spiritual Weapon: a ringing chime as the spectral mace strikes. */
  chime() {
    if (this.sample('chime')) return;
    this.play((t) => {
      this.tone(t, { type: 'triangle', freq: 1175, dur: 0.7, gain: 0.08, attack: 0.005 });
      this.tone(t + 0.02, { type: 'sine', freq: 1760, dur: 0.6, gain: 0.05 });
      this.tone(t, { type: 'sine', freq: 220, freqEnd: 140, dur: 0.18, gain: 0.25 });
    });
  }

  /** A bard's spell: a quick run of plucked strings, up for a gift, down for a jibe. */
  lute(up = true) {
    if (this.sample(up ? 'lute-up' : 'lute-down')) return;
    this.play((t) => {
      const notes = up ? [392, 494, 587, 784] : [622, 523, 415, 311];
      notes.forEach((f, i) => {
        this.tone(t + i * 0.07, { type: 'triangle', freq: f, dur: 0.5, gain: 0.07, attack: 0.003 });
        this.tone(t + i * 0.07, { type: 'sine', freq: f * 2, dur: 0.25, gain: 0.02, attack: 0.003 });
      });
    });
  }

  /** Shatter: a ringing crack. */
  shatter() {
    if (this.sample('shatter')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.5, filter: 'highpass', freq: 2500, gain: 0.3, attack: 0.002 });
      for (const f of [1320, 1980, 2640]) this.tone(t, { type: 'sine', freq: f, freqEnd: f * 0.97, dur: 1.1, gain: 0.05, attack: 0.002 });
      this.tone(t, { type: 'sine', freq: 90, freqEnd: 50, dur: 0.4, gain: 0.3 });
    });
  }

  /** Fireball: a hiss as the bead flies. */
  fireballLaunch() {
    if (this.sample('fire-launch')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.6, filter: 'bandpass', freq: 900, freqEnd: 2600, q: 1.5, gain: 0.25, attack: 0.05 });
      this.tone(t, { type: 'sawtooth', freq: 220, freqEnd: 520, dur: 0.5, gain: 0.05, lowpass: 1400 });
    });
  }

  /** Fireball: the blast. */
  explosion() {
    if (this.sample('explosion')) return;
    this.play((t) => {
      this.noise(t, { dur: 1.4, filter: 'lowpass', freq: 3200, freqEnd: 120, gain: 0.8, attack: 0.005 });
      this.tone(t, { type: 'sine', freq: 70, freqEnd: 28, dur: 1.1, gain: 0.7 });
      this.tone(t, { type: 'triangle', freq: 140, freqEnd: 40, dur: 0.6, gain: 0.3 });
      for (let i = 0; i < 22; i++) this.click(t + 0.1 + Math.random() * 1.1, rand(900, 4500), rand(0.04, 0.12));
    });
  }

  /** Over a chasm's edge: a rush of air falling away, pebbles after it, and far below, a thud. */
  fall() {
    this.play((t) => {
      this.noise(t, { dur: 1.3, filter: 'bandpass', freq: 1400, freqEnd: 180, q: 0.8, gain: 0.3, attack: 0.08 });
      for (let i = 0; i < 10; i++) this.click(t + 0.05 + Math.random() * 0.7, rand(1200, 3200), rand(0.03, 0.08));
      this.tone(t + 1.45, { type: 'sine', freq: 70, freqEnd: 32, dur: 0.5, gain: 0.18 });
      this.noise(t + 1.45, { dur: 0.35, filter: 'lowpass', freq: 320, gain: 0.12 });
    });
  }

  /** Catching a chasm's edge: boots scrabbling on stone and grit spilling over. */
  scrabble() {
    this.play((t) => {
      this.noise(t, { dur: 0.35, filter: 'bandpass', freq: 2200, freqEnd: 900, q: 1.2, gain: 0.22, attack: 0.01 });
      this.noise(t + 0.18, { dur: 0.25, filter: 'bandpass', freq: 1600, freqEnd: 700, q: 1.2, gain: 0.16, attack: 0.01 });
      for (let i = 0; i < 8; i++) this.click(t + 0.2 + Math.random() * 0.6, rand(1500, 3800), rand(0.03, 0.07));
    });
  }

  /** Level up fanfare. */
  levelUp() {
    this.play((t) => {
      [523, 659, 784, 1047].forEach((f, i) => {
        this.tone(t + i * 0.11, { type: 'triangle', freq: f, dur: 0.5, gain: 0.12, attack: 0.01 });
      });
      this.tone(t + 0.44, { type: 'sine', freq: 1568, dur: 0.8, gain: 0.06, attack: 0.02 });
    });
  }

  /** Misty Step: a shimmering vanish/appear. */
  teleport() {
    if (this.sample('teleport')) return;
    this.play((t) => {
      for (let i = 0; i < 5; i++) {
        this.tone(t + i * 0.05, { type: 'sine', freq: 880 * 2 ** (i / 4), dur: 0.5, gain: 0.05, attack: 0.03 });
      }
      this.noise(t, { dur: 0.5, filter: 'bandpass', freq: 4000, freqEnd: 900, q: 2, gain: 0.12, attack: 0.1 });
    });
  }

  /** Shield: a glassy ward snapping into place. */
  shield() {
    if (this.sample('shield')) return;
    this.play((t) => {
      this.tone(t, { type: 'triangle', freq: 1760, dur: 0.6, gain: 0.08 });
      this.tone(t, { type: 'sine', freq: 2640, dur: 0.5, gain: 0.05 });
      this.tone(t, { type: 'sine', freq: 300, freqEnd: 600, dur: 0.15, gain: 0.2 });
      this.noise(t, { dur: 0.05, filter: 'highpass', freq: 5000, gain: 0.2 });
    });
  }

  heal() {
    if (this.sample('heal')) return;
    this.play((t) => {
      [523, 659, 784].forEach((f, i) => this.tone(t + i * 0.08, { type: 'sine', freq: f, dur: 0.6, gain: 0.08, attack: 0.04 }));
      this.noise(t, { dur: 0.6, filter: 'bandpass', freq: 3000, q: 3, gain: 0.05, attack: 0.2 });
    });
  }

  /** Short sting when someone provokes an opportunity attack. */
  alert() {
    this.play((t) => {
      this.tone(t, { type: 'square', freq: 740, dur: 0.08, gain: 0.05, lowpass: 2500 });
      this.tone(t + 0.09, { type: 'square', freq: 990, dur: 0.12, gain: 0.05, lowpass: 2500 });
    });
  }

  /** Dash / Dodge / Disengage: a quick rustle and a breath. */
  maneuver() {
    this.play((t) => {
      this.noise(t, { dur: 0.25, filter: 'bandpass', freq: 600, freqEnd: 1800, q: 1.2, gain: 0.2, attack: 0.05 });
      this.tone(t, { type: 'sine', freq: 440, freqEnd: 660, dur: 0.15, gain: 0.04 });
    });
  }

  // --- game flow ------------------------------------------------------------
  dice() {
    this.play((t) => {
      let at = t;
      for (let i = 0; i < 7; i++) {
        at += rand(0.04, 0.11) * (1 + i * 0.15);
        this.click(at, rand(2500, 4200), 0.2 * (1 - i / 9));
      }
    });
  }

  turn() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 660, dur: 0.5, gain: 0.07 });
      this.tone(t + 0.09, { type: 'sine', freq: 990, dur: 0.6, gain: 0.06 });
    });
  }

  ui() {
    this.play((t) => this.click(t, 1800, 0.08));
  }

  /** The crypt waking: a low stone toll, the answer to the first tap. */
  wake() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 98, dur: 1.6, gain: 0.22, attack: 0.01 });
      this.tone(t, { type: 'sine', freq: 196.5, dur: 1.1, gain: 0.08, attack: 0.01 });
      this.noise(t, { dur: 0.12, filter: 'lowpass', freq: 500, gain: 0.18 });
    });
  }

  /** The title skull's moves, when it's clicked: gape, chatter, twitch, laugh, lunge, gutter. */
  skull(move) {
    this.play((t) => {
      if (move === 'gape') {
        // the jaw creaks open, then snaps shut
        this.tone(t, { type: 'sawtooth', freq: 58, freqEnd: 92, dur: 1.1, gain: 0.06, attack: 0.25, lowpass: 480 });
        this.noise(t, { dur: 1.1, filter: 'bandpass', freq: 320, freqEnd: 520, q: 9, gain: 0.12, attack: 0.3 });
        this.click(t + 1.95, 700, 0.3);
        this.noise(t + 1.95, { dur: 0.08, filter: 'lowpass', freq: 900, gain: 0.25 });
      } else if (move === 'chatter') {
        for (let i = 0; i < 13; i++) this.click(t + i * 0.075 + rand(0, 0.015), rand(1700, 2600), 0.2 * (1 - i / 16));
      } else if (move === 'twitch') {
        // a neck bone cracks
        this.click(t, 1300, 0.28);
        this.click(t + 0.05, 900, 0.2);
        this.noise(t, { dur: 0.06, filter: 'lowpass', freq: 700, gain: 0.2 });
      } else if (move === 'laugh') {
        // a dry, breathy cackle that falls away, with the teeth clacking under it
        for (let i = 0; i < 6; i++) {
          const at = t + i * 0.24;
          this.noise(at, { dur: 0.14, filter: 'bandpass', freq: 760 - i * 50, q: 3, gain: 0.2 - i * 0.02, attack: 0.02 });
          this.tone(at, { type: 'sawtooth', freq: 150 - i * 8, freqEnd: 120 - i * 8, dur: 0.14, gain: 0.05, attack: 0.02, lowpass: 900 });
          this.click(at + 0.1, rand(1800, 2400), 0.1);
        }
      } else if (move === 'lunge') {
        this.hissNow(t, 1.5);
        this.tone(t, { type: 'sine', freq: 95, freqEnd: 50, dur: 0.4, gain: 0.25 });
      } else if (move === 'gutter') {
        // the flame gasps low and sputters back
        this.noise(t, { dur: 0.45, filter: 'lowpass', freq: 900, freqEnd: 140, gain: 0.3, attack: 0.02 });
        for (let i = 0; i < 6; i++) this.click(t + 0.4 + Math.random() * 0.5, rand(300, 900), rand(0.06, 0.14));
      }
    });
  }

  victory() {
    this.play((t) => {
      [523, 659, 784, 1047].forEach((f, i) => {
        this.tone(t + i * 0.14, { type: 'triangle', freq: f, dur: i === 3 ? 1.1 : 0.3, gain: 0.14 });
      });
      this.tone(t + 0.42, { type: 'triangle', freq: 784, dur: 1.1, gain: 0.08 });
    });
  }

  defeat() {
    this.play((t) => {
      [440, 349, 294, 220].forEach((f, i) => {
        this.tone(t + i * 0.32, { type: 'sine', freq: f, dur: i === 3 ? 1.6 : 0.5, gain: 0.15 });
      });
    });
  }

  // --- elemental combos, powder kegs & cursed pacts (rules 16) --------------
  /** Crackling high-voltage electric arc across water. */
  electrify() {
    if (this.sample('electrify')) return;
    this.play((t) => {
      for (let i = 0; i < 7; i++) {
        this.click(t + i * 0.045, rand(2200, 5200), rand(0.14, 0.24));
        this.tone(t + i * 0.05, { type: 'sawtooth', freq: rand(680, 1450), freqEnd: rand(220, 420), dur: 0.07, gain: 0.08, lowpass: 3400 });
      }
      this.noise(t, { dur: 0.35, filter: 'highpass', freq: 2400, gain: 0.22 });
    });
  }

  /** Rising whoosh-boom when a grease or oil slick erupts in flames. */
  ignite() {
    if (this.sample('ignite')) return;
    this.play((t) => {
      this.noise(t, { dur: 0.55, filter: 'bandpass', freq: 320, freqEnd: 1600, q: 1.1, gain: 0.45, attack: 0.05 });
      this.tone(t, { type: 'sine', freq: 110, freqEnd: 42, dur: 0.42, gain: 0.5 });
      for (let i = 0; i < 8; i++) this.click(t + 0.06 + i * 0.055, rand(1400, 4200), rand(0.05, 0.11));
    });
  }

  /** Heavy sub-bass Powder Keg detonation with crackling debris tail. */
  kegBoom() {
    if (this.sample('keg-boom')) return;
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 92, freqEnd: 26, dur: 0.65, gain: 0.72 });
      this.noise(t, { dur: 0.75, filter: 'lowpass', freq: 1800, freqEnd: 140, gain: 0.68 });
      for (let i = 0; i < 12; i++) this.click(t + 0.08 + Math.random() * 0.55, rand(900, 3800), rand(0.05, 0.12));
    });
  }

  /** Ominous low brass/bell fifth chord when sealing a Cursed Pact. */
  pactSeal() {
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 110, freqEnd: 108, dur: 0.65, gain: 0.14, attack: 0.04, lowpass: 620 });
      this.tone(t + 0.06, { type: 'triangle', freq: 164.8, freqEnd: 162, dur: 0.6, gain: 0.12, attack: 0.04 });
      this.tone(t + 0.12, { type: 'sine', freq: 73.4, dur: 0.7, gain: 0.25, attack: 0.05 });
    });
  }

  /** Heavy sub drop + steel cleave ring on Overkill Cleave. */
  overkill() {
    this.play((t) => {
      this.tone(t, { type: 'sine', freq: 130, freqEnd: 38, dur: 0.42, gain: 0.3 });
      this.tone(t + 0.02, { type: 'triangle', freq: 660, freqEnd: 880, dur: 0.24, gain: 0.14 });
      this.noise(t, { dur: 0.2, filter: 'bandpass', freq: 1100, q: 1.4, gain: 0.16 });
    });
  }

  /** Crisp dual-note rising chime on Coordinated Assist Strike. */
  assist() {
    this.play((t) => {
      this.tone(t, { type: 'triangle', freq: 523.25, dur: 0.14, gain: 0.14 });
      this.tone(t + 0.07, { type: 'triangle', freq: 783.99, dur: 0.22, gain: 0.16 });
      this.noise(t, { dur: 0.05, filter: 'highpass', freq: 3200, gain: 0.08 });
    });
  }

  /** Resonant shield crunch when breaking a Shield Wall or Ritual Tether. */
  formationBreak() {
    this.play((t) => {
      this.noise(t, { dur: 0.28, filter: 'bandpass', freq: 780, q: 1.1, gain: 0.22 });
      this.tone(t, { type: 'sawtooth', freq: 440, freqEnd: 220, dur: 0.32, gain: 0.12, lowpass: 1400 });
    });
  }

  /** Low brass tritone horn when a Crypt Nemesis ambushes the party. */
  nemesisAmbush() {
    this.play((t) => {
      this.tone(t, { type: 'sawtooth', freq: 110, freqEnd: 106, dur: 0.85, gain: 0.14, attack: 0.06, lowpass: 540 });
      this.tone(t + 0.04, { type: 'sawtooth', freq: 155.6, freqEnd: 150, dur: 0.8, gain: 0.1, attack: 0.06, lowpass: 540 });
      this.tone(t, { type: 'sine', freq: 73.4, dur: 0.9, gain: 0.24, attack: 0.05 });
    });
  }

  /** Elemental blade coating chime (`frost` | `venom` | `spark`). */
  coatBlade(kind) {
    this.play((t) => {
      if (kind === 'frost') {
        this.tone(t, { type: 'sine', freq: 1200, freqEnd: 1800, dur: 0.22, gain: 0.1 });
        this.tone(t + 0.05, { type: 'triangle', freq: 1620, freqEnd: 2100, dur: 0.18, gain: 0.07 });
      } else if (kind === 'venom') {
        this.noise(t, { dur: 0.25, filter: 'bandpass', freq: 440, q: 3.5, gain: 0.14 });
        this.tone(t, { type: 'triangle', freq: 320, freqEnd: 580, dur: 0.2, gain: 0.08 });
      } else {
        this.noise(t, { dur: 0.09, filter: 'highpass', freq: 4500, gain: 0.14 });
        this.tone(t, { type: 'sawtooth', freq: 980, freqEnd: 1480, dur: 0.16, gain: 0.07, lowpass: 2400 });
      }
    });
  }

  // --- ambience: low drone, distant wind and the odd water drip -------------
  startAmbient() {
    if (this.ambientOn || !this.ctx) return;
    this.ambientOn = true;
    const c = this.ctx;
    const amb = c.createGain();
    amb.gain.value = 0.0001;
    amb.gain.exponentialRampToValueAtTime(1, c.currentTime + 1.2);
    amb.connect(this.ambLevel);

    for (const f of [55, 55.6, 82.4]) {
      const o = c.createOscillator();
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = 0.025;
      o.connect(g).connect(amb);
      o.start();
    }
    const wind = c.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 260;
    const wg = c.createGain();
    wg.gain.value = 0.05;
    wind.connect(wf).connect(wg).connect(amb);
    wind.start();

    const drip = () => {
      if (this.ready && !this.muted) {
        const t = c.currentTime;
        this.tone(t, { type: 'sine', freq: rand(1100, 1500), freqEnd: rand(1700, 2300), dur: 0.08, gain: 0.04 });
      }
      setTimeout(drip, rand(3500, 9000));
    };
    setTimeout(drip, 2500);
  }
}

export const sfx = new Sfx();
