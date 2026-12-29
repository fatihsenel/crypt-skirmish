// Draft Gauntlet (10-Minute Roguelike Mode): a snappy 5-room roguelike run where you
// draft heroes, magic gear, boss relics, spell scrolls, and high-stakes Cursed Pacts
// from 3-card choices between every room. Pure logic — no DOM, no Three.js.

import { hash, seeded } from './dice.js';
import { HERO_CODES, newCampaign, restedHero } from './campaign.js';
import { ITEMS, RELICS, readsScroll, SCROLLS, attuned, ATTUNE_MAX } from './items.js';
import { TEMPLATES, CLASS_CHOICES, classOf } from './units.js';
import { levelById } from './maps.js';
import { RULES } from './elites.js';

export const GAUNTLET_ROOMS = 5;
export const BOSS_RUSH_ROOMS = ['sanctum', 'barrow', 'throne', 'tomb', 'labyrinth', 'hoard'];
export const GAUNTLET_KEY = 'crypt-skirmish:gauntlet';
export const GAUNTLET_BEST_KEY = 'crypt-skirmish:gauntlet-best';

/** Escalating room pools for rooms 1..5 (Room 5 is always an Act Boss). */
export const ROOM_TIERS = [
  ['crypt', 'warren', 'ossuary'],
  ['catacombs', 'vault', 'cistern'],
  ['nest', 'gallery', 'larder'],
  ['halls', 'armory', 'bridge', 'rimegate'],
  ['sanctum', 'barrow', 'throne', 'tomb', 'labyrinth'],
];

/** High-stakes Cursed Pacts: powerful boons paired with real drawbacks and score multipliers. */
export const PACTS = {
  bloodPact: {
    id: 'bloodPact',
    name: 'Pact of Blood',
    boon: '+2 spell damage & +1 spell DC',
    curse: 'Casting a levelled spell costs 4 HP (min 1 HP).',
    scoreMult: 0.25,
  },
  glassEdge: {
    id: 'glassEdge',
    name: 'Pact of the Glass Edge',
    boon: '+3 damage on all weapon attacks',
    curse: 'All heroes suffer −2 AC.',
    scoreMult: 0.25,
  },
  vowOfGreed: {
    id: 'vowOfGreed',
    name: 'Vow of Greed',
    boon: '+40% Gauntlet score multiplier',
    curse: 'All monsters gain +1 to hit.',
    scoreMult: 0.40,
  },
  berserkVow: {
    id: 'berserkVow',
    name: 'Vow of the Berserker',
    boon: '+2 to hit with melee weapons',
    curse: 'All healing received by heroes is halved.',
    scoreMult: 0.25,
  },
  arcaneOverload: {
    id: 'arcaneOverload',
    name: 'Pact of Arcane Overload',
    boon: '+1 1st-level spell slot at the start of every room',
    curse: 'All heroes lose 15% of their max HP.',
    scoreMult: 0.25,
  },
  ironShackles: {
    id: 'ironShackles',
    name: 'Pact of Iron Shackles',
    boon: '+2 AC & immune to being knocked prone',
    curse: 'All heroes lose 10 ft of movement speed.',
    scoreMult: 0.20,
  },
  volatileCorpses: {
    id: 'volatileCorpses',
    name: 'Pact of Volatile Corpses',
    boon: 'Slain enemies explode for 1d8 fire to adjacent foes',
    curse: 'Adjacent allies are caught in the blast too.',
    scoreMult: 0.30,
  },
  staticAura: {
    id: 'staticAura',
    name: 'Pact of the Storm Conduit',
    boon: 'Deal 3 lightning to adjacent foes at the start of each hero’s turn',
    curse: 'Heroes take +2 extra damage from enemy critical hits.',
    scoreMult: 0.25,
  },
  bloodlust: {
    id: 'bloodlust',
    name: 'Pact of Bloodlust',
    boon: 'Slaying an enemy grants +10 ft movement & heals 4 HP',
    curse: 'Heroes start every room at 85% HP.',
    scoreMult: 0.25,
  },
  glassCannon: {
    id: 'glassCannon',
    name: 'Pact of the Fragile Crown',
    boon: 'Heroes crit on 19–20 and deal +25% critical damage',
    curse: 'All incoming enemy damage is increased by +1.',
    scoreMult: 0.30,
  },
};

