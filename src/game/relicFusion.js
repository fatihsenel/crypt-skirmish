// Item 1: Relic Fusion & Cursed Tarot Alchemy Table.
// Fuse pairs of relics & cursed tarot cards into 12 Mythic Hybrid Artifacts with live combat passives.
// Zero dice.js / DOM dependencies so title bundle stays at 80 kB.

const STORE_KEY = 'crypt-skirmish:relic-fusion';

export const FUSION_COST = 15; // Runeshards per transmutation
export const MAX_EQUIPPED_FUSIONS = 2;

export const ALCHEMY_COMPONENTS = {
  ember:   { id: 'ember',   icon: '🔥', name: 'Ember Signet',      tag: 'Fire Relic',    accent: '#ff8a3d' },
  frost:   { id: 'frost',   icon: '❄',  name: 'Frostbrand Shard',  tag: 'Frost Relic',   accent: '#60c8ff' },
  storm:   { id: 'storm',   icon: '⚡', name: 'Stormcoil Conduit', tag: 'Storm Relic',   accent: '#a855f7' },
  blood:   { id: 'blood',   icon: '🩸', name: 'Vampiric Fang',     tag: 'Blood Relic',   accent: '#ff5c77' },
  thorn:   { id: 'thorn',   icon: '🛡', name: 'Thorn Aegis',       tag: 'Ward Relic',    accent: '#34d399' },
  shadow:  { id: 'shadow',  icon: '🌒', name: 'Umbral Veil',       tag: 'Shadow Relic',  accent: '#94a3b8' },
  radiant: { id: 'radiant', icon: '✨', name: 'Dawn Chalice',      tag: 'Radiant Relic', accent: '#fde047' },
  cursed:  { id: 'cursed',  icon: '🃏', name: 'Cursed Tarot',      tag: 'Cursed Arcana', accent: '#e879f9', cursed: true },
};

export const COMPONENT_ORDER = Object.keys(ALCHEMY_COMPONENTS);

