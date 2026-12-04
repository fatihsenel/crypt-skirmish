// A won room settled for the run (`completeFight`): the party carried out and rested, XP and
// levels, gold and the room's bounty, the chests left closed, a boss's relic, the village's
// gifts and exhaustion from pressing on. Kept apart from campaign.js, which the title loads,
// since only the game needs it. Pure: no DOM.

import { NODES, HERO_CODES, TEMPLE_HP, restedHero, validStats, addStats, levelForXp, heroName, restParty } from './campaign.js';
import { PROGRESSION, classOf, asiLevels } from './units.js';
import { ITEMS, SCROLLS, relicFrom, cleanRelics, readsScroll } from './items.js';
import { goldFor } from './shop.js';
import { stageOf } from './town.js';
import { heskTends, TENDING } from './story.js';
import { recordDeaths, livingCodes } from './grave.js';
import { mergeBonds } from './bonds.js';
import { returnMissions, restBench } from './guild.js';
import { roomGoal, goalMet, partyExhaustion, PRESS_AFTER, PRESS_GOLD, MAX_EXHAUSTION } from './roomGoals.js';

const clone = (s) => structuredClone(s);

/**
 * Apply a won fight: carry the party out, short rest (regain half the missing HP; the
 * fallen get back up), award XP and level up, and add found loot to the pack. Chests left
 * closed are searched now: items to the pack, potions to whoever carries fewest.
 * A boss leaves its relic (`report.relic`, the id, or null if the run already has it).
 * Returns { state, report: { xp, total, levelUps: [{ code, name, level, note }], loot, potions, longRest, relic } }.
 */
export function completeFight(prev, id, game) {
  const state = recordDeaths(clone(prev), game, id); // Grave mode: the dead stay dead
  const carried = game.partyState();
  for (const code of HERO_CODES) {
    if (!carried[code] || state.party[code].dead) continue;
    const rec = { ...state.party[code], ...carried[code] };
    const max = restedHero(code, rec).maxHp;
    // Half of the missing HP back; Nekhet's Embalming Jar makes it three-quarters.
    const share = state.relics?.includes('jar') ? 3 / 4 : 1 / 2;
    rec.hp = Math.min(max, rec.hp + Math.ceil((max - rec.hp) * share));
    rec.alive = true;
    state.party[code] = rec;
  }

  state.stats = validStats(state.stats);
  state.stats.won++;
  addStats(state.stats, game);

  const xp = game.xpEarned();
  state.xp += xp;
  // The room's bounty (roomGoals.js), and more for a party that fought through exhaustion.
  const goal = roomGoal(id);
  const bounty = goal ? { ...goal, met: goalMet(id, game) } : null;
  const worn = (game.rules ?? 1) >= 15 ? partyExhaustion(prev) : 0;
  const pressGold = Math.round(goldFor(id) * PRESS_GOLD * worn);
  const gold = goldFor(id) + (bounty?.met ? bounty.gold : 0) + pressGold;
  state.gold = (state.gold ?? 0) + gold;
  if (state.scout?.node === id) delete state.scout;
  const target = levelForXp(state.xp);
  const levelUps = [];
  for (const code of HERO_CODES) {
    const rec = state.party[code];
    if (rec.level >= target || rec.dead) continue;
    const before = restedHero(code, rec);
    const after = restedHero(code, rec, target);
    rec.hp += after.maxHp - before.maxHp;
    if (after.layOnHandsMax) rec.layOnHands = (rec.layOnHands ?? 0) + after.layOnHandsMax - before.layOnHandsMax;
    // Newly gained slots arrive ready to use.
    for (const [l, n] of Object.entries(after.slotMax)) {
      rec.slots[l] = Math.max(0, (rec.slots[l] ?? 0) + n - (before.slotMax[l] ?? 0));
    }
    for (let l = rec.level + 1; l <= target; l++) {
      const cls = classOf(code, rec);
      levelUps.push({ code, name: heroName(code, rec), level: l, note: PROGRESSION[cls][l]?.note ?? '', asi: asiLevels(cls).includes(l) });
    }
    rec.level = target;
  }

  // Pact Magic: a warlock's slots come back with the short rest after every room.
  for (const code of HERO_CODES) {
    const rec = state.party[code];
    const u = restedHero(code, rec);
    if (u.pactMagic) rec.slots = { ...u.slotMax };
  }

  // With the room cleared, the party searches any chests it didn't get to.
  const loot = [...game.found];
  let potions = 0;
  for (const c of game.grid.chests.values()) {
    if (c.opened || c.mimic) continue; // a sleeping mimic is best left alone
    for (const item of c.loot) {
      if (ITEMS[item]?.kind === 'scroll') { // rules 10: to a hero who can read it (none: left behind)
        const can = livingCodes(state).filter((code) => readsScroll(classOf(code, state.party[code]), item));
        const code = can.reduce((a, b) => (!a || (state.party[b].scrolls?.length ?? 0) < (state.party[a].scrolls?.length ?? 0) ? b : a), null);
        if (code) (state.party[code].scrolls ??= []).push(item);
      } else if (item !== 'potion') loot.push(item);
      else {
        potions++;
        const code = livingCodes(state).reduce((a, b) => (state.party[b].potions < state.party[a].potions ? b : a), livingCodes(state)[0]);
        if (code) state.party[code].potions++;
      }
    }
  }
  state.pack.push(...loot);
  // A boss leaves its relic behind (once a run: New Game+ may bring it along already).
  state.relics = cleanRelics(state.relics);
  // A floor of the Endless Crypt (game/endless.js) isn't on the map: no relic, no act's end.
  const node = NODES[id] ?? { next: [id] };
  let relic = node.boss ? relicFrom(node.level) : null;
  if (relic && state.relics.includes(relic)) relic = null;
  if (relic) state.relics = cleanRelics([...state.relics, relic]);
  state.cleared.push(id);
  state.at = id;
  if (node.next.length === 0) state.done = true;
  // The end of an act: a long rest before the next one (casters would start it empty).
  const longRest = !!node.actBreak;
  // The altar's blessing lasts one won fight.
  const blessed = HERO_CODES.some((c) => state.party[c].items.includes('altarBlessing'));
  for (const code of HERO_CODES) state.party[code].items = state.party[code].items.filter((i) => i !== 'altarBlessing');
  // The pilgrim the party tended catches up at the end of the act with a potion for each hero.
  const pilgrim = longRest && state.pilgrim === 'owed';
  if (pilgrim) {
    for (const code of HERO_CODES) state.party[code].potions++;
    state.pilgrim = 'repaid';
  }
  // Morvath's Phylactery saves one hero between long rests: spent when it works.
  if (game.phylacteryUsed) state.phylacterySpent = true;
  // Hesk the gravedigger (game/story.js), if he follows the party, patches them up too.
  const tended = heskTends(state) && !longRest && node.next.length > 0;
  if (tended) {
    for (const code of livingCodes(state)) {
      const rec = state.party[code];
      rec.hp = Math.min(restedHero(code, rec).maxHp, rec.hp + TENDING);
    }
  }
  const town = villageGifts(state, id, longRest && !!NODES[id], !longRest && node.next.length > 0);
  // Fights in a row without a long rest wear the party down: from the PRESS_AFTER-th on, each
  // living hero gains a level of exhaustion (rules 15 counts it; a long rest clears it).
  let exhausted = 0;
  if (!state.endless && !longRest && node.next.length > 0) {
    state.pressed = (state.pressed ?? 0) + 1;
    if (state.pressed >= PRESS_AFTER) {
      for (const code of livingCodes(state)) {
        const rec = state.party[code];
        rec.exhaustion = Math.min(MAX_EXHAUSTION, (rec.exhaustion ?? 0) + 1);
        exhausted = Math.max(exhausted, rec.exhaustion);
      }
    }
  }
  const spent = !!state.phylacterySpent;
  const guild = returnMissions(state, id); // the guild's heroes out on missions (game/guild.js)
  if (longRest) {
    restParty(state);
    restBench(state);
  }
  const phylactery = !spent ? null : longRest ? 'ready' : game.phylacteryUsed ? 'spent' : null;
  const { bonds, forged } = mergeBonds(state.bonds, game.bondGains);
  if (Object.keys(bonds).length) state.bonds = bonds;
  return { state, report: { xp, gold, total: state.xp, levelUps, loot, potions, longRest, relic, phylactery, blessed, pilgrim, tended, town, forged, bounty, pressGold, exhausted, guild } };
}

