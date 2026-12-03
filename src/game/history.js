// Past runs, for the title screen: one short record per finished or abandoned campaign,
// newest first, kept in the browser next to the save. A lost fight doesn't end a run (the
// room can be retried), so a run ends only by winning the final room or by being abandoned
// (Abandon run at camp, or a new campaign replacing the save).

import { runSummary, nodeName, NODES, DIFFICULTIES, MAX_TIER, difficultyLabel } from './campaign.js';
import { cleanRelics } from './items.js';

export const HISTORY_KEY = 'crypt-skirmish:history';
export const MAX_RUNS = 20;
/** The saved run's latest fight, to keep with the run when it ends (see watchable). */
export const LAST_FIGHT_KEY = 'crypt-skirmish:last-fight';
/** A fight record longer than this (as JSON) isn't kept: the history should stay small. */
export const MAX_FIGHT_SIZE = 60000;

/**
 * A fight record as it can be watched again: { node, seed, party, difficulty, tier?, relics?, log, result },
 * or null when something is missing or it's too big to keep.
 */
export function watchable(fight) {
  if (!fight || typeof fight !== 'object') return null;
  const { node, seed, party, difficulty, log, result } = fight;
  if (typeof node !== 'string' || !Number.isInteger(seed) || !party || typeof party !== 'object'
    || typeof difficulty !== 'string' || !Array.isArray(log) || !['victory', 'defeat'].includes(result)) return null;
  const kept = { node, seed, party, difficulty, log, result };
  if (Number.isInteger(fight.tier) && fight.tier > 0) kept.tier = fight.tier; // New Game+ (none means 0)
  if (Number.isInteger(fight.rules) && fight.rules > 1) kept.rules = fight.rules; // its rules (none means the first)
  const relics = cleanRelics(fight.relics); // the bosses' relics the party had (none means none)
  if (relics.length) kept.relics = relics;
  if (['ambush', 'alert'].includes(fight.scout)) kept.scout = fight.scout; // rules 15: how the scouting went
  if (typeof fight.check === 'string') kept.check = fight.check; // its end, for a link (fightLink.js)
  return JSON.stringify(kept).length <= MAX_FIGHT_SIZE ? kept : null;
}

/**
 * The record of a run that just ended. `result` is 'won', 'abandoned' or 'fallen' (Grave mode,
 * every hero dead); `when` is a timestamp (ms). Returns null for an abandoned run that never won
 * a room: nothing to remember. A Grave run keeps its dead (`fallen`).
 */
export function runRecord(state, result, when, fight = null) {
  const s = runSummary(state);
  if (result === 'abandoned' && s.won === 0) return null;
  const mvp = [...s.heroes].sort((a, b) => b.damage - a.damage)[0];
  return {
    when,
    result,
    difficulty: s.difficulty,
    level: s.level,
    won: s.won,
    lost: s.lost,
    rounds: s.rounds,
    ...(s.eliteCount && { elites: s.eliteCount }),
    xp: s.xp,
    reached: state.at ? nodeName(state.at) : null,
    heroes: s.heroes.map((h) => ({ name: h.name, cls: h.cls, level: h.level })),
    mvp: mvp?.damage > 0 ? { name: mvp.name, damage: mvp.damage } : null,
    fight: watchable(fight),
    ...(state.grave === true && { grave: true, fallen: (state.fallen ?? []).map((f) => ({ name: f.name, cls: f.cls, level: f.level, room: NODES[f.room] ? nodeName(f.room) : f.room })) }),
  };
}

/** The list with `record` added at the front, keeping the newest MAX_RUNS. */
export function addRun(list, record) {
  return record ? [record, ...list].slice(0, MAX_RUNS) : list;
}

/** Parse the stored list; anything unreadable counts as no history. */
export function parseHistory(text) {
  try {
    const list = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list.filter((r) => r && typeof r === 'object' && r.result && r.when) : [];
  } catch {
    return [];
  }
}

export function loadHistory() {
  try {
    return parseHistory(localStorage.getItem(HISTORY_KEY));
  } catch {
    return [];
  }
}

/** The deepest campaign ever won, { difficulty, tier }: kept apart from the list, which forgets old runs. */
export const BEST_KEY = 'crypt-skirmish:deepest';
const RANK = Object.keys(DIFFICULTIES); // story, normal, hard

/** The new deepest win if the won run `state` goes deeper than `best` (tier first, then difficulty), else null. */
export function deeperWin(best, state) {
  const now = { difficulty: DIFFICULTIES[state.difficulty] ? state.difficulty : 'normal', tier: state.tier ?? 0 };
  if (best && (best.tier > now.tier || (best.tier === now.tier && RANK.indexOf(best.difficulty) >= RANK.indexOf(now.difficulty)))) return null;
  return now;
}

/** The deepest win so far, or null. */
export function loadDeepest() {
  try {
    const b = JSON.parse(localStorage.getItem(BEST_KEY));
    return b && DIFFICULTIES[b.difficulty] && Number.isInteger(b.tier) && b.tier >= 0 && b.tier <= MAX_TIER ? b : null;
  } catch {
    return null;
  }
}

/** True once a campaign has been won: New Game+ is open. Takes the deepest win and the run history. */
export const reachedNewGamePlus = (deepest, runs) => !!deepest || runs.some((r) => r.result === 'won');

/** "Hard NG+2": the deepest win as a label, or null. */
export const deepestLabel = (b) => (b ? difficultyLabel(b.difficulty, b.tier) : null);

export function recordRun(state, result, when = Date.now()) {
  const record = runRecord(state, result, when, loadLastFight());
  clearLastFight(); // it belonged to this run
  const deeper = result === 'won' && deeperWin(loadDeepest(), state);
  try {
    if (deeper) localStorage.setItem(BEST_KEY, JSON.stringify(deeper));
  } catch { /* not kept */ }
  if (!record) return;
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(addRun(loadHistory(), record)));
  } catch {
    /* storage unavailable: the run just isn't remembered */
  }
}

/** Keep a just-finished fight of the saved run (a record from main.js, with its `result`). */
export function saveLastFight(fight) {
  const kept = watchable(fight);
  try {
    if (kept) localStorage.setItem(LAST_FIGHT_KEY, JSON.stringify(kept));
    else localStorage.removeItem(LAST_FIGHT_KEY);
  } catch {
    /* storage unavailable or full: the run ends without its last fight */
  }
}

export function loadLastFight() {
  try {
    return watchable(JSON.parse(localStorage.getItem(LAST_FIGHT_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

export function clearLastFight() {
  try {
    localStorage.removeItem(LAST_FIGHT_KEY);
  } catch {
    /* nothing to clear */
  }
}
