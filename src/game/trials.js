// Champion Trials — 4v4 Async PvP Ghost Arena (Item 5): battle other players' uploaded
// hero squads (or legendary House Ghosts) inside a symmetric Colosseum with an Arcane
// Obelisk, Floodgate Lever, Blood Shrine, water trenches, and Powder Kegs.

import { createUnit, applyLevel, TEMPLATES } from './units.js';
import { applyItems } from './items.js';
import { LOSS_API, canUpload } from '../stats.js';

/** Symmetric 13x11 Champion Colosseum map for 4v4 Ghost Arena duels. */
export const TRIALS_ARENA = {
  id: 'trials',
  name: 'The Champion Colosseum',
  blurb: 'Four rival champions await across the water trenches. Claim the Arcane Obelisk, pull the Floodgate, or bargain at the Blood Shrine.',
  rows: [
    '#############',
    '#..F.W.R.C..#',
    '#..~.....~..#',
    '#..~.#.#.~..#',
    '#....&.&....#',
    '#...........#',
    '#....&.&....#',
    '#..~.#.#.~..#',
    '#..~.....~..#',
    '#..g.g.g.g..#',
    '#############',
  ],
  shrines: [
    ['obelisk', 6, 5],
    ['floodgate', 2, 5],
    ['shrine', 10, 5],
  ],
};

/** Built-in Champion Ghost squads so players can duel immediately even offline. */
export const HOUSE_GHOSTS = [
  {
    id: 'house-vanguard',
    name: 'Ashen Vanguard',
    power: 520,
    level: 5,
    classes: { F: 'P', W: 'W', R: 'R', C: 'C' },
    relics: ['horn'],
    items: { F: ['weaponPlus1'], W: ['ringProtection'], R: ['weaponPlus1'], C: ['cloakProtection'] },
  },
  {
    id: 'house-storm',
    name: 'Stormcallers',
    power: 640,
    level: 6,
    classes: { F: 'F', W: 'S', R: 'M', C: 'D' },
    relics: ['stormRod', 'tinderbox'],
    items: { F: ['weaponPlus1'], W: ['cloakProtection'], R: ['ringProtection'], C: ['amuletHealth'] },
  },
  {
    id: 'house-crimson',
    name: 'Crimson Oath',
    power: 760,
    level: 7,
    classes: { F: 'Z', W: 'K', R: 'A', C: 'B' },
    relics: ['thread'],
    items: { F: ['weaponPlus2', 'gauntletsOgre'], W: ['ringProtection'], R: ['weaponPlus1'], C: ['cloakProtection'] },
  },
  {
    id: 'house-frost',
    name: 'Frostspire Lords',
    power: 880,
    level: 8,
    classes: { F: 'P', W: 'W', R: 'M', C: 'C' },
    relics: ['scale', 'cryoLens'],
    items: { F: ['weaponPlus2', 'ringProtection'], W: ['cloakProtection'], R: ['weaponPlus2'], C: ['amuletHealth'] },
  },
];

/** Replace placeholder monsters in a Trials Game with the rival Champion Ghost's 4 real heroes. */
export function applyGhostOpponent(game, ghost) {
  const placeholders = game.units.filter((u) => u.team === 'monsters');
  const slots = ['F', 'W', 'R', 'C'];
  const level = Math.max(3, Math.min(8, Number(ghost?.level ?? 5)));
  const rivals = slots.map((slot, i) => {
    const pos = placeholders[i] ?? { x: 3 + i * 2, z: 9 };
    const cls = ghost?.classes?.[slot] && TEMPLATES[ghost.classes[slot]] ? ghost.classes[slot] : slot;
    const u = createUnit(cls, pos.x, pos.z);
    applyLevel(u, level);
    applyItems(u, ghost?.items?.[slot] ?? []);
    u.team = 'monsters';
    u.id = `ghost-${slot}`;
    u.name = `Rival ${u.cls}`;
    u.unaware = false;
    u.xp = 250;
    return u;
  });
  game.units = [...game.units.filter((u) => u.team === 'heroes'), ...rivals];
  // Upgrade the two central barrels in the Colosseum into red Powder Kegs
  for (const p of game.grid.props.values()) {
    if (p.kind === 'barrel') p.kind = 'keg';
  }
  return game;
}

/** Fetch live Champion Ghosts from the Cloudflare Worker, merged with built-in House Ghosts. */
export async function fetchGhosts({ fetchFn = fetch } = {}) {
  if (!LOSS_API) return [...HOUSE_GHOSTS];
  try {
    const res = await fetchFn(`${LOSS_API}/ghosts`);
    if (!res.ok) return [...HOUSE_GHOSTS];
    const data = await res.json();
    const live = Array.isArray(data?.ghosts) ? data.ghosts : [];
    return [...live, ...HOUSE_GHOSTS];
  } catch {
    return [...HOUSE_GHOSTS];
  }
}

/** Upload the player's current squad to the Champion Trials Ghost ladder. */
export async function uploadGhost(payload, { fetchFn = fetch, allowed = canUpload() } = {}) {
  if (!allowed || !LOSS_API) return false;
  try {
    const res = await fetchFn(`${LOSS_API}/ghost`, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'text/plain' },
    });
    return res.ok;
  } catch {
    return false;
  }
}
