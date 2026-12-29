// Party Combo Synergies (Item 3): detects which Elemental Terrain Combos the current
// party can pull off based on hero classes, spells, supplies, and relics. Pure logic.

import { HERO_CODES } from './campaign.js';
import { classOf, classSpells } from './units.js';
import { ITEMS } from './items.js';

const FIRE_SPELLS = ['burningHands', 'fireball', 'scorchingRay'];
const LIGHTNING_SPELLS = ['lightningBolt', 'callLightning'];
const BLAST_SPELLS = ['fireball', 'shatter', 'thunderwave'];

/**
 * Inspect `party` (keyed by F/W/R/C) and `relics` (array of relic ids) and return
 * active Elemental Combo synergy badges `{ id, icon, label, detail }[]`.
 */
export function partySynergies(party, relics = []) {
  if (!party) return [];
  const spells = new Set();
  let hasFireSupply = false;
  let hasOil = relics.includes('tinderbox');
  let hasFireCantrip = false;

  for (const code of HERO_CODES) {
    const rec = party[code];
    if (!rec || rec.dead) continue;
    const cls = classOf(code, rec);
    for (const sp of classSpells(cls, rec.level ?? 3)) spells.add(sp);
    for (const sc of rec.scrolls ?? []) {
      const sp = ITEMS[sc]?.spell;
      if (sp) spells.add(sp);
    }
    if ((rec.flasks ?? 0) > 0) hasFireSupply = true;
    if ((rec.oils ?? 0) > 0) hasOil = true;
    if (cls === 'W' || cls === 'S') hasFireCantrip = true;
  }

  const hasFire = FIRE_SPELLS.some((s) => spells.has(s)) || hasFireSupply || hasFireCantrip;
  const hasGrease = spells.has('grease') || hasOil;
  const hasLightning = LIGHTNING_SPELLS.some((s) => spells.has(s));
  const hasIce = spells.has('iceStorm');
  const hasBlast = BLAST_SPELLS.some((s) => spells.has(s));

  const out = [];
  if (hasGrease && hasFire) {
    out.push({
      id: 'ignite',
      icon: '🔥',
      label: hasOil ? 'Oil + Fire Ready' : 'Grease + Fire Ready',
      detail: 'Coat foes in grease or oil, then ignite for 2d6–3d6 fire & burning coals.',
    });
  }
  if (hasLightning) {
    out.push({
      id: 'electrify',
      icon: '⚡',
      label: relics.includes('stormRod') ? 'Stormcaller Water Arc (3d6)' : 'Water + Lightning Ready',
      detail: 'Zap any water tile to arc lightning across the entire connected puddle.',
    });
  }
  if (hasIce) {
    out.push({
      id: 'freeze',
      icon: '❄️',
      label: relics.includes('cryoLens') ? 'Cryo Freeze & Steam Ready' : 'Freeze + Melt Ready',
      detail: 'Freeze water into black ice with Ice Storm, then melt it with fire.',
    });
  }
  if (hasBlast) {
    out.push({
      id: 'blast',
      icon: '💥',
      label: 'Keg & Cover Breaker',
      detail: 'Fireball, Shatter, or Thunderwave detonates Powder Kegs and shatters cover.',
    });
  }
  return out;
}
