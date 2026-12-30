// Procedural adaptive background music, built on Web Audio primitives (sfx.tone / sfx.noise)
// and routed through biome-reactive room acoustics.
//
// Features:
// - 6 Per-Act Musical Themes (Campfire Hearth Lute & Harp, Crypt Catacombs, Sunken Cistern,
//   Bone Ossuary, Sanctum Cathedral Vault, Frozen Deep) with distinct scales, BPMs, & timbres.
// - 5 Dynamic Intensity Layers (explore, combat, tension, boss, surge) that crossfade smoothly.
// - 6 Beat-Synced Cinematic Stingers (victory, defeat, phase2, duo, crit, stagger).

import { sfx } from './sfx.js';

const STORAGE_KEY = 'crypt-skirmish:music';
const THEME_KEY = 'crypt-skirmish:music-theme';
const LOOKAHEAD = 0.25; // schedule this far ahead of the audio clock

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

/** Per-Act & Camp musical themes with distinct keys, chord progressions, BPMs, and lead voices. */
export const MUSIC_THEMES = {
  camp: {
    id: 'camp',
    label: 'Hearthside Lute & Harp',
    bpm: 68,
    drone: [38, 45], // warm open fifth D2 + A2 (no tritone at camp!)
    chords: [
      [50, 53, 57, 60], // Dm7
      [48, 52, 55, 59], // Cmaj7
      [46, 50, 53, 57], // Bbmaj7
      [45, 50, 52, 57], // A7sus4
    ],
    instrument: 'lute',
  },
  crypt: {
    id: 'crypt',
    label: 'Crypt Catacombs',
    bpm: 72,
    drone: [33, 39], // A1 + Eb2 tritone
    chords: [
      [57, 60, 64],     // Am
      [58, 62, 65],     // Bb
      [50, 53, 57],     // Dm
      [52, 56, 59, 65], // E(b9)
    ],
    instrument: 'strings',
  },
  cistern: {
    id: 'cistern',
    label: 'Sunken Cistern',
    bpm: 66,
    drone: [31, 38], // G1 + D2 cavern fifth
    chords: [
      [55, 58, 62, 65], // Gm7
      [53, 57, 60],     // F
      [51, 55, 58],     // Eb
      [50, 54, 57, 60], // D7
    ],
    instrument: 'marimba',
  },
  ossuary: {
    id: 'ossuary',
    label: 'Bone Ossuary',
    bpm: 76,
    drone: [30, 36], // F#1 + C2 tritone
    chords: [
      [54, 57, 61],     // F#m
      [55, 59, 62],     // G
      [47, 50, 54],     // Bm
      [49, 53, 56, 60], // C#7
    ],
    instrument: 'bones',
  },
  vault: {
    id: 'vault',
    label: 'Sanctum Cathedral',
    bpm: 70,
    drone: [38, 45], // D2 + A2 pipe organ pedal
    chords: [
      [50, 53, 57],     // Dm
      [46, 50, 53],     // Bb
      [55, 58, 62],     // Gm
      [57, 61, 64, 67], // A7
    ],
    instrument: 'organ',
  },
  frost: {
    id: 'frost',
    label: 'The Frozen Deep',
    bpm: 68,
    drone: [37, 44], // C#2 + G#2 glacial fifth
    chords: [
      [61, 64, 68],     // C#m
      [57, 61, 64],     // A
      [54, 57, 61],     // F#m
      [56, 60, 63, 66], // G#7
    ],
    instrument: 'chime',
  },
};

export const STINGERS = [
  { id: 'victory', label: '🏆 Victory Fanfare' },
  { id: 'defeat',  label: '💀 Defeat Dirge' },
  { id: 'phase2',  label: '👑 Boss Phase II' },
  { id: 'duo',     label: '💞 Duo Ultimate' },
  { id: 'crit',    label: '✦ Nat 20 Crit' },
  { id: 'stagger', label: '⚡ Stagger Break' },
];

