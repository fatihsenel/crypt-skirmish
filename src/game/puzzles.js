// Tactical Chess Puzzles ("Crypt Trial Chambers").
// 8 handcrafted fixed-seed 1–2 turn chambers teaching and testing core tactical combos.

const STORE_KEY = 'crypt-skirmish:puzzles';

export const CRYPT_PUZZLES = [
  {
    id: 'chasmPush',
    number: 1,
    title: 'Edge of the Abyss',
    mechanic: 'Push into Chasm',
    hint: 'Step beside the Orc and use Push (More → Push) to send it straight over the chasm edge (_) in one turn.',
    par: 1,
    seed: 101,
    partyLevel: 4,
    weather: 'none',
    rows: [
      '###########',
      '#.........#',
      '#...F.o_..#',
      '#.........#',
      '###########',
    ],
    foeHp: { o: 24 },
  },
  {
    id: 'oilInferno',
    number: 2,
    title: 'Spark & Timber',
    mechanic: 'Elemental Blast',
    hint: 'Clustered goblins stand beside a lit brazier (*) and barrel (&) — cast Burning Hands or tip the brazier to clear them!',
    par: 1,
    seed: 202,
    partyLevel: 4,
    weather: 'ashfall',
    rows: [
      '###########',
      '#....g....#',
      '#.W.F*&g..#',
      '#....g....#',
      '###########',
    ],
    foeHp: { g: 5 },
  },
  {
    id: 'sparkCistern',
    number: 3,
    title: 'Conductive Waters',
    mechanic: 'Spark Oil + Water',
    hint: 'Coat a blade with Spark Oil (More → Spark Oil) and strike any goblin in the water (~) to arc lightning across the pool!',
    par: 2,
    seed: 303,
    partyLevel: 4,
    weather: 'rain',
    rows: [
      '###########',
      '#..~~~~~..#',
      '#.F~g~g~..#',
      '#.R~~g~~..#',
      '###########',
    ],
    foeHp: { g: 7 },
  },
  {
    id: 'delayAssist',
    number: 4,
    title: 'The Setup',
    mechanic: 'Shove → Assist Strike',
    hint: 'Position both heroes adjacent to the Hobgoblin and Shove it prone — the adjacent ally triggers a free Coordinated Assist Strike!',
    par: 1,
    seed: 404,
    partyLevel: 4,
    weather: 'none',
    rows: [
      '###########',
      '#.........#',
      '#..F.h.R..#',
      '#.........#',
      '###########',
    ],
    foeHp: { h: 10 },
  },
  {
    id: 'wallBreaker',
    number: 5,
    title: 'Shatter the Phalanx',
    mechanic: 'Break Shield Wall',
    hint: 'Adjacent armored Hobgoblins gain Shield Wall (+2 AC). Shove or Push one away to break their wall (+10 Momentum) and finish them!',
    par: 2,
    seed: 505,
    partyLevel: 5,
    weather: 'none',
    rows: [
      '###########',
      '#.........#',
      '#.F..h....#',
      '#.W..h....#',
      '###########',
    ],
    foeHp: { h: 11 },
  },
  {
    id: 'tetherCut',
    number: 6,
    title: 'Sever the Thread',
    mechanic: 'Break Ritual Tether',
    hint: 'The Cult Fanatic (f) empowers the Orc (+1 AC, +2 dmg) via a glowing Ritual Tether. Drop the Fanatic first to sever the link!',
    par: 2,
    seed: 606,
    partyLevel: 5,
    weather: 'none',
    rows: [
      '###########',
      '#.........#',
      '#.R..o..f.#',
      '#.W.......#',
      '###########',
    ],
    foeHp: { f: 8, o: 12 },
  },
  {
    id: 'overkillChain',
    number: 7,
    title: 'Execution Cleave',
    mechanic: 'Overkill Cleave',
    hint: 'Slay the 2-HP Goblin with 6+ overkill damage — the Overkill Cleave shockwave spills 1d6 into the adjacent Skeleton and grants +10 ft stride!',
    par: 1,
    seed: 707,
    partyLevel: 5,
    weather: 'bloodmoon',
    rows: [
      '###########',
      '#.........#',
      '#..F.gs...#',
      '#.........#',
      '###########',
    ],
    foeHp: { g: 2, s: 3 },
  },
  {
    id: 'highGroundSnipe',
    number: 8,
    title: 'Vantage Point',
    mechanic: 'High-Ground Mastery',
    hint: 'Your heroes start on an elevated dais (+2 to hit downhill, +10 ft ranged reach, advantage on shots). Pick off the goblins below!',
    par: 2,
    seed: 808,
    partyLevel: 4,
    weather: 'none',
    rows: [
      '###########',
      '#.........#',
      '#.R.....g.#',
      '#.W.....g.#',
      '###########',
    ],
    heights: [[1, 1, 3, 3, 2]],
    foeHp: { g: 7 },
  },
];

export const puzzleById = (id) => CRYPT_PUZZLES.find((p) => p.id === id) ?? null;

export function puzzleToLevel(puzzle) {
  return {
    id: `puzzle:${puzzle.id}`,
    name: `Trial #${puzzle.number}: ${puzzle.title}`,
    intro: `${puzzle.mechanic} (Par ${puzzle.par} turn${puzzle.par === 1 ? '' : 's'}). ${puzzle.hint}`,
    rows: [...puzzle.rows],
    ...(puzzle.heights ? { heights: puzzle.heights } : {}),
    loot: [['potion']],
  };
}

/** Tune monster starting HP & awareness deterministically for a puzzle room. */
export function applyPuzzleSetup(game, puzzle) {
  if (!game || !puzzle) return;
  for (const m of game.living('monsters')) {
    m.unaware = false;
    m.asleep = false;
    const hpOverride = puzzle.foeHp?.[m.code];
    if (typeof hpOverride === 'number') {
      m.hp = Math.min(m.maxHp, Math.max(1, hpOverride));
    }
  }
  game.syncFormations?.();
}

export function puzzleStars(rounds, par) {
  if (rounds <= par) return 3;
  if (rounds <= par + 1) return 2;
  return 1;
}

export function loadPuzzleProgress() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(STORE_KEY);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

export function recordPuzzleSolve(id, rounds, par) {
  const prog = loadPuzzleProgress();
  const prev = prog[id];
  const stars = puzzleStars(rounds, par);
  const newlySolved = !prev;
  const improved = !prev || stars > prev.stars || rounds < prev.bestRounds;
  prog[id] = {
    stars: Math.max(prev?.stars ?? 0, stars),
    bestRounds: Math.min(prev?.bestRounds ?? 999, rounds),
    at: Date.now(),
  };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(prog));
  } catch { /* private mode */ }
  const totalStars = Object.values(prog).reduce((s, r) => s + (r?.stars ?? 0), 0);
  return { newlySolved, improved, stars, totalStars, maxStars: CRYPT_PUZZLES.length * 3 };
}
