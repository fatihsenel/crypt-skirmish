// The guild hall: heroes kept beyond the party's four places (`state.guild.bench`), hired for
// gold, swapped in and out between rooms, and sent on missions off the map that come home after
// a number of won rooms with gold, potions or gear (or hurt, and in Grave mode sometimes not at
// all). All of it happens in camp: a fight only ever sees the four in the party, so fight records
// and links need nothing. A mission's d20 comes from the run (no Math.random), so every reload
// gets the same result. A campaign run only, played alone. Pure: no DOM.

import { HERO_CODES, NODES, heroUnit, heroName, restedHero, levelForXp, cleanName } from './campaign.js';
import { CLASS_CHOICES, TEMPLATES, classOf } from './units.js';
import { ITEMS } from './items.js';
import { abilityMod } from './dice.js';
import { RECRUIT_NAMES } from './grave.js';
import { STOCK } from './shop.js';
import { stageOf } from './town.js';
import { hash } from './roomGoals.js';

/** Heroes the bench holds, by the hall's stage. */
export const BENCH_MAX = [2, 4, 4];
/** Heroes out on missions at once, by the hall's stage. */
export const OUT_MAX = [1, 2, 3];
/** Gold to raise the hall to its next stage. */
export const HALL_COSTS = [150, 300];
/** What the hall looks like at each stage. */
export const HALL_LOOK = [
  'A back room of the inn, a notice board by the door.',
  'A hall of its own: bunks for four, a map of the moors on the wall.',
  'A great hall with a hearth and a trophy wall; contracts come from three valleys.',
];
/** Gold to hire a hero. */
export const HIRE_COST = 60;

/**
 * Jobs off the map. `rooms`: won rooms until the hero is back; `ability`: what the check uses
 * (with proficiency); `stage`: the hall's stage that brings the job in; `deadly`: in Grave mode a
 * check failed by 5 or more kills. Gold grows with the party's level.
 */
export const MISSIONS = {
  road: { name: 'Clear the old road', desc: 'Wolves and footpads on the road to the village.', rooms: 1, ability: 'str', dc: 10, gold: 30 },
  herbs: { name: 'Gather moonwort', desc: 'The temple needs herbs from the marsh, picked by night.', rooms: 1, ability: 'wis', dc: 11, potions: 2 },
  caravan: { name: 'Guard a salt caravan', desc: 'Three days on the coast road with a merchant who pays well.', rooms: 2, ability: 'con', dc: 12, gold: 75 },
  barrow: { name: 'Rob a barrow', desc: 'An old king’s mound on the moor, never opened.', rooms: 2, ability: 'dex', dc: 13, gold: 40, item: true, stage: 1, deadly: true },
  tower: { name: 'Burn the cult’s tower', desc: 'A watchtower the cult has taken. Few come back from it.', rooms: 3, ability: 'cha', dc: 15, gold: 140, item: true, stage: 2, deadly: true },
};

const ABILITY = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export const abilityName = (a) => ABILITY[a];

const blank = () => ({ stage: 0, bench: [], hired: 0 });
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** A benched hero's record, checked; null if it can't be a hero. */
function cleanHero(h) {
  if (!h || typeof h !== 'object' || !HERO_CODES.includes(h.code)) return null;
  if (!int(h.level, 1, 20) || typeof h.hp !== 'number' || !Array.isArray(h.items) || !h.items.every((i) => ITEMS[i])) return null;
  if (!h.slots || typeof h.slots !== 'object') return null;
  if (h.cls !== undefined && !CLASS_CHOICES[h.code].includes(h.cls)) return null;
  const out = structuredClone(h);
  if (out.cls === out.code) delete out.cls;
  if (out.name !== undefined && (typeof out.name !== 'string' || cleanName(out.name) !== out.name || !out.name)) delete out.name;
  if (!int(out.potions, 0, 99)) out.potions = 0;
  const a = out.away;
  if (a !== undefined && !(a && MISSIONS[a.id] && int(a.left, 1, 9))) delete out.away;
  else if (a) out.away = { id: a.id, left: a.left };
  if (out.hurt !== true) delete out.hurt;
  return out;
}

/** The run's guild, checked (saves from before it have none). Never changes `state`. */
export function guildOf(state) {
  const g = state?.guild && typeof state.guild === 'object' ? state.guild : {};
  const stage = Number.isInteger(g.stage) ? Math.max(0, Math.min(HALL_COSTS.length, g.stage)) : 0;
  const bench = (Array.isArray(g.bench) ? g.bench : []).map(cleanHero).filter(Boolean).slice(0, BENCH_MAX.at(-1));
  return { ...blank(), stage, bench, hired: int(g.hired, 0, 999) ? g.hired : 0 };
}