/** Select the matching musical theme id for the current camp, room, or act. */
export function themeForRoom({ campOpen = false, nodeId = '', act = 0, isBoss = false } = {}) {
  if (campOpen) return 'camp';
  if (act === 5 || ['rimegate', 'icefall', 'hoard'].includes(nodeId)) return 'frost';
  if (['cistern', 'halls'].includes(nodeId)) return 'cistern';
  if (['ossuary', 'catacombs', 'barrow'].includes(nodeId)) return 'ossuary';
  if (isBoss || ['vault', 'throne', 'sanctum', 'tomb', 'labyrinth'].includes(nodeId) || act === 2 || act === 4) return 'vault';
  return 'crypt';
}

/** Target gain of each layer, per mood. */
const MIX = {
  off:     { explore: 0,    combat: 0, tension: 0,   boss: 0,    surge: 0 },
  calm:    { explore: 0.65, combat: 0, tension: 0,   boss: 0,    surge: 0 },
  explore: { explore: 1,    combat: 0, tension: 0,   boss: 0,    surge: 0 },
  combat:  { explore: 0.45, combat: 1, tension: 0,   boss: 0,    surge: 0 },
  tension: { explore: 0.25, combat: 1, tension: 1,   boss: 0,    surge: 0 },
  boss:    { explore: 0.3,  combat: 1, tension: 0.4, boss: 1,    surge: 0 },
  surge:   { explore: 0.2,  combat: 1, tension: 0.5, boss: 0.85, surge: 1 },
};

/** Pure mood selector driven by live fight tension, Boss Phase 2, Nemesis & Momentum. */
export function selectCombatMood(game, isBossRoom = false) {
  if (!game || game.over === 'defeat') return 'calm';
  if (game.over) return 'explore';
  const livingMonsters = game.living?.('monsters') ?? [];
  if (!livingMonsters.some((m) => !m.unaware)) return 'explore';
  if (game.momentum >= 100 || livingMonsters.some((m) => m.phased)) return 'surge';
  if (isBossRoom || livingMonsters.some((m) => m.boss)) return 'boss';
  const livingHeroes = (game.units ?? []).filter((u) => u.alive && u.team === 'heroes' && !u.servant);
  if (livingHeroes.some((h) => h.maxHp > 0 && h.hp / h.maxHp <= 0.35) || livingMonsters.some((m) => m.nemesis)) {
    return 'tension';
  }
  return 'combat';
}

function loadEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

function loadThemeOverride() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v && MUSIC_THEMES[v] ? v : 'auto';
  } catch {
    return 'auto';
  }
}

class Music {
  constructor() {
    this.enabled = loadEnabled();
    this.mood = 'calm';
    this.theme = 'camp';
    this.themeOverride = loadThemeOverride();
    this.layers = null;
    this.step = 0;
    this.next = 0;
    this.timer = null;
    this.volume = 0.55;
  }

  /** Active theme object (user override takes precedence over room/act theme). */
  activeTheme() {
    const id = this.themeOverride !== 'auto' && MUSIC_THEMES[this.themeOverride]
      ? this.themeOverride
      : (MUSIC_THEMES[this.theme] ? this.theme : 'crypt');
    return MUSIC_THEMES[id];
  }

  /** Set the automatic room/act theme id ('camp' | 'crypt' | 'cistern' | 'ossuary' | 'vault' | 'frost'). */
  setTheme(themeId) {
    if (!MUSIC_THEMES[themeId] || themeId === this.theme) return;
    this.theme = themeId;
  }

  /** Set a manual theme override ('auto' or any key of MUSIC_THEMES). */
  setThemeOverride(themeId) {
    this.themeOverride = themeId !== 'auto' && MUSIC_THEMES[themeId] ? themeId : 'auto';
    try {
      localStorage.setItem(THEME_KEY, this.themeOverride);
    } catch { /* private mode */ }
  }

  stepSeconds() {
    return 60 / this.activeTheme().bpm / 4;
  }

