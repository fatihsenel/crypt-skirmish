// Character voices. Heroes and the monsters that shout, growl or bark play recorded CC0
// clips (public/sounds/voices/, loaded once audio is on: `warm`), each speaker at its own
// playback rate so the same voice sounds different on a dwarf and a bard. The rest keep the
// synthesized sounds below (a specter's moan, a spider's chitter, a skeleton's rattle).
//
// The ghosts' voices are a buzz sent through three resonant filters tuned to a vowel's
// formants, plus breath made of filtered noise.
//
// Everything goes through sfx's reverb bus, so the sound toggle mutes voices too.

import { sfx } from './sfx.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Formant frequencies (Hz) of each vowel for an average adult voice. */
const VOWELS = {
  a: [780, 1180, 2700],
  e: [520, 1800, 2500],
  i: [300, 2250, 2950],
  o: [470, 840, 2600],
  u: [330, 720, 2400],
};

/**
 * Every bark goes through one gain stage so voices can sit at the level of the hit
 * sounds (formant filters are narrow, so the raw voice is quiet). One per audio
 * context, made on first use.
 */
const VOICE_LEVEL = 2.4;
const voiceBuses = new WeakMap();
function voiceBus() {
  let b = voiceBuses.get(sfx.ctx);
  if (!b) {
    b = sfx.ctx.createGain();
    b.gain.value = VOICE_LEVEL;
    b.connect(sfx.voiceLevel); // the voices level, then the reverb
    voiceBuses.set(sfx.ctx, b);
  }
  return b;
}

/** One voiced vowel through three formant filters. */
function vowel(t, p, { v, v2 = v, dur, f0, f1 = f0, gain = 1, glide = null, attack = 0.025, out = voiceBus() }) {
  const c = sfx.ctx;
  const g = c.createGain();
  const peak = 0.11 * gain;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(attack, dur * 0.4));
  g.gain.setValueAtTime(peak, t + Math.max(dur * 0.6, Math.min(attack, dur * 0.4)));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);

  // The source: a buzz at the pitch, a second one a hair off (a fuller, rougher voice), breath.
  const src = c.createGain();
  const oscs = [];
  for (const [detune, level] of [[0, 1], [p.rasp ? 14 : 5, 0.45]]) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.detune.value = detune;
    o.frequency.setValueAtTime(f0, t);
    if (glide) glide(o.frequency, t, dur);
    else o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const lg = c.createGain();
    lg.gain.value = level;
    o.connect(lg).connect(src);
    oscs.push(o);
  }
  // Rasp: a fast wobble on the loudness, like a growl or vocal fry.
  if (p.rasp) {
    const lfo = c.createOscillator();
    lfo.frequency.value = rand(28, 42);
    const depth = c.createGain();
    depth.gain.value = 0.5 * p.rasp;
    const wob = c.createGain();
    wob.gain.value = 1 - 0.5 * p.rasp;
    lfo.connect(depth).connect(wob.gain);
    src.connect(wob);
    oscs.push(lfo);
    routeFormants(wob);
  } else {
    routeFormants(src);
  }
  if (p.breath) {
    const b = c.createBufferSource();
    b.buffer = sfx.noiseBuf;
    b.loop = true;
    const bg = c.createGain();
    bg.gain.value = p.breath * 0.6;
    b.connect(bg);
    routeFormants(bg);
    b.start(t, Math.random());
    b.stop(t + dur + 0.05);
  }
  for (const o of oscs) {
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function routeFormants(node) {
    const from = VOWELS[v];
    const to = VOWELS[v2];
    from.forEach((f, i) => {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      const hz = f * p.size;
      bp.frequency.setValueAtTime(hz, t);
      if (v2 !== v) bp.frequency.linearRampToValueAtTime(to[i] * p.size, t + dur * 0.8);
      bp.Q.value = hz / (70 + 40 * i); // narrower bands sound more like a voice
      const fg = c.createGain();
      fg.gain.value = [1, 0.55, 0.22][i] * (i === 0 ? 1 : 1.6); // upper formants are quieter but carry the vowel
      node.connect(bp).connect(fg).connect(g);
    });
  }
}

// --- monsters with voices that aren't speech ------------------------------------

/** A specter's moan: a hollow, wavering "oooOOOooo". */
function moan(t, len = 1, pitch = 1) {
  const p = { f0: 0, size: 1, rasp: 0, breath: 0.6, speed: 1 };
  const dur = 1.1 * len;
  vowel(t, p, {
    v: 'u', v2: 'o', dur, f0: 240 * pitch, gain: 1.6,
    glide: (freq, at, d) => {
      freq.setValueAtTime(240 * pitch, at);
      freq.linearRampToValueAtTime(330 * pitch, at + d * 0.45);
      freq.linearRampToValueAtTime(210 * pitch, at + d);
    },
  });
  // a second voice a little apart: a choir of one
  vowel(t + 0.08, p, { v: 'o', v2: 'u', dur: dur * 0.95, f0: 238 * pitch * 1.5, f1: 200 * pitch * 1.5, gain: 0.6 });
}

