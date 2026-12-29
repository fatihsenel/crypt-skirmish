// 3-Tier Hero Talent Trees (RULES 17): build-defining passives unlocked at Levels 3, 5, and 7.
// Pure logic + safe localStorage persistence. Zero DOM / Three.js.

import { HERO_CODES } from './campaign.js';

export const TALENTS_KEY = 'crypt-skirmish:talents';

export const TALENT_TREES = {
  F: {
    label: 'Vanguard (Fighter · Paladin · Barbarian)',
    tiers: [
      {
        level: 3,
        choices: [
          { id: 'shieldBash', name: 'Shield Bash', desc: '+1 AC; shoving a foe also deals 1d4 bludgeoning damage.' },
          { id: 'cleaveMomentum', name: 'Cleave Momentum', desc: '+2 melee weapon damage when adjacent to 2 or more foes.' },
        ],
      },
      {
        level: 5,
        choices: [
          { id: 'aegisRiposte', name: 'Aegis Riposte', desc: 'Taking a melee hit reflects 3 thorns damage back at the attacker.' },
          { id: 'executioner', name: 'Executioner', desc: '+3 weapon damage against foes below half HP.' },
        ],
      },
      {
        level: 7,
        choices: [
          { id: 'unbreakable', name: 'Unbreakable', desc: '+10 maximum HP at the start of every fight.' },
          { id: 'relentlessFury', name: 'Relentless Fury', desc: '+1 to hit with weapons and critical hits on 19–20.' },
        ],
      },
    ],
  },
  W: {
    label: 'Arcanist (Wizard · Warlock · Sorcerer)',
    tiers: [
      {
        level: 3,
        choices: [
          { id: 'elementalMastery', name: 'Elemental Mastery', desc: '+1 spell save DC on all spells and elemental combos.' },
          { id: 'spellguard', name: 'Spellguard', desc: '+2 AC while concentrating on a spell.' },
        ],
      },
      {
        level: 5,
        choices: [
          { id: 'overchannel', name: 'Overchannel', desc: '+3 bonus damage on levelled area and line spells.' },
          { id: 'arcaneSurge', name: 'Arcane Surge', desc: '+1 extra 1st-level spell slot at the start of every fight.' },
        ],
      },
      {
        level: 7,
        choices: [
          { id: 'chainResonance', name: 'Chain Resonance', desc: '+2 bonus damage on cantrips and spell attacks.' },
          { id: 'manaShield', name: 'Mana Shield', desc: 'Begin every fight with 8 temporary HP.' },
        ],
      },
    ],
  },
  R: {
    label: 'Skirmisher (Rogue · Ranger · Monk)',
    tiers: [
      {
        level: 3,
        choices: [
          { id: 'fleetfoot', name: 'Fleetfoot', desc: '+10 ft movement speed (+2 tiles per turn).' },
          { id: 'viperStrike', name: 'Viper Strike', desc: '+2 weapon damage against any already-wounded foe.' },
        ],
      },
      {
        level: 5,
        choices: [
          { id: 'shadowReflex', name: 'Shadow Reflex', desc: '+2 AC during Round 1 of every fight.' },
          { id: 'marksmanEye', name: 'Marksman’s Eye', desc: '+1 to hit with all weapon attacks.' },
        ],
      },
      {
        level: 7,
        choices: [
          { id: 'lethalPrecision', name: 'Lethal Precision', desc: 'Weapon attacks score critical hits on 19–20.' },
          { id: 'ghostStep', name: 'Ghost Step', desc: 'Immune to being knocked prone.' },
        ],
      },
    ],
  },
  C: {
    label: 'Support (Cleric · Bard · Druid)',
    tiers: [
      {
        level: 3,
        choices: [
          { id: 'radiantAura', name: 'Radiant Aura', desc: '+2 bonus HP restored on every healing spell.' },
          { id: 'battleHymn', name: 'Battle Hymn', desc: '+1 to hit for allies standing within 5 ft of this hero.' },
        ],
      },
      {
        level: 5,
        choices: [
          { id: 'sanctuaryWard', name: 'Sanctuary Ward', desc: 'Allies healed by this hero also gain 4 temporary HP.' },
          { id: 'wrathOfNature', name: 'Wrath of Nature', desc: '+2 bonus damage on offensive spells.' },
        ],
      },
      {
        level: 7,
        choices: [
          { id: 'beaconOfLife', name: 'Beacon of Life', desc: '+10 maximum HP and +1 spell save DC.' },
          { id: 'stormGrace', name: 'Stormcaller’s Grace', desc: '+1 extra 1st-level spell slot at the start of every fight.' },
        ],
      },
    ],
  },
};

/** Flat lookup of talent id -> { slot, level, name, desc }. */
export const TALENT_BY_ID = Object.fromEntries(
  Object.entries(TALENT_TREES).flatMap(([slot, tree]) =>
    tree.tiers.flatMap((tier) => tier.choices.map((c) => [c.id, { ...c, slot, level: tier.level }]))),
);

/** Default talent selections (first choice of each tier). */
export function defaultTalents() {
  const out = {};
  for (const slot of HERO_CODES) {
    out[slot] = TALENT_TREES[slot].tiers.map((t) => t.choices[0].id);
  }
  return out;
}

/** Return active talent ids for hero `slot` at `level` given saved `talents` map. */
export function activeTalentsFor(talents, slot, level = 3) {
  const tree = TALENT_TREES[slot];
  if (!tree) return [];
  const chosen = talents?.[slot] ?? [];
  const out = [];
  tree.tiers.forEach((tier, idx) => {
    if (level < tier.level) return;
    const pick = chosen[idx];
    const valid = tier.choices.some((c) => c.id === pick) ? pick : tier.choices[0].id;
    out.push(valid);
  });
  return out;
}

export function loadTalents() {
  try {
    const raw = localStorage.getItem(TALENTS_KEY);
    if (!raw) return defaultTalents();
    const parsed = JSON.parse(raw);
    const base = defaultTalents();
    for (const slot of HERO_CODES) {
      if (Array.isArray(parsed?.[slot])) {
        base[slot] = TALENT_TREES[slot].tiers.map((tier, i) => {
          const id = parsed[slot][i];
          return tier.choices.some((c) => c.id === id) ? id : tier.choices[0].id;
        });
      }
    }
    return base;
  } catch {
    return defaultTalents();
  }
}

export function saveTalents(next) {
  try { localStorage.setItem(TALENTS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
