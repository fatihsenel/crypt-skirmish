// Rules 26: Poise / Stagger Break System & Interactive Campaign Boss Phylactery Crystals.
// Pure helpers with zero dice/DOM dependencies so title bundle stays at 80 kB.

import { key, gridDistance } from './grid.js';

/** Base Poise pool for a monster (0 = minor minion without a stagger bar). */
export function poiseForUnit(u, bossNames = []) {
  if (!u || u.team !== 'monsters' || u.corpse || u.servant || u.summoned) return 0;
  if (u.boss || bossNames.includes(u.name)) return 6;
  if (u.elite || u.maxHp >= 35) return 4;
  if (u.maxHp >= 18) return 3;
  return 0;
}

/** Initialize Poise & Boss flags deterministically at fight start (RULES >= 26). */
export function initStaggerUnits(units, bossNames = []) {
  for (const u of units) {
    if (u.team === 'monsters' && bossNames.includes(u.name)) u.boss = true;
    const max = poiseForUnit(u, bossNames);
    u.maxPoise = max;
    u.poise = max;
    u.staggered = 0;
  }
}

/** Pick deterministic open walkable tiles near a boss for interactive Phylactery Crystals. */
export function pickCrystalSpots(grid, units, boss, count = 2) {
  if (!grid || !boss) return [];
  const taken = new Set([
    ...units.map((u) => key(u.x, u.z)),
    ...grid.props.keys(),
    ...grid.chests.keys(),
    ...grid.doors.keys(),
    ...grid.links.keys(),
    ...grid.stairs.map((s) => key(s.x, s.z)),
  ]);
  const candidates = [];
  for (let z = 1; z < grid.height - 1; z++) {
    for (let x = 1; x < grid.width - 1; x++) {
      const k = key(x, z);
      if (grid.isSolid(x, z) || grid.water.has(k) || grid.chasms.has(k) || taken.has(k)) continue;
      const d = gridDistance({ x, z }, boss);
      if (d >= 2 && d <= 5) candidates.push({ x, z, d });
    }
  }
  candidates.sort((a, b) => a.d - b.d || a.z - b.z || a.x - b.x);
  const picked = [];
  for (const c of candidates) {
    if (picked.every((p) => gridDistance(p, c) >= 3)) {
      picked.push({ x: c.x, z: c.z });
      if (picked.length >= count) break;
    }
  }
  return picked;
}

/** Format a compact diamond pip bar for unit labels & HUD badges. */
export function poisePipsText(poise, maxPoise) {
  if (!maxPoise) return '';
  const filled = Math.max(0, Math.min(maxPoise, poise | 0));
  return '◆'.repeat(filled) + '◇'.repeat(maxPoise - filled);
}
