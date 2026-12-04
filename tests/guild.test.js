import { describe, it, expect } from 'vitest';
import { newCampaign, HERO_CODES, parseSave, serialize, levelForXp, heroName, restedHero } from '../src/game/campaign.js';
import { completeFight } from '../src/game/settle.js';
import {
  guildOf, guildProblem, BENCH_MAX, OUT_MAX, HALL_COSTS, MISSIONS, HIRE_COST,
  hireProblem, hire, swapProblem, swap, sendProblem, send, expandProblem, expand, missionsFor, returnMissions, restBench,
} from '../src/game/guild.js';

const rich = (opts = {}) => ({ ...newCampaign('normal', {}, {}, opts), gold: 1000, at: 'crypt', cleared: ['crypt'] });

/** A won fight as completeFight sees it. */
const fought = (state) => ({
  partyState: () => Object.fromEntries(HERO_CODES.map((c) => [c, { hp: state.party[c].hp, slots: { ...state.party[c].slots }, alive: true }])),
  xpEarned: () => 100,
  found: [],
  grid: { chests: new Map() },
  units: HERO_CODES.map((c) => ({ team: 'heroes', slot: c, name: `Hero ${c}`, alive: true, dying: null })),
  blows: [],
  log: [],
  round: 3,
  rules: 15,
  stats: {},
  over: 'victory',
});

describe('The guild hall: the bench', () => {
  it('starts empty, with room for two, one out at a time', () => {
    const g = guildOf(newCampaign('normal'));
    expect(g).toEqual({ stage: 0, bench: [], hired: 0 });
    expect(BENCH_MAX[0]).toBe(2);
    expect(OUT_MAX[0]).toBe(1);
  });

  it('is shut in the Endless Crypt and once the run is over', () => {
    expect(guildProblem({ ...rich(), endless: { seed: 1, floor: 1 } })).toMatch(/Endless/);
    expect(guildProblem({ ...rich(), done: true })).toMatch(/over/);
    expect(guildProblem(rich())).toBeNull();
  });

  it('hires a fresh hero for a slot, two levels under the party, for gold', () => {
    const s = rich();
    s.xp = 6500; // level 5
    const t = hire(s, 'W', 'S', 'Vell');
    expect(t.gold).toBe(1000 - HIRE_COST);
    const [h] = guildOf(t).bench;
    expect(h).toMatchObject({ code: 'W', cls: 'S', name: 'Vell', level: Math.max(3, levelForXp(6500) - 2), potions: 0, items: [] });
    expect(h.hp).toBeGreaterThan(0);
    expect(guildOf(t).hired).toBe(1);
    expect(s.gold).toBe(1000); // the old state is untouched
  });

  it('refuses a hire for a full bench, a wrong class, or without the gold', () => {
    let s = rich();
    s = hire(hire(s, 'F', 'F'), 'R', 'R');
    expect(hireProblem(s, 'C', 'C')).toMatch(/full/);
    expect(hireProblem(rich(), 'F', 'W')).toMatch(/class/);
    expect(hireProblem({ ...rich(), gold: 10 }, 'F', 'F')).toMatch(/gold/);
  });

  it('swaps a benched hero with the party hero in their place, and clears that place’s bonds', () => {
    let s = hire(rich(), 'R', 'M', 'Pell');
    s.bonds = { 'F-R': 3, 'C-W': 2 };
    const before = heroName('R', s.party.R);
    s = swap(s, 0);
    expect(s.party.R.name).toBe('Pell');
    expect(s.party.R.cls).toBe('M');
    expect('code' in s.party.R).toBe(false);
    expect(guildOf(s).bench.map((h) => [h.code, heroName(h.code, h)])).toEqual([['R', before]]);
    expect(s.bonds).toEqual({ 'C-W': 2 });
  });

  it('puts a benched hero in a dead hero’s place in Grave mode, leaving the dead on the memorial', () => {
    let s = hire(rich({ grave: true }), 'C', 'D', 'Ash');
    s.party.C.dead = { room: 'crypt', round: 2, by: 'g' };
    s.party.C.alive = false;
    s = swap(s, 0);
    expect(s.party.C.name).toBe('Ash');
    expect(s.party.C.dead).toBeUndefined();
    expect(guildOf(s).bench).toEqual([]);
  });

  it('keeps a hero who’s away on a mission off the swap', () => {
    const s = send(hire(rich(), 'F', 'F'), 0, 'road');
    expect(swapProblem(s, 0)).toMatch(/away/i);
    expect(swap(s, 0)).toBe(s);
  });

  it('expands the hall for gold: a bigger bench and more out at once', () => {
    const s = expand(rich());
    expect(guildOf(s).stage).toBe(1);
    expect(s.gold).toBe(1000 - HALL_COSTS[0]);
    expect(BENCH_MAX[1]).toBeGreaterThan(BENCH_MAX[0]);
    expect(OUT_MAX[1]).toBeGreaterThan(OUT_MAX[0]);
    const full = expand(s);
    expect(expandProblem(full)).toMatch(/full/);
  });
});

