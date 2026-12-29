// Contextual Combat Banter & Class Quips ("Voice of the Crypt", Item 4).
// Picks short, punchy in-character quips for clutch combat moments.

const LINES = {
  crit: {
    Fighter:   ['Steel finds its mark!', 'Clean through the guard!'],
    Paladin:   ['By the light — fall!', 'Judgment delivered!'],
    Barbarian: ['CRUSH THEM!', 'More! Bring me more!'],
    Wizard:    ['Precision arcana!', 'Calculated to the millimeter!'],
    Sorcerer:  ['Feel the raw surge!', 'Unstoppable power!'],
    Warlock:   ['The patron claims its due!', 'Sealed in shadow!'],
    Rogue:     ['Right between the ribs!', 'Never even saw me!'],
    Ranger:    ['Dead center!', 'No escape from my sight!'],
    Monk:      ['Balance broken!', 'Strike like thunder!'],
    Cleric:    ['Radiant wrath!', 'Sanctified strike!'],
    Druid:     ['Nature reclaims you!', 'The storm answers!'],
    Bard:      ['Encore! Encore!', 'Write that one in the ballad!'],
  },
  synchro: [
    'Together — UNLEASH IT!',
    'Synchronized! Watch the crypt shake!',
    'Full Momentum — end this now!',
  ],
  phylactery: [
    'The Phylactery shatters! Strike the boss now!',
    'Their ward is broken — press the assault!',
  ],
  chaos: [
    'The Chaos Wheel turns — adapt fast!',
    'Hold steady — the crypt is shifting!',
  ],
  shatter: [
    'Bring the roof down on them!',
    'Cover shattered — no hiding now!',
  ],
};

export function pickBanter(kind, cls = 'Fighter', rng = Math.random) {
  const pool = kind === 'crit' ? (LINES.crit[cls] ?? LINES.crit.Fighter) : (LINES[kind] ?? []);
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