/** The state with a checked guild of its own, to change. */
const withGuild = (prev) => {
  const state = structuredClone(prev);
  state.guild = guildOf(prev);
  return state;
};

/** Why the guild is shut now, or null. */
export function guildProblem(state) {
  if (state.endless) return 'No guild in the Endless Crypt';
  if (state.done) return 'The run is over';
  return null;
}

/** Why the hall can't be raised a stage, or null. */
export function expandProblem(state) {
  const shut = guildProblem(state);
  if (shut) return shut;
  const { stage } = guildOf(state);
  if (stage >= HALL_COSTS.length) return 'The hall is full grown';
  if ((state.gold ?? 0) < HALL_COSTS[stage]) return 'Not enough gold';
  return null;
}

export function expand(prev) {
  if (expandProblem(prev)) return prev;
  const state = withGuild(prev);
  state.gold -= HALL_COSTS[state.guild.stage];
  state.guild.stage++;
  return state;
}

/** Why a `cls` hero can't be hired for `code`'s place, or null. */
export function hireProblem(state, code, cls) {
  const shut = guildProblem(state);
  if (shut) return shut;
  const g = guildOf(state);
  if (!CLASS_CHOICES[code]?.includes(cls)) return 'Not a class for this place';
  if (g.bench.length >= BENCH_MAX[g.stage]) return 'The bench is full';
  if ((state.gold ?? 0) < HIRE_COST) return 'Not enough gold';
  return null;
}

/** A fresh hero of class `cls` for `code`'s place: two levels below the party (3 at least), no gear. */
export function freshHero(state, code, cls, name, n = 0) {
  const level = Math.max(3, levelForXp(state.xp ?? 0) - 2);
  const u = heroUnit(code, { cls, level, items: [] });
  const rec = { level, hp: u.maxHp, alive: true, slots: { ...u.slotMax }, potions: 0, items: [] };
  if (cls !== code) rec.cls = cls;
  if (u.layOnHandsMax) rec.layOnHands = u.layOnHandsMax;
  const names = RECRUIT_NAMES[code];
  rec.name = cleanName(name) || names[(n + 2) % names.length];
  return rec;
}

export function hire(prev, code, cls, name) {
  if (hireProblem(prev, code, cls)) return prev;
  const state = withGuild(prev);
  state.gold -= HIRE_COST;
  const n = state.guild.hired + (state.fallen?.length ?? 0);
  state.guild.bench.push({ code, ...freshHero(state, code, cls, name, n) });
  state.guild.hired++;
  return state;
}

/** Why benched hero `i` can't take their place in the party now, or null. */
export function swapProblem(state, i) {
  const shut = guildProblem(state);
  if (shut) return shut;
  const h = guildOf(state).bench[i];
  if (!h) return 'No such hero';
  if (h.away) return 'Away on a mission';
  if (!state.party?.[h.code]) return 'No place for them';
  return null;
}

/**
 * Benched hero `i` takes their place in the party; the hero there goes to the bench (a dead one
 * stays on the memorial only). The place's bonds go: the others don't know the newcomer yet.
 */
export function swap(prev, i) {
  if (swapProblem(prev, i)) return prev;
  const state = withGuild(prev);
  const [h] = state.guild.bench.splice(i, 1);
  const { code, ...rec } = h;
  delete rec.hurt;
  const out = state.party[code];
  state.party[code] = rec;
  if (!out.dead) state.guild.bench.splice(i, 0, { code, ...out });
  if (state.bonds) {
    for (const k of Object.keys(state.bonds)) if (k.split('-').includes(code)) delete state.bonds[k];
    if (!Object.keys(state.bonds).length) delete state.bonds;
  }
  return state;
}

/** The jobs the hall can take now. */
export const missionsFor = (state) => Object.keys(MISSIONS).filter((id) => (MISSIONS[id].stage ?? 0) <= guildOf(state).stage);

/** Why benched hero `i` can't go on mission `id`, or null. */
export function sendProblem(state, i, id) {
  const shut = guildProblem(state);
  if (shut) return shut;
  const g = guildOf(state);
  const h = g.bench[i];
  if (!h) return 'No such hero';
  if (!MISSIONS[id]) return 'No such mission';
  if (!missionsFor(state).includes(id)) return 'The hall must grow first';
  if (h.away) return 'Already away';
  if (h.hurt) return 'Still hurt';
  if (g.bench.filter((b) => b.away).length >= OUT_MAX[g.stage]) return 'As many are out as the hall can send';
  return null;
}

