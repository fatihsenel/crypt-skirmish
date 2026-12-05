// What a lost fight's record tells once it's replayed (the ?losses page): the party, the round
// each hero fell in, where and to what, and how many foes were still standing. Pure rules: the
// same replay as replayOutcome, with the death events listened to. Null when it no longer
// replays. `autopsy` adds many of them up: the deadliest foes, the classes that fall, and where.

import { Game } from './combat.js';
import { replayFight, fightCheck } from './replay.js';
import { seeded } from './dice.js';
import { levelById } from './maps.js';
import { NODES, runDifficulty } from './campaign.js';

/** What a hero still carries: potions, supplies, scrolls, spell slots (and the highest level
 * left), an unused Second Wind and Lay on Hands' pool. */
const keptBy = (u) => {
  const slots = Object.entries(u.slots ?? {}).filter(([, n]) => n > 0);
  return {
    potions: u.potions ?? 0,
    supplies: (u.flasks ?? 0) + (u.caltrops ?? 0),
    scrolls: u.scrolls?.length ?? 0,
    slots: slots.reduce((n, [, k]) => n + k, 0),
    top: slots.reduce((t, [l]) => Math.max(t, Number(l)), 0),
    secondWind: u.features?.includes('secondWind') && !u.secondWindUsed,
    layOnHands: u.layOnHands ?? 0,
  };
};

/** "Goblin 2" as "Goblin": one name a kind of foe. */
const kindOf = (u) => String(u?.name ?? 'something').replace(/\s+\d+$/, '');

/**
 * { rounds, party: [{ code, cls, level, color, fell, at, by, byCode, kept }], killers: { name:
 *   heroes felled }, foes: { total, left, hp }, start: { hp }, dice: { heroes, foes } } for a lost
 * fight `f` (decodeFight's record), `fell` the round a hero first went down (null if never), `at`
 * its tile then, `by` and `byCode` the foe that felled it, `kept` what it still carried then (at
 * the end if it never fell), `hp` the share of the foes' hit points left, `start.hp` the share of
 * the heroes' the party came in with, and each side's d20s to hit as { n, mean } (null with none).
 */
export function lossStory(f) {
  try {
    if (!f || !NODES[f.node]) return null;
    const game = new Game(levelById(NODES[f.node].level), { party: f.party, difficulty: runDifficulty(f.difficulty, f.tier ?? 0), rng: seeded(f.seed), relics: f.relics ?? [], rules: f.rules ?? 1, scout: f.scout ?? null });
    const fell = new Map();
    const killers = {};
    const team = (t) => game.units.filter((u) => u.team === t && !u.servant);
    const startHp = team('heroes').reduce((n, u) => [n[0] + Math.max(0, u.hp), n[1] + u.maxHp], [0, 0]);
    const rolls = { heroes: [0, 0], monsters: [0, 0] };
    game.on('attack', ({ attacker, d20 }) => {
      const r = rolls[attacker?.team];
      if (r && !attacker.servant && Number.isFinite(d20)) { r[0] += d20; r[1]++; }
    });
    game.on('death', ({ unit, source }) => {
      if (unit.team !== 'heroes' || unit.servant || fell.has(unit)) return;
      const foe = source && source !== unit ? source : null;
      const by = foe ? kindOf(foe) : 'something';
      fell.set(unit, { round: game.round, at: { x: unit.x, z: unit.z }, by, byCode: foe?.code ?? null, kept: keptBy(unit) });
      killers[by] = (killers[by] ?? 0) + 1;
    });
    const r = replayFight(game, f.log);
    if (!r.ok || game.over !== f.result || fightCheck(game) !== f.check) return null;
    const heroes = game.units.filter((u) => u.team === 'heroes' && !u.servant);
    const foes = game.units.filter((u) => u.team === 'monsters' && !u.summoned);
    const standing = foes.filter((u) => u.alive);
    const max = foes.reduce((n, u) => n + (u.maxHp ?? 0), 0);
    return {
      rounds: game.round,
      party: heroes.map((u) => {
        const d = fell.get(u);
        return { code: u.code, cls: u.cls, level: u.level, color: u.color, fell: d?.round ?? null, at: d?.at ?? null, by: d?.by ?? null, byCode: d?.byCode ?? null, kept: d?.kept ?? keptBy(u) };
      }),
      killers,
      foes: { total: foes.length, left: standing.length, hp: max ? standing.reduce((n, u) => n + Math.max(0, u.hp), 0) / max : 0 },
      start: { hp: startHp[1] ? startHp[0] / startHp[1] : 1 },
      dice: Object.fromEntries([['heroes', rolls.heroes], ['foes', rolls.monsters]].map(([k, [sum, n]]) => [k, { n, mean: n ? Math.round((sum / n) * 10) / 10 : null }])),
    };
  } catch {
    return null;
  }
}