/** Ysolde's wail: a high, sliding keen with a tremble, and a ghostly octave under it. */
function wail(t, len = 1, falling = false) {
  const p = { f0: 0, size: 1.2, rasp: 0, breath: 0.25, speed: 1 };
  const dur = 1.3 * len;
  const top = rand(820, 900);
  const glide = (freq, at, d) => {
    freq.setValueAtTime(falling ? top : top * 0.6, at);
    if (falling) {
      freq.exponentialRampToValueAtTime(top * 1.1, at + d * 0.15);
      freq.exponentialRampToValueAtTime(top * 0.3, at + d);
    } else {
      freq.exponentialRampToValueAtTime(top, at + d * 0.35);
      freq.setValueAtTime(top, at + d * 0.55);
      freq.exponentialRampToValueAtTime(top * 0.7, at + d);
    }
  };
  vowel(t, p, { v: 'a', v2: 'i', dur, f0: top, gain: 0.55, glide });
  vowel(t, p, { v: 'o', v2: 'u', dur, f0: top / 2, gain: 0.3, glide: (freq, at, d) => glide(freq, at, d) });
  // the tremble: a quick shimmer of breath on top
  sfx.noise(t, { dur, filter: 'bandpass', freq: 3200, q: 4, gain: 0.05, attack: dur * 0.3, out: voiceBus() });
}

/** A giant spider: a dry hiss and a burst of mandible clicks. */
function chitter(t, len = 1) {
  sfx.noise(t, { dur: 0.35 * len, filter: 'bandpass', freq: 5200, freqEnd: 3800, q: 2, gain: 0.16, attack: 0.02, out: voiceBus() });
  for (let i = 0; i < 7 * len; i++) sfx.click(t + 0.03 * i + rand(0, 0.015), rand(2200, 3400), 0.12);
}

/** A skeleton: a clack of the jaw and a hollow, voiceless breath through the ribs. */
function rattle(t, len = 1) {
  for (let i = 0; i < 3; i++) sfx.click(t + i * 0.05, rand(900, 1500), 0.35);
  sfx.noise(t + 0.05, { dur: 0.4 * len, filter: 'bandpass', freq: 480, freqEnd: 360, q: 3, gain: 0.3, attack: 0.08, out: voiceBus() });
  sfx.noise(t + 0.05, { dur: 0.4 * len, filter: 'bandpass', freq: 900, freqEnd: 700, q: 4, gain: 0.15, attack: 0.08, out: voiceBus() });
}

// --- recorded clips --------------------------------------------------------------

const CLIP_URL = `${import.meta.env.BASE_URL}sounds/voices/`;
const KIND_FILE = { attack: 'atk', hurt: 'hurt', die: 'die' };
/** Each bank's clips by kind: a count of `<bank>-<kind><n>.mp3`, or other files to borrow. */
const BANKS = {
  m: { attack: 4, hurt: 4, die: 4 },     // a man: efforts, pain, dying
  f: { attack: 3, hurt: 3, die: 2 },     // a woman
  orc: { attack: 3, hurt: 3, die: 2 },   // grunts and growls
  gob: { attack: 4, hurt: 2, die: 1 },   // yaps and squeals
  wolf: { attack: 3, hurt: ['gob-hurt2', 'orc-hurt1'], die: 1 },
  drag: { attack: 3, hurt: 2, die: ['drag-atk1', 'drag-atk2'] },
  und: { attack: 4, hurt: 2, die: ['und-atk2'] }, // dry, voiceless rasps
};
const clipsOf = (bank, kind) => {
  const c = BANKS[bank]?.[kind];
  if (Array.isArray(c)) return c;
  return Array.from({ length: c ?? 0 }, (_, i) => `${bank}-${KIND_FILE[kind]}${i + 1}`);
};
export const ALL_CLIPS = [...new Set(Object.keys(BANKS).flatMap((b) => Object.keys(KIND_FILE).flatMap((k) => clipsOf(b, k))))];

/** Heroes by class: which voice and how high (a playback rate). */
export const HERO_VOICE = {
  F: ['m', 0.95], P: ['m', 1.04], Z: ['m', 0.88], A: ['m', 1.08], M: ['m', 1.12], K: ['m', 1],
  W: ['f', 1.06], S: ['f', 1], R: ['f', 0.94], C: ['f', 0.97], B: ['f', 1.1], D: ['f', 0.9],
};
/** Monsters with a recorded voice: bank, rate, loudness, and the kinds they use. */
const MONSTER_VOICE = {
  g: ['gob', 1.15, 0.8], b: ['gob', 0.95, 0.9], Y: ['gob', 1.35, 0.75],
  o: ['orc', 1, 1], H: ['orc', 0.92, 1], v: ['orc', 0.74, 1.15],
  O: ['wolf', 0.9, 1],
  G: ['drag', 1.35, 0.85], V: ['drag', 0.8, 1.25],
  w: ['und', 0.9, 0.9], x: ['und', 0.8, 0.9], l: ['und', 0.7, 0.9], d: ['und', 1.05, 0.8],
  n: ['m', 0.85, 0.9, ['hurt', 'die']], // the necromancer: a man's voice, no battle cries
};
const CLIP_LEVEL = { attack: 0.5, hurt: 0.5, die: 0.62 };

