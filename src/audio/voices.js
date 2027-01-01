// Character voices. Heroes speak generated battle lines (turn, cast, crit; scripts/hero-voices.mjs)
// and every speech bubble has its spoken line (say; scripts/battle-lines.mjs, linePack.js),
// the camp's scenes their narrator (narrate; ui/narrator.js),
// plus recorded CC0 human combat efforts/pain/deaths through a warm vocal presence mastering bus.
// Monsters combine recorded CC0 creature clips (orc, goblin, wolf, dragon, undead) with
// organic formant-modulated vocal tract synthesis (specter, banshee, spider, skeleton, mimic).
// Everything routes through sfx's spatial stereo panner and biome-reactive room acoustics.

import { sfx } from './sfx.js';
import { packOf, readPack } from './linePack.js';
import { CRY_OF, cryNames, thrifty } from './samples.js';

export { thrifty };

const SPOKEN_KEY = 'crypt-skirmish:spoken-callouts';
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Formant frequencies (Hz) of each vowel for an average adult vocal tract. */
const VOWELS = {
  a: [780, 1180, 2700],
  e: [520, 1800, 2500],
  i: [300, 2250, 2950],
  o: [470, 840, 2600],
  u: [330, 720, 2400],
};

const VOICE_LEVEL = 2.4;
const voiceBuses = new WeakMap();
const heroBuses = new WeakMap();

/** Formant-synth bus for non-speech monsters (specters, spiders, skeletons, mimics). */
function voiceBus(pan) {
  let b = voiceBuses.get(sfx.ctx);
  if (!b) {
    b = sfx.ctx.createGain();
    b.gain.value = VOICE_LEVEL;
    b.connect(sfx.voiceLevel);
    voiceBuses.set(sfx.ctx, b);
  }
  return sfx.routePanned(b, pan);
}

/**
 * Warm studio vocal chain for human hero voices: high-pass (clears mud), chest shelf (+2.5dB @ 190Hz),
 * clarity presence (+3dB @ 2.8kHz), and gentle dynamics compressor so human voices sit naturally in the mix.
 */
function heroVoiceBus() {
  let b = heroBuses.get(sfx.ctx);
  if (!b) {
    const c = sfx.ctx;
    const input = c.createGain();
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 95;
    const warm = c.createBiquadFilter();
    warm.type = 'lowshelf';
    warm.frequency.value = 190;
    warm.gain.value = 2.5;
    const pres = c.createBiquadFilter();
    pres.type = 'peaking';
    pres.frequency.value = 2800;
    pres.Q.value = 1.1;
    pres.gain.value = 3.0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.14;
    const makeup = c.createGain();
    makeup.gain.value = 1.65; // restore & lift warm human speech above combat music/swords
    input.connect(hp).connect(warm).connect(pres).connect(comp).connect(makeup).connect(sfx.voiceLevel);
    b = input;
    heroBuses.set(c, b);
  }
  return sfx.routePanned(b);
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

  const src = c.createGain();
  const oscs = [];
  for (const [detune, level] of [[0, 1], [p.rasp ? 16 : 6, 0.45]]) {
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
  if (p.rasp) {
    const lfo = c.createOscillator();
    lfo.frequency.value = rand(28, 44);
    const depth = c.createGain();
    depth.gain.value = 0.52 * p.rasp;
    const wob = c.createGain();
    wob.gain.value = 1 - 0.52 * p.rasp;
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
      bp.Q.value = hz / (70 + 40 * i);
      const fg = c.createGain();
      fg.gain.value = [1, 0.55, 0.22][i] * (i === 0 ? 1 : 1.6);
      node.connect(bp).connect(fg).connect(g);
    });
  }
}

// --- organic monster vocalizations (non-speech creatures) -----------------------

