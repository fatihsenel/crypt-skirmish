// The play-stats events for the parts of the game that came after stats.js (sent through its
// `track`): how heroes are built, what the pedlar sells, the village, scouting, room bounties,
// achievements, the Endless Crypt, co-op and the settings players change. Kept out of stats.js
// because boot.js loads that on the title's budget. Each is [name, data] with short plain words
// and small numbers only, never names; a new one also needs a line in the Worker's TALLY_EVENTS.

import { DEFAULT_SETTINGS } from './game/settings.js';

/** A hero's build chosen in camp: an ability pick, a fighting style or a second path. */
export const buildEvent = (what, cls, choice) => ['hero-build', { what, cls, choice: choice ?? 'none' }];

/** A trade with the pedlar: 'buy' or 'sell', and the item's id. */
export const tradeEvent = (act, item) => ['trade', { act, item }];

/** A village building raised to `stage`. */
export const townEvent = (building, stage) => ['town-built', { building, stage }];

/** A room scouted from camp: 'ambush' (unseen) or 'alert'. */
export const scoutEvent = (room, result) => ['scouted', { room, result }];

/** A won room's bounty, met or not (none for a room without one). */
export const bountyEvent = (room, bounty) => (bounty ? ['bounty', { room, met: !!bounty.met }] : null);

/** Achievements just unlocked, one event each. */
export const achievementEvents = (awards = []) => awards.filter((a) => a?.id).map((a) => ['achievement', { id: a.id }]);

/** An Endless Crypt floor cleared (`floor` is the one reached next), or a dive ended. */
export const floorEvent = (floor, gen) => ['endless-floor', { floor, gen: gen ?? 1 }];
export const diveEndEvent = (floor, how) => ['dive-end', { floor, how }];

/** Play together began: a whole run or one fight, and how many in the room. */
export const coopEvent = (run, players) => ['coop-start', { kind: run ? 'run' : 'fight', players }];

/**
 * The settings as they stand, once a visit: which way players turn them. Volumes go as 'off',
 * 'low' or 'full' (the three together as `sound`, the loudest of them).
 */
export function settingsEvent(s = DEFAULT_SETTINGS) {
  const loud = Math.max(s.music ?? 1, s.effects ?? 1, s.voices ?? 1);
  return ['settings', {
    speed: s.speed, motion: s.motion, glow: s.glow, text: s.text,
    sound: loud <= 0 ? 'off' : loud < 1 ? 'low' : 'full',
    music: (s.music ?? 1) > 0,
    rolls: !!s.rolls, throwDice: !!s.throwDice, colorblind: !!s.colorblind, bubbles: !!s.bubbles,
  }];
}