  /** Start once sfx has its AudioContext (after the first click or key press). */
  start() {
    if (this.layers || !sfx.ctx) return;
    const c = sfx.ctx;
    this.out = c.createGain();
    this.out.gain.value = 0.0001;
    this.out.connect(sfx.musicLevel); // the music level, then the reverb; sfx.master handles muting
    this.layers = {};
    for (const name of ['explore', 'combat', 'tension', 'boss', 'surge']) {
      const g = c.createGain();
      g.gain.value = 0.0001;
      g.connect(this.out);
      this.layers[name] = g;
    }
    this.next = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 60);
    this.apply(1.2); // quick enough that the first tap is heard
  }

  setEnabled(on) {
    this.enabled = on;
    try {
      localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      /* storage unavailable: setting just won't persist */
    }
    this.apply(0.6);
  }

  /** 'calm' | 'explore' | 'combat' | 'tension' | 'boss' | 'surge'. Cheap to call often. */
  setMood(mood) {
    if (mood === this.mood) return;
    const energy = (m) => {
      const mx = MIX[m];
      if (!mx) return 0;
      return mx.combat + mx.tension * 0.6 + mx.boss + mx.surge * 1.2;
    };
    const rising = energy(mood) > energy(this.mood);
    this.mood = mood;
    this.apply(rising ? 0.9 : 3.0);
  }

  /** Ramp every layer toward the current mood over roughly `seconds`. */
  apply(seconds) {
    if (!this.layers) return;
    const t = sfx.ctx.currentTime;
    const ramp = (param, v) => {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(Math.max(v, 0.0001), t, seconds / 3);
    };
    ramp(this.out.gain, this.enabled ? this.volume : 0);
    const mix = MIX[this.mood] ?? MIX.calm;
    for (const [name, g] of Object.entries(this.layers)) ramp(g.gain, mix[name]);
  }

  /** Is this layer loud enough to be worth scheduling notes for? */
  audible(name) {
    return (this.enabled && (MIX[this.mood]?.[name] ?? 0) > 0) || this.layers[name].gain.value > 0.02;
  }

  /** Play a beat-synced cinematic musical stinger ('victory' | 'defeat' | 'phase2' | 'duo' | 'crit' | 'stagger'). */
  stinger(kind) {
    if (!sfx.ready || sfx.muted) return false;
    const now = sfx.ctx.currentTime;
    // Quantize tightly to the next beat step if within 130ms so stingers lock to the groove without lag.
    const t = this.next > now && (this.next - now) <= 0.13 ? this.next : now + 0.015;
    const out = sfx.musicLevel;

    if (kind === 'victory') {
      // Triumphant D-major brass + shimmering harp fanfare
      const notes = [
        [62, 0,    0.22, 0.14, -0.25], // D4
        [66, 0.14, 0.22, 0.14,  0.25], // F#4
        [69, 0.28, 0.26, 0.16, -0.15], // A4
        [74, 0.44, 0.95, 0.20,  0],    // D5
      ];
      for (const [n, d, dur, gain, pan] of notes) {
        sfx.tone(t + d, { type: 'sawtooth', freq: midi(n), dur, gain: gain * 0.55, attack: 0.02, lowpass: 2400, out, pan });
        sfx.tone(t + d, { type: 'triangle', freq: midi(n + 12), dur: dur * 1.15, gain: gain * 0.5, attack: 0.01, lowpass: 4200, out, pan: -pan });
      }
      sfx.tone(t + 0.44, { type: 'triangle', freq: midi(50), dur: 1.0, gain: 0.14, attack: 0.03, lowpass: 900, out });
      return true;
    }

    if (kind === 'defeat') {
      // Somber descending minor cello/bell dirge
      const notes = [[57, 0], [53, 0.32], [52, 0.64], [50, 0.98]];
      notes.forEach(([n, d], i) => {
        const dur = i === 3 ? 1.3 : 0.45;
        sfx.tone(t + d, { type: 'sawtooth', freq: midi(n), dur, gain: 0.09, attack: 0.05, lowpass: 720, out, pan: (i - 1.5) * 0.15 });
        sfx.tone(t + d, { type: 'sine', freq: midi(n - 12), dur: dur * 1.1, gain: 0.12, attack: 0.06, lowpass: 450, out });
      });
      return true;
    }

    if (kind === 'phase2') {
      // Boss Phase II: massive sub-bass drop + ominous tritone war horn
      sfx.tone(t, { type: 'sine', freq: 110, freqEnd: 34, dur: 0.85, gain: 0.34, attack: 0.01, out });
      sfx.noise(t, { dur: 0.35, filter: 'lowpass', freq: 480, gain: 0.16, out });
      for (const [n, pan] of [[45, -0.35], [51, 0.35], [57, 0]]) {
        sfx.tone(t + 0.08, { type: 'sawtooth', freq: midi(n), freqEnd: midi(n - 1), dur: 1.05, gain: 0.095, attack: 0.09, lowpass: 1400, out, pan });
      }
      return true;
    }

    if (kind === 'duo') {
      // Duo Ultimate / Synchro Burst: heroic golden major-9th harp & choir chord sweep
      const arp = [69, 73, 76, 81, 83, 88];
      arp.forEach((n, i) => {
        const pan = -0.55 + (i / (arp.length - 1)) * 1.1;
        sfx.tone(t + i * 0.055, { type: 'triangle', freq: midi(n), dur: 0.65, gain: 0.11, attack: 0.008, lowpass: 4600, out, pan });
      });
      for (const n of [57, 64, 69]) {
        sfx.tone(t + 0.04, { type: 'sawtooth', freq: midi(n), dur: 0.9, gain: 0.055, attack: 0.08, lowpass: 1600, out });
      }
      return true;
    }

    if (kind === 'crit') {
      // Nat 20 Crit: crisp bright harmonic fifth chime stab
      sfx.tone(t, { type: 'triangle', freq: midi(81), dur: 0.28, gain: 0.14, attack: 0.005, lowpass: 4800, out, pan: -0.2 });
      sfx.tone(t + 0.04, { type: 'triangle', freq: midi(88), dur: 0.36, gain: 0.15, attack: 0.005, lowpass: 5400, out, pan: 0.2 });
      return true;
    }

    if (kind === 'stagger') {
      // Poise Stagger Break: sharp metallic bell shatter + triumphant fifth lift
      sfx.tone(t, { type: 'sine', freq: 140, freqEnd: 52, dur: 0.25, gain: 0.24, out });
      sfx.tone(t + 0.02, { type: 'triangle', freq: midi(74), dur: 0.34, gain: 0.13, attack: 0.005, lowpass: 4000, out, pan: -0.35 });
      sfx.tone(t + 0.09, { type: 'triangle', freq: midi(81), dur: 0.42, gain: 0.14, attack: 0.006, lowpass: 4400, out, pan: 0.35 });
      return true;
    }

    return false;
  }

  schedule() {
    if (!sfx.ready || sfx.muted) {
      if (sfx.ctx) this.next = Math.max(this.next, sfx.ctx.currentTime + 0.05);
      return;
    }
    const now = sfx.ctx.currentTime;
    if (this.next < now - 0.1) this.next = now + 0.05; // tab was asleep: skip, don't catch up
    while (this.next < now + LOOKAHEAD) {
      this.playStep(this.step, this.next);
      this.step = (this.step + 1) % 64;
      this.next += this.stepSeconds();
    }
  }

  playStep(step, t) {
    const theme = this.activeTheme();
    const STEP = this.stepSeconds();
    const s = step % 16;
    const chord = theme.chords[Math.floor(step / 16) % theme.chords.length];
    const bar = 16 * STEP;
    const L = this.layers;
    const rnd = Math.random;

    if (this.audible('explore')) {
      // Biome-specific ambient drone / pedal
      if (step % 64 === 0) {
        const [d1, d2] = theme.drone;
        for (const [n, det, g] of [[d1, 1, 0.06], [d1, 1.003, 0.045], [d2, 1, 0.024], [d2, 0.996, 0.018]]) {
          sfx.tone(t, { type: 'triangle', freq: midi(n) * det, dur: bar * 4.2, gain: g, attack: bar * 1.1, lowpass: 420, out: L.explore });
        }
      }

      // Warm chord pad swell per bar
      if (s === 0) {
        chord.slice(0, 3).forEach((n, i) => {
          const padType = theme.instrument === 'organ' ? 'sawtooth' : 'triangle';
          const padLp = theme.instrument === 'organ' ? 980 : 720;
          const padGain = theme.instrument === 'organ' ? 0.024 : 0.03;
          sfx.tone(t, { type: padType, freq: midi(n - 12) * (1 + (i - 1) * 0.002), dur: bar * 1.2, gain: padGain, attack: bar * 0.38, lowpass: padLp, out: L.explore, pan: (i - 1) * 0.22 });
        });
      }

      // Signature theme instrument textures!
      if (theme.instrument === 'lute') {
        // Campfire Hearthside Lute & Harp: gentle plucked arpeggios
        const pattern = [0, -1, 1, -1, 2, -1, 3, 2, 1, -1, 2, -1, 0, -1, 3, -1];
        const idx = pattern[s];
        if (idx >= 0) {
          const note = chord[idx % chord.length] + (s >= 8 ? 12 : 0);
          const pan = s % 4 === 0 ? -0.28 : 0.28;
          sfx.tone(t, { type: 'triangle', freq: midi(note), dur: STEP * 3.2, gain: 0.055, attack: 0.006, lowpass: 1850, out: L.explore, pan });
          if (s === 0 || s === 8) {
            // Soft shimmering harp harmonic
            sfx.tone(t + 0.02, { type: 'sine', freq: midi(note + 12), dur: STEP * 4.5, gain: 0.028, attack: 0.012, out: L.explore, pan: -pan });
          }
        }
      } else if (theme.instrument === 'marimba') {
        // Sunken Cistern: echoing water-marimba droplets
        if (s === 2 || s === 7 || s === 11 || (s === 14 && rnd() < 0.65)) {
          const n = chord[(s + 1) % chord.length] + 12;
          sfx.tone(t, { type: 'sine', freq: midi(n), dur: STEP * 2.2, gain: 0.05, attack: 0.005, out: L.explore, pan: s % 2 ? 0.42 : -0.42 });
          sfx.tone(t, { type: 'triangle', freq: midi(n + 12), dur: STEP * 0.9, gain: 0.018, attack: 0.003, out: L.explore, pan: s % 2 ? 0.42 : -0.42 });
        }
      } else if (theme.instrument === 'bones') {
        // Bone Ossuary: dry hollow xylophone clacks
        if (s === 3 || s === 6 || s === 10 || s === 15) {
          const n = chord[s % chord.length] + 12;
          sfx.tone(t, { type: 'triangle', freq: midi(n), dur: STEP * 0.8, gain: 0.036, attack: 0.003, lowpass: 2600, out: L.explore, pan: (s % 3 - 1) * 0.35 });
        }
      } else if (theme.instrument === 'organ') {
        // Sanctum Cathedral: solemn pipe-organ fifth chimes on bar halves
        if (s === 0 || s === 8) {
          const n = chord[s === 0 ? 0 : 2] + 12;
          sfx.tone(t, { type: 'sawtooth', freq: midi(n), dur: STEP * 5.5, gain: 0.02, attack: 0.09, lowpass: 1350, out: L.explore, pan: s === 0 ? -0.25 : 0.25 });
        }
      } else if (theme.instrument === 'chime') {
        // Frozen Deep: crystalline ice-bell shimmer
        if (s === 0 || s === 6 || s === 12) {
          const n = chord[(s / 2) % chord.length] + 24;
          sfx.tone(t, { type: 'sine', freq: midi(n), dur: STEP * 4.0, gain: 0.032, attack: 0.01, out: L.explore, pan: s === 6 ? 0.48 : -0.48 });
        }
      }
    }

    if (this.audible('combat')) {
      // Low war drum: heartbeat with pickup into the next bar
      if (s === 0 || s === 6 || s === 8 || (s === 14 && rnd() < 0.6)) {
        sfx.tone(t, { type: 'sine', freq: 82, freqEnd: 42, dur: 0.35, gain: s === 0 ? 0.32 : 0.22, out: L.combat });
        sfx.noise(t, { dur: 0.08, filter: 'lowpass', freq: 400, gain: 0.12, out: L.combat });
      }
      // Frame drum / bone rimshot on backbeat
      if (s === 4 || s === 12) {
        const bpFreq = theme.instrument === 'bones' ? 1450 : 900;
        sfx.noise(t, { dur: 0.15, filter: 'bandpass', freq: bpFreq, q: 1.3, gain: 0.1, out: L.combat, pan: s === 4 ? -0.2 : 0.2 });
      }
      // Bass ostinato in eighths
      if (s % 2 === 0 && [1, 0, 1, 1, 0, 1, 0, 1][s / 2]) {
        const n = chord[0] - 24 + (s === 10 ? 7 : 0);
        sfx.tone(t, { type: 'sawtooth', freq: midi(n), dur: STEP * 1.8, gain: 0.07, attack: 0.01, lowpass: 420, out: L.combat });
      }
      // Tremolo strings / cathedral choir texture
      if (s % 2 === 0) {
        for (const [n, g, pan] of [[chord[0], 0.016, -0.3], [chord[0] + 7, 0.012, 0.3], [chord[0] + 1, 0.007, 0]]) {
          const swell = 0.4 + 0.6 * (s / 16);
          sfx.tone(t, { type: 'sawtooth', freq: midi(n) * (1 + (rnd() - 0.5) * 0.004), dur: STEP * 1.9, gain: g * swell, attack: 0.02, lowpass: 1600, out: L.combat, pan });
        }
      }
    }

    if (this.audible('boss')) {
      // Sinking low boss drone every other bar
      if (s === 0 && step % 32 === 0) {
        for (const [d, pan] of [[1, -0.25], [1.006, 0.25]]) {
          sfx.tone(t, { type: 'sawtooth', freq: midi(chord[0] - 24) * d, freqEnd: midi(chord[0] - 25) * d, dur: bar * 1.9, gain: 0.05, attack: 0.6, lowpass: 600, out: L.boss, pan });
        }
      }
      // Quick sixteenth ticks
      sfx.noise(t, { dur: 0.03, filter: 'highpass', freq: 6000, gain: s % 4 === 0 ? 0.05 : 0.025, out: L.boss });
      // Driving double timpani
      if (s === 10 || s === 11) sfx.tone(t, { type: 'sine', freq: 110, freqEnd: 55, dur: 0.2, gain: 0.16, out: L.boss });
    }

    if (this.audible('tension')) {
      // Urgent minor-second offbeat pulse for low-HP last stands & Nemesis ambushes
      if (s % 4 === 2 || s === 14) {
        sfx.tone(t, { type: 'sawtooth', freq: midi(chord[0] + 13), dur: STEP * 1.4, gain: 0.024, attack: 0.01, lowpass: 1200, out: L.tension, pan: s === 14 ? 0.35 : -0.35 });
      }
      if (s === 12 || s === 14) {
        sfx.tone(t, { type: 'sine', freq: 92, freqEnd: 46, dur: 0.2, gain: 0.18, out: L.tension });
      }
    }

    if (this.audible('surge')) {
      // Climactic arpeggiated heroic/boss-phase-2 lead at 100% Momentum or Phase 2
      if (s % 2 === 0) {
        const arp = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24];
        const note = arp[(s / 2) % arp.length];
        const pan = ((s / 2) % 2 === 0) ? -0.35 : 0.35;
        sfx.tone(t, { type: 'triangle', freq: midi(note), dur: STEP * 1.7, gain: 0.055, attack: 0.012, lowpass: 2400, out: L.surge, pan });
        sfx.noise(t, { dur: 0.04, filter: 'highpass', freq: 7200, gain: 0.04, out: L.surge });
      }
    }
  }
}

export const music = new Music();