// --- who says what --------------------------------------------------------------

const ACTIONS = new Set(['attack', 'cast', 'hurt', 'die', 'turn']);

/** Which voice a unit uses: its class for heroes, its monster code otherwise. */
function voiceOf(unit) {
  if (unit.name?.startsWith('Risen')) return 's';
  return unit.code;
}

class Voices {
  constructor() {
    this.busyUntil = 0;  // the end of the line being spoken, so barks don't pile up
    this.last = new Map(); // unit id -> when it last spoke
    this.clips = new Map(); // file name -> AudioBuffer, once loaded
    this.lastClip = new Map(); // bank and kind -> the clip played last, so it isn't played twice running
    this.warming = null;
  }

  /** Load the recorded clips (once, after audio is unlocked). Until they're here, those voices are quiet. */
  warm() {
    if (this.warming || !sfx.ctx || typeof fetch !== 'function') return this.warming;
    const ctx = sfx.ctx;
    const decode = (data) => new Promise((ok, no) => {
      const p = ctx.decodeAudioData(data, ok, no); // older Safari only takes callbacks
      if (p?.then) p.then(ok, no);
    });
    this.warming = Promise.all(ALL_CLIPS.map((name) => fetch(`${CLIP_URL}${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(decode)
      .then((buf) => this.clips.set(name, buf))
      .catch(() => {}))); // a clip that won't load leaves that bark silent
    return this.warming;
  }

  /** Play a clip from `bank` for `kind` at `rate`; its length in seconds, or null if none is loaded. */
  clip(bank, kind, t, rate, loud = 1) {
    const names = clipsOf(bank, kind).filter((n) => this.clips.has(n));
    if (!names.length) return null;
    const key = `${bank}:${kind}`;
    const fresh = names.length > 1 ? names.filter((n) => n !== this.lastClip.get(key)) : names;
    const name = pick(fresh);
    this.lastClip.set(key, name);
    const c = sfx.ctx;
    const src = c.createBufferSource();
    src.buffer = this.clips.get(name);
    const r = rate * rand(0.95, 1.05);
    src.playbackRate.value = r;
    const g = c.createGain();
    g.gain.value = CLIP_LEVEL[kind] * loud;
    src.connect(g).connect(sfx.voiceLevel);
    src.start(t);
    return src.buffer.duration / r;
  }

  /**
   * A unit speaks: kind is 'attack', 'cast', 'hurt', 'die' or 'turn'. Hurt and turn barks
   * are skipped while someone else is talking; a unit never repeats itself within a second.
   * Returns true if it said something (callers may skip their own monster sound then).
   */
  bark(unit, kind) {
    if (!sfx.ready || sfx.muted || !ACTIONS.has(kind) || !unit) return false;
    const now = sfx.ctx.currentTime;
    const minor = kind === 'hurt' || kind === 'turn';
    if (minor && now < this.busyUntil) return false;
    if (kind !== 'die' && now - (this.last.get(unit.id) ?? -9) < 1) return false;
    const len = this.speak(voiceOf(unit), unit.team === 'heroes', kind, now + 0.02);
    if (len == null) return false;
    this.last.set(unit.id, now);
    this.busyUntil = Math.max(this.busyUntil, now + len);
    return true;
  }

  /** Schedule the sound; returns its length in seconds, or null if this unit has nothing to say. */
  speak(code, hero, kind, t) {
    this.warm();
    if (hero) {
      // Recorded efforts, pain and dying; a spell or a new turn says nothing (the spell has its sound).
      if (!KIND_FILE[kind]) return null;
      const [bank, rate] = HERO_VOICE[code] ?? HERO_VOICE.F;
      return this.clip(bank, kind, t, rate);
    }
    const mv = MONSTER_VOICE[code];
    if (mv) {
      const [bank, rate, loud, kinds] = mv;
      if (!KIND_FILE[kind] || (kinds && !kinds.includes(kind))) return null;
      return this.clip(bank, kind, t, rate, loud);
    }
    switch (code) {
      case 'e': // specters
        if (kind === 'turn' || kind === 'cast') return null;
        moan(t, kind === 'die' ? 1.6 : kind === 'hurt' ? 0.6 : 1, kind === 'hurt' ? 1.25 : kind === 'die' ? 0.8 : 1);
        return 1.1;
      case 'q': // Ysolde
        if (kind === 'turn') return null;
        wail(t, kind === 'die' ? 2 : kind === 'hurt' ? 0.5 : kind === 'cast' ? 1.2 : 0.9, kind === 'die');
        return 1.2;
      case 'k': // giant spiders
        if (kind === 'turn' || kind === 'cast') return null;
        chitter(t, kind === 'die' ? 1.6 : kind === 'hurt' ? 0.7 : 1);
        return 0.4;
      case 's': // skeletons and the risen dead
        if (kind !== 'attack') return null;
        rattle(t);
        return 0.45;
      default:
        return null;
    }
  }
}

export const voices = new Voices();
