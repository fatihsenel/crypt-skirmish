// Elemental Terrain Engine (rules 16): pure helpers for environmental combos on the grid.
// Flood-fills connected water/grease/ice tiles and computes deterministic chain reactions.

import { key } from './grid.js';

export const ELECTRIFY_DAMAGE = '2d6';
export const IGNITE_DAMAGE = '2d6';
export const WEB_BURN_DAMAGE = '1d6';
export const KEG_DAMAGE = '3d6';
export const KEG_DC = 13;
export const OIL_RANGE = 4;
export const OIL_DC = 12;
export const MAX_CHAIN_TILES = 24;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Flood-fill orthogonally connected tiles in `pool` (a Set or Map of 'x,z' keys) starting
 * from any seed in `seeds` that belongs to `pool`, up to `max` tiles.
 * Returns `{ x, z, key }[]` in deterministic BFS order.
 */
export function connectedTiles(pool, seeds, max = MAX_CHAIN_TILES) {
  if (!pool || (pool.size ?? 0) === 0 || !seeds?.length) return [];
  const seen = new Set();
  const queue = [];
  for (const s of seeds) {
    const k = key(s.x, s.z);
    if (!seen.has(k) && pool.has(k)) {
      seen.add(k);
      queue.push({ x: s.x, z: s.z, key: k });
    }
  }
  const out = [];
  for (let i = 0; i < queue.length && out.length < max; i++) {
    const cur = queue[i];
    out.push(cur);
    for (const [dx, dz] of DIRS) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      const nk = key(nx, nz);
      if (!seen.has(nk) && pool.has(nk)) {
        seen.add(nk);
        queue.push({ x: nx, z: nz, key: nk });
      }
    }
  }
  return out;
}

/**
 * Find breakable props ('barrel' or 'crate') on the given tiles.
 * Returns `{ x, z, key, prop }[]` in tile order.
 */
export function breakableOn(propsMap, tiles) {
  if (!propsMap?.size || !tiles?.length) return [];
  const seen = new Set();
  const out = [];
  for (const t of tiles) {
    const k = key(t.x, t.z);
    if (seen.has(k)) continue;
    seen.add(k);
    const p = propsMap.get(k);
    if (p && (p.kind === 'barrel' || p.kind === 'crate' || p.kind === 'keg')) {
      out.push({ x: p.x, z: p.z, key: k, prop: p.kind });
    }
  }
  return out;
}