export const FUSION_RECIPES = [
  {
    id: 'steamBurstBand',
    pair: ['ember', 'frost'],
    icon: '💨',
    name: 'Steam-Burst Band',
    accent: '#7dd3fc',
    cursed: false,
    desc: '+2 weapon & spell damage and +10% starting Party Momentum.',
    mods: { dmgBonus: 2, momentum: 10 },
  },
  {
    id: 'plasmaCatalyst',
    pair: ['ember', 'storm'],
    icon: '🌩',
    name: 'Plasma Catalyst',
    accent: '#c084fc',
    cursed: false,
    desc: '+20% starting Party Momentum and +2 damage on all attacks & spells.',
    mods: { dmgBonus: 2, momentum: 20 },
  },
  {
    id: 'cinderLeechRing',
    pair: ['ember', 'blood'],
    icon: '🔥',
    name: 'Cinder Leech Ring',
    accent: '#fb923c',
    cursed: false,
    desc: '+1 all damage and heal +3 HP on every kill.',
    mods: { dmgBonus: 1, killHeal: 3 },
  },
  {
    id: 'brimstoneArcana',
    pair: ['ember', 'cursed'],
    icon: '☄',
    name: 'Brimstone Arcana',
    accent: '#f43f5e',
    cursed: true,
    desc: 'CURSED: +4 weapon & spell damage; heroes begin combat scorched (−2 HP).',
    mods: { dmgBonus: 4, startHpDelta: -2 },
  },
  {
    id: 'tempestPrism',
    pair: ['frost', 'storm'],
    icon: '🧊',
    name: 'Tempest Prism',
    accent: '#38bdf8',
    cursed: false,
    desc: '+1 AC and +2 attack/spell damage for every hero.',
    mods: { ac: 1, dmgBonus: 2 },
  },
  {
    id: 'glacialBulwark',
    pair: ['frost', 'thorn'],
    icon: '❄',
    name: 'Glacial Bulwark',
    accent: '#93c5fd',
    cursed: false,
    desc: '+1 AC and +8 Temporary HP for every hero at fight start.',
    mods: { ac: 1, tempHp: 8 },
  },
  {
    id: 'voltStepMantle',
    pair: ['storm', 'shadow'],
    icon: '⚡',
    name: 'Volt-Step Mantle',
    accent: '#a78bfa',
    cursed: false,
    desc: '+5 ft movement speed (+1 tile) and +1 to-hit for every hero.',
    mods: { speed: 1, toHit: 1 },
  },
  {
    id: 'sanguineAegis',
    pair: ['blood', 'thorn'],
    icon: '🩸',
    name: 'Sanguine Aegis',
    accent: '#fb7185',
    cursed: false,
    desc: '+8 Max HP and +6 Temporary HP for every hero at fight start.',
    mods: { maxHp: 8, tempHp: 6 },
  },
  {
    id: 'nightfangTalisman',
    pair: ['blood', 'shadow'],
    icon: '🗡',
    name: 'Nightfang Talisman',
    accent: '#e879f9',
    cursed: false,
    desc: '+1 to-hit, +2 weapon damage, and heal +2 HP on kill.',
    mods: { toHit: 1, dmgBonus: 2, killHeal: 2 },
  },
  {
    id: 'reapersTarot',
    pair: ['shadow', 'cursed'],
    icon: '🃏',
    name: "Reaper's Tarot",
    accent: '#d946ef',
    cursed: true,
    desc: 'CURSED: +3 damage and +2 to-hit for all heroes; −1 AC (glass reaper).',
    mods: { dmgBonus: 3, toHit: 2, ac: -1 },
  },
  {
    id: 'seraphicCrest',
    pair: ['radiant', 'thorn'],
    icon: '☀',
    name: 'Seraphic Crest',
    accent: '#fde047',
    cursed: false,
    desc: '+1 AC, +6 Max HP, and +1 bonus Healing Potion for the frontline.',
    mods: { ac: 1, maxHp: 6, bonusPotion: 1 },
  },
  {
    id: 'sovereignsEclipse',
    pair: ['radiant', 'cursed'],
    icon: '👑',
    name: "Sovereign's Eclipse",
    accent: '#f59e0b',
    cursed: true,
    desc: 'CURSED: +25% starting Momentum, +2 damage, +5 ft stride; −2 starting HP.',
    mods: { momentum: 25, dmgBonus: 2, speed: 1, startHpDelta: -2 },
  },
];

export const FUSION_BY_ID = Object.fromEntries(FUSION_RECIPES.map((r) => [r.id, r]));

export function pairId(a, b) {
  return [a, b].sort().join('+');
}

/** Look up a deterministic Mythic Hybrid recipe for two component IDs (`a`, `b`), or null. */
export function findFusionRecipe(a, b) {
  if (!a || !b || a === b) return null;
  const target = pairId(a, b);
  return FUSION_RECIPES.find((r) => pairId(r.pair[0], r.pair[1]) === target) ?? null;
}

function defaultState() {
  return {
    // Players start with 5 starter essences + 1 unlocked hybrid so they can fuse & equip right away!
    unlockedComponents: ['ember', 'frost', 'storm', 'blood', 'thorn', 'shadow', 'radiant', 'cursed'],
    crafted: ['steamBurstBand'],
    equipped: ['steamBurstBand'],
  };
}

export function loadFusionState() {
  const base = defaultState();
  try {
    if (typeof localStorage === 'undefined') return base;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    const crafted = Array.isArray(parsed?.crafted)
      ? [...new Set(parsed.crafted.filter((id) => FUSION_BY_ID[id]))]
      : base.crafted;
    const equipped = Array.isArray(parsed?.equipped)
      ? [...new Set(parsed.equipped.filter((id) => crafted.includes(id)))].slice(0, MAX_EQUIPPED_FUSIONS)
      : base.equipped.filter((id) => crafted.includes(id));
    return {
      unlockedComponents: base.unlockedComponents,
      crafted,
      equipped,
    };
  } catch {
    return base;
  }
}