describe('The guild hall: missions', () => {
  it('every mission is whole: rooms, an ability, a DC and a reward', () => {
    for (const [id, m] of Object.entries(MISSIONS)) {
      expect(m.name, id).toBeTruthy();
      expect(m.rooms).toBeGreaterThanOrEqual(1);
      expect(['str', 'dex', 'con', 'int', 'wis', 'cha']).toContain(m.ability);
      expect(m.dc).toBeGreaterThanOrEqual(8);
      expect(m.gold || m.potions || m.item).toBeTruthy();
    }
    expect(missionsFor(rich()).every((id) => (MISSIONS[id].stage ?? 0) === 0)).toBe(true);
    expect(missionsFor(expand(expand(rich()))).length).toBe(Object.keys(MISSIONS).length);
  });

  it('sends one hero out at a time from a small hall, and never a hurt one', () => {
    let s = hire(hire(rich(), 'F', 'F'), 'W', 'W');
    s = send(s, 0, 'road');
    expect(guildOf(s).bench[0].away).toMatchObject({ id: 'road', left: MISSIONS.road.rooms });
    expect(sendProblem(s, 1, 'road')).toMatch(/out/);
    const hurt = structuredClone(hire(rich(), 'F', 'F'));
    hurt.guild.bench[0].hurt = true;
    expect(sendProblem(hurt, 0, 'road')).toMatch(/hurt/);
    expect(sendProblem(rich(), 0, 'road')).toMatch(/No such/);
    expect(sendProblem(hire(rich(), 'F', 'F'), 0, 'tower')).toMatch(/hall/);
  });

  it('counts down a room at a time and pays out when it ends, the same every time', () => {
    let s = send(hire(rich(), 'F', 'F'), 0, 'caravan');
    const a = structuredClone(s);
    const first = returnMissions(a, 'warren');
    expect(first).toEqual([]);
    expect(guildOf(a).bench[0].away.left).toBe(MISSIONS.caravan.rooms - 1);
    const b = structuredClone(a);
    const c = structuredClone(a);
    const [r] = returnMissions(b, 'barrow');
    const [r2] = returnMissions(c, 'barrow');
    expect(r).toEqual(r2);
    expect(r).toMatchObject({ mission: 'caravan', code: 'F' });
    expect(r.d20).toBeGreaterThanOrEqual(1);
    expect(r.d20).toBeLessThanOrEqual(20);
    expect(r.gold).toBeGreaterThan(0);
    expect(b.gold).toBe(a.gold + r.gold);
    expect(guildOf(b).bench[0].away).toBeUndefined();
    expect(!!guildOf(b).bench[0].hurt).toBe(!r.success);
  });

  it('a failed mission pays half and sends the hero home hurt', () => {
    // Find a room name that makes this hero fail, then check what failing does.
    for (const room of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n']) {
      const s = send(hire(rich(), 'W', 'W'), 0, 'caravan');
      s.guild.bench[0].away.left = 1;
      const [r] = returnMissions(s, room);
      if (r.success) continue;
      expect(r.gold).toBe(Math.floor(r.full / 2));
      expect(r.item ?? null).toBeNull();
      const h = guildOf(s).bench[0];
      expect(h.hurt).toBe(true);
      expect(h.hp).toBeLessThan(restedHero('W', h).maxHp);
      return;
    }
    throw new Error('no failing roll found');
  });

  it('in Grave mode a deadly mission failed badly kills the hero, and the memorial keeps them', () => {
    let found = false;
    for (let i = 0; i < 60 && !found; i++) {
      const s = expand(expand(hire(rich({ grave: true }), 'W', 'W')));
      const t = send(s, 0, 'tower');
      t.guild.bench[0].away.left = 1;
      const [r] = returnMissions(t, `room${i}`);
      if (!r.died) continue;
      found = true;
      expect(MISSIONS.tower.deadly).toBe(true);
      expect(r.success).toBe(false);
      expect(guildOf(t).bench).toEqual([]);
      expect(t.fallen.at(-1)).toMatchObject({ name: r.name, room: MISSIONS.tower.name });
    }
    expect(found).toBe(true);
  });

  it('outside Grave mode nobody dies on a mission', () => {
    for (let i = 0; i < 60; i++) {
      const s = send(expand(expand(hire(rich(), 'W', 'W'))), 0, 'tower');
      s.guild.bench[0].away.left = 1;
      const [r] = returnMissions(s, `room${i}`);
      expect(r.died).toBeFalsy();
      expect(guildOf(s).bench.length).toBe(1);
    }
  });

  it('a won room brings missions home through completeFight, and a long rest mends the bench', () => {
    const s = send(hire(rich(), 'F', 'F'), 0, 'road');
    const { state, report } = completeFight(s, 'warren', fought(s));
    expect(report.guild).toHaveLength(1);
    expect(guildOf(state).bench[0].away).toBeUndefined();
    const hurt = structuredClone(state);
    hurt.guild.bench[0].hurt = true;
    hurt.guild.bench[0].hp = 1;
    restBench(hurt);
    expect(guildOf(hurt).bench[0].hurt).toBeUndefined();
    expect(guildOf(hurt).bench[0].hp).toBeGreaterThan(1);
  });

  it('survives a save and reload, and a broken guild is cleaned', () => {
    const s = send(hire(rich(), 'F', 'F', 'Tamm'), 0, 'road');
    const back = parseSave(serialize(s));
    expect(guildOf(back)).toEqual(guildOf(s));
    const bad = { ...s, guild: { stage: 9, bench: [{ code: 'Q' }, { code: 'F', level: 'x' }, ...guildOf(s).bench], hired: -1 } };
    expect(guildOf(bad)).toEqual({ ...guildOf(s), stage: 2, hired: 0 });
  });
});
