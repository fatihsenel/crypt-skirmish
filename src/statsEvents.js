// The play-stats events for the parts of the game that came after stats.js (sent through its
// `track`): how heroes are built, what the pedlar sells, the village, scouting, room bounties,
// achievements, the Endless Crypt, co-op and the settings players change. Kept out of stats.js
// because boot.js loads that on the title's budget. Each is [name, data] with short plain words
// and small numbers only, never names; a new one also needs a line in the Worker's TALLY_EVENTS.

import { DEFAULT_SETTINGS } from './game/settings.js';

/**
 * A campaign fight's attempt at its room this run, '1' to '3' or '4+' (fightEnd adds it to
 * fight-won and fight-lost): a loss is already counted in `fails` by recordDefeat, a win isn't.
 * Easing the run's difficulty starts the count again.
 */
export function attemptOf(campaign, room, won) {
  const n = (campaign?.fails?.[room] ?? 0) + (won ? 1 : 0);
  return n >= 4 ? '4+' : String(Math.max(1, n));
}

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

/** Play together began: a whole run, one fight or a Versus match, and how many in the room. */
export const coopEvent = (run, players, versus = false) => ['coop-start', { kind: run ? 'run' : versus ? 'versus' : 'fight', players }];

/** A Versus match over (sent by the host's device only): which side won, in how many rounds. */
export const versusEndEvent = (room, winner, rounds) => ['versus-end', { room, winner, rounds }];

/** A step in the guild hall: `what` hire, swap (choice: the class), send (the job) or expand (the stage). */
export const guildEvent = (what, choice) => ['guild', { what, choice }];

/** Heroes home from guild jobs (a won room's `report.guild`): each job and how it went, no names. */
/** The training yard (ui/coach.js): `step` (offer, a lesson step, win, again) and `how` (train, skip, done, won, lost). */
export const lessonEvent = (step, how) => ['lesson', { step, how }];
export const missionEvents = (back = []) => back.map((r) => ['mission', { mission: r.mission, result: r.died ? 'died' : r.success ? 'pass' : 'miss' }]);

/**
 * The settings as they stand, once a visit: which way players turn them. Volumes go as 'off',
 * 'low' or 'full' (the three together as `sound`, the loudest of them).
 */
export function settingsEvent(s = DEFAULT_SETTINGS, standalone = false) {
  const loud = Math.max(s.music ?? 1, s.effects ?? 1, s.voices ?? 1);
  return ['settings', {
    speed: s.speed, motion: s.motion, glow: s.glow, text: s.text,
    sound: loud <= 0 ? 'off' : loud < 1 ? 'low' : 'full',
    music: (s.music ?? 1) > 0,
    rolls: !!s.rolls, throwDice: !!s.throwDice, colorblind: !!s.colorblind, bubbles: !!s.bubbles,
    standalone, // played as an installed app
  }];
}

/** A hero reached a new level (one event a level). */
export const levelUpEvent = (cls, level) => ['level-up', { cls, level }];

/** A boss's relic won. */
export const relicEvent = (relic, room) => ['relic', { relic, room }];

/** A long rest taken at a camp on the map. */
export const restEvent = (room) => ['long-rest', { room }];

/** Grave mode: a hero dead for good, where. */
export const diedEvent = (cls, room) => ['hero-died', { cls, room }];

/** An Endless dive begun. */
export const diveStartEvent = (gen) => ['dive-start', { gen: gen ?? 1 }];

/** The game installed as an app. */
export const installedEvent = () => ['installed', {}];

// The buttons whose first press in a visit is counted (`used`), by id: which tools players find.
export const USED = {
  undo: 'undo', 'threats-toggle': 'threats', 'log-toggle': 'log', 'floor-toggle': 'floor', 'turn-toggle': 'turn',
  'photo-toggle': 'photo', 'photo-blur': 'photo-blur', 'photo-save': 'photo-save', 'settings-toggle': 'settings',
  'title-runs': 'runs', 'title-achievements': 'achievements', 'title-bestiary': 'bestiary', 'camp-bestiary': 'bestiary',
  'title-daily-board': 'leaderboard', 'title-weekly-board': 'leaderboard', 'camp-town': 'town', 'camp-trade': 'pedlar', 'camp-guild': 'guild',
  'copy-log': 'copy-log', 'log-only': 'log-filter', 'replay-step': 'replay-step',
};
/** A button's `used` event, the first time in a visit (`seen` remembers), or null. */
export function usedEvent(id, seen) {
  const what = USED[id];
  if (!what || seen.has(what)) return null;
  seen.add(what);
  return ['used', { what }];
}