const GEAR_POOL = [
  'weaponPlus1',
  'weaponPlus2',
  'ringProtection',
  'cloakProtection',
  'gauntletsOgre',
  'amuletHealth',
  'periaptPoison',
  'periaptWounds',
];

export const GAUNTLET_RELICS = {
  stormRod: {
    name: 'Stormcaller Rod',
    desc: 'Electrified water arcs up to 32 tiles and deals 3d6 lightning (+1d6 bonus).',
  },
  tinderbox: {
    name: 'Tinderbox Charm',
    desc: 'Every hero starts each room with +1 Oil Flask, and ignited grease/oil deals 3d6 fire.',
  },
  cryoLens: {
    name: 'Cryo Lens',
    desc: 'Ice Storm freezes connected water puddles (up to 16 tiles), and melting ice deals 1d6 steam damage to foes on it.',
  },
};

export const ALL_RELICS = { ...RELICS, ...GAUNTLET_RELICS };

const RELIC_IDS = Object.keys(ALL_RELICS);
const PACT_IDS = Object.keys(PACTS);

function pickFrom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** Pick 5 escalating rooms deterministically from `seed`. */
export function gauntletRooms(seed) {
  const rng = seeded(hash(`gauntlet:rooms:${seed}`));
  return ROOM_TIERS.map((tier) => pickFrom(rng, tier));
}

/** Create a brand-new Draft Gauntlet run state (starts in opening draft before Room 1). */
export function newGauntlet(seed = Math.floor(Math.random() * 1e9)) {
  const base = newCampaign('normal');
  const rooms = gauntletRooms(seed);
  return {
    mode: 'gauntlet',
    variant: 'gauntlet',
    seed,
    rules: RULES,
    rooms,
    roomIndex: 0,      // 0..4 (current room to fight)
    cleared: 0,        // rooms won so far (0..5)
    phase: 'draft',    // 'draft' | 'fight' | 'won' | 'lost'
    step: 0,           // increments after each draft pick (for deterministic card rolls)
    rerolls: 1,        // 1 draft reroll per run
    rerollOffset: 0,
    party: base.party,
    relics: [],
    pacts: [],
    rounds: 0,
    downed: 0,
    dmgTaken: 0,
    history: [],       // drafted card titles for run summary
  };
}

/** Create a 6-boss Boss Rush run (all 6 Act bosses back-to-back, starting at Level 5). */
export function newBossRush(seed = Math.floor(Math.random() * 1e9)) {
  const run = newGauntlet(seed);
  run.variant = 'bossRush';
  run.rooms = [...BOSS_RUSH_ROOMS];
  for (const code of HERO_CODES) {
    run.party[code].level = 5;
    const fresh = restedHero(code, run.party[code]);
    run.party[code].hp = fresh.maxHp;
    run.party[code].slots = { ...fresh.slots };
    if (fresh.layOnHands != null) run.party[code].layOnHands = fresh.layOnHands;
  }
  return run;
}

/** Spend 1 reroll to generate a fresh set of 3 draft cards for the current step. */
export function rerollDraft(prev) {
  if (!((prev.rerolls ?? 0) > 0)) return prev;
  const run = structuredClone(prev);
  run.rerolls -= 1;
  run.rerollOffset = (run.rerollOffset ?? 0) + 1;
  return run;
}

/** Enter (or continue) Overdrive Endless Gauntlet after clearing Room 5 / Boss 6. */
export function enterOverdrive(prev) {
  const run = structuredClone(prev);
  run.overdrive = (run.overdrive ?? 0) + 1;
  const rng = seeded(hash(`gauntlet:overdrive:${run.seed}:${run.overdrive}`));
  const nextBoss = pickFrom(rng, BOSS_RUSH_ROOMS);
  run.rooms.push(nextBoss);
  run.roomIndex = run.rooms.length - 1;
  run.rerolls = (run.rerolls ?? 0) + 1;
  // Restore party for the next Overdrive boss floor
  const healRatio = run.relics.includes('jar') ? 0.75 : 0.6;
  for (const code of HERO_CODES) {
    const rec = run.party[code];
    rec.level = 8;
    const fresh = restedHero(code, rec);
    const curHp = rec.alive ? Math.max(1, rec.hp ?? 1) : 1;
    rec.hp = Math.min(fresh.maxHp, curHp + Math.ceil((fresh.maxHp - curHp) * healRatio));
    rec.alive = true;
    rec.slots = { ...fresh.slots };
    if (fresh.layOnHands != null) rec.layOnHands = fresh.layOnHands;
  }
  run.phase = 'draft';
  return run;
}