/** A specter's ethereal stereo moan: layered ghostly choir vowels with breathy wind. */
function moan(t, len = 1, pitch = 1) {
  const p = { f0: 0, size: 1, rasp: 0.12, breath: 0.65, speed: 1 };
  const dur = 1.15 * len;
  vowel(t, p, {
    v: 'u', v2: 'o', dur, f0: 235 * pitch, gain: 1.5, out: voiceBus(sfx._pan - 0.18),
    glide: (freq, at, d) => {
      freq.setValueAtTime(235 * pitch, at);
      freq.linearRampToValueAtTime(325 * pitch, at + d * 0.45);
      freq.linearRampToValueAtTime(200 * pitch, at + d);
    },
  });
  vowel(t + 0.09, p, { v: 'o', v2: 'u', dur: dur * 0.92, f0: 232 * pitch * 1.498, f1: 196 * pitch * 1.498, gain: 0.62, out: voiceBus(sfx._pan + 0.18) });
  sfx.noise(t, { dur: dur * 0.9, filter: 'bandpass', freq: 1100, freqEnd: 650, q: 2.2, gain: 0.08, attack: 0.15, out: voiceBus() });
}

/** Ysolde's banshee wail: soaring choral shriek with eerie octave shimmer. */
function wail(t, len = 1, falling = false) {
  const p = { f0: 0, size: 1.18, rasp: 0.18, breath: 0.35, speed: 1 };
  const dur = 1.3 * len;
  const top = rand(800, 880);
  const glide = (freq, at, d) => {
    freq.setValueAtTime(falling ? top : top * 0.58, at);
    if (falling) {
      freq.exponentialRampToValueAtTime(top * 1.12, at + d * 0.15);
      freq.exponentialRampToValueAtTime(top * 0.28, at + d);
    } else {
      freq.exponentialRampToValueAtTime(top, at + d * 0.35);
      freq.setValueAtTime(top, at + d * 0.55);
      freq.exponentialRampToValueAtTime(top * 0.68, at + d);
    }
  };
  vowel(t, p, { v: 'a', v2: 'i', dur, f0: top, gain: 0.55, glide, out: voiceBus(sfx._pan - 0.2) });
  vowel(t, p, { v: 'o', v2: 'u', dur, f0: top / 2, gain: 0.34, glide, out: voiceBus(sfx._pan + 0.2) });
  sfx.noise(t, { dur, filter: 'bandpass', freq: 3200, freqEnd: 2100, q: 3.5, gain: 0.06, attack: dur * 0.25, out: voiceBus() });
}

/** Giant spider / basilisk: rapid organic mandible clicks + wet venomous hiss. */
function chitter(t, len = 1) {
  const count = Math.round(8 * len);
  for (let i = 0; i < count; i++) {
    const at = t + 0.028 * i + rand(0, 0.014);
    sfx.noise(at, { dur: 0.022, filter: 'bandpass', freq: rand(2400, 4200), q: 5.5, gain: rand(0.14, 0.24), attack: 0.002, out: voiceBus() });
  }
  sfx.noise(t + 0.02, { dur: 0.36 * len, filter: 'bandpass', freq: 4400, freqEnd: 2400, q: 2.2, gain: 0.15, attack: 0.03, out: voiceBus() });
}

/** Skeleton / Risen Dead: resonant hollow bone jaw-clack + dry dusty ribcage rasp. */
function rattle(t, len = 1) {
  const boneHz = [880, 1420, 1980];
  for (let i = 0; i < 4; i++) {
    const at = t + i * 0.048 + rand(0, 0.012);
    sfx.noise(at, { dur: 0.03, filter: 'bandpass', freq: boneHz[i % boneHz.length] * rand(0.92, 1.08), q: 7, gain: 0.32, attack: 0.002, out: voiceBus() });
  }
  sfx.noise(t + 0.06, { dur: 0.42 * len, filter: 'bandpass', freq: 520, freqEnd: 340, q: 2.8, gain: 0.24, attack: 0.06, out: voiceBus() });
  sfx.noise(t + 0.06, { dur: 0.38 * len, filter: 'bandpass', freq: 1180, freqEnd: 820, q: 3.5, gain: 0.12, attack: 0.06, out: voiceBus() });
}

