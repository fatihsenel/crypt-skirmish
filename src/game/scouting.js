// Scouting a room from camp: a camp step whose roll comes from the run itself (no Math.random),
// so every device and every reload gets the same result; it only changes who goes first or
// whether the room starts awake (the Game's `scout`). Loaded with the game, off the title's
// budget. Pure: no DOM.

import { NODES, heroUnit, heroName } from './campaign.js';
import { livingCodes } from './grave.js';
import { levelById } from './maps.js';
import { abilityMod } from './dice.js';
import { TEMPLATES } from './units.js';
import { hash } from './roomGoals.js';

/** The DC to slip close to a room unseen: a boss's room is warier. */
export const SCOUT_DC = { room: 13, boss: 15 };

/** A hero's Stealth bonus, as the Game counts it. */
const stealthOf = (u) => abilityMod(u.stats.dex) + (u.stealth === 'expert' ? 2 * u.prof : u.stealth === 'trained' ? u.prof : 0);

/** The living hero best at moving unseen (the first slot on a tie), with their bonus. */
export function scoutOf(state) {
  let best = null;
  for (const code of livingCodes(state)) {
    const u = heroUnit(code, state.party[code]);
    const bonus = stealthOf(u);
    if (!best || bonus > best.bonus) best = { code, name: heroName(code, state.party[code]), bonus };
  }
  return best;
}

/** Why the party can't scout room `id` now, or null. */
export function scoutProblem(state, id) {
  if (state.endless) return 'No scouting in the Endless Crypt';
  if (NODES[id]?.kind !== 'fight') return 'Nothing to scout';
  if (state.scout?.node === id) return 'Already scouted';
  if (!scoutOf(state)) return 'No one to send';
  return null;
}

/**
 * Send the best scout ahead to room `id`: a Stealth check against SCOUT_DC, its d20 taken from
 * the run so far (the room, the rooms cleared, the XP and the scout), so it can't be rerolled.
 * Success: the party strikes first (`ambush`). Failure: the room is awake when they come in (`alert`).
 * Either way the scout counts what waits there. Returns the new state (`state.scout`).
 */
export function scoutRoom(prev, id) {
  if (scoutProblem(prev, id)) return prev;
  const state = structuredClone(prev);
  const s = scoutOf(state);
  const d20 = (hash(`${id}:${state.cleared.join(',')}:${state.xp}:${s.code}`) % 20) + 1;
  const dc = NODES[id].boss ? SCOUT_DC.boss : SCOUT_DC.room;
  const success = d20 + s.bonus >= dc;
  state.scout = { node: id, code: s.code, d20, bonus: s.bonus, dc, result: success ? 'ambush' : 'alert' };
  return state;
}

/** What scouting means for the fight in room `id`: 'ambush', 'alert' or null. */
export const scoutFor = (state, id) => (state?.scout?.node === id ? state.scout.result : null);

/** What waits in room `id`, by kind, as the scout counts it: [{ code, name, count }]. */
export function roomMonsters(id) {
  const level = levelById(NODES[id]?.level);
  if (!level) return [];
  const counts = new Map();
  const add = (code) => { if (TEMPLATES[code]?.team === 'monsters') counts.set(code, (counts.get(code) ?? 0) + 1); };
  for (const row of level.rows) for (const ch of row) add(ch);
  for (const f of ['added', 'added7', 'added8', 'added9', 'added10', 'added11']) for (const [code] of level[f] ?? []) add(code);
  return [...counts].map(([code, count]) => ({ code, name: TEMPLATES[code].name, count }));
}

