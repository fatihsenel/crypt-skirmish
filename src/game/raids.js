// Mythic Raid Encounters — 3 Bespoke Multi-Boss Phylactery Trials (Item 2, RULES >= 21).
// While any 'phylactery' pillar stands, bosses take 50% reduced damage. Shattering all
// Phylactery Pillars breaks the ward and blasts every boss for 3d6 arcane backlash!

const STORE_KEY = 'crypt-skirmish:mythic-raids';

export const MYTHIC_RAIDS = [
  {
    id: 'lich_conclave',
    name: "The Lich-King's Conclave",
    kicker: 'Mythic Raid I · Lv 6',
    icon: '💀',
    level: 6,
    weather: 'bloodmoon',
    rewardShards: 50,
    badge: 'Conclave Breaker',
    desc: 'Malakor and his death-knights channel twin Phylactery Pillars. Shatter both pillars to break their 50% damage ward.',
    arena: {
      id: 'raid-lich',
      name: "The Lich-King's Conclave",
      blurb: 'Twin violet Phylactery Pillars shield the Conclave bosses. Shatter them to break the 50% damage ward!',
      rows: [
        '#############',
        '#..F.W.R.C..#',
        '#...........#',
        '#..&..|..&..#',
        '#...........#',
        '#..~.....~..#',
        '#...........#',
        '#..s..n..s..#',
        '#.....w.....#',
        '#############',
      ],
      shrines: [
        ['phylactery', 3, 4],
        ['phylactery', 9, 4],
        ['obelisk', 6, 5],
        ['shrine', 6, 2],
      ],
    },
  },
  {
    id: 'frostspire_wyrms',
    name: 'Twin Wyrms of Frostspire',
    kicker: 'Mythic Raid II · Lv 7',
    icon: '🐉',
    level: 7,
    weather: 'blizzard',
    rewardShards: 65,
    badge: 'Wyrmslayer',
    desc: 'Endure a howling Blizzard against dual draconic apex predators shielded by Frost Phylacteries.',
    arena: {
      id: 'raid-wyrms',
      name: 'Twin Wyrms of Frostspire',
      blurb: 'A biting Blizzard rages around the Frostspire dais. Shatter both Phylactery Pillars to expose the wyrms!',
      rows: [
        '#############',
        '#..F.W.R.C..#',
        '#..~.....~..#',
        '#....&.&....#',
        '#...........#',
        '#..|.....|..#',
        '#...........#',
        '#...d...d...#',
        '#.....b.....#',
        '#############',
      ],
      shrines: [
        ['phylactery', 2, 4],
        ['phylactery', 10, 4],
        ['floodgate', 6, 3],
        ['obelisk', 6, 6],
      ],
    },
  },
  {
    id: 'obsidian_juggernaut',
    name: 'The Obsidian Juggernaut',
    kicker: 'Mythic Raid III · Lv 8',
    icon: '🌋',
    level: 8,
    weather: 'ashfall',
    rewardShards: 80,
    badge: 'Mythic Ascendant',
    desc: 'Face a triple-warded Obsidian Warlord amid rising cinders, stone cover, and explosive powder kegs.',
    arena: {
      id: 'raid-juggernaut',
      name: 'The Obsidian Juggernaut',
      blurb: 'Three Obsidian Phylacteries empower the Juggernaut. Destroy them and unleash Synchro Bursts to prevail!',
      rows: [
        '#############',
        '#..F.W.R.C..#',
        '#...........#',
        '#..&..&..&..#',
        '#...........#',
        '#..|..|..|..#',
        '#...........#',
        '#..o..O..o..#',
        '#.....m.....#',
        '#############',
      ],
      shrines: [
        ['phylactery', 2, 4],
        ['phylactery', 6, 4],
        ['phylactery', 10, 4],
        ['shrine', 6, 2],
      ],
    },
  },
];

export function raidById(id) {
  return MYTHIC_RAIDS.find((r) => r.id === id || r.arena.id === id) ?? null;
}

/** Upgrade raid monsters into true Mythic Bosses and upgrade barrels into Powder Kegs. */
export function applyMythicRaid(game, raid) {
  const monsters = game.units.filter((u) => u.team === 'monsters' && u.alive);
  monsters.sort((a, b) => b.maxHp - a.maxHp);
  const bossCount = Math.min(2, monsters.length);
  for (let i = 0; i < bossCount; i++) {
    const m = monsters[i];
    m.boss = true;
    m.maxHp = Math.round(m.maxHp * 1.45);
    m.hp = m.maxHp;
    m.unaware = false;
    m.name = i === 0 ? `Mythic ${m.name}` : `Elder ${m.name}`;
  }
  for (const m of monsters) m.unaware = false;
  for (const p of game.grid.props.values()) {
    if (p.kind === 'barrel') p.kind = 'keg';
  }
  game.mythicRaidId = raid?.id ?? null;
  return game;
}

export function loadClearedRaids() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? [...new Set(arr)] : [];
  } catch {
    return [];
  }
}

export function recordRaidClear(raidId) {
  const cleared = loadClearedRaids();
  if (raidId && !cleared.includes(raidId)) cleared.push(raidId);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(cleared));
  } catch { /* private mode */ }
  return cleared;
}