/** Mimic / Ooze: creaking timber throat + wet resonant squelch + heavy jaw snap. */
function squelch(t, len = 1) {
  vowel(t, { f0: 0, size: 0.72, rasp: 0.65, breath: 0.4 }, { v: 'u', v2: 'a', dur: 0.38 * len, f0: 92, f1: 68, gain: 1.15 });
  sfx.noise(t + 0.06, { dur: 0.32 * len, filter: 'bandpass', freq: 420, freqEnd: 1350, q: 4.2, gain: 0.22, attack: 0.03, out: voiceBus() });
  sfx.noise(t + 0.24 * len, { dur: 0.05, filter: 'bandpass', freq: 720, q: 5, gain: 0.34, attack: 0.002, out: voiceBus() });
}

/** Ghoul / Ghast feral guttural rasp (blended when clip unavailable or on cast). */
function ghoulRasp(t, len = 1) {
  vowel(t, { f0: 0, size: 0.85, rasp: 0.85, breath: 0.7 }, { v: 'a', v2: 'e', dur: 0.48 * len, f0: 145, f1: 98, gain: 1.05 });
  sfx.noise(t + 0.03, { dur: 0.42 * len, filter: 'bandpass', freq: 3200, freqEnd: 1800, q: 2.4, gain: 0.16, attack: 0.03, out: voiceBus() });
}

// --- recorded clips (human speech + CC0 efforts + CC0 creature banks) -----------

const CLIP_URL = `${import.meta.env.BASE_URL}sounds/voices/`;
const PACK_URL = `${import.meta.env.BASE_URL}sounds/lines/`;
const KIND_FILE = { attack: 'atk', hurt: 'hurt', die: 'die', turn: 'turn', cast: 'cast', crit: 'crit' };

/** Each bank's clips by kind: a count of `<bank>-<kind><n>.mp3`, or explicit clip names. */
const BANKS = {
  // Real human combat efforts, pain & death (CC0)
  m: { attack: 4, hurt: 4, die: 4 },
  f: { attack: 3, hurt: 3, die: 2 },
  // Spoken hero callouts, generated by scripts/hero-voices.mjs (its VOICES has the words)
  hf: { turn: 2, cast: 2, crit: 2 }, // Brannoc
  hw: { turn: 2, cast: 2, crit: 2 }, // Ilsa
  hr: { turn: 2, cast: 2, crit: 2 }, // Wren
  hc: { turn: 2, cast: 2, crit: 2 }, // Maela
  hp: { turn: 1, cast: 1, crit: 1 }, // Paladin
  hb: { turn: 1, cast: 1, crit: 1 }, // Bard
  hz: { turn: 1, cast: 1, crit: 1 }, // Barbarian
  ha: { turn: 1, cast: 1, crit: 1 }, // Ranger
  hm: { turn: 1, cast: 1, crit: 1 }, // Monk
  hk: { turn: 1, cast: 1, crit: 1 }, // Warlock
  hs: { turn: 1, cast: 1, crit: 1 }, // Sorcerer
  hd: { turn: 1, cast: 1, crit: 1 }, // Druid
  // Real CC0 creature vocals
  orc:  { attack: 3, hurt: 3, die: 2 },
  gob:  { attack: 4, hurt: 2, die: 1 },
  wolf: { attack: 3, hurt: ['gob-hurt2', 'orc-hurt1'], die: 1 },
  drag: { attack: 3, hurt: 2, die: ['drag-atk1', 'drag-atk2'] },
  und:  { attack: 4, hurt: 2, die: ['und-atk2'] },
};

const clipsOf = (bank, kind) => {
  const c = BANKS[bank]?.[kind];
  if (!c) return [];
  if (Array.isArray(c)) return c;
  return Array.from({ length: c }, (_, i) => `${bank}-${KIND_FILE[kind]}${i + 1}`);
};