/** Current room level object for a gauntlet run. */
export function currentGauntletRoom(run) {
  const id = run.rooms[Math.min(run.roomIndex, run.rooms.length - 1)];
  return levelById(id);
}

/** Find the best hero slot for a piece of magic gear (respecting attunement cap). */
function bestHeroForGear(party, itemId) {
  const item = ITEMS[itemId];
  const needsAttune = !!item?.attune;
  const candidates = HERO_CODES.filter((code) => {
    const rec = party[code];
    if (!rec || rec.dead) return false;
    if (rec.items.includes(itemId)) return false;
    if (needsAttune && attuned(rec.items) >= ATTUNE_MAX) return false;
    return true;
  });
  if (!candidates.length) return null;
  if (itemId === 'weaponPlus1' || itemId === 'weaponPlus2' || itemId === 'gauntletsOgre') {
    return candidates.find((c) => c === 'F' || c === 'R') ?? candidates[0];
  }
  return candidates[0];
}

/** Build a Hero Swap card for a random slot that isn't already on that alternate class. */
function makeHeroCard(run, rng) {
  const slot = pickFrom(rng, HERO_CODES);
  const curCls = classOf(slot, run.party[slot]);
  const alts = (CLASS_CHOICES[slot] ?? [slot]).filter((c) => c !== curCls);
  if (!alts.length) return null;
  const nextCls = pickFrom(rng, alts);
  const curName = TEMPLATES[curCls].cls;
  const nextT = TEMPLATES[nextCls];
  return {
    id: `hero:${slot}:${nextCls}`,
    kind: 'hero',
    badge: 'Hero Draft',
    title: `Recruit ${nextT.cls}`,
    subtitle: `Replaces ${curName} (${run.party[slot].name || TEMPLATES[slot].name})`,
    desc: `Swap slot ${slot} to a Lv ${run.party[slot].level} ${nextT.cls} (${nextT.name}) at full HP, plus +1 Healing Potion.`,
    slot,
    cls: nextCls,
  };
}

/** Build a Magic Gear card. */
function makeGearCard(run, rng) {
  const pool = GEAR_POOL.filter((id) => {
    if (run.roomIndex < 2 && id === 'weaponPlus2') return false;
    return !!bestHeroForGear(run.party, id);
  });
  if (!pool.length) return null;
  const itemId = pickFrom(rng, pool);
  const slot = bestHeroForGear(run.party, itemId);
  const item = ITEMS[itemId];
  const hero = TEMPLATES[classOf(slot, run.party[slot])].cls;
  return {
    id: `gear:${itemId}:${slot}`,
    kind: 'gear',
    badge: 'Magic Gear',
    title: item.name,
    subtitle: `Equips on ${hero}`,
    desc: item.desc,
    itemId,
    slot,
  };
}

/** Build a Boss / Elemental Relic card. */
function makeRelicCard(run, rng) {
  const pool = RELIC_IDS.filter((id) => !run.relics.includes(id));
  if (!pool.length) return null;
  const relicId = pickFrom(rng, pool);
  const relic = ALL_RELICS[relicId];
  return {
    id: `relic:${relicId}`,
    kind: 'relic',
    badge: GAUNTLET_RELICS[relicId] ? 'Elemental Relic' : 'Boss Relic',
    title: relic.name,
    subtitle: 'Party-wide passive',
    desc: relic.desc,
    relicId,
  };
}

/** Build a Spell Scrolls & Supplies pack card tailored to the current party's classes. */
function makeSupplyCard(run, rng) {
  const readable = [];
  for (const scrollId of SCROLLS) {
    const slot = HERO_CODES.find((c) => readsScroll(classOf(c, run.party[c]), scrollId));
    if (slot) readable.push({ scrollId, slot });
  }
  const picks = [];
  if (readable.length) {
    const first = pickFrom(rng, readable);
    picks.push(first);
    const rest = readable.filter((r) => r.scrollId !== first.scrollId);
    if (rest.length) picks.push(pickFrom(rng, rest));
  }
  const scrollNames = picks.map((p) => ITEMS[p.scrollId].name.replace('Scroll of ', '')).join(' & ');
  return {
    id: `supply:${run.step}`,
    kind: 'supply',
    badge: 'Arcane Cache',
    title: picks.length ? `Scrolls: ${scrollNames}` : 'Alchemist’s Satchel',
    subtitle: 'Scrolls + Potions + Fire + Oil',
    desc: `${picks.length ? `Gain ${picks.map((p) => ITEMS[p.scrollId].name).join(' and ')}, ` : ''}plus +2 Healing Potions, +2 Alchemist’s Fire & +2 Oil Flasks.`,
    scrolls: picks,
  };
}