export function send(prev, i, id) {
  if (sendProblem(prev, i, id)) return prev;
  const state = withGuild(prev);
  state.guild.bench[i].away = { id, left: MISSIONS[id].rooms };
  return state;
}

/** A hero's bonus for mission `id`: the ability's modifier and proficiency. */
export function missionBonus(h, id) {
  const u = heroUnit(h.code, h);
  return abilityMod(u.stats[MISSIONS[id].ability]) + (u.prof ?? 2);
}

/** Gold mission `id` pays in full for this party. */
export const missionGold = (state, id) => Math.round((MISSIONS[id].gold ?? 0) * (1 + 0.15 * (levelForXp(state.xp ?? 0) - 3)));

/** Gear a mission brings home: from the pedlar's list as deep as the party has gone. */
function missionItem(state, seed) {
  const acts = state.cleared.filter((c) => NODES[c]?.actBreak).length;
  const pool = STOCK.slice(0, Math.min(STOCK.length, 3 + 2 * acts));
  return pool[seed % pool.length];
}

/**
 * After won room `room`: each hero out counts down a room, and those whose job ends come home
 * and roll for it (d20 from the run). Success pays in full; a miss pays half and the hero comes
 * home hurt (half HP, home for a room); in Grave mode a deadly job missed by 5 or more kills
 * them (the memorial keeps them). A temple mends the hurt after each room. Changes `state`;
 * returns what came home: [{ mission, code, name, d20, bonus, dc, success, full, gold, potions, item, died }].
 */
export function returnMissions(state, room) {
  if (state.endless || !state.guild) return [];
  const g = guildOf(state);
  state.guild = g;
  const out = [];
  const keep = [];
  for (const h of g.bench) {
    if (!h.away) {
      if (h.hurt && stageOf(state, 'temple') >= 1) delete h.hurt;
      keep.push(h);
      continue;
    }
    if (--h.away.left > 0) {
      keep.push(h);
      continue;
    }
    const id = h.away.id;
    const m = MISSIONS[id];
    delete h.away;
    const name = heroName(h.code, h);
    const seed = hash(`${room}:${id}:${name}:${state.xp}:${state.cleared.length}`);
    const d20 = (seed % 20) + 1;
    const bonus = missionBonus(h, id);
    const success = d20 + bonus >= m.dc;
    const full = missionGold(state, id);
    const r = { mission: id, code: h.code, name, d20, bonus, dc: m.dc, success, full, gold: success ? full : Math.floor(full / 2), potions: 0, item: null, died: false };
    if (success && m.potions) r.potions = m.potions;
    if (success && m.item) r.item = missionItem(state, seed >>> 5);
    state.gold = (state.gold ?? 0) + r.gold;
    if (r.item) (state.pack ??= []).push(r.item);
    for (let n = r.potions; n > 0; n--) {
      const to = HERO_CODES.filter((c) => state.party[c] && !state.party[c].dead).reduce((a, b) => (!a || state.party[b].potions < state.party[a].potions ? b : a), null);
      if (to) state.party[to].potions++;
    }
    if (!success) {
      if (state.grave === true && m.deadly && d20 + bonus <= m.dc - 5) {
        r.died = true;
        (state.fallen ??= []).push({ name, cls: TEMPLATES[classOf(h.code, h)].cls, level: h.level, room: m.name, round: 0, by: null });
        out.push(r);
        continue;
      }
      h.hurt = true;
      h.hp = Math.min(h.hp, Math.ceil(restedHero(h.code, h).maxHp / 2));
    }
    keep.push(h);
    out.push(r);
  }
  g.bench = keep;
  return out;
}

/** A long rest: the bench is fresh again (full HP and slots, no exhaustion, no one hurt). */
export function restBench(state) {
  if (!state.guild) return;
  const g = guildOf(state);
  for (const h of g.bench) {
    const u = restedHero(h.code, h);
    Object.assign(h, { hp: u.maxHp, alive: true, slots: { ...u.slotMax } });
    if (u.layOnHandsMax) h.layOnHands = u.layOnHandsMax;
    delete h.hurt;
    delete h.exhaustion;
  }
  state.guild = g;
}