export function saveFusionState(st) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORE_KEY, JSON.stringify(st));
  } catch { /* private mode */ }
  return st;
}

/** Transmute two components into a Mythic Hybrid Artifact (costs `FUSION_COST` Runeshards if newly crafted). */
export function craftFusion(a, b, shards = 0) {
  const recipe = findFusionRecipe(a, b);
  if (!recipe) return { ok: false, reason: 'No known alchemy recipe for that pair — try another combination!' };
  const st = loadFusionState();
  if (st.crafted.includes(recipe.id)) {
    return { ok: true, alreadyCrafted: true, cost: 0, recipe, state: st };
  }
  if (shards < FUSION_COST) {
    return { ok: false, reason: `Need ${FUSION_COST} Runeshards to transmute ${recipe.name}` };
  }
  st.crafted.push(recipe.id);
  if (st.equipped.length < MAX_EQUIPPED_FUSIONS) st.equipped.push(recipe.id);
  saveFusionState(st);
  return { ok: true, alreadyCrafted: false, cost: FUSION_COST, recipe, state: st };
}

/** Toggle a crafted Mythic Hybrid equipped/unequipped (up to 2 equipped). */
export function toggleEquipFusion(id) {
  const st = loadFusionState();
  if (!st.crafted.includes(id)) return { ok: false, reason: 'Fuse this artifact first', state: st };
  if (st.equipped.includes(id)) {
    st.equipped = st.equipped.filter((x) => x !== id);
  } else {
    if (st.equipped.length >= MAX_EQUIPPED_FUSIONS) st.equipped.shift();
    st.equipped.push(id);
  }
  saveFusionState(st);
  return { ok: true, equipped: st.equipped.includes(id), state: st };
}

/**
 * Apply equipped Mythic Hybrid passives to a live `Game` instance (called on live fights, never historical replays).
 * Returns `{ applied: FusionRecipe[], killHeal: number }`.
 */
export function applyFusionPassives(game, equippedIds = loadFusionState().equipped) {
  if (!game || !equippedIds?.length) return { applied: [], killHeal: 0 };
  const heroes = (game.units ?? []).filter((u) => u.team === 'heroes' && u.alive && !u.servant);
  const applied = [];
  let killHeal = 0;

  for (const id of equippedIds.slice(0, MAX_EQUIPPED_FUSIONS)) {
    const rec = FUSION_BY_ID[id];
    if (!rec) continue;
    applied.push(rec);
    const m = rec.mods ?? {};
    if (m.momentum) game.addMomentum?.(m.momentum, 'fusion');
    if (m.killHeal) killHeal += m.killHeal;
    for (const h of heroes) {
      if (m.ac) h.ac = Math.max(10, (h.ac ?? 12) + m.ac);
      if (m.maxHp) { h.maxHp += m.maxHp; h.hp += m.maxHp; }
      if (m.tempHp) h.tempHp = Math.max(h.tempHp ?? 0, (h.tempHp ?? 0) + m.tempHp);
      if (m.speed) { h.speed = (h.speed ?? 6) + m.speed; h.movesLeft = (h.movesLeft ?? h.speed) + m.speed; }
      if (m.startHpDelta) h.hp = Math.max(1, h.hp + m.startHpDelta);
      if (m.dmgBonus) h.fusionDmgBonus = (h.fusionDmgBonus ?? 0) + m.dmgBonus;
      if (m.toHit) {
        for (const atk of h.attacks ?? []) atk.bonus = (atk.bonus ?? 0) + m.toHit;
      }
    }
    if (m.bonusPotion && heroes[0]) {
      heroes[0].potions = (heroes[0].potions ?? 0) + m.bonusPotion;
    }
  }

  if (killHeal > 0) {
    game.on?.('kill', ({ killer }) => {
      if (killer?.team === 'heroes' && killer.alive && !killer.servant) {
        game.heal?.(killer, killHeal, killer);
      }
    });
  }

  return { applied, killHeal };
}
