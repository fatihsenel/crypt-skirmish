// Battle Analytics & Round-by-Round HP-Swing Chart Engine (Item 5).
// Builds structured per-hero stats, round-by-round damage curves, and persists the last
// completed fight's analytics snapshot so players can inspect or export PNG anytime.

const STORE_KEY = 'crypt-skirmish:last-analytics';

export function buildBattleAnalytics(game, feats = {}) {
  const units = game?.units ?? [];
  const heroes = units.filter((u) => u.team === 'heroes' && !u.servant);
  const heroIds = new Set(heroes.map((h) => h.id));
  const blows = game?.blows ?? [];
  const rounds = Math.max(1, game?.round ?? 1);

  const byHero = new Map(heroes.map((h) => [h.id, {
    id: h.id,
    name: h.name,
    cls: h.cls,
    hp: Math.max(0, h.hp),
    maxHp: h.maxHp,
    dealt: 0,
    taken: 0,
    kills: 0,
    downs: 0,
  }]));

  const heroDmgByRound = Array.from({ length: rounds }, () => 0);
  const monsterDmgByRound = Array.from({ length: rounds }, () => 0);

  for (const b of blows) {
    const rIdx = Math.min(rounds - 1, Math.max(0, (b.round ?? 1) - 1));
    const dmg = Math.max(0, Number(b.dmg ?? 0));
    if (heroIds.has(b.by)) {
      heroDmgByRound[rIdx] += dmg;
      const h = byHero.get(b.by);
      if (h) {
        h.dealt += dmg;
        if (b.down) h.kills++;
      }
    }
    if (heroIds.has(b.to)) {
      monsterDmgByRound[rIdx] += dmg;
      const h = byHero.get(b.to);
      if (h) {
        h.taken += dmg;
        if (b.down) h.downs++;
      }
    }
  }

  const heroStats = [...byHero.values()].sort((a, b) => b.dealt - a.dealt);
  const totalDealt = heroStats.reduce((s, h) => s + h.dealt, 0);
  const totalTaken = heroStats.reduce((s, h) => s + h.taken, 0);

  return {
    roomName: game?.levelName ?? game?.levelId ?? 'Crypt Encounter',
    result: game?.over === 'victory' ? 'victory' : 'defeat',
    rounds,
    totalDealt,
    totalTaken,
    combos: feats?.combos?.length ?? 0,
    maxHit: feats?.maxHit ?? 0,
    shrines: game?.shrinesUsed ?? 0,
    synchros: game?.synchrosUsed ?? 0,
    heroes: heroStats,
    series: heroDmgByRound.map((dealt, i) => ({
      round: i + 1,
      dealt,
      taken: monsterDmgByRound[i],
    })),
  };
}

export function saveLastAnalytics(data) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch { /* private mode */ }
  return data;
}

export function loadLastAnalytics() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  // Provide a clean sample snapshot before the player finishes their first fight
  return {
    roomName: 'The Flooded Ossuary (Sample)',
    result: 'victory',
    rounds: 4,
    totalDealt: 142,
    totalTaken: 38,
    combos: 3,
    maxHit: 24,
    shrines: 1,
    synchros: 1,
    heroes: [
      { id: 'W', name: 'Ilsa', cls: 'Wizard', hp: 20, maxHp: 20, dealt: 52, taken: 6, kills: 3, downs: 0 },
      { id: 'R', name: 'Wren', cls: 'Rogue', hp: 22, maxHp: 24, dealt: 41, taken: 8, kills: 2, downs: 0 },
      { id: 'F', name: 'Brannoc', cls: 'Fighter', hp: 18, maxHp: 32, dealt: 31, taken: 18, kills: 1, downs: 0 },
      { id: 'C', name: 'Maela', cls: 'Cleric', hp: 20, maxHp: 24, dealt: 18, taken: 6, kills: 1, downs: 0 },
    ],
    series: [
      { round: 1, dealt: 28, taken: 12 },
      { round: 2, dealt: 44, taken: 14 },
      { round: 3, dealt: 38, taken: 8 },
      { round: 4, dealt: 32, taken: 4 },
    ],
  };
}
