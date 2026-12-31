// Rules 28: Boss Lair Actions & Telegraphed Arena Hazards.
// Every Act Boss projects a signature 1-turn danger zone geometry (ritual ring, stalactite fissure,
// banshee sweep, dragon breath lane) that players can dodge, shove enemies INTO, or interrupt.

import { key } from './grid.js';

export const BOSS_LAIR_ACTIONS = Object.freeze({
  sanctum: {
    id: 'necrotic-ritual',
    name: 'Necrotic Ritual Circle',
    icon: '💀',
    dice: '2d8',
    via: 'necrotic',
    dc: 14,
    pattern: 'ring',
    accent: '#c084fc',
    desc: 'Morvath inscribes a deadly necrotic ring — dodge or shove foes inside before detonation!',
  },
  barrow: {
    id: 'barrow-collapse',
    name: 'Falling Stalactites',
    icon: '🪨',
    dice: '3d6',
    via: 'bludgeoning',
    dc: 14,
    pattern: 'diagonal',
    accent: '#f59e0b',
    desc: 'Varek shakes the barrow roof, telegraphing a diagonal cave-in that shatters cover!',
  },
  throne: {
    id: 'banshee-sweep',
    name: 'Spectral Wail Lane',
    icon: '👻',
    dice: '3d6',
    via: 'psychic',
    dc: 15,
    pattern: 'lane',
    accent: '#38bdf8',
    desc: 'A piercing psychic corridor sweeps across the throne hall!',
  },
  tomb: {
    id: 'soul-vortex',
    name: 'Lich Soul Vortex',
    icon: '🔮',
    dice: '3d8',
    via: 'necrotic',
    dc: 15,
    pattern: 'cross',
    accent: '#a855f7',
    desc: 'Arcane fissures tear outward in a wide cross across the tomb floor!',
  },
  hoard: {
    id: 'dragon-breath-lane',
    name: 'Inferno Breath Corridor',
    icon: '🐉',
    dice: '4d6',
    via: 'fire',
    dc: 15,
    pattern: 'cone',
    accent: '#f97316',
    desc: 'Molten dragonfire scorches a wide corridor and ignites the stone!',
  },
});

const DEFAULT_LAIR = Object.freeze({
  id: 'siege-ruin',
  name: 'Boss Siege Ruin',
  icon: '⚠',
  dice: '2d6',
  via: 'hazard',
  dc: 14,
  pattern: 'cross',
  accent: '#ef4444',
  desc: 'A telegraphed boss lair blast strikes the marked tiles next round!',
});

export function lairActionForLevel(levelId = '') {
  const id = String(levelId || '').toLowerCase();
  for (const [k, spec] of Object.entries(BOSS_LAIR_ACTIONS)) {
    if (id.includes(k)) return spec;
  }
  return DEFAULT_LAIR;
}

/** Build the deterministic tile list for a Boss Lair Action centered on `focus` relative to `boss`. */
export function buildLairHazard(grid, boss, focus, levelId = '') {
  if (!grid || !boss || !focus) return null;
  const spec = lairActionForLevel(levelId);
  let deltas;
  if (spec.pattern === 'ring') {
    // 3×3 hollow ritual ring + center tile
    deltas = [
      [0, 0], [-1, -1], [0, -1], [1, -1],
      [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
    ];
  } else if (spec.pattern === 'diagonal') {
    deltas = [[0, 0], [-1, -1], [1, 1], [-2, -2], [2, 2], [-1, 1], [1, -1]];
  } else if (spec.pattern === 'lane') {
    const horiz = Math.abs(focus.x - boss.x) >= Math.abs(focus.z - boss.z);
    deltas = horiz
      ? [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, 1], [0, -1]]
      : [[0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [1, 0], [-1, 0]];
  } else if (spec.pattern === 'cone') {
    const dx = Math.sign(focus.x - boss.x) || 1;
    const dz = Math.sign(focus.z - boss.z) || 0;
    deltas = [
      [0, 0], [dx, dz], [dx * 2, dz * 2],
      [dx, dz + 1], [dx, dz - 1], [0, 1], [0, -1],
    ];
  } else {
    deltas = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]];
  }

  const seen = new Set();
  const tiles = [];
  for (const [ox, oz] of deltas) {
    const x = focus.x + ox;
    const z = focus.z + oz;
    const k = key(x, z);
    if (seen.has(k)) continue;
    seen.add(k);
    if (grid.inBounds(x, z) && !grid.isSolid(x, z)) tiles.push({ x, z });
  }
  if (!tiles.length) return null;
  return {
    id: spec.id,
    name: `${boss.name}'s ${spec.name}`,
    icon: spec.icon,
    dice: spec.dice,
    via: spec.via,
    dc: spec.dc,
    accent: spec.accent,
    by: boss,
    tiles,
    lair: true,
  };
}
