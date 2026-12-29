// Party Loadouts & Hero Cosmetics (Item 4): unlockable 3D miniature base trims and
// weapon auras earned from achievements, Draft Gauntlet clears, and campaign victories.
// Pure logic + safe localStorage persistence.

import { loadAchievements } from './achievements.js';
import { loadBestGauntlet } from './gauntlet.js';
import { loadHistory } from './history.js';

export const COSMETICS_KEY = 'crypt-skirmish:cosmetics';

export const BASE_TRIMS = {
  obsidian: { id: 'obsidian', name: 'Obsidian Stone', swatch: '#c9a85c', hex: 0xc9a85c, unlock: 'Unlocked' },
  gilded: { id: 'gilded', name: 'Gilded Gold', swatch: '#f6d36b', hex: 0xf6d36b, unlock: 'Unlocked' },
  crimson: { id: 'crimson', name: 'Blood Marble', swatch: '#e85a5a', hex: 0xe85a5a, unlock: '1+ achievement or Gauntlet run', check: (p) => p.ach >= 1 || p.gauntlet },
  frost: { id: 'frost', name: 'Frostborn Slate', swatch: '#7ce4ff', hex: 0x7ce4ff, unlock: '5+ achievements or 1+ win', check: (p) => p.ach >= 5 || p.wins >= 1 },
  astral: { id: 'astral', name: 'Astral Void', swatch: '#c084fc', hex: 0xc084fc, unlock: '10+ achievements or Gauntlet clear', check: (p) => p.ach >= 10 || p.gauntletClear },
};

export const WEAPON_AURAS = {
  none: { id: 'none', name: 'Forged Steel', swatch: '#9ca3af', hex: null, unlock: 'Unlocked' },
  ember: { id: 'ember', name: 'Ember Glint', swatch: '#ff7a22', hex: 0xff7a22, unlock: 'Unlocked' },
  frost: { id: 'frost', name: 'Rime Glint', swatch: '#7ce8ff', hex: 0x7ce8ff, unlock: '3+ achievements', check: (p) => p.ach >= 3 },
  arcane: { id: 'arcane', name: 'Arcane Violet', swatch: '#c084fc', hex: 0xc084fc, unlock: '6+ achievements', check: (p) => p.ach >= 6 },
  radiant: { id: 'radiant', name: 'Sunfire Gold', swatch: '#fde047', hex: 0xfde047, unlock: '1+ campaign win or Gauntlet clear', check: (p) => p.wins >= 1 || p.gauntletClear },
};

export const CLOAK_PALETTES = {
  default: { id: 'default', name: 'Class Colors', swatch: '#64748b', hex: null, unlock: 'Unlocked' },
  royalGold: { id: 'royalGold', name: 'Royal Gold', swatch: '#d9a441', hex: 0xd9a441, unlock: 'Unlocked' },
  bloodMoon: { id: 'bloodMoon', name: 'Blood Moon', swatch: '#b91c1c', hex: 0xb91c1c, unlock: '1+ achievement or Gauntlet run', check: (p) => p.ach >= 1 || p.gauntlet },
  emeraldOrder: { id: 'emeraldOrder', name: 'Emerald Order', swatch: '#15803d', hex: 0x15803d, unlock: '4+ achievements', check: (p) => p.ach >= 4 },
  frostborn: { id: 'frostborn', name: 'Frostborn Blue', swatch: '#0284c7', hex: 0x0284c7, unlock: '1+ campaign win or Gauntlet clear', check: (p) => p.wins >= 1 || p.gauntletClear },
};

/** Summarize the player's local unlock progress (safe if storage is unavailable). */
export function cosmeticProgress() {
  const ach = Object.keys(loadAchievements?.() ?? {}).length;
  const best = loadBestGauntlet();
  const history = loadHistory?.() ?? [];
  const wins = history.filter((r) => r.won).length;
  return {
    ach,
    wins,
    gauntlet: !!best,
    gauntletClear: !!(best && best.cleared >= 5),
  };
}

export function isUnlocked(item, progress = cosmeticProgress()) {
  return !item?.check || !!item.check(progress);
}

export function loadCosmetics() {
  try {
    const raw = localStorage.getItem(COSMETICS_KEY);
    if (!raw) return { baseTrim: 'obsidian', weaponAura: 'none', cloakPalette: 'default' };
    const data = JSON.parse(raw);
    return {
      baseTrim: BASE_TRIMS[data?.baseTrim] ? data.baseTrim : 'obsidian',
      weaponAura: WEAPON_AURAS[data?.weaponAura] ? data.weaponAura : 'none',
      cloakPalette: CLOAK_PALETTES[data?.cloakPalette] ? data.cloakPalette : 'default',
    };
  } catch {
    return { baseTrim: 'obsidian', weaponAura: 'none', cloakPalette: 'default' };
  }
}

export function saveCosmetics(next) {
  const clean = {
    baseTrim: BASE_TRIMS[next?.baseTrim] ? next.baseTrim : 'obsidian',
    weaponAura: WEAPON_AURAS[next?.weaponAura] ? next.weaponAura : 'none',
    cloakPalette: CLOAK_PALETTES[next?.cloakPalette] ? next.cloakPalette : 'default',
  };
  try { localStorage.setItem(COSMETICS_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  return clean;
}
