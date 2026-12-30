// Item 1: Fire Emblem-Style Hero Bonds, Campfire Support Skits & Duo Ultimates.
// Zero dice.js/DOM dependencies so title bundle stays at 80 kB.

import { bondKey } from './bonds.js';
import { gridDistance } from './grid.js';

const STORE_KEY = 'crypt-skirmish:duo-bonds';

export const PAIR_ORDER = ['F-W', 'F-R', 'F-C', 'W-R', 'W-C', 'R-C'];

export const SLOT_NAMES = {
  F: 'Brannoc (Frontline)',
  W: 'Ilsa (Arcane)',
  R: 'Wren (Skirmisher)',
  C: 'Maela (Support)',
};

export const BOND_RANKS = [
  { rank: '—', min: 0,  label: 'Strangers',         perk: 'Fight side-by-side to unlock Rank C.' },
  { rank: 'C', min: 1,  label: 'Kindred Spirits',   perk: 'Unlocks Support Skit I.' },
  { rank: 'B', min: 3,  label: 'Sworn Allies',      perk: 'Unlocks Duo Ultimate in combat + Skit II.' },
  { rank: 'A', min: 6,  label: 'Unbreakable Bond',  perk: 'Duo Ultimate empowered (+25% power) + Skit III.' },
  { rank: 'S', min: 10, label: 'Legends Together',  perk: 'Start fights with +4 Temp HP + Skit IV.' },
];

export function bondRankFor(pts = 0) {
  let cur = BOND_RANKS[0];
  for (const r of BOND_RANKS) if (pts >= r.min) cur = r;
  return cur;
}

export const DUO_TECHNIQUES = {
  'F-W': {
    id: 'runicCataclysm',
    pair: 'F-W',
    icon: '🔥',
    name: 'Runic Cataclysm',
    accent: '#ff8a3d',
    desc: 'Channel arcane fire through steel: 14 fire dmg (18 at A+) to all foes within 3 tiles + chips −2 Poise.',
  },
  'F-R': {
    id: 'twinExecution',
    pair: 'F-R',
    icon: '⚔',
    name: 'Twin Execution',
    accent: '#f0cf7b',
    desc: 'Synchronized flank strike: 18 piercing dmg (24 at A+) to nearest foe within 4 tiles + chips −3 Poise.',
  },
  'F-C': {
    id: 'bulwarkOath',
    pair: 'F-C',
    icon: '🛡',
    name: 'Bulwark Oath',
    accent: '#60c8ff',
    desc: 'Sacred vanguard vow: heal all heroes for 12 HP (16 at A+), grant +10 Temp HP, and cleanse afflictions.',
  },
  'W-R': {
    id: 'phantomVolley',
    pair: 'W-R',
    icon: '⚡',
    name: 'Phantom Volley',
    accent: '#c084fc',
    desc: 'Arcane-laced barrage: 12 lightning dmg (16 at A+) to up to 3 foes in sight + chips −2 Poise.',
  },
  'W-C': {
    id: 'astralSanctum',
    pair: 'W-C',
    icon: '✨',
    name: 'Astral Sanctum',
    accent: '#fde047',
    desc: 'Radiant convergence: 13 radiant dmg (17 at A+) to foes within 3 tiles & restore 10 HP to all allies.',
  },
  'R-C': {
    id: 'shadowBenediction',
    pair: 'R-C',
    icon: '🌒',
    name: 'Shadow Benediction',
    accent: '#34d399',
    desc: 'Swift blessing: heal pair 12 HP, grant +10 ft stride, and strike nearest foe for 14 radiant dmg (18 at A+).',
  },
};