export const ALL_CLIPS = [...new Set(
  Object.keys(BANKS).flatMap((b) => Object.keys(KIND_FILE).flatMap((k) => clipsOf(b, k))),
)];

/**
 * Heroes by class: [effortBank, naturalEffortRate, spokenCalloutBank].
 * Effort rates stay within 0.95–1.05 so human vocals stay warm and never sound chipmunky.
 */
export const HERO_VOICE = {
  F: ['m', 0.97, 'hf'],
  Z: ['m', 0.94, 'hz'],
  P: ['m', 1.01, 'hp'],
  A: ['m', 1.03, 'ha'],
  M: ['m', 1.04, 'hm'],
  K: ['m', 0.98, 'hk'],
  W: ['f', 1.02, 'hw'],
  S: ['f', 1.00, 'hs'],
  R: ['f', 0.97, 'hr'],
  C: ['f', 0.98, 'hc'],
  B: ['f', 1.04, 'hb'],
  D: ['f', 0.96, 'hd'],
};

/** Monsters with a recorded creature voice: [bank, rate, loudness, optional allowed kinds]. */
const MONSTER_VOICE = {
  g: ['gob',  1.12, 0.85],
  b: ['gob',  0.94, 0.95],
  Y: ['gob',  1.28, 0.8],
  o: ['orc',  0.98, 1.05],
  H: ['orc',  0.91, 1.05],
  v: ['orc',  0.76, 1.2],
  O: ['wolf', 0.92, 1.05],
  G: ['drag', 1.22, 0.92],
  V: ['drag', 0.82, 1.28],
  w: ['und',  0.90, 0.95],
  x: ['und',  0.80, 0.95],
  l: ['und',  0.72, 1.0],
  d: ['und',  1.04, 0.88],
  u: ['und',  1.12, 0.88], // ghouls & zombies now also use organic rasps!
  y: ['und',  0.96, 0.85],
  h: ['und',  0.86, 0.95],
  n: ['m',    0.88, 0.92, ['hurt', 'die']],
};
/** The made cries' (samples.js, by CRY_OF): [rate, loudness]; the rest are as made. */
const CRY_PITCH = { t: [0.86, 1], p: [1.14, 0.9], i: [0.85, 1] };

const CLIP_LEVEL = { attack: 0.78, hurt: 0.75, die: 0.85, turn: 1.05, cast: 1.15, crit: 1.2 };
const LINE_LEVEL = { heroes: 1.15, monsters: 1.9, narrator: 1.1 }; // the heroes' bus lifts theirs and the narrator's too
const CRY_LEVEL = 1; // the made cries beside the recorded ones
const CALLOUTS = new Set(['turn', 'cast', 'crit']);
const ACTIONS = new Set(['attack', 'cast', 'hurt', 'die', 'turn', 'crit']);