/** Build a high-stakes Cursed Pact card. */
function makePactCard(run, rng) {
  const pool = PACT_IDS.filter((id) => !run.pacts.includes(id));
  if (!pool.length) return null;
  const pactId = pickFrom(rng, pool);
  const pact = PACTS[pactId];
  return {
    id: `pact:${pactId}`,
    kind: 'pact',
    badge: `Cursed Pact · +${Math.round(pact.scoreMult * 100)}% Score`,
    title: pact.name,
    subtitle: pact.boon,
    desc: `Curse: ${pact.curse}`,
    pactId,
    boon: pact.boon,
    curse: pact.curse,
    scoreMult: pact.scoreMult,
  };
}

/**
 * Generate the 3 draft choices for the current step of a Draft Gauntlet run.
 * Deterministic from `(run.seed, run.step)`.
 */
export function draftOffers(run) {
  const rng = seeded(hash(`gauntlet:draft:${run.seed}:${run.step}:${run.rerollOffset ?? 0}`));
  const cards = [];

  // Slot 1: Opening draft prioritizes a Hero Swap; later drafts alternate Gear & Hero Swap
  const c1 = (run.step === 0 || rng() < 0.45)
    ? (makeHeroCard(run, rng) ?? makeGearCard(run, rng))
    : (makeGearCard(run, rng) ?? makeHeroCard(run, rng));
  if (c1) cards.push(c1);

  // Slot 2: Boss Relic or Arcane Cache (scrolls + potions + alchemist's fire)
  const c2 = (run.step % 2 === 1 || rng() < 0.55)
    ? (makeRelicCard(run, rng) ?? makeSupplyCard(run, rng))
    : makeSupplyCard(run, rng);
  if (c2) cards.push(c2);

  // Slot 3: High-Stakes Cursed Pact (or fallback to Relic/Gear)
  const c3 = makePactCard(run, rng) ?? makeRelicCard(run, rng) ?? makeSupplyCard(run, rng);
  if (c3) cards.push(c3);

  return cards;
}

/** Apply a drafted card to `run`, returning a new run state ready for the next fight. */
export function applyDraftPick(prev, card) {
  const run = structuredClone(prev);
  if (card.kind === 'hero') {
    const old = run.party[card.slot];
    const nextRec = {
      level: old.level,
      cls: card.cls,
      name: TEMPLATES[card.cls].name,
      items: [...old.items],
      potions: (old.potions ?? 0) + 1,
      flasks: old.flasks ?? 0,
      caltrops: old.caltrops ?? 0,
      scrolls: [],
    };
    const fresh = restedHero(card.slot, nextRec);
    nextRec.hp = fresh.maxHp;
    nextRec.alive = true;
    nextRec.slots = { ...fresh.slots };
    if (fresh.layOnHands != null) nextRec.layOnHands = fresh.layOnHands;
    run.party[card.slot] = nextRec;
  } else if (card.kind === 'gear') {
    const rec = run.party[card.slot];
    if (rec && !rec.items.includes(card.itemId)) {
      rec.items.push(card.itemId);
      // Amulet of Health increases max HP immediately
      const fresh = restedHero(card.slot, rec);
      if (card.itemId === 'amuletHealth') rec.hp = fresh.maxHp;
    }
  } else if (card.kind === 'relic') {
    if (!run.relics.includes(card.relicId)) run.relics.push(card.relicId);
  } else if (card.kind === 'supply') {
    for (const { scrollId, slot } of card.scrolls ?? []) {
      const rec = run.party[slot];
      if (rec) (rec.scrolls ??= []).push(scrollId);
    }
    // Distribute +2 potions and +2 flasks across living heroes
    for (let i = 0; i < 2; i++) {
      const pSlot = HERO_CODES[i % HERO_CODES.length];
      const fSlot = HERO_CODES[(i + 2) % HERO_CODES.length];
      run.party[pSlot].potions = (run.party[pSlot].potions ?? 0) + 1;
      run.party[fSlot].flasks = (run.party[fSlot].flasks ?? 0) + 1;
      run.party[fSlot].oils = (run.party[fSlot].oils ?? 0) + 1;
    }
  } else if (card.kind === 'pact') {
    if (!run.pacts.includes(card.pactId)) run.pacts.push(card.pactId);
  }
  run.history.push(card.title);
  run.step += 1;
  run.phase = 'fight';
  return run;
}

