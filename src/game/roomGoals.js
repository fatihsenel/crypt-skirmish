// A room's bounty and exhaustion from pressing on: camp rules around a fight (scouting is
// scouting.js, kept apart so it stays off the title's budget).
// A bounty is checked after the fight from what the Game kept (no rules of its own). Pure: no DOM.

import { NODES, HERO_CODES } from './campaign.js';
import { levelById } from './maps.js';
import { goldFor } from './shop.js';

/** Bounty kinds: `can` says a room offers it, `met` reads the won fight. */
export const GOALS = {
  swift: { can: () => true, text: (n) => `Win by the end of round ${n}`, met: (game, n) => game.round <= n },
  unbroken: { can: () => true, text: () => 'No hero drops to 0 HP', met: (game) => Object.values(game.stats ?? {}).every((t) => !t.downed) },
  thorough: { can: (level) => (level.loot?.length ?? 0) > 0, text: () => 'Open every chest', met: (game) => [...game.grid.chests.values()].every((c) => c.opened || c.mimic) },
  rescue: { can: (level) => !!level.captive, text: () => 'Free the prisoner', met: (game) => !!game.captive?.freed },
  silent: { can: (level) => !!level.gong, text: () => 'Keep the gong silent', met: (game) => !!game.gong && !game.gong.rung },
};

export const hash = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

/**
 * Room `id`'s bounty, or null (rests, stops, Endless floors): { kind, n, text, gold }. A room
 * with a prisoner or a gong asks about those; the rest pick one from the room's id.
 */
export function roomGoal(id) {
  const node = NODES[id];
  if (node?.kind !== 'fight') return null;
  const level = levelById(node.level);
  if (!level) return null;
  const own = ['rescue', 'silent'].filter((k) => GOALS[k].can(level));
  const pool = own.length ? own : ['swift', 'unbroken', 'thorough'].filter((k) => GOALS[k].can(level));
  const kind = pool[hash(id) % pool.length];
  const n = node.boss ? 7 : 5; // the rounds a swift win may take
  const gold = Math.max(15, Math.round(goldFor(id) / 10) * 5); // half the room's gold, in fives
  return { kind, n, text: GOALS[kind].text(n), gold };
}

/** Was room `id`'s bounty met in the won `game`? null when the room has none. */
export function goalMet(id, game) {
  const goal = roomGoal(id);
  return goal ? GOALS[goal.kind].met(game, goal.n) : null;
}

// --- exhaustion ----------------------------------------------------------------------------

/** Fights in a row without a long rest before pressing on wears the party down. */
export const PRESS_AFTER = 3;
/** Exhaustion never goes past this here (SRD: 1 checks at disadvantage, 2 speed halved, 3 attacks and saves at disadvantage). */
export const MAX_EXHAUSTION = 3;
/** More gold for each level of exhaustion the party fought through. */
export const PRESS_GOLD = 0.25;

/** The highest exhaustion among the living (what a room's gold counts). */
export const partyExhaustion = (state) => Math.max(0, ...HERO_CODES.filter((c) => !state.party[c]?.dead).map((c) => state.party[c]?.exhaustion ?? 0));
