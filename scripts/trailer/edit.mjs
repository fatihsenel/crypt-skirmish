// The trailer's edit, in seconds. A bar of the music is 3 s and a beat 0.75 s; each `in` is
// chosen so the blow lands on a beat. The score's own marks are in score.js.
// `over` is how long a shot's sound runs on at full voice under the next one, `vol` its level.
export const SHOTS = [
  { take: 'fireball', in: 0.12, dur: 3 },
  // The heroes, a blow and a word each.
  { take: 'fighter', in: 1.32, dur: 1.5 },
  { take: 'rogue', in: 1.58, dur: 1.5 },
  { take: 'cleric', in: 1.95, dur: 1.5 },
  { take: 'barbarian', in: 1.25, dur: 1.5 },
  { take: 'monk', in: 1.55, dur: 1.5 },
  { take: 'ranger', in: 1.5, dur: 1.5 },
  { take: 'plan', in: 0.3, dur: 4.5 },
  // The room as a weapon.
  { take: 'chasm', in: 0.9, dur: 2.25 },
  { take: 'brazier', in: 0.32, dur: 2.25 },
  { take: 'lightning', in: 0.86, dur: 3 },
  { take: 'map', in: 0.5, dur: 1.5 },
  { take: 'hearth', in: 0.5, dur: 1.5 },
  // The bosses.
  { take: 'grukk', in: 0.02, dur: 1.5, over: 0.3 },
  { take: 'grukk', in: 2.95, dur: 1.5 },
  { take: 'morvath', in: 0.02, dur: 2.25, over: 0.15 },
  { take: 'nekhet', in: 0.35, dur: 1.5 },
  { take: 'nekhet', in: 2.75, dur: 1.5 },
  { take: 'tharok', in: 0.02, dur: 1.5, over: 0.9 },
  { take: 'tharok', in: 3.1, dur: 1.5 },
  { take: 'skarnvald', in: 0.02, dur: 1.5, over: 1.7 },
  { take: 'skarnvald', in: 5.2, dur: 2.25 },
  // Faster and faster, then a breath of silence.
  { take: 'warlock', in: 2.6, dur: 0.75 },
  { take: 'druid', in: 1.3, dur: 0.75 },
  { take: 'morvath', in: 4, dur: 0.75 },
  { take: 'tharok', in: 5, dur: 0.75 },
  { take: 'lightning', in: 1, dur: 0.75 },
  { take: 'fireball', in: 1.75, dur: 0.75 },
  { dur: 0.75 },
];
export const WORDS = [
  { text: 'TWELVE CLASSES', at: 3.1, dur: 2.7 },
  { text: 'PLAN EVERY TURN', at: 12.1, dur: 2.7, y: 0.765 },
  { text: 'USE THE ROOM', at: 16.6, dur: 2.5 },
  { text: 'SIX ACTS', at: 24.1, dur: 2.7, y: 0.93 },
];
/** The key art's clip: from where it moves, how long that is, how much slower, the end over which it comes to rest, and when the title comes. */
export const TITLE = { in: 1, clip: 4, slow: 1.12, ease: 1.6, word: 50.25 };
/** Sounds lent to shots that have none. */
export const EXTRA = [{ take: 'fireball', in: 1.9, at: 47.25, dur: 1.6, tail: 1, vol: 0.7 }];
/** Where the music steps back for a boss's words: [from, to]. */
export const QUIET = [[27, 28.8], [30, 32.2], [32.3, 33.9], [35.25, 37.4], [38.25, 41.2]];
export const LENGTH = 54.75;
