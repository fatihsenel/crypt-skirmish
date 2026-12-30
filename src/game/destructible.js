// Item 2 (RULES >= 27): Destructible Arenas — Collapsing Bridges, Shattering Cover & Blast Craters.
// Pure deterministic helpers — zero dice.js / DOM dependencies.

import { key } from './grid.js';

export const BRIDGE_COLLAPSE_DC = 14;

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIRS8 = [...DIRS4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Pick up to `max` collapsible bridge / chasm-edge floor tiles for a room (deterministic).
 * Prefers narrow bridges bordered by chasms on 2+ sides; avoids spawns, doors, stairs, chests & props.
 */
export function pickFragileBridges(grid, units = [], max = 4) {
  if (!grid?.chasms?.size) return [];
  const busy = new Set(units.filter((u) => u.alive).map((u) => key(u.x, u.z)));
  const stairSet = new Set((grid.stairs ?? []).map((s) => key(s.x, s.z)));
  const candidates = [];

  for (let z = 0; z < grid.height; z++) {
    for (let x = 0; x < grid.width; x++) {
      const k = key(x, z);
      if (grid.isSolid(x, z) || grid.chasms.has(k) || grid.doors.has(k) || grid.links.has(k)) continue;
      if (stairSet.has(k) || grid.chests.has(k) || grid.props.has(k) || busy.has(k)) continue;
      let chasmSides = 0;
      let floorSides = 0;
      for (const [dx, dz] of DIRS4) {
        const nx = x + dx;
        const nz = z + dz;
        if (!grid.inBounds(nx, nz)) continue;
        const nk = key(nx, nz);
        if (grid.chasms.has(nk)) chasmSides++;
        else if (!grid.isSolid(nx, nz)) floorSides++;
      }
      if (chasmSides >= 1 && floorSides >= 2) {
        candidates.push({ k, x, z, chasmSides });
      }
    }
  }

  candidates.sort((a, b) => (b.chasmSides - a.chasmSides) || (a.z - b.z) || (a.x - b.x));
  const picked = [];
  for (const c of candidates) {
    // Space fragile tiles slightly apart when possible so one blast doesn't erase an entire path at once.
    if (picked.some((p) => Math.abs(p.x - c.x) + Math.abs(p.z - c.z) <= 1) && candidates.length > max) continue;
    picked.push(c);
    if (picked.length >= max) break;
  }
  return picked.map((p) => p.k);
}

/** Find an adjacent safe walkable tile for a creature that leaps off a collapsing bridge. */
export function safeEscapeTile(grid, x, z, isOccupied) {
  for (const [dx, dz] of DIRS8) {
    const nx = x + dx;
    const nz = z + dz;
    if (!grid.inBounds(nx, nz)) continue;
    const k = key(nx, nz);
    if (grid.isSolid(nx, nz) || grid.chasms.has(k)) continue;
    if (isOccupied?.(nx, nz)) continue;
    return { x: nx, z: nz };
  }
  return null;
}