export const SUPPORT_SKITS = {
  'F-W': [
    {
      rank: 'C',
      title: 'Steel & Sparks',
      lines: [
        ['Brannoc', 'Your fireballs singed my pauldron again, Ilsa.'],
        ['Ilsa', 'Only because you insist on standing where the goblins cluster.'],
        ['Brannoc', 'Fair point. Next time, aim right over my shield rim.'],
      ],
    },
    {
      rank: 'B',
      title: 'The Runic Vow',
      lines: [
        ['Ilsa', 'Hold out your blade. Let me bind a spark sigil along the fuller.'],
        ['Brannoc', 'It hums like thunder before a storm. Ready to test it?'],
        ['Ilsa', 'On your mark, vanguard — Runic Cataclysm is ours.'],
      ],
    },
  ],
  'F-R': [
    {
      rank: 'C',
      title: 'High & Low',
      lines: [
        ['Wren', 'You swing loud enough to wake the whole ossuary, Brannoc.'],
        ['Brannoc', 'Which leaves every spine turned right toward your daggers.'],
        ['Wren', 'Heh. Never change, tin-man.'],
      ],
    },
    {
      rank: 'B',
      title: 'Twin Execution',
      lines: [
        ['Brannoc', 'When I crack their shield wall, step inside my guard.'],
        ['Wren', 'One heartbeat later, the mark drops before it can swing back.'],
        ['Brannoc', 'No quarry survives both of us at once.'],
      ],
    },
  ],
  'F-C': [
    {
      rank: 'C',
      title: 'Scars of the Watch',
      lines: [
        ['Maela', 'Sit still while I mend that collarbone, Brannoc.'],
        ['Brannoc', 'Save your prayers for the crypt ahead — I can take another blow.'],
        ['Maela', 'You only stand because I refuse to let you fall.'],
      ],
    },
    {
      rank: 'B',
      title: 'Bulwark Oath',
      lines: [
        ['Brannoc', 'Your ward held when the ogre’s club came down.'],
        ['Maela', 'Stand shoulder to shoulder with me and the whole warband stands unbroken.'],
        ['Brannoc', 'By shield and dawn, we hold the line.'],
      ],
    },
  ],
  'W-R': [
    {
      rank: 'C',
      title: 'Sleight of Hand',
      lines: [
        ['Wren', 'That misty step trick — could you teach me how to vanish like that?'],
        ['Ilsa', 'Only if you stop palming my spell components at camp.'],
        ['Wren', 'Borrowing! And I always return the shiny ones.'],
      ],
    },
    {
      rank: 'B',
      title: 'Phantom Volley',
      lines: [
        ['Ilsa', 'Mark three shadows in the dark; my lightning will follow your bolts.'],
        ['Wren', 'Three targets, one breath. Watch the cistern light up.'],
        ['Ilsa', 'Precision and storm — my favorite pairing.'],
      ],
    },
  ],
  'W-C': [
    {
      rank: 'C',
      title: 'Two Kinds of Light',
      lines: [
        ['Maela', 'Arcane fire burns fast, Ilsa, yet leaves the dark colder after.'],
        ['Ilsa', 'Then pair it with your radiance and neither shadow nor bone endures.'],
        ['Maela', 'Wisdom from a scholar — miracles truly happen.'],
      ],
    },
    {
      rank: 'B',
      title: 'Astral Sanctum',
      lines: [
        ['Ilsa', 'Weave your prayer around my sigil and the dome will sear every undead nearby.'],
        ['Maela', 'While knitting our friends’ wounds in the same breath.'],
        ['Ilsa', 'Let the crypt witness Astral Sanctum.'],
      ],
    },
  ],
  'R-C': [
    {
      rank: 'C',
      title: 'Mercy in the Dark',
      lines: [
        ['Wren', 'You patch up a cutthroat without asking for a tithe, Maela?'],
        ['Maela', 'Every step you scout saves four lives behind you, Wren.'],
        ['Wren', '…Alright. Next chest I crack, half goes to the village temple.'],
      ],
    },
    {
      rank: 'B',
      title: 'Shadow Benediction',
      lines: [
        ['Maela', 'Take this dawn-blessed oil on your blade — it cuts clean through wraiths.'],
        ['Wren', 'Fast feet, bright steel, and zero mercy for ambushers.'],
        ['Maela', 'Walk swiftly, friend.'],
      ],
    },
  ],
};

function defaultState() {
  return {
    // Starter bonds so players can immediately read a Campfire Skit & try a Duo Ultimate!
    points: { 'F-W': 3, 'F-C': 2, 'F-R': 1, 'W-R': 1, 'W-C': 0, 'R-C': 0 },
    watched: [], // e.g. ['F-W:C']
  };
}

export function loadDuoBonds() {
  const base = defaultState();
  try {
    if (typeof localStorage === 'undefined') return base;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const points = { ...base.points };
    for (const k of PAIR_ORDER) {
      if (typeof parsed?.points?.[k] === 'number') {
        points[k] = Math.max(0, Math.min(10, Math.floor(parsed.points[k])));
      }
    }
    const watched = Array.isArray(parsed?.watched) ? [...new Set(parsed.watched.map(String))] : [];
    return { points, watched };
  } catch {
    return base;
  }
}