/**
 * What the village (town.js) sends down after room `id`: between rooms the temple's HP and a
 * caster's 1st-level slot; at an act's end its potions and the library's scrolls (a steady pick
 * among those each hero reads, no dice). Changes `state`; returns { hp, slots, potions, scrolls } or null.
 */
function villageGifts(state, id, actEnd, between) {
  if (state.endless) return null;
  const temple = stageOf(state, 'temple');
  const library = stageOf(state, 'library');
  const t = { hp: 0, slots: false, potions: false, scrolls: [] };
  for (const code of livingCodes(state)) {
    const rec = state.party[code];
    const u = restedHero(code, rec);
    if (between && temple >= 1) {
      rec.hp = Math.min(u.maxHp, rec.hp + TEMPLE_HP);
      t.hp = TEMPLE_HP;
    }
    if (between && temple >= 3 && u.slotMax[1] && !u.pactMagic && (rec.slots[1] ?? 0) < u.slotMax[1]) {
      rec.slots[1] = (rec.slots[1] ?? 0) + 1;
      t.slots = true;
    }
    if (actEnd && temple >= 2) {
      rec.potions++;
      t.potions = true;
    }
    if (actEnd && library >= 3) {
      const can = SCROLLS.filter((s) => readsScroll(classOf(code, rec), s));
      if (!can.length) continue;
      let h = 7;
      for (const ch of `${id}:${code}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const scroll = can[h % can.length];
      (rec.scrolls ??= []).push(scroll);
      t.scrolls.push([code, scroll]);
    }
  }
  return t.hp || t.slots || t.potions || t.scrolls.length ? t : null;
}