/**
 * Advance the gauntlet after a room finishes.
 * `summary`: { won, rounds, downed, dmgTaken, party } (where `party` is `game.exportParty()`).
 */
export function afterGauntletRoom(prev, { won, rounds = 0, downed = 0, dmgTaken = 0, party = null }) {
  const run = structuredClone(prev);
  run.rounds += rounds;
  run.downed += downed;
  run.dmgTaken += dmgTaken;
  if (party) {
    for (const code of HERO_CODES) {
      if (party[code]) run.party[code] = { ...run.party[code], ...party[code] };
    }
  }
  if (!won) {
    run.phase = 'lost';
    return run;
  }
  run.cleared += 1;
  if (run.overdrive) {
    return enterOverdrive(run);
  }
  if (run.cleared >= run.rooms.length) {
    run.phase = 'won';
    return run;
  }
  // Level up every hero by +1 (3 -> 4 -> 5 -> 6 -> 7) and take a snappy between-room rest
  const healRatio = run.relics.includes('jar') ? 0.75 : 0.5;
  for (const code of HERO_CODES) {
    const rec = run.party[code];
    rec.level = Math.min(8, (rec.level ?? 3) + 1);
    const fresh = restedHero(code, rec);
    const curHp = rec.alive ? Math.max(1, rec.hp ?? 1) : 1;
    const healed = curHp + Math.ceil((fresh.maxHp - curHp) * healRatio);
    rec.hp = Math.min(fresh.maxHp, healed);
    rec.alive = true;
    // Restore spell slots & Lay on Hands for the next gauntlet room so every fight is explosive
    rec.slots = { ...fresh.slots };
    if (fresh.layOnHands != null) rec.layOnHands = fresh.layOnHands;
  }
  run.roomIndex += 1;
  run.phase = 'draft';
  return run;
}

/** Score multiplier from active Cursed Pacts + Overdrive floors (+0.50x each). */
export function pactMultiplier(pacts = [], overdrive = 0) {
  return 1 + pacts.reduce((sum, id) => sum + (PACTS[id]?.scoreMult ?? 0), 0) + overdrive * 0.5;
}

/** Calculate final Draft Gauntlet score and breakdown. */
export function gauntletScore(run) {
  const roomsPts = run.cleared * 1000;
  const victoryPts = run.phase === 'won' || (run.overdrive ?? 0) > 0 ? 1500 : 0;
  const speedPts = run.cleared > 0 ? Math.max(0, 1200 - run.rounds * 35) : 0;
  const penalty = run.downed * 250 + Math.floor(run.dmgTaken * 2);
  const base = Math.max(0, roomsPts + victoryPts + speedPts - penalty);
  const mult = pactMultiplier(run.pacts, run.overdrive ?? 0);
  const total = Math.round(base * mult);
  return { total, base, mult, roomsPts, victoryPts, speedPts, penalty };
}

/** Local storage helpers (safe when storage is blocked). */
export function saveGauntlet(run) {
  try { localStorage.setItem(GAUNTLET_KEY, JSON.stringify(run)); } catch { /* ignore */ }
}

export function loadGauntlet() {
  try {
    const raw = localStorage.getItem(GAUNTLET_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data?.mode === 'gauntlet' && Array.isArray(data.rooms) ? data : null;
  } catch { return null; }
}

export function clearGauntlet() {
  try { localStorage.removeItem(GAUNTLET_KEY); } catch { /* ignore */ }
}

export function loadBestGauntlet() {
  try {
    const raw = localStorage.getItem(GAUNTLET_BEST_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return typeof data?.score === 'number' ? data : null;
  } catch { return null; }
}

export function saveBestGauntlet(entry) {
  const prev = loadBestGauntlet();
  if (prev && prev.score >= entry.score) return prev;
  try { localStorage.setItem(GAUNTLET_BEST_KEY, JSON.stringify(entry)); } catch { /* ignore */ }
  return entry;
}