export function saveDuoBonds(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

/** Add bond points for a hero pair (`a`, `b` slot codes) and persist. */
export function gainDuoBond(a, b, delta = 1) {
  const k = bondKey(a, b);
  if (!k || delta <= 0) return loadDuoBonds();
  const st = loadDuoBonds();
  st.points[k] = Math.min(10, (st.points[k] ?? 0) + delta);
  return saveDuoBonds(st);
}

/** Mark a campfire support skit watched; returns `{ newlyWatched, shards, seasonXp }`. */
export function markSkitWatched(pairKey, rank) {
  const id = `${pairKey}:${rank}`;
  const st = loadDuoBonds();
  if (st.watched.includes(id)) return { newlyWatched: false, shards: 0, seasonXp: 0, state: st };
  st.watched.push(id);
  saveDuoBonds(st);
  return { newlyWatched: true, shards: 10, seasonXp: 30, state: st };
}

/** Find available Duo Ultimates for the active hero (`unit`) given live `game` & bond points. */
export function availableDuoUltimates(game, unit, bondsState = loadDuoBonds()) {
  if (!game || !unit || unit.team !== 'heroes' || !unit.alive || unit.servant) return [];
  if (game.duoUsed) return [];
  const out = [];
  const allies = game.living('heroes').filter((a) => a !== unit && !a.servant);
  for (const partner of allies) {
    const k = bondKey(unit.slot, partner.slot);
    if (!k) continue;
    const pts = bondsState.points[k] ?? 0;
    const rank = bondRankFor(pts);
    if (pts < 3) continue; // Rank B required
    if (gridDistance(unit, partner) > 2) continue; // Must stand within 2 tiles (10 ft)
    const tech = DUO_TECHNIQUES[k];
    if (tech) out.push({ pair: k, tech, partner, rank: rank.rank, empowered: pts >= 6 });
  }
  return out;
}

/** Execute a once-per-fight Duo Ultimate directly on `game`, returning a rich result payload. */
export function executeDuoUltimate(game, unit, partner, pairKey, bondsState = loadDuoBonds()) {
  if (!game || game.over || game.duoUsed) return { ok: false, reason: 'Duo Ultimate already spent this fight' };
  if (!unit?.alive || !partner?.alive) return { ok: false, reason: 'Both bonded heroes must be standing' };
  if (gridDistance(unit, partner) > 2) return { ok: false, reason: 'Move within 10 ft of your bonded partner' };
  const tech = DUO_TECHNIQUES[pairKey];
  if (!tech) return { ok: false, reason: 'Unknown Duo Ultimate' };
  const pts = bondsState.points[pairKey] ?? 0;
  if (pts < 3) return { ok: false, reason: 'Requires Bond Rank B' };

  const emp = pts >= 6;
  game.duoUsed = true;
  const foes = game.living('monsters');
  const allies = game.living('heroes').filter((h) => !h.servant);
  const hits = [];
  const healed = [];

  if (tech.id === 'runicCataclysm') {
    const dmg = emp ? 18 : 14;
    const near = foes.filter((f) => gridDistance(unit, f) <= 3 || gridDistance(partner, f) <= 3);
    const targets = near.length ? near : foes.slice(0, 2);
    game.cause = tech.name;
    game.via = 'fire';
    for (const t of targets) {
      game.applyDamage(t, dmg, unit);
      if (t.alive) game.chipPoise?.(t, 2, unit, 'duo');
      hits.push({ unit: t, damage: dmg });
    }
  } else if (tech.id === 'twinExecution') {
    const dmg = emp ? 24 : 18;
    const target = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b))[0] ?? null;
    if (target) {
      game.cause = tech.name;
      game.via = 'weapon';
      game.applyDamage(target, dmg, unit);
      if (target.alive) game.chipPoise?.(target, 3, unit, 'duo');
      hits.push({ unit: target, damage: dmg });
    }
  } else if (tech.id === 'bulwarkOath') {
    const amt = emp ? 16 : 12;
    for (const a of allies) {
      const gained = game.heal(a, amt, unit);
      a.tempHp = Math.max(a.tempHp ?? 0, 10);
      for (const c of ['prone', 'frightened', 'poisoned']) {
        if (a.conditions?.[c]) game.removeCondition(a, c, 'duo');
      }
      healed.push({ unit: a, amount: gained });
    }
  } else if (tech.id === 'phantomVolley') {
    const dmg = emp ? 16 : 12;
    const targets = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b)).slice(0, 3);
    game.cause = tech.name;
    game.via = 'lightning';
    for (const t of targets) {
      game.applyDamage(t, dmg, unit);
      if (t.alive) game.chipPoise?.(t, 2, unit, 'duo');
      hits.push({ unit: t, damage: dmg });
    }
  } else if (tech.id === 'astralSanctum') {
    const dmg = emp ? 17 : 13;
    const targets = foes.filter((f) => gridDistance(unit, f) <= 3 || gridDistance(partner, f) <= 3);
    game.cause = tech.name;
    game.via = 'radiant';
    for (const t of targets) {
      game.applyDamage(t, dmg, unit);
      hits.push({ unit: t, damage: dmg });
    }
    for (const a of allies) healed.push({ unit: a, amount: game.heal(a, 10, partner) });
  } else if (tech.id === 'shadowBenediction') {
    const dmg = emp ? 18 : 14;
    healed.push({ unit, amount: game.heal(unit, 12, partner) });
    healed.push({ unit: partner, amount: game.heal(partner, 12, partner) });
    unit.movesLeft = (unit.movesLeft ?? 0) + 2;
    const target = [...foes].sort((a, b) => gridDistance(unit, a) - gridDistance(unit, b))[0] ?? null;
    if (target) {
      game.cause = tech.name;
      game.via = 'radiant';
      game.applyDamage(target, dmg, unit);
      hits.push({ unit: target, damage: dmg });
    }
  }

  gainDuoBond(unit.slot, partner.slot, 1);
  game.addMomentum?.(15, 'duo');
  const result = { ok: true, tech, unit, partner, empowered: emp, hits, healed };
  game.emit?.('duo', result);
  return result;
}