function loadSpokenCallouts() {
  try {
    return localStorage.getItem(SPOKEN_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Decode a recording: old Safari only takes callbacks. */
const decode = (data) => new Promise((ok, no) => {
  const p = sfx.ctx.decodeAudioData(data, ok, no);
  if (p?.then) p.then(ok, no);
});

/** Which voice a unit uses: its class for heroes, its monster code otherwise. */
function voiceOf(unit) {
  if (unit.name?.startsWith('Risen')) return 's';
  return unit.code;
}

class Voices {
  constructor() {
    this.spokenCallouts = loadSpokenCallouts();
    this.busyUntil = 0;
    this.last = new Map();
    this.clips = new Map();
    this.lastClip = new Map();
    this.warming = null;
    this.packs = new Map(); // a speaker's lines by pack name (linePack.js); null while they load
    this.talk = null; // the words being said: { unit, until, src, gain, done }
  }

  /** Toggle the spoken words on/off: the heroes' callouts (turn, cast, crit) and the bubbles' lines. */
  setSpokenCallouts(on) {
    this.spokenCallouts = Boolean(on);
    try {
      localStorage.setItem(SPOKEN_KEY, this.spokenCallouts ? '1' : '0');
    } catch { /* private mode */ }
  }

  /** Load all recorded clips once audio is unlocked. */
  warm() {
    sfx.learn(); // and the made sounds
    if (this.warming || !sfx.ctx || typeof fetch !== 'function') return this.warming;
    this.warming = Promise.all(ALL_CLIPS.map((name) => fetch(`${CLIP_URL}${name}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then(decode)
      .then((buf) => this.clips.set(name, buf))
      .catch(() => {})));
    return this.warming;
  }

  /** Fetch the lines of everyone in `units` who talks, ready for `say`. */
  learn(units) {
    if (!this.spokenCallouts || sfx.muted || thrifty() || typeof fetch !== 'function') return;
    for (const id of new Set(units.map(packOf))) {
      if (!id || this.packs.has(id)) continue;
      this.packs.set(id, null);
      fetch(`${PACK_URL}${id}.bin`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((data) => this.packs.set(id, readPack(new Uint8Array(data))))
        .catch(() => this.packs.delete(id)); // tried again when it's next wanted
    }
  }

  /** Is someone saying words now (a bubble's line or a hero's callout)? */
  get talking() {
    return !!this.talk && sfx.ctx.currentTime < this.talk.until;
  }

  /** Fade out the words being said. */
  cutOff() {
    const { src, gain, done } = this.talk ?? {};
    this.talk = null;
    done?.();
    if (!src) return;
    const now = sfx.ctx.currentTime;
    gain.gain.setTargetAtTime(0, now, 0.03);
    src.stop(now + 0.15);
  }

  /**
   * `unit` says its speech bubble's `line`, as speech.js has it written. It takes over from any
   * words still being said, and the speaker's grunts wait for it. Returns false if there's no clip to play
   * (not loaded yet, muted or switched off): the bubble shows all the same.
   */
  say(unit, line) {
    if (!line || !sfx.ready || sfx.muted || !this.spokenCallouts) return false;
    const clip = this.packs.get(packOf(unit))?.get(line);
    if (!clip) {
      this.learn([unit]);
      return false;
    }
    this.utter(clip, { unit }, LINE_LEVEL[unit.team] ?? 1,
      () => sfx.at(unit, () => (unit.team === 'heroes' ? heroVoiceBus() : sfx.routePanned(sfx.voiceLevel))));
    this.busyUntil = Math.max(this.busyUntil, this.talk.until);
    return true;
  }

  /**
   * The narrator reads `clip` ({ seconds, data }) in camp. `done` is called once, when it ends or
   * is cut off. Returns false if nothing can be heard now.
   */
  narrate(clip, done) {
    if (!sfx.ready || sfx.muted) return false;
    this.utter(clip, { unit: null, done }, LINE_LEVEL.narrator, heroVoiceBus);
    return true;
  }

  /** Start `clip` as the words being said, over any before it, at `level` into `bus()`. */
  utter(clip, talk, level, bus) {
    this.cutOff();
    const me = { ...talk, until: sfx.ctx.currentTime + clip.seconds + 0.1 };
    this.talk = me;
    const end = () => {
      if (this.talk !== me) return; // cut off, which has said so
      this.talk = null;
      me.done?.();
    };
    decode(clip.data.slice().buffer).then((buffer) => {
      if (this.talk !== me) return; // cut off already
      if (!sfx.ready) return end();
      const c = sfx.ctx;
      me.src = c.createBufferSource();
      me.src.buffer = buffer;
      me.gain = c.createGain();
      me.gain.gain.value = level;
      me.src.connect(me.gain).connect(bus());
      me.src.onended = end;
      me.src.start();
      return undefined;
    }).catch(end);
  }

  /** Play a clip from `bank` for `kind` at `rate`; returns length in seconds, or null if not loaded. */
  clip(bank, kind, t, rate, loud = 1, { human = false } = {}) {
    const names = clipsOf(bank, kind).filter((n) => this.clips.has(n));
    if (!names.length) return null;
    const key = `${bank}:${kind}`;
    const fresh = names.length > 1 ? names.filter((n) => n !== this.lastClip.get(key)) : names;
    const name = pick(fresh);
    this.lastClip.set(key, name);
    const c = sfx.ctx;
    const src = c.createBufferSource();
    src.buffer = this.clips.get(name);
    // Keep spoken human speech pitch ultra-natural (±2%), efforts/creatures ±4%.
    const jitter = human && CALLOUTS.has(kind) ? rand(0.985, 1.015) : rand(0.96, 1.04);
    const r = rate * jitter;
    src.playbackRate.value = r;
    const g = c.createGain();
    g.gain.value = (CLIP_LEVEL[kind] ?? 0.56) * loud;
    const dest = human ? heroVoiceBus() : sfx.routePanned(sfx.voiceLevel);
    src.connect(g).connect(dest);
    src.start(t);
    if (human && CALLOUTS.has(kind)) this.talk = { unit: null, until: t + src.buffer.duration / r, src, gain: g };
    return src.buffer.duration / r;
  }

  /** A made monster cry (samples.js) from `bank`; returns length in seconds, or null if it's not in. */
  cry(bank, kind, t, rate, loud) {
    // Ysolde wails as she casts too
    const made = sfx.take(`${bank}:${kind}`, cryNames(bank, kind === 'cast' && bank === 'banshee' ? 'attack' : kind));
    if (!made) return null;
    const r = rate * rand(0.95, 1.05);
    sfx.playClip(made, { gain: (CLIP_LEVEL[kind] ?? 0.56) * loud * CRY_LEVEL, rate: r, out: sfx.voiceLevel, at: t });
    return (made.buffer.duration - made.from) / r;
  }

  /**
   * A unit speaks: kind is 'attack', 'cast', 'crit', 'hurt', 'die' or 'turn'.
   * Returns true if a voice played.
   */
  bark(unit, kind) {
    if (!sfx.ctx || sfx.muted || !ACTIONS.has(kind) || !unit) return false;
    if (!sfx.ready) {
      sfx.ctx.resume?.().then(() => {
        if (CALLOUTS.has(kind)) this.bark(unit, kind);
      }, () => {});
      return false;
    }
    const now = sfx.ctx.currentTime;
    if (this.talking && this.talk.unit) { // a bubble's line is being said
      if (this.talk.unit === unit) {
        if (kind !== 'die') return true;
        this.cutOff();
      } else if (unit.team === 'heroes' && CALLOUTS.has(kind)) return false;
    }
    const minor = kind === 'hurt' || kind === 'turn';
    if (minor && now < this.busyUntil) return false;
    const cooldown = kind === 'turn' ? 2.5 : 0.9;
    if (kind !== 'die' && kind !== 'crit' && now - (this.last.get(unit.id) ?? -9) < cooldown) return false;
    // If clips are still loading on the very first turn of a session, queue the callout once warm completes.
    if (unit.team === 'heroes' && this.clips.size === 0 && CALLOUTS.has(kind)) {
      this.warm()?.then(() => {
        if (this.clips.size > 0 && !sfx.muted && sfx.ready) {
          sfx.at(unit, () => this.speak(voiceOf(unit), true, kind, sfx.ctx.currentTime + 0.02));
        }
      });
      return false;
    }
    const len = sfx.at(unit, () => this.speak(voiceOf(unit), unit.team === 'heroes', kind, now + 0.02));
    if (len == null) return false;
    this.last.set(unit.id, now);
    this.busyUntil = Math.max(this.busyUntil, now + Math.min(len, 1.15));
    return true;
  }

  /** Audition any hero or monster voice directly from the Spatial Audio Studio (awaits resume & warm). */
  async audition(code, { hero = true, kind = 'cast' } = {}) {
    sfx.unlock();
    if (!sfx.ctx) return { ok: false, reason: 'Web Audio unavailable' };
    if (sfx.muted) return { ok: false, reason: 'Sound is muted — click Sound above to unmute' };
    if (sfx.levels?.voices <= 0) return { ok: false, reason: 'Voices slider is at 0%' };
    try {
      if (sfx.ctx.state !== 'running') await sfx.ctx.resume();
    } catch { /* ignore */ }
    if (!sfx.ready) return { ok: false, reason: 'Click once more to wake browser audio' };
    await this.warm();
    const now = sfx.ctx.currentTime;
    const len = this.speak(code, hero, kind, now + 0.02);
    return len != null ? { ok: true, duration: len } : { ok: false, reason: 'Voice clip unavailable' };
  }

  /** Schedule the sound; returns its length in seconds, or null if this unit has nothing to say. */
  speak(code, hero, kind, t) {
    this.warm();
    if (hero) {
      const [effortBank, effortRate, speechBank] = HERO_VOICE[code] ?? HERO_VOICE.F;
      if (CALLOUTS.has(kind)) {
        if (!this.spokenCallouts) return null;
        return this.clip(speechBank, kind, t, 1.0, 1.0, { human: true });
      }
      // On melee/weapon attacks, weave in spoken human battle cries ~35% of the time alongside grunts!
      if (kind === 'attack' && this.spokenCallouts && !this.talking && Math.random() < 0.35) {
        const spoken = this.clip(speechBank, 'cast', t, 1.0, 0.92, { human: true });
        if (spoken != null) return spoken;
      }
      if (!KIND_FILE[kind]) return null;
      return this.clip(effortBank, kind, t, effortRate, 1.0, { human: true });
    }
    const mv = MONSTER_VOICE[code];
    if (mv) {
      const [bank, rate, loud, kinds] = mv;
      if (!KIND_FILE[kind] || (kinds && !kinds.includes(kind))) return null;
      const played = this.clip(bank, kind, t, rate, loud, { human: bank === 'm' });
      if (played != null) return played;
      if (code === 'u' || code === 'y' || code === 'h') { ghoulRasp(t, kind === 'die' ? 1.4 : 0.9); return 0.5; }
      return null;
    }
    if (CRY_OF[code]) { // made cries, or the synth below until they're in
      const len = this.cry(CRY_OF[code], kind, t, ...(CRY_PITCH[code] ?? [1, 1]));
      if (len != null) return len;
    }
    switch (code) {
      case 'e': // specters
        if (kind === 'turn' || kind === 'cast') return null;
        moan(t, kind === 'die' ? 1.6 : kind === 'hurt' ? 0.65 : 1, kind === 'hurt' ? 1.2 : kind === 'die' ? 0.8 : 1);
        return 1.15;
      case 'q': // Ysolde
        if (kind === 'turn') return null;
        wail(t, kind === 'die' ? 1.8 : kind === 'hurt' ? 0.55 : kind === 'cast' ? 1.15 : 0.9, kind === 'die');
        return 1.2;
      case 'k': // giant spiders
      case 'c': // swarms
      case 'z': // basilisk
        if (kind === 'turn' || kind === 'cast') return null;
        chitter(t, kind === 'die' ? 1.5 : kind === 'hurt' ? 0.7 : 1);
        return 0.42;
      case 's': // skeletons & risen dead
        if (kind === 'turn' || kind === 'cast') return null;
        rattle(t, kind === 'die' ? 1.4 : 0.9);
        return 0.48;
      case 'm': // mimic
      case 'j': // ochre jelly
      case 'i': // gelatinous cube
        if (kind === 'turn' || kind === 'cast') return null;
        squelch(t, kind === 'die' ? 1.4 : 0.9);
        return 0.45;
      default:
        return null;
    }
  }
}

export const voices = new Voices();
