// Grave mode (`state.grave`): a hero who truly dies (three failed death saves, or a blow as big as
// their HP maximum) stays dead. Nothing here touches a fight's rules: a fight just leaves out a
// slot whose party record says `dead` (the Game constructor), and these functions keep the
// record between fights. Pure: no DOM, no Math.random.

import { TEMPLATES, CLASS_CHOICES, classOf } from './units.js';
import { readsScroll } from './items.js';
import { HERO_CODES, NODES, heroName, heroUnit, levelForXp, cleanName } from './campaign.js';

/** The hero slots whose unit died in `game` (not merely fell: a dying or stable hero lives). */
export function deathsIn(game) {
  if ((game.rules ?? 1) < 2) return []; // under the first rules every fall is just a fall
  const out = [];
  for (const u of game.units) {
    if (u.team !== 'heroes' || u.servant || u.corpse || u.alive || u.dying) continue;
    if (!out.includes(u.slot)) out.push(u.slot);
  }
  return out;
}

/** The hero slots still alive in a run. */
export const livingCodes = (state) => HERO_CODES.filter((c) => !state.party[c]?.dead);

const fewest = (state, codes, field) => codes.reduce((a, b) => (!a || (state.party[b][field] ?? 0) < (state.party[a][field] ?? 0) ? b : a), null);

/**
 * Writes down the heroes who died in `game` in `room`: their record is `dead` (with the room,
 * round and the killer's code), their gear goes to the pack and their potions, supplies and
 * scrolls to the living, and they go on the memorial (`fallen`). Changes and returns `state`;
 * does nothing outside Grave mode.
 */
export function recordDeaths(state, game, room) {
  if (state.grave !== true) return state;
  for (const code of deathsIn(game)) {
    const rec = state.party[code];
    if (!rec || rec.dead) continue;
    const name = heroName(code, rec);
    const blow = [...(game.blows ?? [])].reverse().find((b) => b.to === name || b.to === game.units.find((u) => u.slot === code)?.name);
    const dead = { room, round: game.round, by: blow?.code ?? null };
    const cls = TEMPLATES[classOf(code, rec)].cls;
    (state.fallen ??= []).push({ name, cls, level: rec.level, ...dead });
    state.pack.push(...(rec.items ?? []));
    Object.assign(rec, { dead, alive: false, hp: 0, items: [] });
    const living = livingCodes(state);
    for (const field of ['potions', 'flasks', 'caltrops']) {
      for (let n = rec[field] ?? 0; n > 0 && living.length; n--) {
        const to = fewest(state, living, field);
        state.party[to][field] = (state.party[to][field] ?? 0) + 1;
      }
      if (field === 'potions') rec.potions = 0;
      else delete rec[field];
    }
    for (const id of rec.scrolls ?? []) {
      const can = living.filter((c) => readsScroll(classOf(c, state.party[c]), id));
      const to = can.reduce((a, b) => (!a || (state.party[b].scrolls?.length ?? 0) < (state.party[a].scrolls?.length ?? 0) ? b : a), null);
      if (to) (state.party[to].scrolls ??= []).push(id);
    }
    delete rec.scrolls;
  }
  return state;
}

/** `parseSave`'s check of Grave mode's fields (changes `s`). */
export function cleanGrave(s) {
  if (s.grave !== true) {
    delete s.grave;
    delete s.fallen;
    delete s.raised;
    for (const code of HERO_CODES) if (s.party?.[code]) delete s.party[code].dead;
    return;
  }
  const str = (v) => typeof v === 'string' && v.length <= 60;
  s.fallen = (Array.isArray(s.fallen) ? s.fallen : [])
    .filter((f) => f && str(f.name) && str(f.cls) && str(f.room) && Number.isInteger(f.level) && Number.isInteger(f.round))
    .map((f) => ({ name: f.name, cls: f.cls, level: f.level, room: f.room, round: f.round, by: str(f.by) ? f.by : null }))
    .slice(-50);
  s.raised = Number.isInteger(s.raised) && s.raised >= 0 ? s.raised : 0;
  for (const code of HERO_CODES) {
    const r = s.party?.[code];
    if (!r || r.dead === undefined) continue;
    if (!r.dead || typeof r.dead !== 'object' || !str(r.dead.room)) delete r.dead;
    else Object.assign(r, { alive: false, hp: 0 });
  }
}

/** Gold to raise the next fallen hero: 100 more each time this run; a built temple takes a quarter off. */
export function raiseCost(state) {
  const base = 100 * ((state.raised ?? 0) + 1);
  return (state.town?.temple ?? 0) >= 1 ? Math.floor(base * 3 / 4) : base;
}

/** A stop where the party takes a long rest: an act's end or a rest room. */
const longRestAt = (state) => !!NODES[state.at]?.actBreak || NODES[state.at]?.kind === 'rest';

/** Why `code` can't be raised now, or null. */
export function canRaise(state, code) {
  if (state.grave !== true) return 'Not in Grave mode';
  if (!state.party[code]?.dead) return 'Not dead';
  if (!longRestAt(state)) return 'Only at a long rest';
  if ((state.gold ?? 0) < raiseCost(state)) return 'Not enough gold';
  return null;
}

/** The temple raises `code`: their old level, half their HP, no spell slots until the next long rest. */
export function raiseHero(prev, code) {
  if (canRaise(prev, code)) return prev;
  const state = structuredClone(prev);
  state.gold -= raiseCost(prev);
  state.raised = (state.raised ?? 0) + 1;
  const rec = state.party[code];
  delete rec.dead;
  const u = heroUnit(code, { ...rec, hp: undefined, slots: undefined, alive: undefined });
  rec.alive = true;
  rec.hp = Math.ceil(u.maxHp / 2);
  rec.slots = Object.fromEntries(Object.keys(u.slotMax ?? {}).map((l) => [l, 0]));
  return state;
}

/** Default names for recruits, a slot each, taken in turn as heroes fall. */
export const RECRUIT_NAMES = {
  F: ['Osric', 'Bera', 'Tamsin', 'Hollis'],
  W: ['Ilsa', 'Corwin', 'Merrow', 'Fen'],
  R: ['Nim', 'Sable', 'Kestrel', 'Rook'],
  C: ['Aldith', 'Brother Ewan', 'Maren', 'Tobin'],
};

/** Why a `cls` recruit can't take `code`'s place now, or null. */
export function canRecruit(state, code, cls) {
  if (state.grave !== true) return 'Not in Grave mode';
  if (!state.party[code]?.dead) return 'Not dead';
  if (!CLASS_CHOICES[code]?.includes(cls)) return 'Not a class for this place';
  return null;
}

/**
 * A recruit of class `cls` takes dead `code`'s place for good: two levels below the party (the
 * first level at least), fresh, with no gear. Ability increases, style and path are settled at
 * camp as for any hero.
 */
export function recruitHero(prev, code, cls, name) {
  if (canRecruit(prev, code, cls)) return prev;
  const state = structuredClone(prev);
  const level = Math.max(3, levelForXp(state.xp) - 2);
  const u = heroUnit(code, { cls, level, items: [] });
  const rec = { level, hp: u.maxHp, alive: true, slots: { ...u.slotMax }, potions: 0, items: [] };
  if (cls !== code) rec.cls = cls;
  if (u.layOnHandsMax) rec.layOnHands = u.layOnHandsMax;
  const names = RECRUIT_NAMES[code];
  rec.name = cleanName(name) || names[(state.fallen?.length ?? 0) % names.length];
  state.party[code] = rec;
  return state;
}
