// Rules 28: Interactive Dungeon Traps (Spike Pressure Plates), Portcullis Levers & Cracked Secret Walls.
// Pure deterministic placement & activation helpers for tactical arena mastery.

import { key, gridDistance } from './grid.js';

/** Deterministically pick up to `count` open choke tiles for Spike Pressure Plates (away from spawns). */
export function pickSpikePlates(grid, units = [], count = 2) {
  if (!grid || grid.width < 9 || grid.height < 8) return [];
  const heroes = units.filter((u) => u.team === 'heroes');
  const occupied = new Set(units.map((u) => key(u.x, u.z)));
  const candidates = [];
  for (let z = 1; z < grid.height - 1; z++) {
    for (let x = 1; x < grid.width - 1; x++) {
      const k = key(x, z);
      if (grid.isSolid(x, z) || grid.chasms?.has(k) || grid.props?.has(k) || occupied.has(k)) continue;
      if (heroes.some((h) => gridDistance(h, { x, z }) <= 2)) continue;
      if (units.some((u) => gridDistance(u, { x, z }) <= 1)) continue;
      // Prefer tactical tiles near walls or doorways where shoving/luring shines
      let adjWalls = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (grid.isSolid(x + dx, z + dz)) adjWalls++;
      }
      candidates.push({ x, z, k, score: adjWalls * 3 + ((x * 7 + z * 13) % 5) });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.z - b.z || a.x - b.x);
  const picked = [];
  for (const c of candidates) {
    if (picked.length >= count) break;
    if (picked.some((p) => gridDistance(p, c) < 3)) continue;
    picked.push({ x: c.x, z: c.z, k: c.k, armed: true });
  }
  return picked;
}

/** Deterministically pick 1 reachable Dungeon Lever tile near a flank wall (within reach of heroes). */
export function pickDungeonLever(grid, units = [], existingKeys = new Set()) {
  if (!grid) return null;
  const heroes = units.filter((u) => u.team === 'heroes');
  const occupied = new Set([...units.map((u) => key(u.x, u.z)), ...existingKeys]);
  const candidates = [];
  for (let z = 1; z < grid.height - 1; z++) {
    for (let x = 1; x < grid.width - 1; x++) {
      const k = key(x, z);
      if (grid.isSolid(x, z) || grid.chasms?.has(k) || grid.props?.has(k) || occupied.has(k)) continue;
      const touchesWall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => grid.isSolid(x + dx, z + dz));
      if (!touchesWall) continue;
      const minHeroDist = heroes.length ? Math.min(...heroes.map((h) => gridDistance(h, { x, z }))) : 3;
      if (minHeroDist < 1 || minHeroDist > 5) continue;
      candidates.push({ x, z, k, score: 10 - Math.abs(minHeroDist - 2) });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.z - b.z || a.x - b.x);
  return candidates[0] ? { x: candidates[0].x, z: candidates[0].z, k: candidates[0].k, pulled: false } : null;
}

/** Deterministically pick 1 solid interior/perimeter wall tile adjacent to playable floor as a Cracked Secret Wall. */
export function pickCrackedSecretWall(grid, units = [], existingKeys = new Set()) {
  if (!grid) return null;
  const candidates = [];
  for (let z = 1; z < grid.height - 1; z++) {
    for (let x = 1; x < grid.width - 1; x++) {
      const k = key(x, z);
      if (!grid.isSolid(x, z) || existingKeys.has(k)) continue;
      const adjFloor = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(
        ([dx, dz]) => grid.inBounds(x + dx, z + dz) && !grid.isSolid(x + dx, z + dz) && !grid.chasms?.has(key(x + dx, z + dz)),
      );
      if (!adjFloor.length) continue;
      candidates.push({ x, z, k, score: adjFloor.length * 4 + ((x * 5 + z * 11) % 7) });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.z - b.z || a.x - b.x);
  return candidates[0] ? { x: candidates[0].x, z: candidates[0].z, k: candidates[0].k, breached: false } : null;
}