const UNUSED = ['potions', 'supplies', 'scrolls', 'slots', 'secondWind', 'layOnHands'];
const HURT = 0.75; // a party that came in under this share of its HP came in hurt
const LUCK_ROLLS = 6; // d20s a party must have rolled before its luck counts
const UNLUCKY = 2; // how much lower its average d20 than its foes' makes it unlucky

/**
 * Many lost fights at once, `entries` [{ room, story }] (lossStory's, null ones left out):
 * { losses, foes: [{ name, code, n, rooms }] by heroes felled, classes: [{ cls, code, color,
 * fell, of, first, round }] (felled of in the party, first to fall, the average round) by how
 * often they fell first, rooms: [{ room, losses, falls: [{ x, z, cls, code, color, round, by }] }]
 * by falls, unused: { potions, supplies, scrolls, slots, secondWind, layOnHands: { parties, n } }
 * (what fallen heroes still carried; `slots.high` the parties with a 3rd-level one or higher),
 * arrival: { hp, hurt, level } (the average share of HP they came in with, the parties under
 * HURT of it, the average level), luck: { heroes, foes, unlucky } (each side's average d20 to
 * hit, and the parties whose own were UNLUCKY lower than their foes' over LUCK_ROLLS or more) }.
 */
export function autopsy(entries) {
  const foes = new Map();
  const classes = new Map();
  const rooms = new Map();
  let losses = 0;
  const unused = Object.fromEntries(UNUSED.map((k) => [k, { parties: 0, n: 0 }]));
  unused.slots.high = 0;
  const arrival = { hp: 0, hurt: 0, level: 0, heroes: 0 };
  const dice = { heroes: [0, 0], foes: [0, 0], unlucky: 0 };
  for (const { room, story } of entries) {
    if (!story) continue;
    losses++;
    const fallen = story.party.filter((h) => h.fell && h.kept);
    for (const k of UNUSED) {
      const n = fallen.reduce((t, h) => t + Number(h.kept[k] || 0), 0);
      if (n) { unused[k].parties++; unused[k].n += n; }
    }
    if (fallen.some((h) => h.kept.top >= 3)) unused.slots.high++;
    const hp = story.start?.hp ?? 1;
    arrival.hp += hp;
    if (hp < HURT) arrival.hurt++;
    for (const h of story.party) { arrival.level += h.level; arrival.heroes++; }
    const { heroes: me, foes: them } = story.dice ?? {};
    for (const [k, d] of [['heroes', me], ['foes', them]]) if (d?.n) { dice[k][0] += d.mean * d.n; dice[k][1] += d.n; }
    if (me?.n >= LUCK_ROLLS && them?.n && me.mean <= them.mean - UNLUCKY) dice.unlucky++;
    const place = rooms.get(room) ?? { room, losses: 0, falls: [] };
    rooms.set(room, place);
    place.losses++;
    const firstRound = Math.min(...story.party.map((h) => h.fell ?? Infinity));
    for (const h of story.party) {
      const c = classes.get(h.cls) ?? { cls: h.cls, code: h.code, color: h.color, fell: 0, of: 0, first: 0, rounds: 0 };
      classes.set(h.cls, c);
      c.of++;
      if (!h.fell) continue;
      c.fell++;
      c.rounds += h.fell;
      if (h.fell === firstRound) c.first++;
      const by = h.by ?? 'something';
      const foe = foes.get(by) ?? { name: by, code: h.byCode ?? null, n: 0, rooms: new Set() };
      foes.set(by, foe);
      foe.n++;
      foe.rooms.add(room);
      if (h.at) place.falls.push({ x: h.at.x, z: h.at.z, cls: h.cls, code: h.code, color: h.color, round: h.fell, by });
    }
  }
  return {
    losses,
    foes: [...foes.values()].map((f) => ({ ...f, rooms: [...f.rooms] })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    classes: [...classes.values()].map(({ rounds, ...c }) => ({ ...c, round: c.fell ? Math.round((rounds / c.fell) * 10) / 10 : null }))
      .sort((a, b) => b.first / b.of - a.first / a.of || b.fell / b.of - a.fell / a.of || a.cls.localeCompare(b.cls)),
    rooms: [...rooms.values()].filter((r) => r.falls.length).sort((a, b) => b.falls.length - a.falls.length || b.losses - a.losses),
    unused,
    arrival: { hp: losses ? arrival.hp / losses : 1, hurt: arrival.hurt, level: arrival.heroes ? Math.round((arrival.level / arrival.heroes) * 10) / 10 : 0 },
    luck: { heroes: dice.heroes[1] ? dice.heroes[0] / dice.heroes[1] : null, foes: dice.foes[1] ? dice.foes[0] / dice.foes[1] : null, unlucky: dice.unlucky },
  };
}
