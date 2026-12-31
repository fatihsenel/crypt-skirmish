// The trailer's music: the game's own (src/audio/music.js), played at 80 beats a minute, so a bar
// is 3 s and a beat 0.75 s, with the drums and risers a trailer wants. Runs in the page (the
// `score` take); every time is in seconds of the finished film, on the cuts of cut.mjs.
import { MUSIC_THEMES, music } from '/src/audio/music.js';
import { sfx } from '/src/audio/sfx.js';

export const BEAT = 0.75;
// From when, the theme and how loud each layer plays.
const PARTS = [
  [0, 'crypt', { explore: 1, tension: 0.7 }],
  [3, 'crypt', { explore: 0.5, combat: 1.1 }],
  [12, 'crypt', { explore: 0.9, combat: 0.55 }],
  [16.5, 'crypt', { explore: 0.4, combat: 1.1, tension: 0.6 }],
  [24, 'camp', { explore: 2.6 }],
  [27, 'vault', { explore: 0.8, combat: 1, boss: 0.8 }],
  [32.25, 'vault', { explore: 0.6, combat: 1.1, boss: 1, tension: 0.5 }],
  [42, 'crypt', { explore: 0.3, combat: 1.2, boss: 1, tension: 0.6, surge: 1.3 }],
  [46.5, null, {}],
];
const HITS = [1.5, 3, 12, 16.5, 18.75, 21, 24, 27, 28.5, 30, 32.25, 33.75, 35.25, 36.75, 38.25, 39.75, 42, 42.75, 43.5, 44.25, 45, 45.75, 47.25];
const RISERS = [[0, 1.5], [25.8, 27], [40.5, 42], [44.25, 46.5]];
const NAMES = ['explore', 'combat', 'tension', 'boss', 'surge'];
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export function score() {
  const c = sfx.ctx;
  const out = c.createGain(); out.gain.value = 0.85; out.connect(sfx.musicLevel); // drums and brass
  sfx.setAcoustics('vault');
  const bed = c.createGain(); bed.gain.value = 3.2; bed.connect(sfx.musicLevel);
  music.audible = () => true;
  music.stepSeconds = () => BEAT / 4;
  music.layers = {};
  for (const [i, [from, theme, mix]] of PARTS.entries()) {
    if (!theme) break;
    const to = PARTS[i + 1][0];
    // Its own faders, so a long note of one part is gone when the next begins.
    for (const name of NAMES) {
      const g = music.layers[name] = c.createGain();
      g.gain.setValueAtTime(0.0001, Math.max(0, from - 0.02));
      g.gain.linearRampToValueAtTime(mix[name] ?? 0.0001, from + 0.02);
      g.gain.setValueAtTime(mix[name] ?? 0.0001, to - 0.03);
      g.gain.linearRampToValueAtTime(0, to + (theme === 'camp' ? 0.4 : 0.05));
      g.connect(bed);
    }
    music.audible = (name) => mix[name] > 0;
    music.activeTheme = () => MUSIC_THEMES[theme];
    for (let s = 0; from + s * BEAT / 4 < to - 0.01; s++) music.playStep(s % 64, from + s * BEAT / 4);
  }
  for (const t of HITS) {
    const big = [1.5, 27, 42, 47.25].includes(t) ? 1.5 : 1;
    sfx.tone(t, { type: 'sine', freq: 105, freqEnd: 33, dur: 0.9 * big, gain: 0.42 * big, out });
    sfx.noise(t, { dur: 0.22 * big, filter: 'lowpass', freq: 620, gain: 0.3 * big, out });
    sfx.noise(t, { dur: 0.9 * big, filter: 'highpass', freq: 5200, gain: 0.035 * big, out });
  }
  for (const [from, to] of RISERS) {
    sfx.noise(from, { dur: to - from + 0.02, attack: (to - from) * 0.97, filter: 'bandpass', freq: 300, freqEnd: 5200, q: 0.8, gain: 0.16, out });
    sfx.tone(from, { type: 'sawtooth', freq: midi(33), freqEnd: midi(45), dur: to - from + 0.02, attack: (to - from) * 0.95, lowpass: 900, gain: 0.06, out });
  }
  // The title: the game's victory call, slower, over a long D chord.
  const T = 50.25;
  for (const [n, pan] of [[38, 0], [45, -0.3], [50, 0.3], [57, -0.4], [62, 0.4]]) {
    sfx.tone(47.25, { type: 'sawtooth', freq: midi(n), dur: 3.4, attack: 0.5, gain: 0.16, lowpass: 900, out, pan });
    sfx.tone(T, { type: 'sawtooth', freq: midi(n), dur: 4.6, attack: 0.04, gain: 0.2, lowpass: 1500, out, pan });
  }
  for (const [n, d, dur, g] of [[62, 0, 0.6, 0.8], [66, 0.375, 0.6, 0.8], [69, 0.75, 0.9, 0.9], [74, 1.5, 4, 1]]) {
    const t = T - 1.5 + d;
    sfx.tone(t, { type: 'sawtooth', freq: midi(n), dur, gain: 0.34 * g, attack: 0.02, lowpass: 2400, out });
    sfx.tone(t, { type: 'triangle', freq: midi(n + 12), dur: dur * 1.1, gain: 0.28 * g, attack: 0.01, lowpass: 4200, out });
  }
  sfx.tone(T, { type: 'sine', freq: 73, freqEnd: 36, dur: 1.6, gain: 0.5, out });
  sfx.noise(T, { dur: 2, filter: 'highpass', freq: 5000, gain: 0.05, out });
}
