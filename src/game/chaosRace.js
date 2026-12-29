// Chaos Wheel & Seeded Race Mode ("Streamer / Race Trials", Item 6, RULES >= 20).
// Compact shareable Race Codes let two players run the exact same Draft Gauntlet or
// Abyssal Spire seed side-by-side, with optional Chaos Wheel twists every 2 rounds.

export const CHAOS_EVENTS = {
  rainOfKegs: {
    id: 'rainOfKegs',
    name: 'Rain of Kegs',
    icon: '💣',
    color: '#ff8a3d',
    desc: 'Two Explosive Powder Kegs drop onto open tiles across the battlefield!',
  },
  bloodMoon: {
    id: 'bloodMoon',
    name: 'Sudden Blood Moon',
    icon: '🩸',
    color: '#ff5c77',
    desc: 'A crimson eclipse descends: +2 melee damage & +3 HP healed on every kill!',
  },
  doubleMomentum: {
    id: 'doubleMomentum',
    name: 'Momentum Surge',
    icon: '⚡',
    color: '#60c8ff',
    desc: 'Arcane static surges through the party: +50% Party Momentum immediately!',
  },
  shrineSurge: {
    id: 'shrineSurge',
    name: 'Shrine Surge',
    icon: '✦',
    color: '#c084fc',
    desc: 'An Arcane Obelisk rises from the floor, ready to be channelled!',
  },
  galeWinds: {
    id: 'galeWinds',
    name: 'Gale Winds',
    icon: '🌪',
    color: '#a8e6ff',
    desc: 'A tailwind sweeps the crypt: all living heroes gain +15 ft movement speed!',
  },
};

export const CHAOS_LIST = Object.values(CHAOS_EVENTS);

/** Pick a deterministic Chaos Wheel event from the active RNG. */
export function rollChaosEvent(rng = Math.random) {
  const idx = Math.floor(rng() * CHAOS_LIST.length) % CHAOS_LIST.length;
  return CHAOS_LIST[idx];
}

/** Encode a shareable Race Code, e.g. RACE-GT-4F9A2-C (Gauntlet, seed 0x4F9A2, Chaos ON). */
export function encodeRaceCode({ mode = 'gauntlet', seed = 1, chaos = false } = {}) {
  const tag = mode === 'spire' ? 'SP' : 'GT';
  const hex = ((Number(seed) >>> 0) & 0xfffff).toString(36).toUpperCase().padStart(4, '0');
  return `RACE-${tag}-${hex}${chaos ? '-C' : ''}`;
}

/** Decode a shareable Race Code back into { mode, seed, chaos }, or null if invalid. */
export function decodeRaceCode(raw = '') {
  const clean = String(raw).trim().toUpperCase();
  const m = /^RACE-(GT|SP)-([0-9A-Z]{1,7})(-C)?$/.exec(clean);
  if (!m) return null;
  const seed = parseInt(m[2], 36);
  if (!Number.isFinite(seed) || seed <= 0) return null;
  return {
    mode: m[1] === 'SP' ? 'spire' : 'gauntlet',
    seed: seed >>> 0,
    chaos: Boolean(m[3]),
  };
}
