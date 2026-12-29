// Dynamic 3D Weather & Battlefield Conditions (RULES >= 18).
// Each weather shapes tactics each round and drives 3D particle effects in src/render/weather.js.

export const WEATHERS = {
  none: {
    id: 'none',
    name: 'Clear Crypt',
    icon: '🕯',
    color: '#d4c39a',
    desc: 'Calm underground air. No atmospheric hazards.',
  },
  storm: {
    id: 'storm',
    name: 'Thunderstorm',
    icon: '⛈',
    color: '#60c8ff',
    desc: 'Rain pools form each round; wet foes take 1d4 arcing lightning & +2 lightning damage.',
  },
  blizzard: {
    id: 'blizzard',
    name: 'Blizzard',
    icon: '❄',
    color: '#a8e6ff',
    desc: 'Biting gusts chill foes each round (-10 ft speed) and boost all cold damage by +2.',
  },
  ashfall: {
    id: 'ashfall',
    name: 'Cinder Ashfall',
    icon: '🔥',
    color: '#ff964f',
    desc: 'Drifting embers boost all fire damage by +2 and intensify burning terrain.',
  },
  bloodmoon: {
    id: 'bloodmoon',
    name: 'Blood Moon',
    icon: '🩸',
    color: '#ff5c77',
    desc: 'Crimson eclipse: all melee attacks deal +2 damage, and landing a kill restores 3 HP.',
  },
};

export const WEATHER_IDS = Object.keys(WEATHERS);
export const ACTIVE_WEATHERS = WEATHER_IDS.filter((id) => id !== 'none');

/** Deterministic weather pick for Gauntlet / Abyssal Spire floors. */
export function weatherForFloor(seed = 1, floor = 1) {
  const idx = Math.abs((seed * 31 + floor * 17) | 0) % ACTIVE_WEATHERS.length;
  return ACTIVE_WEATHERS[idx];
}
